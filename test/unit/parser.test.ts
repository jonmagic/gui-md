import { describe, test, expect } from 'bun:test'
import {
  buildHeadingTree,
  hashContent,
  generateNodeId,
  findNodeById,
  diffTrees,
  escapeHtml,
  extractDocumentRoot
} from '../../src/webview/parser.js'

describe('Parser - hashContent', () => {
  test('should return consistent hash for same input', () => {
    const text = 'hello world'
    const hash1 = hashContent(text)
    const hash2 = hashContent(text)
    expect(hash1).toBe(hash2)
  })

  test('should return different hash for different input', () => {
    const hash1 = hashContent('hello')
    const hash2 = hashContent('world')
    expect(hash1).not.toBe(hash2)
  })
})

describe('Parser - generateNodeId', () => {
  test('should generate H2 node ID', () => {
    const id = generateNodeId(0)
    expect(id).toBe('h2-0')
  })

  test('should generate H3 node ID', () => {
    const id = generateNodeId(0, 0)
    expect(id).toBe('h2-0-h3-0')
  })

  test('should generate deep nested node ID', () => {
    const id = generateNodeId(1, 2, 3)
    expect(id).toBe('h2-1-h3-2-h4-3')
  })
})

describe('Parser - buildHeadingTree', () => {
  test('should parse single H2 with no content', () => {
    const markdown = '## Section'
    const tree = buildHeadingTree(markdown)
    expect(tree).toHaveLength(1)
    expect(tree[0].title).toBe('Section')
    expect(tree[0].level).toBe(2)
  })

  test('should parse multiple H2 sections', () => {
    const markdown = '## First\n## Second\n## Third'
    const tree = buildHeadingTree(markdown)
    expect(tree).toHaveLength(3)
    expect(tree[0].title).toBe('First')
    expect(tree[1].title).toBe('Second')
    expect(tree[2].title).toBe('Third')
  })

  test('should parse H3 under H2', () => {
    const markdown = '## Section\n### Subsection'
    const tree = buildHeadingTree(markdown)
    expect(tree).toHaveLength(1)
    expect(tree[0].children).toHaveLength(1)
    expect(tree[0].children[0].title).toBe('Subsection')
    expect(tree[0].children[0].level).toBe(3)
  })

  test('should parse content between headings', () => {
    const markdown = '## Section\nSome content here'
    const tree = buildHeadingTree(markdown)
    expect(tree[0].hasContent).toBe(true)
    expect(tree[0].content).toContain('Some content')
  })

  test('should extract plain text from heading with formatting', () => {
    const markdown = '## **Bold** and _italic_ heading'
    const tree = buildHeadingTree(markdown)
    expect(tree[0].title).toContain('Bold')
    expect(tree[0].title).toContain('italic')
  })

  test('should generate stable node IDs', () => {
    const markdown = '## Section\n### Sub1\n### Sub2'
    const tree = buildHeadingTree(markdown)
    expect(tree[0].id).toBe('h2-0')
    expect(tree[0].children[0].id).toBe('h2-0-h3-0')
    expect(tree[0].children[1].id).toBe('h2-0-h3-1')
  })

  test('should compute content hashes', () => {
    const markdown = '## Section\nContent'
    const tree = buildHeadingTree(markdown)
    expect(tree[0].contentHash).toBeDefined()
    expect(typeof tree[0].contentHash).toBe('string')
  })
})

describe('Parser - findNodeById', () => {
  test('should find H2 node by ID', () => {
    const markdown = '## Section'
    const tree = buildHeadingTree(markdown)
    const node = findNodeById(tree, 'h2-0')
    expect(node).toBeDefined()
    expect(node?.title).toBe('Section')
  })

  test('should find H3 node by ID', () => {
    const markdown = '## Section\n### Subsection'
    const tree = buildHeadingTree(markdown)
    const node = findNodeById(tree, 'h2-0-h3-0')
    expect(node).toBeDefined()
    expect(node?.title).toBe('Subsection')
  })

  test('should return null for non-existent node', () => {
    const markdown = '## Section'
    const tree = buildHeadingTree(markdown)
    const node = findNodeById(tree, 'h2-999')
    expect(node).toBeNull()
  })
})

