/**
 * Custom editor provider for .gui.md files
 * Implements CustomTextEditorProvider interface
 */

import * as vscode from 'vscode'
import { NavigationState } from './utils/types'
import { createEmptyState, serializeState, deserializeState } from './utils/constants'

export class MarkdownNavigatorEditor implements vscode.CustomTextEditorProvider {
  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly navigationStateStore: Map<string, NavigationState>
  ) {}

  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    token: vscode.CancellationToken
  ): Promise<void> {
    try {
      console.log('resolveCustomTextEditor called for', document.uri.toString())
      const webview = webviewPanel.webview

      // Enable scripts in webview
      webview.options = { enableScripts: true }

      // Generate HTML content
      const html = this.getHtml(webview)
      console.log('Setting webview HTML')
      webview.html = html

      // Send initial document content and saved state to webview
      const sendInitialize = () => {
        console.log('Sending initialize message to webview')
        const state = this.navigationStateStore.get(document.uri.toString()) ||
          createEmptyState()

        // Get settings for tabs, sidebar, and content
        const config = vscode.workspace.getConfiguration('guiMd')
        const tabsConfig = config.get('tabs') as any || {}
        const sidebarConfig = config.get('sidebar') as any || {}
        const contentConfig = config.get('content') as any || {}

        const settings = {
          tabs: tabsConfig,
          sidebar: sidebarConfig,
          content: contentConfig
        }
        console.log('guiMd settings:', JSON.stringify(settings, null, 2))

        webview.postMessage({
          type: 'initialize',
          content: document.getText(),
          state: state,
          settings: settings
        })
        console.log('Initialize message sent')
      }

      sendInitialize()

      // Listen for settings changes and send updates to webview
      const settingsSubscription = vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('guiMd')) {
          console.log('Settings changed, sending updated settings to webview')
          const config = vscode.workspace.getConfiguration('guiMd')
          const tabsConfig = config.get('tabs') as any || {}
          const sidebarConfig = config.get('sidebar') as any || {}
          const contentConfig = config.get('content') as any || {}

          const settings = {
            tabs: tabsConfig,
            sidebar: sidebarConfig,
            content: contentConfig
          }
          console.log('Updated guiMd settings:', JSON.stringify(settings, null, 2))
          webview.postMessage({
            type: 'settingsUpdated',
            settings: settings
          })
        }
      })

      // Listen for document changes and send updates to webview
      const updateSubscription = vscode.workspace.onDidChangeTextDocument((e) => {
        if (e.document.uri.toString() === document.uri.toString()) {
          webview.postMessage({
            type: 'update',
            content: e.document.getText()
          })
        }
      })

      // Cleanup on dispose
      webviewPanel.onDidDispose(() => {
        updateSubscription.dispose()
        settingsSubscription.dispose()
      })

      // Listen for messages from webview
      webview.onDidReceiveMessage((msg) => {
        this.handleWebviewMessage(msg, document, webview)
      })
    } catch (error) {
      console.error('Error in resolveCustomTextEditor:', error)
      throw error
    }
  }

  private handleWebviewMessage(
    message: any,
    document: vscode.TextDocument,
    webview: vscode.Webview
  ): void {
    switch (message.type) {
      case 'openLink': {
        if (message.url) {
          vscode.env.openExternal(vscode.Uri.parse(message.url))
        }
        break
      }

      case 'saveState': {
        if (message.state) {
          this.navigationStateStore.set(
            document.uri.toString(),
            message.state
          )
        }
        break
      }

      case 'openAllLinks': {
        if (Array.isArray(message.urls)) {
          for (const url of message.urls) {
            vscode.env.openExternal(vscode.Uri.parse(url))
          }
        }
        break
      }

      default:
        console.log('Unknown message type:', message.type)
    }
  }

  private getHtml(webview: vscode.Webview): string {
    const cssUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'media', 'styles.css')
    )

    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'out', 'webview.js')
    )

    const nonce = this.getNonce()

    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src https:; font-src ${webview.cspSource};">
    <link rel="stylesheet" href="${cssUri}">
  </head>
  <body data-nonce="${nonce}">
    <div id="app"></div>
    <script nonce="${nonce}" src="${scriptUri}"><\/script>
  </body>
</html>`
  }

  private getNonce(): string {
    let text = ''
    const possible =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length))
    }
    return text
  }
}
