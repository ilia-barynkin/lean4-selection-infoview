// Lean 4 v0.0.242 puts the same React ID on the pin and pause actions of each
// native card. Only the live cursor card offers "Pin"; existing pins offer "Unpin".
function cursorIsRunning(html) {
    if (typeof html !== 'string') return false
    const cards = /<details\b[^<>]*?\sdata-vscode-context="([^"<>]*)"[^<>]*>/gi
    let found = false
    for (const [, attribute] of html.matchAll(cards)) {
        let menu
        try {
            menu = JSON.parse(attribute.replace(/&quot;/g, '"'))
        } catch {
            continue
        }
        if (typeof menu?.pinId !== 'string' || !menu.pinId) continue
        if (found || menu.unpinId !== undefined || menu.unpauseId !== undefined || menu.pauseId !== menu.pinId) {
            return false
        }
        found = true
    }
    return found
}

function createNativeStateReader(timeoutMs = 500) {
    let pending

    function reset() {
        pending?.settle(false)
        pending = undefined
    }

    function isRunning(provider) {
        if (!provider) return Promise.resolve(false)
        if (pending?.provider === provider) return pending.result
        reset()

        let resolve
        const result = new Promise(done => {
            resolve = done
        })
        const timer = setTimeout(() => resolve(false), timeoutMs)
        const read = {
            provider,
            result,
            settle(value) {
                clearTimeout(timer)
                resolve(value)
            },
        }
        pending = read

        // No cancellation API is available for a native snapshot request. After
        // a timeout, callers continue sharing its false result until the actual
        // RPC settles or its panel is closed. This bounds requests on a hidden tab.
        const finish = value => {
            if (pending !== read) return
            pending = undefined
            read.settle(value)
        }
        Promise.resolve()
            .then(() => {
                if (pending !== read) return
                if (typeof provider.getHtmlContents === 'function') return provider.getHtmlContents()
                // Lean 4 v0.0.244 exposes the snapshot on the panel's RPC API.
                return provider.webviewPanel?.api?.getInfoviewHtml?.()
            })
            .then(
                html => finish(cursorIsRunning(html)),
                () => finish(false),
            )
        return result
    }

    return { isRunning, reset }
}

module.exports = { cursorIsRunning, createNativeStateReader }
