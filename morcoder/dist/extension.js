/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ([
/* 0 */
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(__webpack_require__(1));
const parser_1 = __webpack_require__(2);
// import { morseToCharacter } from './morse';
const translator_1 = __webpack_require__(4);
const quickFix_1 = __webpack_require__(6);
const preview_1 = __webpack_require__(7);
const statusBar_1 = __webpack_require__(5);
const diagnostics = vscode.languages.createDiagnosticCollection("morcoder");
function activate(context) {
    console.log('morcoder is now active!');
    (0, statusBar_1.initializeStatusBar)(context);
    context.subscriptions.push(diagnostics);
    context.subscriptions.push(vscode.workspace.onDidOpenTextDocument(document => {
        updateDocument(document);
    }));
    context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => {
        updateDocument(event.document);
    }));
    context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor => {
        if (!editor || editor.document.languageId !== "morse") {
            (0, statusBar_1.hideStatusBar)();
            return;
        }
        updateDocument(editor.document);
    }));
    if (vscode.window.activeTextEditor) {
        updateDocument(vscode.window.activeTextEditor.document);
    }
    context.subscriptions.push(vscode.languages.registerHoverProvider("morse", {
        provideHover(document, position) {
            const result = (0, parser_1.parseMorse)(document);
            const morseWord = result.words.find(word => word.range.contains(position));
            if (morseWord) {
                const decoded = (0, translator_1.decodeMorse)(morseWord.morse);
                return new vscode.Hover(`**${decoded}**\n\nMorse: \`${morseWord.morse}\``, morseWord.range);
            }
            const line = document.lineAt(position.line);
            const commentIndex = line.text.indexOf("#");
            // Don't provide invalid-syntax hovers inside comments.
            if (commentIndex !== -1 &&
                position.character >= commentIndex) {
                return undefined;
            }
            const invalidRange = document.getWordRangeAtPosition(position, /[^.\-\/\s#]+/);
            if (invalidRange) {
                const invalidText = document.getText(invalidRange);
                return new vscode.Hover(`\`${invalidText}\` isn't valid Morse syntax.` +
                    ` Did you mean to add a comment?\n\n` +
                    `Use \`#\`:\n\n` +
                    `\`# ${invalidText}\``, invalidRange);
            }
        }
    }));
    context.subscriptions.push(vscode.window.onDidChangeTextEditorSelection((event) => {
        if (event.textEditor.document.languageId === 'morse' && event.selections.length > 0) {
            preview_1.MorsePreviewManager.syncCursorPosition(event.selections[0].active);
        }
    }));
    context.subscriptions.push(vscode.languages.registerCodeActionsProvider("morse", // Make sure this matches the language ID in your package.json
    new quickFix_1.MorseQuickFixProvider(), {
        providedCodeActionKinds: quickFix_1.MorseQuickFixProvider.providedCodeActionKinds
    }));
    context.subscriptions.push(vscode.commands.registerCommand('morse.openPreview', () => {
        preview_1.MorsePreviewManager.createOrShow(context);
    }));
    context.subscriptions.push(vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.languageId === 'morse') {
            preview_1.MorsePreviewManager.updateContent(event.document);
        }
    }));
    context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor((editor) => {
        if (editor && editor.document.languageId === 'morse') {
            preview_1.MorsePreviewManager.updateContent(editor.document);
        }
    }));
    // Commands for the new preview title buttons
    context.subscriptions.push(vscode.commands.registerCommand('morse.openSource', () => {
        preview_1.MorsePreviewManager.openSource();
    }), vscode.commands.registerCommand('morse.toggleScrollSync', () => {
        preview_1.MorsePreviewManager.toggleScrollSync();
    }));
    // Sync Editor Scroll for Preview
    context.subscriptions.push(vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
        if (event.textEditor.document.languageId === 'morse' && event.visibleRanges.length > 0) {
            const topVisibleLine = event.visibleRanges[0].start.line;
            preview_1.MorsePreviewManager.syncScrollToLine(topVisibleLine);
        }
    }));
    // Sync Editor Scroll for Preview (with fractional line offset)
    context.subscriptions.push(vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
        if (event.textEditor.document.languageId === 'morse' && event.visibleRanges.length > 0) {
            const topRange = event.visibleRanges[0];
            // Calculate fractional progress through the top visible line
            const lineLength = event.textEditor.document.lineAt(topRange.start.line).text.length;
            const fraction = lineLength > 0 ? topRange.start.character / lineLength : 0;
            preview_1.MorsePreviewManager.syncScrollToLine(topRange.start.line + fraction);
        }
    }));
    const disposable = vscode.commands.registerCommand('morcoder.helloSam', () => {
        vscode.window.showInformationMessage('If it isn\'t Samuel Morse... ');
    });
    context.subscriptions.push(disposable);
}
function updateDocument(document) {
    if (document.languageId !== "morse") {
        (0, statusBar_1.hideStatusBar)();
        return;
    }
    const result = (0, parser_1.parseMorse)(document);
    diagnostics.set(document.uri, result.diagnostics);
    (0, statusBar_1.updateStatusBar)(result.characterCount, result.wordCount);
}
function deactivate() {
    diagnostics.dispose();
}


