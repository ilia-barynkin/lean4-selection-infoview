import type { CursorLocation } from '@leanprover/infoview-api'
import type { Position, Range } from 'vscode-languageserver-protocol'

type EditorSelection = Range & { active: Position }

function lastSelectedLine({ start, end }: Range): number {
    // Ranges are half open. A cursor at column zero still selects its own line.
    return end.line > start.line && end.character === 0 ? end.line - 1 : end.line
}

/** Positions at which the Infoview should query the state after each selected line. */
export function selectedLinePositions(
    selections: readonly EditorSelection[],
    lineEndCharacter: (line: number) => number,
): Pick<CursorLocation, 'selectionRows' | 'selectionPrimaryLine'> {
    const primary = selections[0]
    if (!primary) return {}

    const primaryLine = Math.min(primary.active.line, lastSelectedLine(primary))
    if (selections.every(s => s.start.line === primaryLine && lastSelectedLine(s) === primaryLine)) return {}

    const rows: Position[] = []
    const sorted = [...selections].sort((a, b) => a.start.line - b.start.line)
    let nextLine = 0
    for (const selection of sorted) {
        const end = lastSelectedLine(selection)
        for (let line = Math.max(nextLine, selection.start.line); line <= end; line++) {
            rows.push({ line, character: lineEndCharacter(line) })
        }
        nextLine = Math.max(nextLine, end + 1)
    }
    return { selectionRows: rows, selectionPrimaryLine: primaryLine }
}
