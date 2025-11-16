/**
 * UI rendering and DOM management for the webview
 * Handles three-pane layout, state management, and user interactions
 */

import { HeadingNode, NavigationState } from '../utils/types.js'
import { toggleNodeExpansion, setActiveHeading, setActiveH2 } from '../utils/constants.js'

/**
 * Extract all URLs from a node's content and children
 */
export function extractAllLinks(node: HeadingNode): string[] {
  const urlsSet = new Set<string>()

  function extractFromText(text: string): void {
    // Match markdown links [text](url)
    const markdownLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g
    let match
    while ((match = markdownLinkRegex.exec(text)) !== null) {
      urlsSet.add(match[2])
    }

    // Match HTML links <a href="url">
    const htmlLinkRegex = /href=["']?([^"'>\s]+)["']?/g
    while ((match = htmlLinkRegex.exec(text)) !== null) {
      urlsSet.add(match[1])
    }
  }

  // Extract from node content
  extractFromText(node.content)

  // Recursively extract from all children
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      for (const url of extractAllLinks(child)) {
        urlsSet.add(url)
      }
    }
  }

  return Array.from(urlsSet)
}

/**
 * Get displayable children for the sidebar
 * Rules:
 * - H3 (under H2): always show in sidebar
 * - H4+ (under H3): only show in sidebar if they have H5+ children with content
 * This way, when you click an H3, its H4+ children only appear in the main area
 */
export function getDisplayableChildren(node: HeadingNode): HeadingNode[] {
  if (!node.children || node.children.length === 0) {
    return []
  }

  // If parent is H2, show all H3 children
  if (node.level === 2) {
    return node.children
  }

  // If parent is H3+, only show H4+ children that have deep children or content
  return node.children.filter((child) => {
    const hasDeepChildren =
      (child.children && child.children.length > 0) || child.hasContent
    return hasDeepChildren
  })
}

/**
 * Get all children to show in main area when a node is selected
 */
export function getAllChildren(node: HeadingNode): HeadingNode[] {
  return node.children || []
}

/**
 * Sanitize HTML by escaping dangerous content while preserving structure
 */
export function sanitizeHtml(html: string): string {
  // For now, trust remark output (it's from our parser)
  // In a more security-conscious setup, use DOMPurify or similar
  return html
}

/**
 * Render the entire UI
 */
export function render(
  tree: HeadingNode[],
  state: NavigationState,
  onTabClick: (index: number) => void,
  onHeadingClick: (id: string) => void,
  onToggleExpand: (id: string) => void,
  onOpenLink: (url: string) => void,
  onOpenAllLinks: (urls: string[]) => void
): void {
  if (state.activeH2 >= tree.length) {
    state.activeH2 = 0
  }

  // Auto-select first H3 if no heading is selected
  const h2 = tree[state.activeH2]
  if (
    !state.activeHeadingId &&
    h2 &&
    h2.children &&
    h2.children.length > 0
  ) {
    state.activeHeadingId = h2.children[0].id
  }

  const root = document.getElementById('app')
  if (!root) return
  root.innerHTML = ''

  if (!tree.length) {
    const empty = document.createElement('div')
    empty.className = 'no-content'
    empty.textContent = 'No headings found in markdown'
    root.appendChild(empty)
    return
  }

  // Create tabs
  const tabs = document.createElement('div')
  tabs.className = 'nav-tabs'
  tree.forEach((h2Node, i) => {
    const tab = document.createElement('button')
    tab.className = `nav-tab ${i === state.activeH2 ? 'active' : ''}`
    tab.textContent = h2Node.title
    tab.addEventListener('click', () => {
      onTabClick(i)
    })
    tabs.appendChild(tab)
  })

  // Create content area
  const content = document.createElement('div')
  content.className = 'content'

  // Create sidebar with nested structure
  const sidebar = document.createElement('div')
  sidebar.className = 'sidebar'
  const currentH2 = h2

  if (!currentH2 || !currentH2.children || currentH2.children.length === 0) {
    const empty = document.createElement('div')
    empty.className = 'no-content'
    empty.textContent = 'No sections'
    sidebar.appendChild(empty)
  } else {
    const ul = document.createElement('ul')
    ul.className = 'sidebar-tree'
    buildSidebarTree(
      currentH2.children,
      ul,
      1,
      state,
      onHeadingClick,
      onToggleExpand
    )
    sidebar.appendChild(ul)
  }

  // Create main content area
  const main = document.createElement('div')
  main.className = 'main'

  // Find the active heading node by ID
  let activeHeading: HeadingNode | null = null
  if (state.activeHeadingId) {
    activeHeading = findNodeById(tree, state.activeHeadingId)
  }

  if (activeHeading) {
    // Show active heading's direct content if any
    if (activeHeading.hasContent) {
      const contentDiv = document.createElement('div')
      contentDiv.className = 'heading-content'
      contentDiv.innerHTML = sanitizeHtml(activeHeading.content)
      main.appendChild(contentDiv)

      // Add "Open All Links" button if there are links
      const links = extractAllLinks(activeHeading)
      if (links.length > 0) {
        const buttonContainer = document.createElement('div')
        buttonContainer.className = 'open-all-links-container'
        const button = document.createElement('button')
        button.className = 'open-all-links-button'
        button.textContent = `Open All Links (${links.length})`
        button.addEventListener('click', () => {
          onOpenAllLinks(links)
        })
        buttonContainer.appendChild(button)
        main.insertBefore(buttonContainer, main.firstChild)
      }
    }

    // Show all children as cards in main area
    const allChildren = getAllChildren(activeHeading)
    if (allChildren.length > 0) {
      for (const child of allChildren) {
        const card = document.createElement('div')
        card.className = 'heading-item'
        card.addEventListener('click', () => {
          onHeadingClick(child.id)
        })

        const title = document.createElement('h3')
        title.className = 'heading-title'
        title.textContent = child.title
        card.appendChild(title)

        if (child.hasContent) {
          const summary = document.createElement('div')
          summary.className = 'heading-summary'
          summary.innerHTML = sanitizeHtml(child.content)
          card.appendChild(summary)

          // Add links button for this card
          const cardLinks = extractAllLinks(child)
          if (cardLinks.length > 0) {
            const cardButton = document.createElement('button')
            cardButton.className = 'open-all-links-button'
            cardButton.style.marginTop = '8px'
            cardButton.textContent = `Open Links (${cardLinks.length})`
            cardButton.addEventListener('click', (e) => {
              e.stopPropagation()
              onOpenAllLinks(cardLinks)
            })
            card.appendChild(cardButton)
          }
        }

        main.appendChild(card)
      }
    }

    // If no content and no children, show empty state
    if (!activeHeading.hasContent && allChildren.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'no-content'
      empty.textContent = 'No content in this section'
      main.appendChild(empty)
    }
  } else {
    // No heading selected, show welcome
    const welcome = document.createElement('div')
    welcome.className = 'no-content'
    welcome.textContent = 'Select a section from the sidebar'
    main.appendChild(welcome)
  }

  // Add link click handlers
  main.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault()
      const url = (link as HTMLAnchorElement).getAttribute('href')
      if (url) {
        onOpenLink(url)
      }
    })
  })

  content.appendChild(sidebar)
  content.appendChild(main)

  root.appendChild(tabs)
  root.appendChild(content)
}

