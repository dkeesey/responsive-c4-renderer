/**
 * SVG rendering for C4 relationships: orthogonal arrows with curved corners.
 *
 * Routing: vertical drop → curved 90° turn → horizontal segment → curved 90° turn → vertical drop.
 * Lines and labels are rendered as separate SVG groups so the renderer
 * can draw ALL lines first, then ALL labels on top.
 */

import type { ResolvedRelationship, RelationshipStyle, LayoutBox } from '../types.js';

/** Radius for curved corners on orthogonal routes */
const CORNER_RADIUS = 12;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generate the SVG <defs> for arrow markers.
 */
export function renderArrowDefs(): string {
  return `<defs>
    <marker id="arrowhead" markerWidth="12" markerHeight="8" refX="12" refY="4" orient="auto" markerUnits="userSpaceOnUse">
      <polygon points="0 0, 12 4, 0 8" fill="#707070" class="c4-arrow" />
    </marker>
    <marker id="arrowhead-dashed" markerWidth="12" markerHeight="8" refX="12" refY="4" orient="auto" markerUnits="userSpaceOnUse">
      <polygon points="0 0, 12 4, 0 8" fill="#707070" class="c4-arrow" />
    </marker>
  </defs>`;
}

/**
 * Render an orthogonal arrow line with curved 90° corners.
 *
 * The routing pattern:
 *   Source center-bottom → vertical drop → curved turn → horizontal → curved turn → vertical drop → target center-top
 *
 * If source and target are vertically aligned, draws a straight vertical line.
 */
