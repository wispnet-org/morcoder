import * as vscode from 'vscode';
import { parseMorse, MorseWord } from './parser';
import { decodeMorse } from './translator';

export class MorsePreviewManager {
    private static panel: vscode.WebviewPanel | undefined;
    private static currentDocumentUri: vscode.Uri | undefined;
    private static lastCursorPosition: vscode.Position | undefined;
    private static scrollSyncEnabled = true;
    private static isSyncingFromWebview = false;

    public static createOrShow(context: vscode.ExtensionContext) {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showInformationMessage('Open a Morse file first to preview it.');
            return;
        }

        this.currentDocumentUri = editor.document.uri;
        this.lastCursorPosition = editor.selection.active;

        if (this.panel) {
            this.panel.reveal(vscode.ViewColumn.Beside);
            this.updateContent(editor.document);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'morsePreview',
            'Morse Preview',
            vscode.ViewColumn.Beside,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        this.panel = panel;
        this.updateContent(editor.document);

        panel.webview.onDidReceiveMessage(
            async (message) => {
                if (!this.currentDocumentUri) {
                    return;
                }

                const targetEditor = vscode.window.visibleTextEditors.find(
                    (e) => e.document.uri.toString() === this.currentDocumentUri?.toString()
                );
                if (!targetEditor) {
                    return;
                }

                if (message.type === 'jumpToRange') {
                    const line = Math.min(message.line, targetEditor.document.lineCount - 1);
                    const startPos = new vscode.Position(line, message.start ?? 0);
                    const endPos = new vscode.Position(line, message.end ?? message.start ?? 0);
                    const range = new vscode.Range(startPos, endPos);

                    this.lastCursorPosition = startPos;
                    targetEditor.selection = new vscode.Selection(startPos, endPos);
                    targetEditor.revealRange(
                        range,
                        vscode.TextEditorRevealType.InCenterIfOutsideViewport
                    );

                    if (message.focus) {
                        await vscode.window.showTextDocument(targetEditor.document, targetEditor.viewColumn);
                    }
                } else if (message.type === 'scrollEditor' && this.scrollSyncEnabled) {
                    this.isSyncingFromWebview = true;
                    const maxLine = targetEditor.document.lineCount - 1;
                    const wholeLine = Math.min(Math.floor(message.line), maxLine);
                    const fraction = message.line - wholeLine;
                    const lineLength = targetEditor.document.lineAt(wholeLine).text.length;
                    const charOffset = Math.round(fraction * lineLength);

                    const pos = new vscode.Position(wholeLine, charOffset);
                    targetEditor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.AtTop);
                    setTimeout(() => {
                        this.isSyncingFromWebview = false;
                    }, 100);
                }
            },
            null,
            context.subscriptions
        );

