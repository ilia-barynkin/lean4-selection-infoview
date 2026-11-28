const path = require('node:path')
const vscode = require('vscode')
const { selectedRows, readRows } = require('./row-data')
const { setupPanel } = require('./panel')

const pageSize = 32

function selectionKey(editor) {
    const ranges = editor.selections.map(({ anchor, active }) =>
        [anchor.line, anchor.character, active.line, active.character].join(','),
    )
    return editor.document.uri.toString() + '|' + ranges.join(';')
}

function activate(context) {
    let editor = vscode.window.activeTextEditor
    let provider
    let providerError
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
            group =>
                group.viewColumn !== source.viewColumn &&
                group.tabs.some(
                    tab =>
                        tab.input instanceof vscode.TabInputWebview &&
                        tab.input.viewType === 'mainThreadWebview-lean4_infoview',
                ),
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
                limit += pageSize
                schedule(0)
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

    async function refresh() {
        if (!editor || editor.document.isClosed || editor.document.languageId !== 'lean4') return clear()
        const key = selectionKey(editor)
        if (dismissed === key) return
        const changed = key !== selection
        if (changed) limit = pageSize
        const { positions, total } = selectedRows(editor, limit)
        if (total < 2) return clear()
        selection = key
        dismissed = undefined
        const doc = editor.document
        const file = path.basename(doc.fileName)
        if (!panel) showPanel()
        else if (changed && !panel.visible) panel.reveal(panel.viewColumn, true)
        const client = provider?.getActiveClient()
        if (!client?.isRunning()) {
            publish({ file, total, rows: [], status: providerError || 'Waiting for the Lean server…' })
            return
        }
        const task = new vscode.CancellationTokenSource()
        request = task
        try {
            if (changed || !model) publish({ file, total, rows: [], status: 'Checking selected lines…' })
            const diagnostics = client.getDiagnostics()?.get(doc.uri) || []
            const rows = await readRows(client, doc, positions, diagnostics, task.token)
            if (!task.token.isCancellationRequested) publish({ file, total, rows })
        } catch (error) {
            if (!task.token.isCancellationRequested)
                publish({ file, total, rows: [], status: 'Lean: ' + (error?.message || String(error)) })
        } finally {
            if (request === task) request = undefined
            task.dispose()
        }
    }

    function schedule(delay = 90) {
        cancel()
        if (!disposed) timer = setTimeout(() => void refresh(), delay)
    }

    const clients = new Map()
    function watchClient(client) {
        if (clients.has(client)) return
        const update = () => {
            if (editor && provider.getActiveClient() === client) schedule()
        }
        clients.set(client, [client.restarted(update), client.stopped(update), client.restartedWorker(update)])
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
        vscode.commands.registerCommand('leanSelectionInfoview.show', () => {
            editor = vscode.window.activeTextEditor ?? editor
            if (editor?.document.languageId !== 'lean4' || selectedRows(editor, 1).total < 2) {
                void vscode.window.showInformationMessage('Select at least two lines in a Lean file.')
                return
            }
            dismissed = undefined
            panel?.reveal(panel.viewColumn, true)
            schedule(0)
        }),
        {
            dispose() {
                disposed = true
                cancel()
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
            for (const client of provider.getClients()) watchClient(client)
            subs.push(
                provider.clientAdded(watchClient),
                provider.clientRemoved(client => {
                    unwatchClient(client)
                    schedule()
                }),
                provider.diagnosticsChanged(params => {
                    if (matches(params.uri)) schedule()
                }),
                provider.progressChanged(([uri, processing]) => {
                    if (!processing.length && matches(uri)) schedule()
                }),
            )
        } catch (error) {
            providerError = 'Could not connect to the Lean 4 extension: ' + (error?.message || String(error))
        }
        schedule()
    }
    void connect()
    schedule()
}

module.exports = { activate }
