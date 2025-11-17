/**
 * Core type definitions for the GUI Markdown Extension
 */

/**
 * Root document content (H1 and content before first H2)
 * Represents the document header/introduction
 */
export interface DocumentRoot {
  title: string // H1 title (or empty if no H1)
  content: string // Serialized HTML content (H1 + content before first H2)
  contentHash: string // Hash for change detection
  hasContent: boolean
}

/**
 * Represents a heading node in the markdown hierarchy
 * H2 = top-level tabs, H3+ = nested structure
 */
export interface HeadingNode {
  id: string // e.g., "h2-0" or "h2-0-h3-0-h4-1"
  title: string // Plain text heading title
  level: number // 2-6 for H2-H6
  line: number // Line number in original markdown
  lineRange: {
    start: number
    end: number
  }
  content: string // Serialized HTML content between this heading and next sibling
  contentHash: string // Hash of content for change detection
  children: HeadingNode[]
  hasContent: boolean // Whether this node has any content text
}

/**
 * Navigation state per file
 * Tracks which tab/heading is active and which nodes are expanded
 */
export interface NavigationState {
  activeH2: number // Index of active H2 tab (0-based), -1 = Home tab
  activeHeadingId: string | null // ID of currently selected heading
  expandedNodeIds: string[] // IDs of expanded tree nodes (for sidebar)
}

/**
 * Message sent from webview to extension
 */
export interface WebviewMessage {
  type: 'openLink' | 'saveState'
  url?: string
  state?: NavigationState
}

/**
 * Changes detected between two tree versions
 */
export interface TreeChanges {
  deleted: string[] // Node IDs removed
  modified: string[] // Node IDs with changed content
  unchanged: string[] // Node IDs that didn't change
  deletedTabIndex: number | null // H2 tab index that was deleted (if any)
}

/**
 * Remark AST node types (from unified/remark-parse)
 */
export interface RootNode {
  type: 'root'
  children: AstNode[]
}

export type AstNode =
  | HeadingAstNode
  | ParagraphNode
  | CodeBlockNode
  | ListNode
  | TableNode
  | OtherNode

export interface HeadingAstNode {
  type: 'heading'
  depth: number // 1-6
  children: InlineNode[]
}

export interface ParagraphNode {
  type: 'paragraph'
  children: InlineNode[]
}

export interface CodeBlockNode {
  type: 'code'
  lang?: string
  meta?: string
  value: string
}

export interface ListNode {
  type: 'list'
  ordered: boolean
  start?: number
  children: ListItemNode[]
}

export interface ListItemNode {
  type: 'listItem'
  checked?: boolean
  children: AstNode[]
}

export interface TableNode {
  type: 'table'
  align?: ('left' | 'center' | 'right')[]
  children: TableRowNode[]
}

export interface TableRowNode {
  type: 'tableRow'
  children: TableCellNode[]
}

export interface TableCellNode {
  type: 'tableCell'
  children: InlineNode[]
}

export interface OtherNode {
  type: string
  children?: AstNode[]
  value?: string
  [key: string]: any
}

export interface InlineNode {
  type:
    | 'text'
    | 'emphasis'
    | 'strong'
    | 'code'
    | 'link'
    | 'image'
    | 'delete'
    | 'inlineCode'
    | 'html'
    | string
  value?: string
  url?: string
  title?: string
  alt?: string
  children?: InlineNode[]
  [key: string]: any
}