        panel.onDidDispose(
            () => {
                this.panel = undefined;
                this.currentDocumentUri = undefined;
                this.lastCursorPosition = undefined;
            },
            null,
            context.subscriptions
        );
    }

    public static toggleScrollSync() {
        this.scrollSyncEnabled = !this.scrollSyncEnabled;
        vscode.window.setStatusBarMessage(
            `Morse Preview Scroll Sync: ${this.scrollSyncEnabled ? 'ON' : 'OFF'}`,
            2500
        );
    }

    public static async openSource() {
        if (!this.currentDocumentUri) {
            return;
        }
        const doc = await vscode.workspace.openTextDocument(this.currentDocumentUri);
        await vscode.window.showTextDocument(doc, vscode.ViewColumn.One);
    }

    public static async copyDecodedText() {
        if (!this.currentDocumentUri) {
            vscode.window.showWarningMessage(
                'No Morse document is currently open.'
            );
            return;
        }

        const document = await vscode.workspace.openTextDocument(
            this.currentDocumentUri
        );

        const { words } = parseMorse(document);

        const linesMap = new Map<number, MorseWord[]>();

        for (const word of words) {
            const lineNum = word.range.start.line;

            if (!linesMap.has(lineNum)) {
                linesMap.set(lineNum, []);
            }

            linesMap.get(lineNum)!.push(word);
        }

        const decodedLines: string[] = [];

        for (let i = 0; i < document.lineCount; i++) {
            const lineWords = linesMap.get(i);

            if (lineWords && lineWords.length > 0) {
                const decodedLine = lineWords
                    .map(word => decodeMorse(word.morse))
                    .join(' ');

                decodedLines.push(decodedLine);
            } else {
                decodedLines.push('');
            }
        }

        const decodedText = decodedLines.join('\n');

        await vscode.env.clipboard.writeText(decodedText);

        vscode.window.showInformationMessage(
            'Decoded text copied to clipboard.'
        );
    }

    public static syncScrollToLine(line: number) {
        if (!this.panel || !this.scrollSyncEnabled || this.isSyncingFromWebview) {
            return;
        }
        this.panel.webview.postMessage({ type: 'scrollToLine', line });
    }

    public static syncCursorPosition(position: vscode.Position) {
        this.lastCursorPosition = position;
        if (!this.panel) {
            return;
        }
        this.panel.webview.postMessage({
            type: 'highlightPosition',
            line: position.line,
            character: position.character
        });
    }

    public static updateContent(document: vscode.TextDocument) {
        if (!this.panel) {
            return;
        }
        this.currentDocumentUri = document.uri;

        const { words } = parseMorse(document);
        const linesMap = new Map<number, MorseWord[]>();

        for (const word of words) {
            const lineNum = word.range.start.line;
            if (!linesMap.has(lineNum)) {
                linesMap.set(lineNum, []);
            }
            linesMap.get(lineNum)!.push(word);
        }

        let renderedLines = '';
        for (let i = 0; i < document.lineCount; i++) {
            const lineWords = linesMap.get(i);
            if (lineWords && lineWords.length > 0) {
                const wordSpans = lineWords.map((w) => {
                    const decodedWord = decodeMorse(w.morse);

                    return `<span class="word" data-line="${i}" data-start="${w.range.start.character}" data-end="${w.range.end.character}">${escapeHtml(decodedWord)}</span>`;
                }).join(' ');

                renderedLines += `<div class="line" data-line="${i}">${wordSpans}</div>`;
            } else {
                renderedLines += `<div class="line" data-line="${i}">&nbsp;</div>`;
            }
        }

        this.panel.title = `Preview: ${document.uri.path.split('/').pop()}`;
        this.panel.webview.html = getWebviewHtml(renderedLines, this.lastCursorPosition);
    }
}

