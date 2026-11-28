'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { selectedRows, readRows } = require('../row-data')

function range(first, last = first, column = 0, reversed = false) {
    const start = { line: first, character: 0 }
    const end = { line: last, character: column }
    return { start, end, active: reversed ? start : end }
}

function documentWith(lines) {
    return { uri: 'untitled:Demo', lineCount: lines.length, lineAt: i => ({ text: lines[i] }) }
}

test('ignores a single multiline selection and multiple cursors on the same line', () => {
    const document = { lineCount: 8, lineAt: () => assert.fail('unexpected line lookup') }
    for (const selections of [[], [range(0, 6)], [range(0, 6, 2, true)], [range(4, 4, 2), range(0, 4, 3)]]) {
        assert.deepEqual(selectedRows({ document, selections }), { positions: [], total: 0 })
    }
})

test('uses only distinct active cursor lines in source order and measures UTF-16 line ends', () => {
    const document = documentWith(['𝔸', 'ab', 'c', '', 'last'])
    const selections = [range(1, 4), range(0, 3, 1, true), range(2), range(0, 2, 1)]
    assert.deepEqual(selectedRows({ document, selections }), {
        positions: [
            { line: 0, character: 2 },
            { line: 2, character: 1 },
            { line: 4, character: 4 },
        ],
        total: 3,
    })
})

test('clips outdated cursors and looks up only the visible page including the primary cursor', () => {
    const read = []
    const document = {
        lineCount: 300000,
        lineAt: line => {
            read.push(line)
            return { text: 'a' }
        },
    }
    const selections = [range(999999), ...Array.from({ length: 1000 }, (_, i) => range(i)), range(300000)]
    const editor = { document, selections }
    const result = selectedRows(editor, 3)
    assert.equal(result.total, 1001)
    assert.deepEqual(read, [0, 1, 299999])
    assert.deepEqual(
        result.positions.map(p => p.line),
        read,
    )
})

test('distinguishes solved goals, term types, Lean output and a failed request', async () => {
    const document = documentWith(['  intro h', '  exact h', '#check Nat', 'def x := 3', 'broken', ''])
    const { positions } = selectedRows({ document, selections: Array.from({ length: 6 }, (_, i) => range(i)) })
    const diagnostics = [
        {
            range: range(2, 3),
            severity: 2,
            message: 'Nat : Type',
        },
    ]
    const termLookups = []
    const client = {
        async sendRequest(method, params) {
            assert.equal(params.textDocument.uri, 'untitled:Demo')
            const i = params.position.line
            assert.equal(params.position.character, document.lineAt(i).text.length)
            if (method === '$/lean/plainTermGoal') {
                termLookups.push(i)
                return { goal: '⊢ Nat' }
            }
            assert.equal(method, '$/lean/plainGoal')
            if (i === 0) return { goals: ['⊢ p'] }
            if (i === 1) return { goals: [] }
            if (i === 4) throw new Error('file changed')
            return null
        },
    }
    const rows = await readRows(client, document, positions, diagnostics)
    assert.deepEqual(
        rows.map(row => row.line),
        [0, 1, 2, 3, 4, 5],
    )
    assert.deepEqual(rows[0].goals, ['⊢ p'])
    assert.deepEqual(rows[1].goals, [])
    assert.deepEqual(rows[2], { line: 2, source: '#check Nat', messages: [{ severity: 2, text: 'Nat : Type' }] })
    assert.deepEqual(termLookups, [3])
    assert.equal(rows[3].expectedType, '⊢ Nat')
    assert.equal(rows[4].error, 'file changed')
})

test('limits requests to four at a time and discards cancelled results', async () => {
    const document = documentWith(Array(64).fill('  exact h'))
    const { positions } = selectedRows({ document, selections: Array.from({ length: 64 }, (_, i) => range(i)) })
    const token = { isCancellationRequested: false }
    const pending = []
    const client = {
        sendRequest(method, params, actualToken) {
            assert.equal(actualToken, token)
            return new Promise(resolve => pending.push(resolve))
        },
    }
    const result = readRows(client, document, positions, [], token)
    assert.equal(pending.length, 4)
    token.isCancellationRequested = true
    pending.forEach(resolve => resolve(null))
    assert.deepEqual(await result, [])
})
