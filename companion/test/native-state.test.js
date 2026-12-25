const assert = require('node:assert/strict')
const test = require('node:test')
const { cursorIsRunning, createNativeStateReader } = require('../native-state')

function card(menu) {
    const attr = JSON.stringify(menu).replace(/"/g, '&quot;')
    return `<details data-vscode-context="${attr}" open=""><summary>state</summary></details>`
}

const live = card({ pinId: ':r3:', pauseId: ':r3:' })
const paused = card({ unpauseId: ':r3:', pinId: ':r3:', refreshId: ':r3:' })

test('uses the main native card and ignores independent pin and message controls', () => {
    const pinned = card({ unpinId: ':r0:', unpauseId: ':r0:' })
    const allMessages = card({ pauseAllMessagesId: ':r1:' })
    assert.equal(cursorIsRunning(pinned + live + allMessages), true)
    assert.equal(cursorIsRunning(pinned + paused + allMessages), false)
    assert.equal(cursorIsRunning(pinned + allMessages), false)
})

test('unknown, conflicting or escaped cursor markup cannot enable work', () => {
    for (const html of [
        undefined,
        '',
        '<div>Loading</div>',
        live + live,
        live + paused,
        card({ pinId: 'a', pauseId: 'b' }),
        card(null),
        card({ pinId: 'a', pauseId: 'a', unpauseId: 'a' }),
        live.replace(/</g, '&lt;'),
    ]) {
        assert.equal(cursorIsRunning(html), false)
    }
})

test('concurrent reads share a snapshot; the next read observes a new pause', async () => {
    let html = live
    let calls = 0
    const provider = {
        getHtmlContents() {
            ++calls
            return html
        },
    }
    const reader = createNativeStateReader()
    assert.deepEqual(await Promise.all([reader.isRunning(provider), reader.isRunning(provider)]), [true, true])
    assert.equal(calls, 1)
    html = paused
    assert.equal(await reader.isRunning(provider), false)
    assert.equal(calls, 2)
    assert.equal(
        await reader.isRunning({
            getHtmlContents() {
                throw Error('closed')
            },
        }),
        false,
    )
})

test('reads pause state through the v0.0.244 panel and handles a closed panel', async () => {
    let html = live
    const provider = { webviewPanel: { api: { getInfoviewHtml: () => html } } }
    const reader = createNativeStateReader()
    assert.equal(await reader.isRunning(provider), true)
    html = paused
    assert.equal(await reader.isRunning(provider), false)
    provider.webviewPanel = undefined
    assert.equal(await reader.isRunning(provider), false)
})

test('a hidden/unresponsive tab times out once and reset invalidates stale reads', async () => {
    let calls = 0
    let complete
    const provider = {
        getHtmlContents() {
            ++calls
            return new Promise(resolve => {
                complete = resolve
            })
        },
    }
    const reader = createNativeStateReader(10)
    assert.equal(await reader.isRunning(provider), false)
    assert.equal(await reader.isRunning(provider), false)
    assert.equal(calls, 1)
    reader.reset()
    complete(live)
    const next = reader.isRunning(provider)
    await Promise.resolve()
    assert.equal(calls, 2)
    reader.reset()
    complete(live)
    assert.equal(await next, false)
})
