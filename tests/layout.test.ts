import { describe, it, expect } from 'vitest';
import { computeLayout, computeBoundingBox, layoutOptionsFromView } from '../src/layout.js';
import type { ResolvedElement, ResolvedRelationship } from '../src/types.js';

function makeElements(...ids: string[]): Map<string, ResolvedElement> {
  const map = new Map<string, ResolvedElement>();
  for (const id of ids) {
    map.set(id, { id, name: `Element ${id}`, tags: ['Element'] });
  }
  return map;
}

function makeRel(id: string, src: string, dest: string): ResolvedRelationship {
  return { id, sourceId: src, destinationId: dest, tags: ['Relationship'] };
}

describe('computeLayout', () => {
  it('positions elements with no relationships in rank 0', () => {
    const elements = makeElements('a', 'b', 'c');
    const rels = new Map<string, ResolvedRelationship>();

    const layout = computeLayout(['a', 'b', 'c'], elements, rels);

    expect(layout.size).toBe(3);
    // All in rank 0, different columns
    const ys = new Set([...layout.values()].map((b) => b.y));
    expect(ys.size).toBe(1); // same rank = same y
  });

  it('assigns downstream elements to higher ranks', () => {
    const elements = makeElements('a', 'b', 'c');
    const rels = new Map<string, ResolvedRelationship>();
    rels.set('r1', makeRel('r1', 'a', 'b'));
    rels.set('r2', makeRel('r2', 'b', 'c'));

    const layout = computeLayout(['a', 'b', 'c'], elements, rels);

    expect(layout.get('a')!.y).toBeLessThan(layout.get('b')!.y);
    expect(layout.get('b')!.y).toBeLessThan(layout.get('c')!.y);
  });

  it('respects LeftRight rank direction', () => {
    const elements = makeElements('a', 'b');
    const rels = new Map<string, ResolvedRelationship>();
    rels.set('r1', makeRel('r1', 'a', 'b'));

    const layout = computeLayout(['a', 'b'], elements, rels, {
      rankDirection: 'LeftRight',
    });

    // Horizontal: different x, same y
    expect(layout.get('a')!.x).toBeLessThan(layout.get('b')!.x);
    expect(layout.get('a')!.y).toBe(layout.get('b')!.y);
  });

  it('uses custom node dimensions', () => {
    const elements = makeElements('a');
    const rels = new Map<string, ResolvedRelationship>();

    const layout = computeLayout(['a'], elements, rels, {
      nodeWidth: 300,
      nodeHeight: 200,
    });

    expect(layout.get('a')!.width).toBe(300);
    expect(layout.get('a')!.height).toBe(200);
  });

  it('handles cycles gracefully', () => {
    const elements = makeElements('a', 'b');
    const rels = new Map<string, ResolvedRelationship>();
    rels.set('r1', makeRel('r1', 'a', 'b'));
    rels.set('r2', makeRel('r2', 'b', 'a'));

    // Should not throw
    const layout = computeLayout(['a', 'b'], elements, rels);
    expect(layout.size).toBe(2);
  });
});

describe('computeBoundingBox', () => {
  it('returns default for empty layouts', () => {
    const bbox = computeBoundingBox(new Map());
    expect(bbox.width).toBe(800);
    expect(bbox.height).toBe(600);
  });

  it('includes padding', () => {
    const layouts = new Map();
    layouts.set('a', { id: 'a', x: 100, y: 100, width: 200, height: 100 });

    // Explicit padding override
    const bbox = computeBoundingBox(layouts, 50);
    expect(bbox.x).toBe(50);
    expect(bbox.y).toBe(50);
    expect(bbox.width).toBe(300);
    expect(bbox.height).toBe(200);
  });

  it('uses generous default padding for label overflow', () => {
    const layouts = new Map();
    layouts.set('a', { id: 'a', x: 0, y: 0, width: 280, height: 200 });

    const bbox = computeBoundingBox(layouts);
    // Default padding is 120 to accommodate relationship labels
    expect(bbox.x).toBe(-120);
    expect(bbox.y).toBe(-120);
    expect(bbox.width).toBe(520);
    expect(bbox.height).toBe(440);
  });
});

describe('layoutOptionsFromView', () => {
  it('extracts options from automaticLayout with capping', () => {
    const opts = layoutOptionsFromView({
      rankDirection: 'LeftRight',
      rankSeparation: 200,
      nodeSeparation: 100,
    });

    expect(opts.rankDirection).toBe('LeftRight');
    // Values capped at 80 to prevent excessive dead space
    expect(opts.rankSeparation).toBe(80);
    expect(opts.nodeSeparation).toBe(80);
  });

  it('preserves small separation values', () => {
    const opts = layoutOptionsFromView({
      rankDirection: 'TopBottom',
      rankSeparation: 50,
      nodeSeparation: 30,
    });

    expect(opts.rankSeparation).toBe(50);
    expect(opts.nodeSeparation).toBe(30);
  });

  it('returns empty object for undefined input', () => {
    const opts = layoutOptionsFromView(undefined);
    expect(opts).toEqual({});
  });
});