/***/ }),
/* 1 */
/***/ ((module) => {

module.exports = require("vscode");

/***/ }),
/* 2 */
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.parseMorse = parseMorse;
const vscode = __importStar(__webpack_require__(1));
const morse_1 = __webpack_require__(3);
function parseMorse(document) {
    const diagnostics = [];
    const words = [];
    let characterCount = 0;
    let wordCount = 0;
    for (let lineNumber = 0; lineNumber < document.lineCount; lineNumber++) {
        const line = document.lineAt(lineNumber);
        const text = line.text;
        // Everything after # is a comment.
        const commentIndex = text.indexOf("#");
        const code = commentIndex === -1
            ? text
            : text.substring(0, commentIndex);
        // Check for invalid characters.
        const invalidPattern = /[^.\-\/\s#]+/g;
        let invalidMatch;
        while ((invalidMatch = invalidPattern.exec(code)) !== null) {
            const invalidText = invalidMatch[0];
            const start = invalidMatch.index;
            const range = new vscode.Range(lineNumber, start, lineNumber, start + invalidText.length);
            diagnostics.push(new vscode.Diagnostic(range, `Invalid characters: ${invalidText}`, vscode.DiagnosticSeverity.Warning));
        }
        // Check Morse sequences.
        const morsePattern = /[.-]+/g;
        let match;
        while ((match = morsePattern.exec(code)) !== null) {
            const character = match[0];
            const start = match.index;
            if (!morse_1.morseToCharacter[character]) {
                const range = new vscode.Range(lineNumber, start, lineNumber, start + character.length);
                diagnostics.push(new vscode.Diagnostic(range, `Unknown Morse sequence: \"${character}\"`, vscode.DiagnosticSeverity.Error));
            }
            else {
                characterCount++;
            }
        }
        // Check word separators.
        // Check word separators.
        for (let i = 0; i < code.length; i++) {
            if (code[i] !== "/") {
                continue;
            }
            let previous = i - 1;
            while (previous >= 0 && /\s/.test(code[previous])) {
                previous--;
            }
            // Find the end of this slash cluster (including slashes separated only by spaces)
            let clusterEnd = i;
            let lookahead = i + 1;
            while (lookahead < code.length) {
                if (/\s/.test(code[lookahead])) {
                    lookahead++;
                }
                else if (code[lookahead] === "/") {
                    clusterEnd = lookahead;
                    lookahead++;
                }
                else {
                    break;
                }
            }
            const hasMultipleSlashes = clusterEnd > i;
            const isLeading = previous < 0;
            const isTrailing = lookahead >= code.length;
            if (isLeading || isTrailing || hasMultipleSlashes) {
                // If it's a valid separator followed by extra slashes (e.g., ".- / // -..."),
                // keep the first valid slash and only flag the extra ones.
                const flagStart = (!isLeading && !isTrailing && hasMultipleSlashes)
                    ? i + 1
                    : i;
                const range = new vscode.Range(lineNumber, flagStart, lineNumber, clusterEnd + 1);
                const diagnostic = new vscode.Diagnostic(range, "Word separator must be between Morse characters.", vscode.DiagnosticSeverity.Information);
                diagnostic.code = "invalid-word-separator";
                diagnostics.push(diagnostic);
            }
            // Skip past the entire cluster so we don't flag the remaining slashes again
            i = clusterEnd;
        }
        // Find Morse words.
        const wordPattern = /[.-]+(?:\s+[.-]+)*/g;
        let wordMatch;
        while ((wordMatch = wordPattern.exec(code)) !== null) {
            const morse = wordMatch[0];
            const start = wordMatch.index;
            const range = new vscode.Range(lineNumber, start, lineNumber, start + morse.length);
            words.push({
                range,
                morse
            });
        }
    }
    wordCount = words.length;
    return {
        characterCount,
        wordCount,
        diagnostics,
        words
    };
}


/***/ }),
/* 3 */
/***/ ((__unused_webpack_module, exports) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.morseToCharacter = void 0;
exports.morseToCharacter = {
    ".-": "A",
    "-...": "B",
    "-.-.": "C",
    "-..": "D",
    ".": "E",
    "..-.": "F",
    "--.": "G",
    "....": "H",
    "..": "I",
    ".---": "J",
    "-.-": "K",
    ".-..": "L",
    "--": "M",
    "-.": "N",
    "---": "O",
    ".--.": "P",
    "--.-": "Q",
    ".-.": "R",
    "...": "S",
    "-": "T",
    "..-": "U",
    "...-": "V",
    ".--": "W",
    "-..-": "X",
    "-.--": "Y",
    "--..": "Z",
    "-----": "0",
    ".----": "1",
    "..---": "2",
    "...--": "3",
    "....-": "4",
    ".....": "5",
    "-....": "6",
    "--...": "7",
    "---..": "8",
    "----.": "9",
    ".-.-.-": ".",
    "--..--": ",",
    "-.-.--": "!",
    "..--..": "?",
    ".-..-.": "\"",
    ".-.-.": "+",
    "-....-": "-",
    "-...-": "=",
    "-..-.": "/",
    "..--.-": "_",
    ".--.-.": "@",
    "-.--.": "(",
    "-.--.-": ")",
    "...-..-": "$",
    "...--..": ":",
    "-.-.-.": ";",
};


/***/ }),
/* 4 */
/***/ ((__unused_webpack_module, exports, __webpack_require__) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.decodeMorse = decodeMorse;
const morse_1 = __webpack_require__(3);
function decodeMorse(morse) {
    const characters = morse.trim().split(/\s+/);
    const translatedCharacters = characters.map(character => morse_1.morseToCharacter[character] ?? "�");
    return translatedCharacters.join("");
}


/***/ }),
/* 5 */
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.initializeStatusBar = initializeStatusBar;
exports.updateStatusBar = updateStatusBar;
exports.hideStatusBar = hideStatusBar;
const vscode = __importStar(__webpack_require__(1));
let statusBar;
function initializeStatusBar(context) {
    statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    context.subscriptions.push(statusBar);
}
function updateStatusBar(characterCount, wordCount) {
    if (!statusBar) {
        return;
    }
    statusBar.text = `Morse: ${characterCount} chars • ${wordCount} words`;
    statusBar.show();
}
function hideStatusBar() {
    if (!statusBar) {
        return;
    }
    statusBar.hide();
}


