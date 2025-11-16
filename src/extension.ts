import * as vscode from 'vscode'
import { MarkdownNavigatorEditor } from './editor.js'
import { NavigationState } from './utils/types.js'

/**
 * This method is called when your extension is activated
 */
export function activate(context: vscode.ExtensionContext) {
  console.log('GUI Markdown extension is now active!')

  // Create store to hold navigation state per file URI
  const navigationStateStore = new Map<string, NavigationState>()

  // Create and register the custom editor
  const editor = new MarkdownNavigatorEditor(context, navigationStateStore)

  console.log('Registering custom editor provider for gui-md.markdownNavigator')
  const editorRegistration = vscode.window.registerCustomEditorProvider(
    'gui-md.markdownNavigator',
    editor,
    {
      webviewOptions: {
        retainContextWhenHidden: true
      }
    }
  )
  console.log('Custom editor provider registered successfully')

  context.subscriptions.push(editorRegistration)

  // Register the openGui command (placeholder)
  console.log('Registering guiMd.openGui command')
  const openGuiCommand = vscode.commands.registerCommand(
    'guiMd.openGui',
    () => {
      vscode.window.showInformationMessage(
        'Open a .gui.md file to use the Markdown Navigator'
      )
    }
  )
  console.log('Command registered successfully')

  context.subscriptions.push(openGuiCommand)
}

/**
 * This method is called when your extension is deactivated
 */
export function deactivate() {
  console.log('GUI Markdown extension deactivated')
}
