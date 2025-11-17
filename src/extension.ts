import * as vscode from 'vscode'
import { MarkdownGuiEditor } from './editor.js'
import { NavigationState } from './utils/types.js'

/**
 * This method is called when your extension is activated
 */
export function activate(context: vscode.ExtensionContext) {
  console.log('GUI Markdown extension is now active!')

  // Create store to hold navigation state per file URI
  const navigationStateStore = new Map<string, NavigationState>()

  // Create the custom editor instance
  const editor = new MarkdownGuiEditor(context, navigationStateStore)

  // Register the custom editor provider
  console.log('Registering custom editor provider for gui-md.markdownGui')
  const editorRegistration = vscode.window.registerCustomEditorProvider(
    'gui-md.markdownGui',
    editor,
    {
      webviewOptions: {
        retainContextWhenHidden: true
      }
    }
  )
  console.log('Custom editor provider registered successfully')

  context.subscriptions.push(editorRegistration)

  // Register the openGui command to open the current file in text editor alongside the navigator
  console.log('Registering guiMd.openGui command')
  const openGuiCommand = vscode.commands.registerCommand(
    'guiMd.openGui',
    async () => {
      try {
        // Get the current file URI
        let fileUri: vscode.Uri | null = null

        // Try activeTextEditor first
        if (vscode.window.activeTextEditor) {
          fileUri = vscode.window.activeTextEditor.document.uri
        }

        // If that didn't work, try to get from the active tab
        if (!fileUri && vscode.window.tabGroups?.activeTabGroup?.activeTab) {
          const tab = vscode.window.tabGroups.activeTabGroup.activeTab
          if (tab.input && (tab.input as any).uri) {
            fileUri = (tab.input as any).uri
          }
        }

        if (!fileUri) {
          vscode.window.showErrorMessage('No file is currently open')
          return
        }

        const filePath = fileUri.fsPath

        if (!filePath.endsWith('.gui.md')) {
          vscode.window.showErrorMessage('Current file is not a .gui.md file')
          return
        }

        // Open the document as text editor in a split view (to the right)
        const doc = await vscode.workspace.openTextDocument(fileUri)
        await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside)
      } catch (error) {
        vscode.window.showErrorMessage(
          `Failed to open file in editor: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      }
    }
  )
  console.log('Command registered successfully')

  context.subscriptions.push(openGuiCommand)

  // Register the openMarkdownGui command to open any markdown file in the Markdown GUI view
  console.log('Registering guiMd.openMarkdownGui command')
  const openMarkdownGuiCommand = vscode.commands.registerCommand(
    'guiMd.openMarkdownGui',
    async () => {
      try {
        // Get the current file URI
        let fileUri: vscode.Uri | null = null

        // Try activeTextEditor first
        if (vscode.window.activeTextEditor) {
          fileUri = vscode.window.activeTextEditor.document.uri
        }

        // If that didn't work, try to get from the active tab
        if (!fileUri && vscode.window.tabGroups?.activeTabGroup?.activeTab) {
          const tab = vscode.window.tabGroups.activeTabGroup.activeTab
          if (tab.input && (tab.input as any).uri) {
            fileUri = (tab.input as any).uri
          }
        }

        if (!fileUri) {
          vscode.window.showErrorMessage('No file is currently open')
          return
        }

        // Open the document with the Markdown GUI custom editor using vscode.openWith
        await vscode.commands.executeCommand('vscode.openWith', fileUri, 'gui-md.markdownGui')
      } catch (error) {
        vscode.window.showErrorMessage(
          `Failed to open file in Markdown GUI: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      }
    }
  )
  console.log('openMarkdownGui command registered successfully')

  context.subscriptions.push(openMarkdownGuiCommand)
}

/**
 * This method is called when your extension is deactivated
 */
export function deactivate() {
  console.log('GUI Markdown extension deactivated')
}
