/**
 * Markdown parser using remark with GFM support
 * Builds heading tree from markdown and provides tree diffing
 */

import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import {
  HeadingNode,
  RootNode,
  AstNode,
  HeadingAstNode,
  TreeChanges,
  InlineNode,
  DocumentRoot
} from '../utils/types'

/**
 * Simple hash function for content
 * Used to detect when node content has changed
 */
export function hashContent(text: string): string {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i)
    hash = (hash << 5) - hash + char
  }
  return Math.abs(hash).toString(16)
}

/**
 * Compute content hash for a node
 * Includes node title, content, and hashes of all children
 */
export function computeNodeHash(node: HeadingNode): string {
  let hashInput = node.title
  if (node.content) {
    hashInput += node.content
  }
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      hashInput += computeNodeHash(child)
    }
  }
  return hashContent(hashInput)
}

/**
 * Generate a stable ID for a node based on its position in the tree
 * H2 nodes: "h2-0", "h2-1", etc.
 * H3+ nodes: "h2-0-h3-0", "h2-0-h3-0-h4-1", etc.
 */
export function generateNodeId(...indices: number[]): string {
  if (indices.length === 0) return ''

  let id = `h2-${indices[0]}`
  for (let i = 1; i < indices.length; i++) {
    const level = 2 + i
    id += `-h${level}-${indices[i]}`
  }
  return id
}

/**
 * Generate node ID from an array of indices
 */
function generateNodeIdFromArray(indices: number[]): string {
  return generateNodeId(...indices)
}

/**
 * Extract plain text from remark AST inline nodes
 */
function extractPlainText(nodes: InlineNode[]): string {
  let text = ''
  for (const node of nodes) {
    if (node.type === 'text') {
      text += node.value || ''
    } else if (node.type === 'code' || node.type === 'inlineCode') {
      text += node.value || ''
    } else if (
      node.type === 'emphasis' ||
      node.type === 'strong' ||
      node.type === 'delete'
    ) {
      if (node.children) {
        text += extractPlainText(node.children)
      }
    } else if (node.type === 'link') {
      if (node.children) {
        text += extractPlainText(node.children)
      }
    } else if (node.type === 'image') {
      text += node.alt || node.url || ''
    } else if (node.type === 'html') {
      // Skip HTML nodes for plain text
    } else if (node.children) {
      text += extractPlainText(node.children)
    }
  }
  return text
}

/**
 * Serialize AST node to HTML-like format for safe rendering in webview
 */
function astToHtml(node: AstNode, depth: number = 0): string {
  if (depth > 10) return '' // Prevent infinite recursion

  switch (node.type) {
    case 'heading': {
      const headingNode = node as HeadingAstNode
      const h = Math.min(6, Math.max(1, headingNode.depth))
      const text = extractPlainText(headingNode.children)
      return `<h${h}>${escapeHtml(text)}</h${h}>`
    }

    case 'paragraph': {
      const children = (node as any).children || []
      const content = children.map((c: InlineNode) => inlineToHtml(c)).join('')
      return `<p>${content}</p>`
    }

    case 'code': {
      const codeNode = node as any
      const lang = codeNode.lang ? ` class="language-${escapeHtml(codeNode.lang)}"` : ''
      const code = escapeHtml(codeNode.value || '')
      return `<pre><code${lang}>${code}</code></pre>`
    }

    case 'list': {
      const listNode = node as any
      const tag = listNode.ordered ? 'ol' : 'ul'
      // Check if this is actually a task list (remark-gfm marks it)
      const isTaskList = listNode.children?.some((item: any) => item.checked !== undefined && item.checked !== null)
      const children = (listNode.children || [])
        .map((item: any) => {
          // Only show checkbox if this is a task list and item has checked property
          const checked =
            isTaskList && item.checked !== undefined && item.checked !== null
              ? `[${item.checked ? 'x' : ' '}] `
              : ''
          const itemContent = (item.children || [])
            .map((c: AstNode) => astToHtml(c, depth + 1))
            .join('')
          return `<li>${checked}${itemContent}</li>`
        })
        .join('')
      return `<${tag}>${children}</${tag}>`
    }

    case 'table': {
      const tableNode = node as any
      const rows = (tableNode.children || [])
        .map((row: any) => {
          const cells = (row.children || [])
            .map((cell: any) => {
              const content = (cell.children || [])
                .map((c: InlineNode) => inlineToHtml(c))
                .join('')
              return `<td>${content}</td>`
            })
            .join('')
          return `<tr>${cells}</tr>`
        })
        .join('')
      return `<table>${rows}</table>`
    }

    case 'blockquote': {
      const children = ((node as any).children || [])
        .map((c: AstNode) => astToHtml(c, depth + 1))
        .join('')

      // Detect alert syntax: [!TYPE] at the start
      const alertMatch = children.match(/^<p>\s*\[\!(\w+)\]\s*(.+)<\/p>/)
      if (alertMatch) {
        const alertType = alertMatch[1].toLowerCase()
        const content = alertMatch[2]
        return `<blockquote class="alert alert-${alertType}"><p>${content}</p></blockquote>`
      }

      return `<blockquote>${children}</blockquote>`
    }

    case 'html': {
      const htmlNode = node as any
      return escapeHtml(htmlNode.value || '')
    }

    default:
      if ((node as any).children) {
        return ((node as any).children as AstNode[])
          .map((c: AstNode) => astToHtml(c, depth + 1))
          .join('')
      }
      return ''
  }
}

