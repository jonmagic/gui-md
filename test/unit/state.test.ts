import { describe, test, expect } from 'bun:test'
import {
  createEmptyState,
  serializeState,
  deserializeState,
  pruneState,
  toggleNodeExpansion,
  setActiveHeading,
  setActiveH2
} from '../../src/utils/constants.js'
import { NavigationState, TreeChanges } from '../../src/utils/types.js'

describe('State - createEmptyState', () => {
  test('should create state with default values', () => {
    const state = createEmptyState()
    expect(state.activeH2).toBe(-1)
    expect(state.activeHeadingId).toBeNull()
    expect(state.expandedNodeIds).toEqual([])
  })
})

describe('State - serializeState/deserializeState', () => {
  test('should serialize and deserialize state', () => {
    const original: NavigationState = {
      activeH2: 1,
      activeHeadingId: 'h2-1-h3-0',
      expandedNodeIds: ['h2-0', 'h2-1']
    }
    const serialized = serializeState(original)
    const deserialized = deserializeState(serialized)

    expect(deserialized.activeH2).toBe(1)
    expect(deserialized.activeHeadingId).toBe('h2-1-h3-0')
    expect(deserialized.expandedNodeIds).toEqual(['h2-0', 'h2-1'])
  })

  test('should handle invalid JSON gracefully', () => {
    const state = deserializeState('invalid json')
    expect(state.activeH2).toBe(-1)
    expect(state.activeHeadingId).toBeNull()
    expect(state.expandedNodeIds).toEqual([])
  })
})

describe('State - pruneState', () => {
  test('should remove expanded state for deleted nodes', () => {
    const state: NavigationState = {
      activeH2: 0,
      activeHeadingId: 'h2-0-h3-0',
      expandedNodeIds: ['h2-0-h3-0', 'h2-0-h3-1']
    }

    const changes: TreeChanges = {
      deleted: ['h2-0-h3-0'],
      modified: [],
      unchanged: [],
      deletedTabIndex: null
    }

    pruneState(changes, state)

    expect(state.expandedNodeIds).not.toContain('h2-0-h3-0')
    expect(state.expandedNodeIds).toContain('h2-0-h3-1')
  })

  test('should reset active heading if deleted', () => {
    const state: NavigationState = {
      activeH2: 0,
      activeHeadingId: 'h2-0-h3-0',
      expandedNodeIds: []
    }

    const changes: TreeChanges = {
      deleted: ['h2-0-h3-0'],
      modified: [],
      unchanged: [],
      deletedTabIndex: null
    }

    pruneState(changes, state)

    expect(state.activeHeadingId).toBeNull()
  })

  test('should reset tab index if H2 was deleted', () => {
    const state: NavigationState = {
      activeH2: 1,
      activeHeadingId: 'h2-1-h3-0',
      expandedNodeIds: []
    }

    const changes: TreeChanges = {
      deleted: ['h2-1'],
      modified: [],
      unchanged: [],
      deletedTabIndex: 1
    }

    pruneState(changes, state)

    expect(state.activeH2).toBe(0)
  })
})

describe('State - toggleNodeExpansion', () => {
  test('should add node to expanded list', () => {
    const state = createEmptyState()
    toggleNodeExpansion(state, 'h2-0')
    expect(state.expandedNodeIds).toContain('h2-0')
  })

  test('should remove node from expanded list', () => {
    const state = createEmptyState()
    state.expandedNodeIds = ['h2-0']
    toggleNodeExpansion(state, 'h2-0')
    expect(state.expandedNodeIds).not.toContain('h2-0')
  })

  test('should toggle correctly on multiple calls', () => {
    const state = createEmptyState()
    const nodeId = 'h2-0'

    toggleNodeExpansion(state, nodeId)
    expect(state.expandedNodeIds).toContain(nodeId)

    toggleNodeExpansion(state, nodeId)
    expect(state.expandedNodeIds).not.toContain(nodeId)

    toggleNodeExpansion(state, nodeId)
    expect(state.expandedNodeIds).toContain(nodeId)
  })
})

describe('State - setActiveHeading', () => {
  test('should set active heading ID', () => {
    const state = createEmptyState()
    setActiveHeading(state, 'h2-0-h3-1')
    expect(state.activeHeadingId).toBe('h2-0-h3-1')
  })

  test('should clear active heading when set to null', () => {
    const state = createEmptyState()
    state.activeHeadingId = 'h2-0-h3-0'
    setActiveHeading(state, null)
    expect(state.activeHeadingId).toBeNull()
  })
})

describe('State - setActiveH2', () => {
  test('should set active H2 index', () => {
    const state = createEmptyState()
    setActiveH2(state, 2)
    expect(state.activeH2).toBe(2)
  })

  test('should allow -1 for Home tab', () => {
    const state = createEmptyState()
    state.activeH2 = 0
    setActiveH2(state, -1)
    expect(state.activeH2).toBe(-1)
  })

  test('should clamp to zero for values less than -1', () => {
    const state = createEmptyState()
    setActiveH2(state, -2)
    expect(state.activeH2).toBe(0)
  })
})