/**
 * Find node by ID in tree
 */
function findNodeById(tree: HeadingNode[], nodeId: string): HeadingNode | null {
  for (const h2 of tree) {
    if (h2.id === nodeId) {
      return h2
    }
    const found = findNodeByIdInChildren(h2.children, nodeId)
    if (found) {
      return found
    }
  }
  return null
}

/**
 * Recursively search children
 */
function findNodeByIdInChildren(
  children: HeadingNode[] | undefined,
  nodeId: string
): HeadingNode | null {
  if (!children) return null
  for (const child of children) {
    if (child.id === nodeId) {
      return child
    }
    const found = findNodeByIdInChildren(child.children, nodeId)
    if (found) {
      return found
    }
  }
  return null
}

/**
 * Build nested sidebar tree recursively
 */
function buildSidebarTree(
  nodes: HeadingNode[],
  parentList: HTMLUListElement,
  level: number,
  state: NavigationState,
  onHeadingClick: (id: string) => void,
  onToggleExpand: (id: string) => void
): void {
  for (const node of nodes) {
    const li = document.createElement('li')
    li.className = 'sidebar-item'
    li.setAttribute('data-level', level.toString())

    const hasChildren = node.children && node.children.length > 0
    li.setAttribute('data-has-children', hasChildren ? 'true' : 'false')

    const label = document.createElement('div')
    label.className = 'sidebar-label'

    // Toggle button for expandable items
    if (hasChildren) {
      const toggle = document.createElement('button')
      toggle.className = 'sidebar-toggle'
      if (state.expandedNodeIds.includes(node.id)) {
        toggle.classList.add('expanded')
      }
      toggle.setAttribute('aria-expanded', state.expandedNodeIds.includes(node.id) ? 'true' : 'false')
      toggle.addEventListener('click', (e) => {
        e.stopPropagation()
        onToggleExpand(node.id)
      })
      label.appendChild(toggle)
    } else {
      const spacer = document.createElement('span')
      spacer.className = 'sidebar-toggle'
      label.appendChild(spacer)
    }

    // Label text
    const text = document.createElement('span')
    text.className = 'sidebar-label-text'
    text.textContent = node.title
    label.appendChild(text)

    label.addEventListener('click', () => {
      onHeadingClick(node.id)
    })

    li.appendChild(label)

    // Children list (initially hidden if not expanded)
    if (hasChildren) {
      const childrenUl = document.createElement('ul')
      childrenUl.className = 'sidebar-children'
      if (!state.expandedNodeIds.includes(node.id)) {
        childrenUl.classList.add('collapsed')
      }
      buildSidebarTree(
        node.children,
        childrenUl,
        level + 1,
        state,
        onHeadingClick,
        onToggleExpand
      )
      li.appendChild(childrenUl)
    }

    parentList.appendChild(li)
  }
}