describe('Parser - diffTrees', () => {
  test('should detect added nodes', () => {
    const oldMarkdown = '## First'
    const newMarkdown = '## First\n## Second'
    const oldTree = buildHeadingTree(oldMarkdown)
    const newTree = buildHeadingTree(newMarkdown)
    const changes = diffTrees(oldTree, newTree)
    expect(changes.deleted).toHaveLength(0)
  })

  test('should detect deleted nodes', () => {
    const oldMarkdown = '## First\n## Second'
    const newMarkdown = '## First'
    const oldTree = buildHeadingTree(oldMarkdown)
    const newTree = buildHeadingTree(newMarkdown)
    const changes = diffTrees(oldTree, newTree)
    expect(changes.deleted).toHaveLength(1)
    expect(changes.deletedTabIndex).toBe(1)
  })

  test('should detect modified content', () => {
    const oldMarkdown = '## Section\nOld content'
    const newMarkdown = '## Section\nNew content'
    const oldTree = buildHeadingTree(oldMarkdown)
    const newTree = buildHeadingTree(newMarkdown)
    const changes = diffTrees(oldTree, newTree)
    expect(changes.modified.length).toBeGreaterThan(0)
  })
})

describe('Parser - escapeHtml', () => {
  test('should escape special characters', () => {
    const html = '<div class="test" data-attr="value">Content & more</div>'
    const escaped = escapeHtml(html)
    expect(escaped).toContain('&lt;')
    expect(escaped).toContain('&gt;')
    expect(escaped).toContain('&amp;')
    expect(escaped).toContain('&quot;')
  })

  test('should preserve normal text', () => {
    const text = 'Normal text'
    const escaped = escapeHtml(text)
    expect(escaped).toBe('Normal text')
  })
})

describe('Parser - blockquote alerts', () => {
  test('should render [!WARNING] blockquote with alert class', () => {
    const markdown = `## Section

> [!WARNING]
> This is a warning message`
    const tree = buildHeadingTree(markdown)
    expect(tree[0].content).toContain('class="alert alert-warning"')
  })

  test('should render [!NOTE] blockquote with alert class', () => {
    const markdown = `## Section

> [!NOTE]
> This is a note`
    const tree = buildHeadingTree(markdown)
    expect(tree[0].content).toContain('class="alert alert-note"')
  })

  test('should render [!IMPORTANT] blockquote with alert class', () => {
    const markdown = `## Section

> [!IMPORTANT]
> This is important`
    const tree = buildHeadingTree(markdown)
    expect(tree[0].content).toContain('class="alert alert-important"')
  })

  test('should render [!CAUTION] blockquote with alert class', () => {
    const markdown = `## Section

> [!CAUTION]
> Be careful`
    const tree = buildHeadingTree(markdown)
    expect(tree[0].content).toContain('class="alert alert-caution"')
  })

  test('should render [!TIP] blockquote with alert class', () => {
    const markdown = `## Section

> [!TIP]
> Here is a helpful tip`
    const tree = buildHeadingTree(markdown)
    expect(tree[0].content).toContain('class="alert alert-tip"')
  })

  test('should render regular blockquotes without alert class', () => {
    const markdown = `## Section

> This is a regular blockquote`
    const tree = buildHeadingTree(markdown)
    expect(tree[0].content).toContain('<blockquote>')
    expect(tree[0].content).not.toContain('class="alert')
  })
})

describe('Parser - extractDocumentRoot', () => {
  test('should extract H1 title and content', () => {
    const markdown = `# Welcome to My Document

This is introductory content.

## Section`
    const root = extractDocumentRoot(markdown)
    expect(root.title).toBe('Welcome to My Document')
    expect(root.hasContent).toBe(true)
    expect(root.content).toContain('introductory content')
  })

  test('should handle document with no H1', () => {
    const markdown = `## Section

Content here`
    const root = extractDocumentRoot(markdown)
    expect(root.title).toBe('')
    expect(root.hasContent).toBe(false)
  })

  test('should extract H1 even with no preceding content', () => {
    const markdown = `# Just a Title

## Section`
    const root = extractDocumentRoot(markdown)
    expect(root.title).toBe('Just a Title')
    expect(root.hasContent).toBe(true)
  })

  test('should include content before first H2', () => {
    const markdown = `# Introduction

Paragraph 1

Paragraph 2

## Main Section`
    const root = extractDocumentRoot(markdown)
    expect(root.title).toBe('Introduction')
    expect(root.content).toContain('Paragraph 1')
    expect(root.content).toContain('Paragraph 2')
  })

  test('should not include H2 and beyond', () => {
    const markdown = `# Home

Home content

## Section One

Section content here`
    const root = extractDocumentRoot(markdown)
    expect(root.content).toContain('Home content')
    expect(root.content).not.toContain('Section content')
  })

  test('should compute content hash', () => {
    const markdown = `# Test

Content`
    const root = extractDocumentRoot(markdown)
    expect(root.contentHash).toBeDefined()
    expect(root.contentHash.length > 0).toBe(true)
  })
})
