'use strict'

/** Query the end of each distinct cursor line when at least two cursor lines are active. */
function selectedRows(editor, limit = Infinity) {
    const { document, selections } = editor
    if (selections.length < 2) return { positions: [], total: 0 }

    // During a document change VS Code can briefly report cursors beyond the new end of the file.
    const cursorLines = selections.map(({ active }) => Math.min(active.line, document.lineCount - 1))
    const lines = [...new Set(cursorLines)].sort((a, b) => a - b)
    if (lines.length < 2) return { positions: [], total: 0 }

    const visible = lines.slice(0, Math.max(0, limit))
    const primary = cursorLines[0]
    if (visible.length && primary > visible[visible.length - 1]) visible[visible.length - 1] = primary
    const positions = visible.map(line => ({ line, character: document.lineAt(line).text.length }))
    return { positions, total: lines.length }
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