/**
 * Convert inline AST nodes to HTML
 */
function inlineToHtml(node: InlineNode): string {
  switch (node.type) {
    case 'text':
      return escapeHtml(node.value || '')

    case 'code':
    case 'inlineCode':
      return `<code>${escapeHtml(node.value || '')}</code>`

    case 'emphasis':
      if (node.children) {
        const content = node.children.map(inlineToHtml).join('')
        return `<em>${content}</em>`
      }
      return ''

    case 'strong':
      if (node.children) {
        const content = node.children.map(inlineToHtml).join('')
        return `<strong>${content}</strong>`
      }
      return ''

    case 'delete':
      if (node.children) {
        const content = node.children.map(inlineToHtml).join('')
        return `<del>${content}</del>`
      }
      return ''

    case 'link':
      if (node.children) {
        const content = node.children.map(inlineToHtml).join('')
        const url = escapeHtml(node.url || '')
        const title = node.title ? ` title="${escapeHtml(node.title)}"` : ''
        return `<a href="${url}"${title}>${content}</a>`
      }
      return ''

    case 'image':
      return `<img src="${escapeHtml(node.url || '')}" alt="${escapeHtml(node.alt || '')}" />`

    case 'html':
      return escapeHtml(node.value || '')

    default:
      if (node.children) {
        return node.children.map(inlineToHtml).join('')
      }
      return ''
  }
}

/**
 * Escape HTML special characters
 */
export function escapeHtml(text: string): string {
  const map: { [key: string]: string } = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }
  return text.replace(/[&<>"']/g, (m) => map[m])
}

/**
 * Extract H1 and content before first H2 as document root
 * Returns a DocumentRoot with H1 title and preceding content
 */
export function extractDocumentRoot(text: string): DocumentRoot {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)

  const ast = processor.parse(text) as RootNode
  let title = ''
  let h1Found = false
  const contentBuffer: AstNode[] = []

  // Collect H1 and content before first H2
  for (const node of ast.children) {
    if (node.type === 'heading') {
      const headingNode = node as HeadingAstNode
      if (headingNode.depth === 1) {
        // Extract H1 title
        title = extractPlainText(headingNode.children)
        h1Found = true
      } else if (headingNode.depth === 2) {
        // Stop at first H2
        break
      } else if (h1Found || contentBuffer.length > 0) {
        // After H1, include H3+ as content
        contentBuffer.push(node)
      }
    } else if (h1Found || contentBuffer.length > 0) {
      // After H1, collect all content
      contentBuffer.push(node)
    } else if (!h1Found) {
      // Before H1, collect content
      contentBuffer.push(node)
    }
  }

  const content = contentBuffer.map((n) => astToHtml(n)).join('')
  const hasContent = content.trim().length > 0 || title.length > 0

  return {
    title,
    content,
    contentHash: hashContent(content + title),
    hasContent
  }
}

/**
 * Build heading tree from markdown text
 * H2 = top-level sections (tabs)
 * H3+ = all nested headings with content, shown in sidebar and main area
 * Uses a single canonical tree structure with children array
 */
