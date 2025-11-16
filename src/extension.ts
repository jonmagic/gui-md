import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
  console.log('GUI Markdown extension activated');

  let disposable = vscode.commands.registerCommand('guiMd.openGui', () => {
    vscode.window.showInformationMessage('Open GUI Markdown');
  });

  context.subscriptions.push(disposable);
}

export function deactivate() {
  console.log('GUI Markdown extension deactivated');
}
