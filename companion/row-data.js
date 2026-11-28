'use strict'

/** Convert editor selections into unique end-of-line positions without looking up hidden lines. */
function selectedRows(editor, limit = Infinity) {
    const document = editor.document
    const ranges = editor.selections.map(({ start, end }) => {
        // A forward or backward selection ending at column zero does not touch that last line.
        const exclusiveEnd = end.line > start.line && end.character === 0
        const last = end.line - (exclusiveEnd ? 1 : 0)
        return {
            first: Math.min(start.line, document.lineCount - 1),
            last: Math.min(last, document.lineCount - 1),
        }
    })
    if (!ranges.length) return { positions: [], total: 0 }

    const primary = Math.min(editor.selections[0].active.line, ranges[0].last)
    ranges.sort((a, b) => a.first - b.first)
    const visible = []
    const maxVisible = Math.max(0, Math.floor(limit))
    let total = 0
    let next = 0
    for (const range of ranges) {
        const first = Math.max(next, range.first)
        if (range.last < first) continue
        total += range.last - first + 1
        for (let line = first; line <= range.last && visible.length < maxVisible; line++) {
            visible.push(line)
        }
        next = range.last + 1
    }
    if (total < 2) return { positions: [], total: 0 }
    if (visible.length && primary > visible[visible.length - 1]) visible[visible.length - 1] = primary
    const positions = visible.map(line => ({ line, character: document.lineAt(line).text.length }))
    return { positions, total }
}

function messagesAtLine(diagnostics, line) {
    const messages = []
    for (const diagnostic of diagnostics) {
        const { start, end } = diagnostic.fullRange || diagnostic.range
        if (line < start.line || line > end.line) continue
        if (line === end.line && end.line > start.line && end.character === 0) continue
        messages.push({ severity: diagnostic.severity ?? 2, text: diagnostic.message })
    }
    return messages
}

/**
 * Read Lean's plain-text goal protocol from the official extension's existing client.
 * diagnostics comes from client.getDiagnostics().get(document.uri), using VS Code severities.
 * A superseded request returns an empty result.
 */
async function readRows(client, document, positions, diagnostics, token) {
    const textDocument = { uri: document.uri.toString() }
    const rows = positions.map(({ line }) => ({
        line,
        source: document.lineAt(line).text,
        messages: messagesAtLine(diagnostics, line),
    }))
    let next = 0
    async function worker() {
        while (!token?.isCancellationRequested && next < rows.length) {
            const index = next++
            const row = rows[index]
            const params = { textDocument, position: positions[index] }
            try {
                const goal = await client.sendRequest('$/lean/plainGoal', params, token)
                if (goal) {
                    row.goals = goal.goals
                } else if (!token?.isCancellationRequested && !row.messages.length && row.source.trim()) {
                    const term = await client.sendRequest('$/lean/plainTermGoal', params, token)
                    if (term) row.expectedType = term.goal
                }
            } catch (error) {
                row.error = String(error?.message ?? error)
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(4, rows.length) }, worker))
    return token?.isCancellationRequested ? [] : rows
}

module.exports = { selectedRows, readRows }
