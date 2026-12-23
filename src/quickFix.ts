import * as vscode from 'vscode';

export class MorseQuickFixProvider implements vscode.CodeActionProvider {
    public static readonly providedCodeActionKinds = [
        vscode.CodeActionKind.QuickFix
    ];

    provideCodeActions(
        document: vscode.TextDocument,
        range: vscode.Range | vscode.Selection,
        context: vscode.CodeActionContext
    ): vscode.CodeAction[] {
        const slashDiagnostics = context.diagnostics.filter(
            (diag) => diag.code === "invalid-word-separator"
        );

        return slashDiagnostics.map((diagnostic) => {
            const fix = new vscode.CodeAction(
                "Remove invalid word separator",
                vscode.CodeActionKind.QuickFix
            );

            // Removes extra spaces between misplaced separators.
            const lineText = document.lineAt(diagnostic.range.start.line).text;
            let deleteRange = diagnostic.range;
            if (lineText[deleteRange.end.character] === " ") {
                deleteRange = new vscode.Range(
                    deleteRange.start,
                    deleteRange.end.translate(0, 1)
                );
            }

            fix.edit = new vscode.WorkspaceEdit();
            fix.edit.delete(document.uri, deleteRange);
            fix.diagnostics = [diagnostic];
            fix.isPreferred = true;
            // Does anybody besides me read this code?
            return fix;
        });
    }
}
