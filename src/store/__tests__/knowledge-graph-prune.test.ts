import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../idb-storage', () => {
  const store = new Map<string, string>();
  return {
    idbStorage: {
      getItem: vi.fn(async (name: string) => store.get(name) ?? null),
      setItem: vi.fn(async (name: string, value: string) => { store.set(name, value); }),
      removeItem: vi.fn(async (name: string) => { store.delete(name); }),
    },
  };
});

const { useKnowledgeGraphStore, pruneGraph } = await import('../useKnowledgeGraphStore');
import type { Entity, Relationship, Mention } from '../../types/knowledge';

const DAY = 86400000;
const now = Date.now();

function entity(id: string, overrides: Partial<Entity> = {}): Entity {
  return {
    id, name: id, type: 'concept', aliases: [], description: '',
    firstMentioned: now - 90 * DAY, lastMentioned: now - 60 * DAY,
    mentionCount: 1, confidence: 0.3, metadata: {}, ...overrides,
  };
}

describe('knowledge graph eviction at the entity limit (issue #11)', () => {
  beforeEach(() => {
    useKnowledgeGraphStore.setState({ entities: [], relationships: [], mentions: [] });
  });

  it('evicts a stale, unconnected singleton instead of a well-connected, often-mentioned entity', () => {
    const stale = entity('stale-singleton');
    const valued = entity('valued', { mentionCount: 12, confidence: 0.9, lastMentioned: now - 2 * DAY });
    const fresh = entity('brand-new', { lastMentioned: now, confidence: 0.5 });
    const fillerA = entity('filler-a');
    const relationship: Relationship = {
      id: 'r1', sourceId: 'valued', targetId: 'filler-a', type: 'related_to', strength: 0.8,
      context: '', firstObserved: now - 10 * DAY, lastObserved: now - DAY, observationCount: 2,
    };
    const mention: Mention = {
      id: 'm1', entityId: 'stale-singleton', messageId: 'msg-1',
      timestamp: now - 60 * DAY, context: 'stale singleton',
    };

    const pruned = pruneGraph([fillerA, valued, stale, fresh], [relationship], [mention], 3);
    expect(pruned.entities.map(e => e.id).sort()).toEqual(['brand-new', 'filler-a', 'valued']);
    expect(pruned.relationships.every(r => r.sourceId !== 'stale-singleton' && r.targetId !== 'stale-singleton')).toBe(true);
    expect(pruned.mentions).toEqual([]);
  });

  it('ranks recent, connected, frequently mentioned entities above stale singletons in search', () => {
    const stale = entity('orphan', { description: 'meeting notes about launch' });
    const valued = entity('launch', {
      description: 'launch plan', mentionCount: 9, confidence: 0.9, lastMentioned: now - DAY,
    });
    useKnowledgeGraphStore.setState({ entities: [stale, valued], relationships: [], mentions: [] });
    expect(useKnowledgeGraphStore.getState().searchEntities('launch')[0].id).toBe('launch');
  });
});
