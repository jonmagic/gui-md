/**
 * Webview entry point - runs in the browser context
 * Manages UI rendering and communication with extension
 */

import { NavigationState } from './utils/types'
import { buildHeadingTree, diffTrees } from './webview/parser'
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
let saveTimeout: NodeJS.Timeout | null = null

/**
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
    console.log('Webview initialized with content')
  } else if (message.type === 'update') {
    // Document content changed
    updateTree(message.content || '')
    console.log('Webview updated content')
  }
})

console.log('Webview script loaded, performing initial render')
// Initial render with empty state
renderUI()
console.log('Initial render complete')