/***/ }),
/* 6 */
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.MorseQuickFixProvider = void 0;
const vscode = __importStar(__webpack_require__(1));
class MorseQuickFixProvider {
    static providedCodeActionKinds = [
        vscode.CodeActionKind.QuickFix
    ];
    provideCodeActions(document, range, context) {
        const slashDiagnostics = context.diagnostics.filter((diag) => diag.code === "invalid-word-separator");
        return slashDiagnostics.map((diagnostic) => {
            const fix = new vscode.CodeAction("Remove invalid word separator", vscode.CodeActionKind.QuickFix);
            // Clean up a trailing space if present so you don't get double spaces
            const lineText = document.lineAt(diagnostic.range.start.line).text;
            let deleteRange = diagnostic.range;
            if (lineText[deleteRange.end.character] === " ") {
                deleteRange = new vscode.Range(deleteRange.start, deleteRange.end.translate(0, 1));
            }
            fix.edit = new vscode.WorkspaceEdit();
            fix.edit.delete(document.uri, deleteRange);
            fix.diagnostics = [diagnostic];
            fix.isPreferred = true;
            return fix;
        });
    }
}
exports.MorseQuickFixProvider = MorseQuickFixProvider;


/***/ }),
/* 7 */
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.MorsePreviewManager = void 0;
const vscode = __importStar(__webpack_require__(1));
const parser_1 = __webpack_require__(2);
const morse_1 = __webpack_require__(3);
class MorsePreviewManager {
    static panel;
    static currentDocumentUri;
    static lastCursorPosition;
    static scrollSyncEnabled = true;
    static isSyncingFromWebview = false;
    static createOrShow(context) {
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
        const panel = vscode.window.createWebviewPanel('morsePreview', 'Morse Preview', vscode.ViewColumn.Beside, {
            enableScripts: true,
            retainContextWhenHidden: true
        });
        this.panel = panel;
        this.updateContent(editor.document);
        panel.webview.onDidReceiveMessage(async (message) => {
            if (!this.currentDocumentUri) {
                return;
            }
            const targetEditor = vscode.window.visibleTextEditors.find((e) => e.document.uri.toString() === this.currentDocumentUri?.toString());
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
                targetEditor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
                if (message.focus) {
                    await vscode.window.showTextDocument(targetEditor.document, targetEditor.viewColumn);
                }
            }
            else if (message.type === 'scrollEditor' && this.scrollSyncEnabled) {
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
        }, null, context.subscriptions);
        panel.onDidDispose(() => {
            this.panel = undefined;
            this.currentDocumentUri = undefined;
            this.lastCursorPosition = undefined;
        }, null, context.subscriptions);
    }
    static toggleScrollSync() {
        this.scrollSyncEnabled = !this.scrollSyncEnabled;
        vscode.window.setStatusBarMessage(`Morse Preview Scroll Sync: ${this.scrollSyncEnabled ? 'ON' : 'OFF'}`, 2500);
    }
    static async openSource() {
        if (!this.currentDocumentUri) {
            return;
        }
        const doc = await vscode.workspace.openTextDocument(this.currentDocumentUri);
        await vscode.window.showTextDocument(doc, vscode.ViewColumn.One);
    }
    static syncScrollToLine(line) {
        if (!this.panel || !this.scrollSyncEnabled || this.isSyncingFromWebview) {
            return;
        }
        this.panel.webview.postMessage({ type: 'scrollToLine', line });
    }
    static syncCursorPosition(position) {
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
    static updateContent(document) {
        if (!this.panel) {
            return;
        }
        this.currentDocumentUri = document.uri;
        const { words } = (0, parser_1.parseMorse)(document);
        const linesMap = new Map();
        for (const word of words) {
            const lineNum = word.range.start.line;
            if (!linesMap.has(lineNum)) {
                linesMap.set(lineNum, []);
            }
            linesMap.get(lineNum).push(word);
        }
        let renderedLines = '';
        for (let i = 0; i < document.lineCount; i++) {
            const lineWords = linesMap.get(i);
            if (lineWords && lineWords.length > 0) {
                const wordSpans = lineWords.map((w) => {
                    const decodedWord = w.morse
                        .trim()
                        .split(/\s+/)
                        .map((code) => morse_1.morseToCharacter[code] || '?')
                        .join('');
                    return `<span class="word" data-line="${i}" data-start="${w.range.start.character}" data-end="${w.range.end.character}">${escapeHtml(decodedWord)}</span>`;
                }).join(' ');
                renderedLines += `<div class="line" data-line="${i}">${wordSpans}</div>`;
            }
            else {
                renderedLines += `<div class="line" data-line="${i}">&nbsp;</div>`;
            }
        }
        this.panel.title = `Preview: ${document.uri.path.split('/').pop()}`;
        this.panel.webview.html = getWebviewHtml(renderedLines, this.lastCursorPosition);
    }
}
exports.MorsePreviewManager = MorsePreviewManager;
function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
function getWebviewHtml(content, initialCursor) {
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
        '            border-radius: 0px;',
        '            cursor: pointer;',
        '            font-size: 1.1em;',
        '            min-height: 1.1em;',
        '        }',
        '        .line:hover {',
        '            background-color: var(--vscode-list-hoverBackground);',
        '        }',
        '        .line.active {',
        '            border-color: var(--vscode-editorCursor-foreground, #007acc);',
        '            background-color: var(--vscode-editor-lineHighlightBackground);',
        '        }',
        '        .word {',
        '            padding: 1px 3px;',
        '            border-radius: 3px;',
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
        '</html>'
    ].join('\n');
}


/***/ })
/******/ 	]);
/************************************************************************/
/******/ 	// The module cache
/******/ 	const __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		const cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		const module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		__webpack_modules__[moduleId].call(module.exports, module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module is referenced by other modules so it can't be inlined
/******/ 	let __webpack_exports__ = __webpack_require__(0);
/******/ 	module.exports = __webpack_exports__;
/******/ 	
/******/ })()
;
//# sourceMappingURL=extension.js.map