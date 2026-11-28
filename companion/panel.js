const { randomBytes } = require('node:crypto')
const { Uri } = require('vscode')

function setupPanel(webview, extensionUri) {
    const media = Uri.joinPath(extensionUri, 'media')
    webview.options = { ...webview.options, enableScripts: true, localResourceRoots: [media] }
    const asset = name => webview.asWebviewUri(Uri.joinPath(media, name)).toString()
    const nonce = randomBytes(16).toString('hex')
    webview.html = `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="${asset('panel.css')}">
    <title>Lean Selection Infoview</title>
</head>
<body>
    <main>
        <header><h1 id="file"></h1><span id="count"></span></header>
        <p id="status" role="status" hidden></p>
        <div id="rows"></div>
        <button id="more" type="button" hidden>Show more lines</button>
    </main>
    <footer><small>OpenAI Codex wrote all the code for this companion extension.</small></footer>
    <script nonce="${nonce}" src="${asset('panel.js')}"></script>
</body>
</html>`
}

module.exports = { setupPanel }
