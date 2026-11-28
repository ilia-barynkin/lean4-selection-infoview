import assert from 'assert'
import { suite, test } from 'mocha'
import { selectedLinePositions } from '../../../src/utils/selectedLinePositions'

function selection(firstLine: number, lastLine = firstLine, endColumn = 0, reversed = false) {
    const start = { line: firstLine, character: 0 }
    const end = { line: lastLine, character: endColumn }
    return { start, end, active: reversed ? start : end }
}

suite('Infoview selected lines', () => {
    test('uses the ordinary cursor view for selections on a single line', () => {
        const noRows = () => assert.fail('single-line selections need no line lookups')
        assert.deepStrictEqual(selectedLinePositions([], noRows), {})
        assert.deepStrictEqual(selectedLinePositions([selection(0)], noRows), {})
        assert.deepStrictEqual(selectedLinePositions([selection(3, 4), selection(3, 3, 2)], noRows), {})
    })

    test('excludes an untouched final line and tracks either end of the primary selection', () => {
        const text = ['header', '  intro 𝔸', '', '  exact h']
        const lengths = (line: number) => text[line].length
        for (const reversed of [false, true]) {
            assert.deepStrictEqual(selectedLinePositions([selection(1, 3, 0, reversed)], lengths), {
                selectionRows: [
                    { line: 1, character: 10 },
                    { line: 2, character: 0 },
                ],
                selectionPrimaryLine: reversed ? 1 : 2,
            })
        }
    })

    test('includes partially selected final lines and deduplicates overlapping ranges and cursors', () => {
        const inputs = [selection(7), selection(2, 4, 1), selection(3), selection(4, 5), selection(2)]
        const read: number[] = []
        const result = selectedLinePositions(inputs, line => {
            read.push(line)
            return 10
        })
        assert.deepStrictEqual(read, [2, 3, 4, 7])
        assert.deepStrictEqual(result, {
            selectionRows: read.map(line => ({ line, character: 10 })),
            selectionPrimaryLine: 7,
        })
    })

    test('preserves every selected position in large blocks', () => {
        const { selectionRows, selectionPrimaryLine } = selectedLinePositions([selection(0, 1000)], () => 8)
        assert.strictEqual(selectionRows?.length, 1000)
        assert.deepStrictEqual(selectionRows?.[999], { line: 999, character: 8 })
        assert.strictEqual(selectionPrimaryLine, 999)
    })
})
