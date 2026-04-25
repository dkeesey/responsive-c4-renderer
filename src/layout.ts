/**
 * Auto-layout engine for positioning elements when coordinates are 0,0.
 * Rank-based layout with column limits, centering, and band metadata.
 *
 * Responsive behavior: maxColumns controls how many nodes fit per rank row.
 * On narrow viewports, nodes wrap to additional rows within the same rank,
 * keeping text readable by maintaining minimum node width.
 */

import type {
  AutomaticLayout,
  LayoutBox,
  ResolvedElement,
  ResolvedRelationship,
} from './types.js';

const DEFAULT_NODE_WIDTH = 280;
const DEFAULT_NODE_HEIGHT = 160;
const DEFAULT_NODE_SEP = 40;
const DEFAULT_RANK_SEP = 100;

export interface LayoutOptions {
  rankDirection?: 'TopBottom' | 'BottomTop' | 'LeftRight' | 'RightLeft';
  rankSeparation?: number;
  nodeSeparation?: number;
  nodeWidth?: number;
  nodeHeight?: number;
  /** Maximum columns per rank row. Excess nodes wrap. Default: unlimited. */
  maxColumns?: number;
}

/** Metadata about a rank band for rendering backgrounds and routing. */
export interface RankBand {
  rank: number;
  y: number;
  height: number;
  elementIds: string[];
}

export interface LayoutResult {
  boxes: Map<string, LayoutBox>;
  bands: RankBand[];
  /** Total width of the layout in SVG units */
  totalWidth: number;
  /** Rank assignment per element ID */
  ranks: Map<string, number>;
}

/**
 * Compute a rank-based layout with column wrapping and centering.
 * Elements without incoming edges go in rank 0, their targets in rank 1, etc.
 * Within each rank, elements are centered and wrap to additional rows
 * if they exceed maxColumns.
 */
export function computeLayout(
  elementIds: string[],
  elements: Map<string, ResolvedElement>,
  relationships: Map<string, ResolvedRelationship>,
  options: LayoutOptions = {}
): Map<string, LayoutBox> {
  const result = computeResponsiveLayout(elementIds, elements, relationships, options);
  return result.boxes;
}

/**
 * Full layout computation returning boxes, bands, and rank metadata.
 */
export function computeResponsiveLayout(
  elementIds: string[],
  elements: Map<string, ResolvedElement>,
  relationships: Map<string, ResolvedRelationship>,
  options: LayoutOptions = {}
): LayoutResult {
  const {
    rankDirection = 'TopBottom',
    rankSeparation = DEFAULT_RANK_SEP,
    nodeSeparation = DEFAULT_NODE_SEP,
    nodeWidth = DEFAULT_NODE_WIDTH,
    nodeHeight = DEFAULT_NODE_HEIGHT,
    maxColumns,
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

  const sortedRanks = [...rankGroups.keys()].sort((a, b) => a - b);

  // Determine effective max columns per rank
  // Find the largest rank group to use as natural max when no limit is set
  let largestGroup = 1;
  for (const group of rankGroups.values()) {
    largestGroup = Math.max(largestGroup, group.length);
  }
  const effectiveMaxCols = maxColumns ?? largestGroup;

  // First pass: determine the maximum row width across all ranks (for centering)
  let maxRowWidth = 0;
  for (const rankIdx of sortedRanks) {
    const group = rankGroups.get(rankIdx)!;
    const colsInFirstRow = Math.min(group.length, effectiveMaxCols);
    const rowWidth = colsInFirstRow * nodeWidth + (colsInFirstRow - 1) * nodeSeparation;
    maxRowWidth = Math.max(maxRowWidth, rowWidth);
  }

  const isHorizontal = rankDirection === 'LeftRight' || rankDirection === 'RightLeft';
  const isReversed = rankDirection === 'BottomTop' || rankDirection === 'RightLeft';

  // Second pass: position elements centered within maxRowWidth
  const boxes = new Map<string, LayoutBox>();
  const bands: RankBand[] = [];
  let currentPos = 0;
  const intraRowSep = nodeSeparation * 0.75; // tighter spacing within wrapped rows

  const orderedRanks = isReversed ? [...sortedRanks].reverse() : sortedRanks;

  for (const rankIdx of orderedRanks) {
    const group = rankGroups.get(rankIdx)!;
    const numRows = Math.ceil(group.length / effectiveMaxCols);
    const bandStartPos = currentPos;

    for (let ni = 0; ni < group.length; ni++) {
      const row = Math.floor(ni / effectiveMaxCols);
      const col = ni % effectiveMaxCols;

      // How many items in this particular row?
      const rowStart = row * effectiveMaxCols;
      const colsInThisRow = Math.min(effectiveMaxCols, group.length - rowStart);

      // Center this row within maxRowWidth
      const thisRowWidth = colsInThisRow * nodeWidth + (colsInThisRow - 1) * nodeSeparation;
      const offsetX = (maxRowWidth - thisRowWidth) / 2;

      let x: number, y: number;

      if (isHorizontal) {
        x = currentPos + row * (nodeWidth + intraRowSep);
        y = offsetX + col * (nodeHeight + nodeSeparation);
      } else {
        x = offsetX + col * (nodeWidth + nodeSeparation);
        y = currentPos + row * (nodeHeight + intraRowSep);
      }

      boxes.set(group[ni], {
        id: group[ni],
        x,
        y,
        width: nodeWidth,
        height: nodeHeight,
      });
    }

    const bandSize = isHorizontal
      ? numRows * nodeWidth + (numRows - 1) * intraRowSep
      : numRows * nodeHeight + (numRows - 1) * intraRowSep;

    bands.push({
      rank: rankIdx,
      y: bandStartPos,
      height: bandSize,
      elementIds: group,
    });

    currentPos += bandSize + rankSeparation;
  }

  return { boxes, bands, totalWidth: maxRowWidth, ranks };
}

/**
 * Extract layout options from a view's automaticLayout config.
 */
export function layoutOptionsFromView(auto?: AutomaticLayout): LayoutOptions {
  if (!auto) return {};

  // Cap spacing to prevent excessive dead space.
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
  padding = 40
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