export function buildHeadingTree(text: string): HeadingNode[] {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)

  const ast = processor.parse(text) as RootNode
  const h2s: HeadingNode[] = []
  let contentBuffer: AstNode[] = []
  let contentStartLine = 0
  let lastHeading: HeadingNode | null = null

  // Walk through AST nodes
  for (let nodeIndex = 0; nodeIndex < ast.children.length; nodeIndex++) {
    const node = ast.children[nodeIndex]
    const line = (node as any).position?.start?.line || nodeIndex

    if (node.type === 'heading') {
      const headingNode = node as HeadingAstNode
      if (headingNode.depth === 2) {
        // Finalize previous heading with accumulated content
        if (lastHeading && contentBuffer.length > 0) {
          const content = contentBuffer.map((n) => astToHtml(n)).join('')
          if (content.trim()) {
            lastHeading.content = content
            lastHeading.hasContent = true
          }
        }

        // Create new H2
        const title = extractPlainText(headingNode.children)
        const h2Index = h2s.length
        const newH2: HeadingNode = {
          id: generateNodeId(h2Index),
          title,
          level: 2,
          line,
          lineRange: { start: line, end: line },
          content: '',
          contentHash: '',
          children: [],
          hasContent: false
        }

        h2s.push(newH2)
        lastHeading = newH2
        contentBuffer = []
        contentStartLine = line + 1
      } else if (headingNode.depth >= 3 && h2s.length > 0) {
        // Finalize previous heading with accumulated content
        if (lastHeading && contentBuffer.length > 0) {
          const content = contentBuffer.map((n) => astToHtml(n)).join('')
          if (content.trim()) {
            lastHeading.content = content
            lastHeading.hasContent = true
          }
        }

        // H3+ heading: create nested node under current H2
        const title = extractPlainText(headingNode.children)

        // Create new heading and add to tree
        const lastH2 = h2s[h2s.length - 1]
        const newNode: HeadingNode = {
          id: '', // Will be assigned after insertion
          title,
          level: headingNode.depth,
          line,
          lineRange: { start: line, end: line },
          content: '',
          contentHash: '',
          children: [],
          hasContent: false
        }

        // Insert into tree and assign correct ID
        insertHeadingNode(lastH2, newNode, headingNode.depth, h2s.length - 1)
        lastHeading = newNode
        contentStartLine = line + 1
        contentBuffer = []
      } else {
        contentBuffer.push(node)
      }
    } else {
      // Regular content node
      contentBuffer.push(node)
    }
  }

  // Finalize last heading with remaining content
  if (lastHeading && contentBuffer.length > 0) {
    const content = contentBuffer.map((n) => astToHtml(n)).join('')
    if (content.trim()) {
      lastHeading.content = content
      lastHeading.hasContent = true
    }
  }

  // Compute hashes for all nodes
  for (const h2 of h2s) {
    computeNodeHashes(h2)
  }

  return h2s
}

/**
 * Insert a heading node at the correct nesting level
 * Tracks position for ID generation
 */
function insertHeadingNode(
  root: HeadingNode,
  newNode: HeadingNode,
  depth: number,
  h2Index: number
): void {
  // Build up indices for the ID as we traverse
  const indices: number[] = [h2Index]

  // Traverse down to find the correct parent level
  let current = root
  while (current.level < depth - 1) {
    if (current.children.length === 0) {
      // No children, add as first child
      indices.push(0)
      newNode.id = generateNodeIdFromArray(indices)
      current.children.push(newNode)
      return
    }
    // Go to last child
    indices.push(current.children.length - 1)
    current = current.children[current.children.length - 1]
  }

  // Found correct parent level, add as child
  indices.push(current.children.length)
  newNode.id = generateNodeIdFromArray(indices)
  current.children.push(newNode)
}

/**
 * Recursively compute hashes for a node and its children
 */
function computeNodeHashes(node: HeadingNode): void {
  node.contentHash = hashContent(node.content)

  for (const child of node.children) {
    computeNodeHashes(child)
  }
}

/**
 * Find a node by its ID in the entire tree structure
 */
export function findNodeById(
  tree: HeadingNode[],
  nodeId: string
): HeadingNode | null {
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
 * Recursively search for a node by ID in children
 */
function findNodeByIdInChildren(
  children: HeadingNode[],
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
 * Flatten tree into a map of nodeId -> node for easy comparison
 */
function flattenTree(tree: HeadingNode[]): Map<string, HeadingNode> {
  const map = new Map<string, HeadingNode>()

  function traverse(node: HeadingNode): void {
    map.set(node.id, node)
    for (const child of node.children) {
      traverse(child)
    }
  }

  for (const h2 of tree) {
    traverse(h2)
  }

  return map
}

/**
 * Diff two trees to detect changes
 * Returns object with deleted, modified, and unchanged node IDs
 */
export function diffTrees(
  oldTree: HeadingNode[] | null | undefined,
  newTree: HeadingNode[]
): TreeChanges {
  const oldMap = flattenTree(oldTree || [])
  const newMap = flattenTree(newTree || [])

  const changes: TreeChanges = {
    deleted: [],
    modified: [],
    unchanged: [],
    deletedTabIndex: null
  }

  // Find deleted and modified nodes
  for (const [nodeId, oldNode] of oldMap) {
    if (!newMap.has(nodeId)) {
      changes.deleted.push(nodeId)
      // Check if it's an H2 tab that was deleted
      if (oldNode.level === 2) {
        // Try to find the index
        const h2Nodes = Array.from(oldMap.values()).filter((n) => n.level === 2)
        const deletedIndex = h2Nodes.findIndex((n) => n.id === nodeId)
        if (deletedIndex >= 0) {
          changes.deletedTabIndex = deletedIndex
        }
      }
    } else {
      const newNode = newMap.get(nodeId)!
      if (
        oldNode.contentHash !== newNode.contentHash ||
        oldNode.title !== newNode.title
      ) {
        changes.modified.push(nodeId)
      } else {
        changes.unchanged.push(nodeId)
      }
    }
  }

  return changes
}