export function renderRelationshipLine(
  rel: ResolvedRelationship,
  sourceBox: LayoutBox,
  destBox: LayoutBox,
  style: RelationshipStyle
): string {
  const color = style.color ?? '#707070';
  const thickness = style.thickness ?? 2;
  const dashed = style.dashed ? 'stroke-dasharray="8,4"' : '';
  const markerId = style.dashed ? 'arrowhead-dashed' : 'arrowhead';

  const sourceCx = sourceBox.x + sourceBox.width / 2;
  const sourceBottom = sourceBox.y + sourceBox.height;
  const destCx = destBox.x + destBox.width / 2;
  const destTop = destBox.y;

  // Determine if source is above or below dest
  const sourceAbove = sourceBottom <= destTop;

  if (sourceAbove) {
    // Normal top-to-bottom flow: orthogonal routing
    const path = buildOrthogonalPath(sourceCx, sourceBottom, destCx, destTop);
    return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${thickness}" ${dashed} marker-end="url(#${markerId})" class="c4-rel-line" data-id="${rel.id}" />`;
  }

  // Same rank or reverse: route from right side of source to left side of dest (or vice versa)
  const sourceCy = sourceBox.y + sourceBox.height / 2;
  const destCy = destBox.y + destBox.height / 2;

  let sx: number, sy: number, dx: number, dy: number;

  if (sourceCx < destCx) {
    // Source is left of dest
    sx = sourceBox.x + sourceBox.width;
    sy = sourceCy;
    dx = destBox.x;
    dy = destCy;
  } else if (sourceCx > destCx) {
    // Source is right of dest
    sx = sourceBox.x;
    sy = sourceCy;
    dx = destBox.x + destBox.width;
    dy = destCy;
  } else {
    // Same position — draw a small loop or skip
    sx = sourceBox.x + sourceBox.width;
    sy = sourceCy - 10;
    dx = destBox.x + destBox.width;
    dy = destCy + 10;
  }

  return `<line x1="${sx}" y1="${sy}" x2="${dx}" y2="${dy}" stroke="${color}" stroke-width="${thickness}" ${dashed} marker-end="url(#${markerId})" class="c4-rel-line" data-id="${rel.id}" />`;
}

/**
 * Build an SVG path for orthogonal routing from (sx, sy) to (dx, dy).
 * Both points are on vertical edges (bottom of source, top of dest).
 *
 * Pattern: vertical → curve → horizontal → curve → vertical
 * With curved 90° corners using quadratic bezier.
 */
function buildOrthogonalPath(
  sx: number,
  sy: number,
  dx: number,
  dy: number
): string {
  const midY = (sy + dy) / 2;
  const r = Math.min(CORNER_RADIUS, Math.abs(dy - sy) / 4, Math.abs(dx - sx) / 2 || CORNER_RADIUS);

  // Straight vertical (aligned)
  if (Math.abs(sx - dx) < 2) {
    return `M ${sx} ${sy} L ${dx} ${dy}`;
  }

  const goingRight = dx > sx;

  // Source drops to midY, turns horizontal, runs to dest x, turns down to dest
  //
  // Path segments:
  // 1. Vertical from source bottom to just above first curve
  // 2. Quarter-circle curve turning horizontal
  // 3. Horizontal segment to just before second curve
  // 4. Quarter-circle curve turning down
  // 5. Vertical from curve to dest top

  if (r < 2) {
    // Too tight for curves, use sharp corners
    return `M ${sx} ${sy} L ${sx} ${midY} L ${dx} ${midY} L ${dx} ${dy}`;
  }

  const turnX1 = goingRight ? sx + r : sx - r;
  const turnX2 = goingRight ? dx - r : dx + r;

  return [
    `M ${sx} ${sy}`,
    // Drop to first curve
    `L ${sx} ${midY - r}`,
    // Curve: turn horizontal
    `Q ${sx} ${midY} ${turnX1} ${midY}`,
    // Horizontal run
    `L ${turnX2} ${midY}`,
    // Curve: turn down
    `Q ${dx} ${midY} ${dx} ${midY + r}`,
    // Drop to dest
    `L ${dx} ${dy}`,
  ].join(' ');
}

/**
 * Compute the point on the edge of a box closest to a target point.
 * Used as fallback for non-orthogonal relationships.
 */
function clipToBox(
  box: LayoutBox,
  targetX: number,
  targetY: number
): { x: number; y: number } {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  const dx = targetX - cx;
  const dy = targetY - cy;

  if (dx === 0 && dy === 0) return { x: cx, y: cy };

  const halfW = box.width / 2;
  const halfH = box.height / 2;

  const scaleX = dx !== 0 ? halfW / Math.abs(dx) : Infinity;
  const scaleY = dy !== 0 ? halfH / Math.abs(dy) : Infinity;
  const scale = Math.min(scaleX, scaleY);

  return {
    x: cx + dx * scale,
    y: cy + dy * scale,
  };
}

/**
 * Render ONLY the label for a relationship (no line).
 * Label is positioned at the midpoint of the orthogonal route.
 */
export function renderRelationshipLabel(
  rel: ResolvedRelationship,
  sourceBox: LayoutBox,
  destBox: LayoutBox
): string {
  const label = rel.description ?? '';
  const tech = rel.technology ? `[${rel.technology}]` : '';

  if (!label && !tech) return '';

  const sourceCx = sourceBox.x + sourceBox.width / 2;
  const sourceBottom = sourceBox.y + sourceBox.height;
  const destCx = destBox.x + destBox.width / 2;
  const destTop = destBox.y;

  // Position label at the midpoint of the route
  let midX: number, midY: number;

  if (sourceBottom <= destTop) {
    // Orthogonal route: label sits on the horizontal segment
    midX = (sourceCx + destCx) / 2;
    midY = (sourceBottom + destTop) / 2;
  } else {
    // Same rank or reverse: midpoint between centers
    midX = (sourceCx + destCx) / 2;
    midY = (sourceBox.y + sourceBox.height / 2 + destBox.y + destBox.height / 2) / 2;
  }

  const labelText = label + (tech ? `\n${tech}` : '');
  const lines = labelText.split('\n').filter(Boolean);
  const relFontSize = 12;
  const relLineHeight = 15;
  const labelWidth = Math.max(...lines.map((l) => l.length)) * 7 + 16;
  const labelHeight = lines.length * relLineHeight + 10;

  let svg = `<g class="c4-rel-label-group" data-id="${rel.id}">
    <rect x="${midX - labelWidth / 2}" y="${midY - labelHeight / 2}" width="${labelWidth}" height="${labelHeight}" rx="4" fill="white" stroke="#d0d0d0" stroke-width="1" class="c4-rel-label-bg" />`;

  lines.forEach((line, i) => {
    const ly = midY - labelHeight / 2 + relLineHeight + i * relLineHeight;
    const fs = i === 0 ? relFontSize : relFontSize - 1;
    svg += `
    <text x="${midX}" y="${ly}" text-anchor="middle" font-size="${fs}" fill="#333" class="c4-rel-label">${escapeXml(line)}</text>`;
  });

  svg += '\n  </g>';
  return svg;
}

// Keep backward compat for tests — renders both line and label together
export function renderRelationship(
  rel: ResolvedRelationship,
  sourceBox: LayoutBox,
  destBox: LayoutBox,
  style: RelationshipStyle
): string {
  const line = renderRelationshipLine(rel, sourceBox, destBox, style);
  const label = renderRelationshipLabel(rel, sourceBox, destBox);

  return `<g class="c4-relationship" data-id="${rel.id}">
    ${line}
    ${label}
  </g>`;
}