function escapeHtml(unsafe: string): string {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function getWebviewHtml(content: string, initialCursor?: vscode.Position): string {
    const initLine = initialCursor ? initialCursor.line : -1;
    const initChar = initialCursor ? initialCursor.character : -1;

    return [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '    <meta charset="UTF-8">',
        '    <style>',
        '        body {',
        '            font-family: var(--vscode-editor-font-family, sans-serif);',
        '            color: var(--vscode-editor-foreground);',
        '            background-color: var(--vscode-editor-background);',
        '            padding: 16px 24px 50vh 24px;',
        '            line-height: normal;',
        '        }',
        '        .line {',
        '            padding: 0px 10px;',
        '            margin: 0;',
        '            line-height: normal;',
        '            border: 1px solid transparent;',
        '            border-right: 0px;',
        '            border-radius: 0px;',
        '            cursor: pointer;',
        '            font-size: 1.1em;',
        '            min-height: 1.1em;',
        '        }',
        '        .line:hover {',
        '            background-color: var(--vscode-editor-lineHighlightBackground);',
        '        }',
        '        .line.active {',
        '            border-color: var(--vscode-editorCursor-foreground, #007acc);',
        '            background-color: var(--vscode-editor-lineHighlightBackground);',
        '        }',
        '        .word {',
        '            padding: 1px 3px;',
        '            border-radius: 0px;',
        '            transition: background-color 0.1s ease;',
        '        }',
        '        .word:hover {',
        '            background-color: var(--vscode-editor-selectionHighlightBackground, rgba(100, 150, 250, 0.25));',
        '        }',
        '        .word.active {',
        '        }',
        '    </style>',
        '</head>',
        '<body>',
        '    <div id="content">' + content + '</div>',
        '    <script>',
        '        const vscode = acquireVsCodeApi();',
        '        let isSyncingFromEditor = false;',
        '',
        '        function applyHighlight(line, character, shouldScroll) {',
        '            document.querySelectorAll(".line.active, .word.active").forEach(el => el.classList.remove("active"));',
        '            if (line < 0) return;',
        '            const lineEl = document.querySelector(\'.line[data-line="\' + line + \'"]\');',
        '            if (lineEl) {',
        '                lineEl.classList.add("active");',
        '                const words = lineEl.querySelectorAll(".word");',
        '                for (const wordEl of words) {',
        '                    const start = parseInt(wordEl.getAttribute("data-start"), 10);',
        '                    const end = parseInt(wordEl.getAttribute("data-end"), 10);',
        '                    if (character >= start && character <= end) {',
        '                        wordEl.classList.add("active");',
        '                        break;',
        '                    }',
        '                }',
        '                if (shouldScroll) {',
        '                    isSyncingFromEditor = true;',
        '                    lineEl.scrollIntoView({ behavior: "smooth", block: "nearest" });',
        '                    setTimeout(() => { isSyncingFromEditor = false; }, 150);',
        '                }',
        '            }',
        '        }',
        '',
        '        applyHighlight(' + initLine + ', ' + initChar + ', false);',
        '',
        '        document.querySelectorAll(".word").forEach(el => {',
        '            el.addEventListener("click", (e) => {',
        '                e.stopPropagation();',
        '                const line = parseInt(el.getAttribute("data-line"), 10);',
        '                const start = parseInt(el.getAttribute("data-start"), 10);',
        '                const end = parseInt(el.getAttribute("data-end"), 10);',
        '                applyHighlight(line, start, false);',
        '                vscode.postMessage({ type: "jumpToRange", line, start, end, focus: false });',
        '            });',
        '            el.addEventListener("dblclick", (e) => {',
        '                e.stopPropagation();',
        '                const line = parseInt(el.getAttribute("data-line"), 10);',
        '                const start = parseInt(el.getAttribute("data-start"), 10);',
        '                const end = parseInt(el.getAttribute("data-end"), 10);',
        '                applyHighlight(line, start, false);',
        '                vscode.postMessage({ type: "jumpToRange", line, start, end, focus: true });',
        '            });',
        '        });',
        '',
        '        document.querySelectorAll(".line").forEach(el => {',
        '            el.addEventListener("click", () => {',
        '                const line = parseInt(el.getAttribute("data-line"), 10);',
        '                applyHighlight(line, 0, false);',
        '                vscode.postMessage({ type: "jumpToRange", line, start: 0, end: 0, focus: false });',
        '            });',
        '            el.addEventListener("dblclick", () => {',
        '                const line = parseInt(el.getAttribute("data-line"), 10);',
        '                applyHighlight(line, 0, false);',
        '                vscode.postMessage({ type: "jumpToRange", line, start: 0, end: 0, focus: true });',
        '            });',
        '        });',
        '',
        '        function getScrollYForLine(fractionalLine) {',
        '            const wholeLine = Math.floor(fractionalLine);',
        '            const fraction = fractionalLine - wholeLine;',
        '            const currentEl = document.querySelector(\'.line[data-line="\' + wholeLine + \'"]\');',
        '            if (!currentEl) return 0;',
        '            const currentTop = currentEl.offsetTop;',
        '            const nextEl = document.querySelector(\'.line[data-line="\' + (wholeLine + 1) + \'"]\');',
        '            const nextTop = nextEl ? nextEl.offsetTop : currentTop + currentEl.offsetHeight;',
        '            return currentTop + fraction * (nextTop - currentTop);',
        '        }',
        '',
        '        function getFractionalLineAtScrollY(scrollY) {',
        '            const lines = Array.from(document.querySelectorAll(".line"));',
        '            if (lines.length === 0) return 0;',
        '            for (let i = 0; i < lines.length; i++) {',
        '                const currentTop = lines[i].offsetTop;',
        '                const nextTop = (i + 1 < lines.length) ? lines[i + 1].offsetTop : currentTop + lines[i].offsetHeight;',
        '                if (scrollY >= currentTop && scrollY < nextTop) {',
        '                    const span = Math.max(1, nextTop - currentTop);',
        '                    const fraction = (scrollY - currentTop) / span;',
        '                    return i + fraction;',
        '                }',
        '            }',
        '            return lines.length - 1;',
        '        }',
        '',
        '        let scrollTicking = false;',
        '        window.addEventListener("scroll", () => {',
        '            if (isSyncingFromEditor || scrollTicking) return;',
        '            scrollTicking = true;',
        '            requestAnimationFrame(() => {',
        '                const fractionalLine = getFractionalLineAtScrollY(window.scrollY);',
        '                vscode.postMessage({ type: "scrollEditor", line: fractionalLine });',
        '                scrollTicking = false;',
        '            });',
        '        });',
        '',
        '        window.addEventListener("message", event => {',
        '            const msg = event.data;',
        '            if (msg.type === "scrollToLine") {',
        '                isSyncingFromEditor = true;',
        '                const targetY = getScrollYForLine(msg.line);',
        '                window.scrollTo({ top: targetY, behavior: "auto" });',
        '                setTimeout(() => { isSyncingFromEditor = false; }, 80);',
        '            } else if (msg.type === "highlightPosition") {',
        '                applyHighlight(msg.line, msg.character, true);',
        '            }',
        '        });',
        '    </script>',
        '</body>',
        '<!-- Finals are great when you study. -->',
        '</html>'
    ].join('\n');
}
