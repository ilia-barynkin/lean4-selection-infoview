import { suite, test } from 'mocha'
import * as vscode from 'vscode'
import { InfoProvider } from '../../../src/infoview'
import { closeAllEditors, initLean4Untitled, waitForActiveEditor } from '../utils/helpers'

/** Inspect only the individual native cards. The separate "All Messages" section also contains #eval output. */
async function expectCards(info: InfoProvider, expected: [number, string][]) {
    await info.runTestScript(`
        const expected = ${JSON.stringify(expected)};
        return new Promise((resolve, reject) => {
            const deadline = Date.now() + 20000;
            function check() {
                const cards = Array.from(document.querySelectorAll('[data-id="toggle-pinned"]'),
                    pin => pin.closest('details'));
                const matches = cards.length === expected.length && cards.every((card, i) => {
                    const header = card.querySelector('summary').firstChild.textContent;
                    const line = Number(header.split(':').at(-2));
                    return line === expected[i][0] && card.innerText.replace(/\\s+/g, ' ').includes(expected[i][1]);
                });
                if (matches) resolve();
                else if (Date.now() >= deadline) reject(new Error('Unexpected Infoview cards: ' +
                    cards.map(card => card.innerText).join(' | ')));
                else setTimeout(check, 100);
            }
            check();
        });
    `)
}

suite('Selection Infoview', () => {
    test('shows results per selected line and returns to a single cursor', async () => {
        const source = [
            '#eval 6 * 7',
            '#eval [1, 2, 3].reverse',
            'example (p q : Prop) : p → q → p := by',
            '  intro hp',
            '  intro hq',
            '  exact hp',
        ].join('\n')
        const { infoProvider } = await initLean4Untitled(source)
        const editor = await waitForActiveEditor()
        try {
            editor.selections = [new vscode.Selection(1, 0, 1, 0), new vscode.Selection(0, 1, 0, 1)]
            await expectCards(infoProvider, [
                [1, '42'],
                [2, '[3, 2, 1]'],
            ])

            editor.selections = [new vscode.Selection(5, 10, 3, 0)]
            await expectCards(infoProvider, [
                [4, '⊢ q → p'],
                [5, '⊢ p'],
                [6, 'No goals'],
            ])

            editor.selections = [new vscode.Selection(0, 0, 0, 0)]
            await expectCards(infoProvider, [[1, '42']])
        } finally {
            await closeAllEditors()
        }
    }).timeout(90000)

    test('expands a large selection in order and keeps a manually pinned result', async () => {
        const values = Array.from({ length: 34 }, (_, index) => 1000 + index)
        const source = values.map(value => `#eval ${value}`).join('\n')
        const { infoProvider } = await initLean4Untitled(source)
        const editor = await waitForActiveEditor()
        try {
            const expected = values.map((value, i): [number, string] => [i + 1, String(value)])
            editor.selection = new vscode.Selection(0, 0, 33, 10)
            await expectCards(infoProvider, [...expected.slice(0, 31), expected[33]])
            await infoProvider.runTestScript(`Array.from(document.querySelectorAll('vscode-button'))
                .find(button => button.textContent.includes('Show more lines')).click()`)
            await expectCards(infoProvider, expected)
            await infoProvider.runTestScript('document.querySelector(\'[data-id="toggle-pinned"]\').click()')
            editor.selection = new vscode.Selection(4, 0, 4, 0)
            await expectCards(infoProvider, [expected[0], expected[4]])
        } finally {
            await closeAllEditors()
        }
    }).timeout(90000)
})
