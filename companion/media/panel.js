;(() => {
    const vscode = acquireVsCodeApi()
    const file = document.getElementById('file')
    const count = document.getElementById('count')
    const status = document.getElementById('status')
    const rows = document.getElementById('rows')
    const more = document.getElementById('more')
    const severities = ['Error', 'Warning', 'Information', 'Hint']

    function element(tag, className, text) {
        const node = document.createElement(tag)
        node.className = className
        if (text !== undefined) node.textContent = text
        return node
    }

    function card(row, pending) {
        const section = element('section', 'row')
        section.append(element('h2', 'line', `Line ${row.line + 1}`), element('pre', 'source', row.source))

        if (row.goals) {
            section.append(element('h3', 'label', 'Tactic state'))
            if (row.goals.length === 0) section.append(element('p', 'solved', 'No goals'))
            for (const goal of row.goals) section.append(element('pre', 'goal', goal))
        }
        if (row.expectedType) {
            section.append(element('h3', 'label', 'Expected type'), element('pre', 'goal', row.expectedType))
        }
        for (const message of row.messages) {
            const severity = severities[message.severity] || 'Information'
            const item = element('div', `message ${severity.toLowerCase()}`)
            item.append(element('h3', 'label', severity), element('pre', 'output', message.text))
            section.append(item)
        }
        if (row.error) section.append(element('p', 'error', row.error))
        if (!pending && !row.goals && !row.expectedType && !row.messages.length && !row.error) {
            section.append(element('p', 'muted', 'No information at this position.'))
        }
        return section
    }

    window.addEventListener('message', ({ data }) => {
        if (data?.type !== 'update') return
        const top = file.textContent === data.file ? window.scrollY : 0
        file.textContent = data.file
        count.textContent =
            data.total > data.rows.length
                ? `${data.rows.length} of ${data.total} lines`
                : data.total > 0
                  ? `${data.total} selected lines`
                  : ''
        status.textContent = data.status || ''
        status.hidden = !data.status
        const cards = document.createDocumentFragment()
        for (const row of data.rows) cards.append(card(row, Boolean(data.status)))
        rows.replaceChildren(cards)
        more.hidden = !data.rows.length || data.rows.length >= data.total
        window.scrollTo(0, top)
    })
    more.addEventListener('click', () => vscode.postMessage({ type: 'more' }))
    vscode.postMessage({ type: 'ready' })
})()
