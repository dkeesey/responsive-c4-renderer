/**
 * SVG rendering for C4 relationships: arrows with labels.
 *
 * Lines and labels are rendered as separate SVG groups so the renderer
 * can draw ALL lines first, then ALL labels on top — labels never get
 * obscured by crossing arrows.
 */

import type { ResolvedRelationship, RelationshipStyle, LayoutBox } from '../types.js';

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
 * Compute the point on the edge of a box closest to a target point.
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
 * Render ONLY the arrow line for a relationship (no label).
 */
export function renderRelationshipLine(
  rel: ResolvedRelationship,
  sourceBox: LayoutBox,
  destBox: LayoutBox,
  style: RelationshipStyle
): string {
  const sourceClip = clipToBox(sourceBox, destBox.x + destBox.width / 2, destBox.y + destBox.height / 2);
  const destClip = clipToBox(destBox, sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);

  const color = style.color ?? '#707070';
  const thickness = style.thickness ?? 2;
  const dashed = style.dashed ? 'stroke-dasharray="8,4"' : '';
  const markerId = style.dashed ? 'arrowhead-dashed' : 'arrowhead';

  return `<line x1="${sourceClip.x}" y1="${sourceClip.y}" x2="${destClip.x}" y2="${destClip.y}" stroke="${color}" stroke-width="${thickness}" ${dashed} marker-end="url(#${markerId})" class="c4-rel-line" data-id="${rel.id}" />`;
}

/**
 * Render ONLY the label for a relationship (no line).
 * Returns empty string if the relationship has no label.
 */
export function renderRelationshipLabel(
  rel: ResolvedRelationship,
  sourceBox: LayoutBox,
  destBox: LayoutBox
): string {
  const label = rel.description ?? '';
  const tech = rel.technology ? `[${rel.technology}]` : '';

  if (!label && !tech) return '';

  const sourceClip = clipToBox(sourceBox, destBox.x + destBox.width / 2, destBox.y + destBox.height / 2);
  const destClip = clipToBox(destBox, sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);

  const midX = (sourceClip.x + destClip.x) / 2;
  const midY = (sourceClip.y + destClip.y) / 2;

  const labelText = label + (tech ? `\n${tech}` : '');
  const lines = labelText.split('\n').filter(Boolean);
  const relFontSize = 12;
  const relLineHeight = 15;
  const labelWidth = Math.max(...lines.map((l) => l.length)) * 7.5 + 20;
  const labelHeight = lines.length * relLineHeight + 10;

  let svg = `<g class="c4-rel-label-group" data-id="${rel.id}">
    <rect x="${midX - labelWidth / 2}" y="${midY - labelHeight / 2}" width="${labelWidth}" height="${labelHeight}" rx="4" fill="white" class="c4-rel-label-bg" />`;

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
