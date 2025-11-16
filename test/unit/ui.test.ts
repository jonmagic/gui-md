import { describe, test, expect } from 'bun:test'
import {
  extractAllLinks,
  getDisplayableChildren,
  getAllChildren,
  sanitizeHtml
} from '../../src/webview/ui.js'
import { HeadingNode } from '../../src/utils/types.js'

// Helper to create test nodes
function createNode(
  id: string,
  title: string,
  level: number = 3,
  content: string = ''
): HeadingNode {
  return {
    id,
    title,
    level,
    line: 0,
    lineRange: { start: 0, end: 0 },
    content,
    contentHash: '',
    children: [],
    hasContent: content.length > 0
  }
}

describe('UI - extractAllLinks', () => {
  test('should extract markdown links', () => {
    const node = createNode('h2-0', 'Test', 2, '[link](https://example.com)')
    const links = extractAllLinks(node)
    expect(links).toContain('https://example.com')
  })

  test('should extract multiple links', () => {
    const node = createNode(
      'h2-0',
      'Test',
      2,
      '[link1](https://example.com) and [link2](https://github.com)'
    )
    const links = extractAllLinks(node)
    expect(links).toContain('https://example.com')
    expect(links).toContain('https://github.com')
  })

  test('should extract HTML links', () => {
    const node = createNode(
      'h2-0',
      'Test',
      2,
      '<a href="https://example.com">link</a>'
    )
    const links = extractAllLinks(node)
    expect(links.some((l: string) => l.includes('example.com'))).toBe(true)
  })

  test('should extract links from children', () => {
    const parent = createNode('h2-0', 'Parent', 2, '')
    const child = createNode('h2-0-h3-0', 'Child', 3, '[link](https://child.com)')
    parent.children.push(child)

    const links = extractAllLinks(parent)
    expect(links).toContain('https://child.com')
  })

  test('should return unique links only', () => {
    const node = createNode(
      'h2-0',
      'Test',
      2,
      '[link](https://example.com) and [same](https://example.com)'
    )
    const links = extractAllLinks(node)
    const exampleLinks = links.filter((l: string) => l.includes('example.com'))
    expect(exampleLinks).toHaveLength(1)
  })

  test('should return empty array for node with no links', () => {
    const node = createNode('h2-0', 'Test', 2, 'Plain text content')
    const links = extractAllLinks(node)
    expect(links).toHaveLength(0)
  })
})

describe('UI - getDisplayableChildren', () => {
  test('should return all children for H2 parent', () => {
    const parent = createNode('h2-0', 'Parent', 2, '')
    parent.children = [
      createNode('h2-0-h3-0', 'Child1', 3),
      createNode('h2-0-h3-1', 'Child2', 3)
    ]

    const displayable = getDisplayableChildren(parent)
    expect(displayable).toHaveLength(2)
  })

  test('should return empty array for node with no children', () => {
    const node = createNode('h2-0', 'Test', 2)
    const displayable = getDisplayableChildren(node)
    expect(displayable).toHaveLength(0)
  })

  test('should filter H4+ children without deep content for H3 parent', () => {
    const parent = createNode('h2-0-h3-0', 'Parent', 3, '')
    parent.children = [
      createNode('h2-0-h3-0-h4-0', 'Child1', 4, ''),
      createNode('h2-0-h3-0-h4-1', 'Child2', 4, 'has content')
    ]

    const displayable = getDisplayableChildren(parent)
    expect(displayable).toHaveLength(1)
    expect(displayable[0].title).toBe('Child2')
  })
})

describe('UI - getAllChildren', () => {
  test('should return all direct children', () => {
    const parent = createNode('h2-0', 'Parent', 2, '')
    parent.children = [
      createNode('h2-0-h3-0', 'Child1', 3),
      createNode('h2-0-h3-1', 'Child2', 3)
    ]

    const all = getAllChildren(parent)
    expect(all).toHaveLength(2)
  })

  test('should return empty array if no children', () => {
    const node = createNode('h2-0', 'Test', 2)
    const all = getAllChildren(node)
    expect(all).toHaveLength(0)
  })
})

describe('UI - sanitizeHtml', () => {
  test('should return input as-is for safe content', () => {
    const html = '<p>Safe content</p>'
    const sanitized = sanitizeHtml(html)
    expect(sanitized).toBe(html)
  })

  test('should handle empty string', () => {
    const sanitized = sanitizeHtml('')
    expect(sanitized).toBe('')
  })
})
