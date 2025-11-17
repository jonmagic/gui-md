/**
 * Webview entry point - runs in the browser context
 * Manages UI rendering and communication with extension
 */

import { NavigationState, DocumentRoot } from './utils/types'
import { buildHeadingTree, diffTrees, extractDocumentRoot } from './webview/parser'
import { render } from './webview/ui'
import {
  createEmptyState,
  toggleNodeExpansion,
  setActiveHeading,
  setActiveH2,
  serializeState,
  pruneState
} from './utils/constants'

// Acquire VS Code API
const vscode = (window as any).acquireVsCodeApi()

let state: NavigationState = createEmptyState()
let currentTree: any[] = []
let documentRoot: DocumentRoot | null = null
let saveTimeout: NodeJS.Timeout | null = null

/**
 * Apply settings as CSS custom properties
 */
function applyCssSettings(settings: any): void {
  console.log('applyCssSettings called with:', settings)

  // Create or update a style tag with CSS custom properties
  let styleTag = document.getElementById('guiMd-settings-style') as HTMLStyleElement
  if (!styleTag) {
    styleTag = document.createElement('style')
    styleTag.id = 'guiMd-settings-style'
    // Apply nonce for Content Security Policy compliance
    const nonce = document.body.getAttribute('data-nonce')
    if (nonce) {
      styleTag.setAttribute('nonce', nonce)
    }
    document.head.appendChild(styleTag)
  }

  let css = ':root {\n'

  // Apply tabs settings
  if (settings.tabs?.fontFamily) {
    console.log('Setting --guiMd-tabs-font-family to:', settings.tabs.fontFamily)
    css += `  --guiMd-tabs-font-family: ${settings.tabs.fontFamily};\n`
  }
  if (settings.tabs?.fontSize) {
    console.log('Setting --guiMd-tabs-font-size to:', `${settings.tabs.fontSize}px`)
    css += `  --guiMd-tabs-font-size: ${settings.tabs.fontSize}px;\n`
  }

  // Apply sidebar settings
  if (settings.sidebar?.fontFamily) {
    console.log('Setting --guiMd-sidebar-font-family to:', settings.sidebar.fontFamily)
    css += `  --guiMd-sidebar-font-family: ${settings.sidebar.fontFamily};\n`
  }
  if (settings.sidebar?.fontSize) {
    console.log('Setting --guiMd-sidebar-font-size to:', `${settings.sidebar.fontSize}px`)
    css += `  --guiMd-sidebar-font-size: ${settings.sidebar.fontSize}px;\n`
  }

  // Apply content settings
  if (settings.content?.fontFamily) {
    console.log('Setting --guiMd-content-font-family to:', settings.content.fontFamily)
    css += `  --guiMd-content-font-family: ${settings.content.fontFamily};\n`
  }
  if (settings.content?.fontSize) {
    console.log('Setting --guiMd-content-font-size to:', `${settings.content.fontSize}px`)
    css += `  --guiMd-content-font-size: ${settings.content.fontSize}px;\n`
  }

  css += '}\n'
  styleTag.textContent = css
  console.log('Updated settings style tag:', css)
}/**
 * Save state to extension after debouncing
 */
function saveStateDebounced(): void {
  if (saveTimeout) {
    clearTimeout(saveTimeout)
  }
  saveTimeout = setTimeout(() => {
    vscode.postMessage({
      type: 'saveState',
      state: state
    })
  }, 500)
}

/**
 * Handle tab click
 */
function handleTabClick(index: number): void {
  // -1 = Home tab, 0+ = H2 tabs
  setActiveH2(state, index)
  state.activeHeadingId = null // Reset selection when switching tabs
  renderUI()
  saveStateDebounced()
}

/**
 * Handle heading click in sidebar or main area
 */
function handleHeadingClick(id: string): void {
  setActiveHeading(state, id)
  renderUI()
  saveStateDebounced()
}

/**
 * Handle toggle expand for sidebar items
 */
function handleToggleExpand(id: string): void {
  toggleNodeExpansion(state, id)
  renderUI()
  saveStateDebounced()
}

/**
 * Handle opening a single link
 */
function handleOpenLink(url: string): void {
  vscode.postMessage({
    type: 'openLink',
    url: url
  })
}

/**
 * Handle opening multiple links
 */
function handleOpenAllLinks(urls: string[]): void {
  vscode.postMessage({
    type: 'openAllLinks',
    urls: urls
  })
}

/**
 * Render the UI
 */
function renderUI(): void {
  render(
    currentTree,
    documentRoot,
    state,
    handleTabClick,
    handleHeadingClick,
    handleToggleExpand,
    handleOpenLink,
    handleOpenAllLinks
  )
}

/**
 * Update tree from markdown content
 */
function updateTree(markdown: string): void {
  const oldTree = currentTree
  currentTree = buildHeadingTree(markdown)
  documentRoot = extractDocumentRoot(markdown)

  // Detect changes and prune state accordingly
  const changes = diffTrees(oldTree, currentTree)
  pruneState(changes, state)

  // Auto-select first H3 of current H2 if active heading was pruned
  if (!state.activeHeadingId && currentTree.length > 0) {
    const h2 = currentTree[state.activeH2]
    if (h2 && h2.children && h2.children.length > 0) {
      state.activeHeadingId = h2.children[0].id
    }
  }

  renderUI()
}

/**
 * Listen for messages from extension
 */
window.addEventListener('message', (event) => {
  const message = event.data

  console.log('Webview received message:', message.type)

  if (message.type === 'initialize') {
    // Initialize with document content and saved state
    state = message.state || createEmptyState()
    updateTree(message.content || '')

    // Apply settings if provided
    if (message.settings) {
      console.log('Applying settings:', message.settings)
      applyCssSettings(message.settings)
    }

    console.log('Webview initialized with content')
  } else if (message.type === 'update') {
    // Document content changed
    updateTree(message.content || '')
    console.log('Webview updated content')
  } else if (message.type === 'settingsUpdated') {
    // Settings changed, apply them
    if (message.settings) {
      console.log('Settings updated:', message.settings)
      applyCssSettings(message.settings)
    }
  }
})

console.log('Webview script loaded, performing initial render')
// Initial render with empty state
renderUI()
console.log('Initial render complete')
