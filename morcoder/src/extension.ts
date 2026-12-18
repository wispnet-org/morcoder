import * as vscode from 'vscode';
import { parseMorse } from './parser';
// import { morseToCharacter } from './morse';
import { decodeMorse } from './translator';
import { MorseQuickFixProvider } from './quickFix';
import { MorsePreviewManager } from './preview';
import {
    initializeStatusBar,
    updateStatusBar,
    hideStatusBar
} from './statusBar';

const diagnostics = vscode.languages.createDiagnosticCollection("morcoder");

let hoverPeekEnabled = true;

async function setHoverPeek(
    context: vscode.ExtensionContext,
    enabled: boolean
) {
    hoverPeekEnabled = enabled;

    await context.globalState.update(
        'morcoder.hoverPeekEnabled',
        enabled
    );

    await vscode.commands.executeCommand(
        'setContext',
        'morcoder.hoverPeekEnabled',
        enabled
    );

    vscode.window.setStatusBarMessage(
        `Morse Hover Peek: ${enabled ? 'ON' : 'OFF'}`,
        2500
    );
}

export async function activate(context: vscode.ExtensionContext) {
    console.log('morcoder is now active!');

    initializeStatusBar(context);

    context.subscriptions.push(
        diagnostics
    );

    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(document => {
            updateDocument(document);
        })
    );

    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(event => {
            updateDocument(event.document);
        })
    );

    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(editor => {
            if (!editor || editor.document.languageId !== "morse") {
                hideStatusBar();
                return;
            }

            updateDocument(editor.document);
        })
    );

    if (vscode.window.activeTextEditor) {
        updateDocument(vscode.window.activeTextEditor.document);
    }

    context.subscriptions.push(
    vscode.languages.registerHoverProvider("morse", {
        provideHover(document, position) {
            const result = parseMorse(document);

            const morseWord = result.words.find(word =>
                word.range.contains(position)
            );

            if (morseWord && hoverPeekEnabled) {
                const decoded = decodeMorse(morseWord.morse);

                return new vscode.Hover(
                    `**${decoded}**\n\nMorse: \`${morseWord.morse}\``,
                    morseWord.range
                );
            }

            const line = document.lineAt(position.line);
            const commentIndex = line.text.indexOf("#");

            // Don't provide invalid-syntax hovers inside comments.
            if (
                commentIndex !== -1 &&
                position.character >= commentIndex
            ) {
                return undefined;
            }

            const invalidRange = document.getWordRangeAtPosition(
                position,
                /[^.\-\/\s#]+/
            );

            if (invalidRange) {
                const invalidText = document.getText(invalidRange);

                return new vscode.Hover(
                    `\`${invalidText}\` isn't valid Morse syntax.` +
                    ` Did you mean to add a comment?\n\n` +
                    `Use \`#\`:\n\n` +
                    `\`# ${invalidText}\``,
                    invalidRange
                );
            }
        }
    })
    
);
context.subscriptions.push(
        vscode.window.onDidChangeTextEditorSelection((event) => {
            if (event.textEditor.document.languageId === 'morse' && event.selections.length > 0) {
                MorsePreviewManager.syncCursorPosition(event.selections[0].active);
            }
        })
    );
context.subscriptions.push(
        vscode.languages.registerCodeActionsProvider(
            "morse", // Make sure this matches the language ID in your package.json
            new MorseQuickFixProvider(),
            {
                providedCodeActionKinds: MorseQuickFixProvider.providedCodeActionKinds
            }
        )
    );
    context.subscriptions.push(
        vscode.commands.registerCommand('morse.toggleHoverPeek', () => {
            return setHoverPeek(context, !hoverPeekEnabled);
        }),

        vscode.commands.registerCommand('morse.disableHoverPeek', () => {
            return setHoverPeek(context, false);
        }),

        vscode.commands.registerCommand('morse.enableHoverPeek', () => {
            return setHoverPeek(context, true);
        })
    );
    context.subscriptions.push(
        vscode.commands.registerCommand('morse.openPreview', () => {
            MorsePreviewManager.createOrShow(context);
        })
    );
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument((event) => {
            if (event.document.languageId === 'morse') {
                MorsePreviewManager.updateContent(event.document);
            }
        })
    );
    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor((editor) => {
            if (editor && editor.document.languageId === 'morse') {
                MorsePreviewManager.updateContent(editor.document);
            }
        })
    );
        // Commands for the new preview title buttons
    context.subscriptions.push(
        vscode.commands.registerCommand('morse.openSource', () => {
            MorsePreviewManager.openSource();
        }),
        vscode.commands.registerCommand('morse.toggleScrollSync', () => {
            MorsePreviewManager.toggleScrollSync();
        })
    );

    // Sync Editor Scroll for Preview
    context.subscriptions.push(
        vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
            if (event.textEditor.document.languageId === 'morse' && event.visibleRanges.length > 0) {
                const topVisibleLine = event.visibleRanges[0].start.line;
                MorsePreviewManager.syncScrollToLine(topVisibleLine);
            }
        })
    );
        // Sync Editor Scroll for Preview (with fractional line offset)
    context.subscriptions.push(
        vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
            if (event.textEditor.document.languageId === 'morse' && event.visibleRanges.length > 0) {
                const topRange = event.visibleRanges[0];
                // Calculate fractional progress through the top visible line
                const lineLength = event.textEditor.document.lineAt(topRange.start.line).text.length;
                const fraction = lineLength > 0 ? topRange.start.character / lineLength : 0;
                MorsePreviewManager.syncScrollToLine(topRange.start.line + fraction);
            }
        })
    );
    const disposable = vscode.commands.registerCommand(
        'morcoder.helloSam',
        () => {
            vscode.window.showInformationMessage('If it isn\'t Samuel Morse... ');
        }
    );

    context.subscriptions.push(disposable);

}

function updateDocument(document: vscode.TextDocument) {
    if (document.languageId !== "morse") {
        hideStatusBar();
        return;
    }

    const result = parseMorse(document);

    diagnostics.set(
        document.uri,
        result.diagnostics
    );

    updateStatusBar(
        result.characterCount,
        result.wordCount
    );
}

export function deactivate() {
    diagnostics.dispose();
}

