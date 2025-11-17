/**
 * State management utilities
 * Handles navigation state persistence and manipulation
 */

import { NavigationState, TreeChanges } from './types.js'

/**
 * Create a new empty navigation state
 * Defaults to Home tab (-1) which is shown if document has H1 content
 */
export function createEmptyState(): NavigationState {
  return {
    activeH2: -1,
    activeHeadingId: null,
    expandedNodeIds: []
  }
}

/**
 * Serialize navigation state to JSON for storage
 */
export function serializeState(state: NavigationState): string {
  return JSON.stringify({
    activeH2: state.activeH2,
    activeHeadingId: state.activeHeadingId,
    expandedNodeIds: state.expandedNodeIds
  })
}

/**
 * Deserialize navigation state from JSON
 */
export function deserializeState(json: string): NavigationState {
  try {
    const parsed = JSON.parse(json)
    return {
      activeH2: typeof parsed.activeH2 === 'number' ? parsed.activeH2 : 0,
      activeHeadingId:
        typeof parsed.activeHeadingId === 'string' ? parsed.activeHeadingId : null,
      expandedNodeIds: Array.isArray(parsed.expandedNodeIds)
        ? parsed.expandedNodeIds
        : []
    }
  } catch (error) {
    return createEmptyState()
  }
}

/**
 * Prune state based on detected tree changes
 * Removes state for deleted nodes and resets if active node was deleted
 */
export function pruneState(changes: TreeChanges, state: NavigationState): void {
  if (!changes || !state) return

  // Remove expanded state for deleted nodes
  state.expandedNodeIds = state.expandedNodeIds.filter(
    id => !changes.deleted.includes(id)
  )

  // Clear selection if active heading was deleted or modified
  if (state.activeHeadingId) {
    if (
      changes.deleted.includes(state.activeHeadingId) ||
      changes.modified.includes(state.activeHeadingId)
    ) {
      state.activeHeadingId = null
    }
  }

  // Reset tab if the current active H2 was deleted (only if not on Home tab)
  if (changes.deletedTabIndex !== null && state.activeH2 > -1) {
    if (state.activeH2 >= changes.deletedTabIndex) {
      state.activeH2 = Math.max(0, state.activeH2 - 1)
    }
  }
}

/**
 * Toggle expansion state of a node
 */
export function toggleNodeExpansion(
  state: NavigationState,
  nodeId: string
): void {
  const index = state.expandedNodeIds.indexOf(nodeId)
  if (index >= 0) {
    state.expandedNodeIds.splice(index, 1)
  } else {
    state.expandedNodeIds.push(nodeId)
  }
}

/**
 * Set active heading
 */
export function setActiveHeading(
  state: NavigationState,
  headingId: string | null
): void {
  state.activeHeadingId = headingId
}

/**
 * Set active H2 tab (or -1 for Home tab)
 */
export function setActiveH2(state: NavigationState, h2Index: number): void {
  // Allow -1 for Home tab, otherwise clamp to 0+
  state.activeH2 = h2Index < -1 ? 0 : h2Index
}
