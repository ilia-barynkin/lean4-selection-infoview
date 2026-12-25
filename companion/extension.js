const path = require('node:path')
const vscode = require('vscode')
const { createNativeStateReader } = require('./native-state')
const { selectedRows, readRows } = require('./row-data')
const { setupPanel } = require('./panel')

const pageSize = 32

function isNativeTab(tab) {
    return tab.input instanceof vscode.TabInputWebview && tab.input.viewType === 'mainThreadWebview-lean4_infoview'
}

function activate(context) {
    let editor = vscode.window.activeTextEditor
    let provider
    let infoProvider
    const nativeState = createNativeStateReader()
    let enabled = context.workspaceState.get('enabled', true)
    let panel
    let model
    let timer
    let request
    let disposed = false
    let selection
    let dismissed
    let limit = pageSize

    function publish(next) {
        model = { ...next, type: 'update' }
        if (panel?.visible) void panel.webview.postMessage(model)
    }

    function showPanel() {
        if (panel) return
        const source = editor
        let preserveEditor = source === vscode.window.activeTextEditor
        const nativeGroup = vscode.window.tabGroups.all.find(
            group => group.viewColumn !== source.viewColumn && group.tabs.some(isNativeTab),
        )
        const column = nativeGroup?.viewColumn ?? (source.viewColumn ?? vscode.ViewColumn.One) + 1
        const view = vscode.window.createWebviewPanel(
            'leanSelectionInfoview.results',
            'Lean Selection Infoview',
            { viewColumn: column, preserveFocus: true },
            {
                enableScripts: true,
                enableFindWidget: true,
                localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
            },
        )
        panel = view
        view.onDidChangeViewState(() => {
            if (panel === view && view.visible && model) void view.webview.postMessage(model)
        })
        view.onDidDispose(() => {
            if (panel !== view) return
            dismissed = selection
            panel = undefined
            model = undefined
            cancel()
        })
        view.webview.onDidReceiveMessage(message => {
            if (panel !== view) return
            if (message?.type === 'ready') {
                if (model) void view.webview.postMessage(model)
                // Some workbenches focus the newly loaded webview even with preserveFocus.
                if (
                    preserveEditor &&
                    view.active &&
                    !vscode.window.activeTextEditor &&
                    editor === source &&
                    vscode.window.visibleTextEditors.includes(source)
                ) {
                    void vscode.window.showTextDocument(source.document, { viewColumn: source.viewColumn })
                }
                preserveEditor = false
            }
            if (message?.type === 'more' && model && limit < model.total) {
                schedule(0, 'more')
            }
        })
        setupPanel(view.webview, context.extensionUri)
    }

    function cancel() {
        clearTimeout(timer)
        request?.cancel()
    }

    function clear() {
        selection = undefined
        dismissed = undefined
        limit = pageSize
        panel?.dispose()
    }

    async function refresh(action) {
        if (!infoProvider || !vscode.window.tabGroups.all.some(group => group.tabs.some(isNativeTab))) return
        const client = provider?.getActiveClient()
        if (!client?.isRunning()) return
        const source = editor
        const key = source && source.document.uri.toString() + '|' + source.selections.map(s => s.active.line).join(',')
        if (dismissed && dismissed === key && action !== 'show') return
        const task = new vscode.CancellationTokenSource()
        request = task
        // The stock InfoView keeps the cursor card's pause switch inside its webview.
        // Recheck before each batch of requests and before publishing their results.
        const canUpdate = async () => {
            if (task.token.isCancellationRequested) return false
            const running = await nativeState.isRunning(infoProvider)
            if (task.token.isCancellationRequested) return false
            if (!running || !client.isRunning()) {
                task.cancel()
                if (client.isRunning()) timer = setTimeout(() => schedule(0), 750)
                return false
            }
            return true
        }
        try {
            if (!(await canUpdate())) return
            if (!source || source.document.isClosed || source.document.languageId !== 'lean4') return clear()
            const changed = key !== selection
            const count = changed ? pageSize : limit + (action === 'more' ? pageSize : 0)
            const { positions, total } = selectedRows(source, count)
            if (total < 2) return clear()
            const doc = source.document
            const diagnostics = client.getDiagnostics()?.get(doc.uri) || []
            const guardedClient = {
                async sendRequest(method, params, token) {
                    if (await canUpdate()) return client.sendRequest(method, params, token)
                },
            }
            const rows = await readRows(guardedClient, doc, positions, diagnostics, task.token)
            if (!(await canUpdate())) return
            selection = key
            dismissed = undefined
            limit = count
            if (!panel) showPanel()
            else if ((changed || action === 'show') && !panel.visible) panel.reveal(panel.viewColumn, true)
            publish({ file: path.basename(doc.fileName), total, rows })
        } finally {
            if (request === task) request = undefined
            task.dispose()
        }
    }

    function schedule(delay = 90, action) {
        cancel()
        if (!enabled || disposed) return
        if (
            !panel &&
            (editor?.document.languageId !== 'lean4' ||
                !editor.selections.some(s => s.active.line !== editor.selections[0].active.line))
        ) {
            dismissed = undefined
            return
        }
        timer = setTimeout(() => void refresh(action), delay)
    }

    const clients = new Map()
    function watchClient(client) {
        if (clients.has(client)) return
        const update = () => {
            if (editor && provider.getActiveClient() === client) schedule()
        }
        const subscriptions = [client.restarted(update), client.stopped(update)]
        if (client.restartedWorker) subscriptions.push(client.restartedWorker(update))
        clients.set(client, subscriptions)
    }
    function unwatchClient(client) {
        for (const sub of clients.get(client) || []) sub.dispose()
        clients.delete(client)
    }
    function matches(uri) {
        return editor?.document.uri.toString() === uri
    }
    const subs = context.subscriptions
    subs.push(
        vscode.window.onDidChangeActiveTextEditor(active => {
            // Focusing a webview clears activeTextEditor. Keep its source while the user reads or expands the results.
            if (active) {
                editor = active
                schedule()
            }
        }),
        vscode.window.onDidChangeTextEditorSelection(event => {
            const active = vscode.window.activeTextEditor
            if (event.textEditor === (active ?? editor)) {
                editor = event.textEditor
                schedule()
            }
        }),
        vscode.workspace.onDidChangeTextDocument(event => {
            if (event.document === editor?.document && event.contentChanges.length) schedule()
        }),
        vscode.window.onDidChangeVisibleTextEditors(visible => {
            if (editor && !visible.includes(editor)) {
                editor = vscode.window.activeTextEditor
                schedule()
            }
        }),
        vscode.window.tabGroups.onDidChangeTabs(({ opened, closed }) => {
            if (closed.some(isNativeTab)) {
                nativeState.reset()
                cancel()
                clear()
            }
            if (opened.some(isNativeTab)) schedule()
        }),
        vscode.commands.registerCommand('leanSelectionInfoview.toggle', async () => {
            enabled = !enabled
            cancel()
            if (enabled) schedule(0)
            else clear()
            vscode.window.setStatusBarMessage('Lean Selection Infoview ' + (enabled ? 'enabled' : 'disabled'), 2000)
            await context.workspaceState.update('enabled', enabled)
        }),
        vscode.commands.registerCommand('leanSelectionInfoview.show', () => {
            editor = vscode.window.activeTextEditor ?? editor
            schedule(0, 'show')
        }),
        {
            dispose() {
                disposed = true
                cancel()
                nativeState.reset()
                for (const client of clients.keys()) unwatchClient(client)
                panel?.dispose()
            },
        },
    )

    async function connect() {
        try {
            const lean = vscode.extensions.getExtension('leanprover.lean4')
            const api = await lean.activate()
            const features = await api.lean4EnabledFeatures
            if (disposed) return
            provider = features.clientProvider
            infoProvider = features.infoProvider
            for (const client of provider.getClients()) watchClient(client)
            subs.push(
                provider.clientAdded(watchClient),
                provider.clientRemoved(client => {
                    unwatchClient(client)
                    schedule()
                }),
                provider.diagnosticsChanged(event => {
                    if (matches((event.params ?? event).uri)) schedule()
                }),
                provider.progressChanged(([uri, processing]) => {
                    if (!processing.length && matches(uri)) schedule()
                }),
            )
        } catch (error) {
            console.warn('Lean Selection Infoview could not connect to Lean 4.', error)
        }
        schedule()
    }
    void connect()
    schedule()
}

module.exports = { activate }
