import * as vscode from 'vscode';
import { morseToCharacter } from './morse';

export interface MorseWord {
    range: vscode.Range;
    morse: string;
}

export interface MorseParseResult {
    characterCount: number;
    wordCount: number;
    diagnostics: vscode.Diagnostic[];
    words: MorseWord[];
}

export function parseMorse(document: vscode.TextDocument): MorseParseResult {
    const diagnostics: vscode.Diagnostic[] = [];
    const words: MorseWord[] = [];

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
        let invalidMatch: RegExpExecArray | null;

        while ((invalidMatch = invalidPattern.exec(code)) !== null) {
            const invalidText = invalidMatch[0];
            const start = invalidMatch.index;

            const range = new vscode.Range(
                lineNumber,
                start,
                lineNumber,
                start + invalidText.length
            );

            diagnostics.push(
                new vscode.Diagnostic(
                    range,
                    `Invalid characters: ${invalidText}`,
                    vscode.DiagnosticSeverity.Warning
                )
            );
        }

        // Check Morse sequences.
        const morsePattern = /[.-]+/g;
        let match: RegExpExecArray | null;

        while ((match = morsePattern.exec(code)) !== null) {
            const character = match[0];
            const start = match.index;

            if (!morseToCharacter[character]) {
                const range = new vscode.Range(
                    lineNumber,
                    start,
                    lineNumber,
                    start + character.length
                );

                diagnostics.push(
                    new vscode.Diagnostic(
                        range,
                        `Unknown Morse sequence: \"${character}\"`,
                        vscode.DiagnosticSeverity.Error
                    )
                );
            } else {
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
                } else if (code[lookahead] === "/") {
                    clusterEnd = lookahead;
                    lookahead++;
                } else {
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

                const range = new vscode.Range(
                    lineNumber,
                    flagStart,
                    lineNumber,
                    clusterEnd + 1
                );

                const diagnostic = new vscode.Diagnostic(
                    range,
                    "Word separator must be between Morse characters.",
                    vscode.DiagnosticSeverity.Information
                );
                diagnostic.code = "invalid-word-separator";
                diagnostics.push(diagnostic);
            }

            // Skip past the entire cluster so we don't flag the remaining slashes again
            i = clusterEnd;
        }


        // Find Morse words.
        const wordPattern = /[.-]+(?:\s+[.-]+)*/g;
        let wordMatch: RegExpExecArray | null;

        while ((wordMatch = wordPattern.exec(code)) !== null) {
            const morse = wordMatch[0];
            const start = wordMatch.index;

            const range = new vscode.Range(
                lineNumber,
                start,
                lineNumber,
                start + morse.length
            );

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
// 17 now! Only for three days so far :)
