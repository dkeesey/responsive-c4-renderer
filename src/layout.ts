/**
 * Auto-layout engine for positioning elements when coordinates are 0,0.
 * Rank-based layout using the view's automaticLayout config.
 */

import type {
  AutomaticLayout,
  LayoutBox,
  ResolvedElement,
  ResolvedRelationship,
} from './types.js';

const DEFAULT_NODE_WIDTH = 280;
const DEFAULT_NODE_HEIGHT = 200;
const DEFAULT_NODE_SEP = 40;
const DEFAULT_RANK_SEP = 60;

export interface LayoutOptions {
  rankDirection?: 'TopBottom' | 'BottomTop' | 'LeftRight' | 'RightLeft';
  rankSeparation?: number;
  nodeSeparation?: number;
  nodeWidth?: number;
  nodeHeight?: number;
}

/**
 * Compute a simple rank-based layout for a set of elements and their relationships.
 * Elements without incoming edges go in rank 0, their targets in rank 1, etc.
 */
export function computeLayout(
  elementIds: string[],
  elements: Map<string, ResolvedElement>,
  relationships: Map<string, ResolvedRelationship>,
  options: LayoutOptions = {}
): Map<string, LayoutBox> {
  const {
    rankDirection = 'TopBottom',
    rankSeparation = DEFAULT_RANK_SEP,
    nodeSeparation = DEFAULT_NODE_SEP,
    nodeWidth = DEFAULT_NODE_WIDTH,
    nodeHeight = DEFAULT_NODE_HEIGHT,
  } = options;

  const idSet = new Set(elementIds);

  // Build adjacency from relationships scoped to this view's elements
  const outgoing = new Map<string, Set<string>>();
  const incoming = new Map<string, Set<string>>();

  for (const id of elementIds) {
    outgoing.set(id, new Set());
    incoming.set(id, new Set());
  }

  for (const rel of relationships.values()) {
    if (idSet.has(rel.sourceId) && idSet.has(rel.destinationId)) {
      outgoing.get(rel.sourceId)!.add(rel.destinationId);
      incoming.get(rel.destinationId)!.add(rel.sourceId);
    }
  }

  // Assign ranks via topological sort (Kahn's algorithm)
  const ranks = new Map<string, number>();
  const inDegree = new Map<string, number>();

  for (const id of elementIds) {
    inDegree.set(id, incoming.get(id)!.size);
  }

  const queue: string[] = [];
  for (const id of elementIds) {
    if (inDegree.get(id)! === 0) {
      queue.push(id);
      ranks.set(id, 0);
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentRank = ranks.get(current)!;
    for (const neighbor of outgoing.get(current) ?? []) {
      const newRank = currentRank + 1;
      if (!ranks.has(neighbor) || ranks.get(neighbor)! < newRank) {
        ranks.set(neighbor, newRank);
      }
      inDegree.set(neighbor, inDegree.get(neighbor)! - 1);
      if (inDegree.get(neighbor)! === 0) {
        queue.push(neighbor);
      }
    }
  }

  // Handle cycles: assign unranked elements to rank 0
  for (const id of elementIds) {
    if (!ranks.has(id)) {
      ranks.set(id, 0);
    }
  }

  // Group elements by rank
  const rankGroups = new Map<number, string[]>();
  for (const [id, rank] of ranks) {
    if (!rankGroups.has(rank)) rankGroups.set(rank, []);
    rankGroups.get(rank)!.push(id);
  }

  // Sort ranks and position elements
  const sortedRanks = [...rankGroups.keys()].sort((a, b) => a - b);
  const result = new Map<string, LayoutBox>();
  const isHorizontal = rankDirection === 'LeftRight' || rankDirection === 'RightLeft';
  const isReversed = rankDirection === 'BottomTop' || rankDirection === 'RightLeft';

  for (let ri = 0; ri < sortedRanks.length; ri++) {
    const rankIndex = isReversed ? sortedRanks.length - 1 - ri : ri;
    const group = rankGroups.get(sortedRanks[ri])!;

    for (let ni = 0; ni < group.length; ni++) {
      let x: number, y: number;

      if (isHorizontal) {
        x = rankIndex * (nodeWidth + rankSeparation);
        y = ni * (nodeHeight + nodeSeparation);
      } else {
        x = ni * (nodeWidth + nodeSeparation);
        y = rankIndex * (nodeHeight + rankSeparation);
      }

      result.set(group[ni], {
        id: group[ni],
        x,
        y,
        width: nodeWidth,
        height: nodeHeight,
      });
    }
  }

  return result;
}

/**
 * Extract layout options from a view's automaticLayout config.
 */
export function layoutOptionsFromView(auto?: AutomaticLayout): LayoutOptions {
  if (!auto) return {};

  // Cap spacing to prevent excessive dead space.
  // Structurizr DSL often uses 300+ which creates unreadable diagrams at small sizes.
  const MAX_SEP = 80;

  return {
    rankDirection: auto.rankDirection,
    rankSeparation: auto.rankSeparation ? Math.min(auto.rankSeparation, MAX_SEP) : undefined,
    nodeSeparation: auto.nodeSeparation ? Math.min(auto.nodeSeparation, MAX_SEP) : undefined,
  };
}

/**
 * Compute the bounding box of all laid-out elements, with padding.
 */
export function computeBoundingBox(
  layouts: Map<string, LayoutBox>,
  padding = 120
): { x: number; y: number; width: number; height: number } {
  if (layouts.size === 0) {
    return { x: 0, y: 0, width: 800, height: 600 };
  }

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  for (const box of layouts.values()) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }

  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
}
