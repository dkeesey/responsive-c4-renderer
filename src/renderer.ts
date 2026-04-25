/**
 * Main renderer: takes a parsed workspace + view key → responsive SVG string.
 * Orchestrates parser, layout, style resolution, element/relationship rendering.
 */

import type {
  Workspace,
  ViewBase,
  ResolvedElement,
  ResolvedRelationship,
  RenderedView,
} from './types.js';
import type { ParsedWorkspace } from './parser.js';
import type { RankBand } from './layout.js';
import { getViewElementIds, getViewRelationshipIds } from './parser.js';
import { computeResponsiveLayout, computeBoundingBox, layoutOptionsFromView } from './layout.js';
import { resolveElementStyle, resolveRelationshipStyle } from './svg/styles.js';
import { renderElement } from './svg/elements.js';
import { renderRelationshipLine, renderRelationshipLabel, renderArrowDefs } from './svg/relationships.js';
import { wrapResponsiveSvg } from './svg/responsive.js';
import type { ResponsiveOptions } from './svg/responsive.js';

export interface RenderOptions extends ResponsiveOptions {
  /** Override node width */
  nodeWidth?: number;
  /** Override node height */
  nodeHeight?: number;
  /** Max columns per rank row (for narrow viewports) */
  maxColumns?: number;
}

/** Band background colors — subtle alternating fills */
const BAND_COLORS = [
  'rgba(0, 0, 0, 0.02)',  // barely visible light
  'rgba(0, 0, 0, 0.05)',  // slightly darker
];

/**
 * Render band backgrounds as full-width rectangles behind each rank.
 */
function renderBands(bands: RankBand[], totalWidth: number, padding: number): string {
  if (bands.length <= 1) return '';

  return bands
    .map((band, i) => {
      const fill = BAND_COLORS[i % BAND_COLORS.length];
      const bandPadding = 30;
      return `<rect x="${-padding + 4}" y="${band.y - bandPadding}" width="${totalWidth + padding * 2 - 8}" height="${band.height + bandPadding * 2}" rx="8" fill="${fill}" stroke="#e0e0e0" stroke-width="1" class="c4-band" />`;
    })
    .join('\n  ');
}

/**
 * Find a view by key across all view types.
 */
function findView(workspace: Workspace, key: string): ViewBase | undefined {
  const allViews: ViewBase[] = [
    ...(workspace.views.systemContextViews ?? []),
    ...(workspace.views.containerViews ?? []),
    ...(workspace.views.componentViews ?? []),
  ];
  return allViews.find((v) => v.key === key);
}

/**
 * Render a single view from the workspace into a responsive SVG.
 */
export function renderView(
  parsed: ParsedWorkspace,
  viewKey: string,
  options: RenderOptions = {}
): RenderedView {
  const { workspace, elements, relationships } = parsed;

  const view = findView(workspace, viewKey);
  if (!view) {
    throw new Error(`View "${viewKey}" not found in workspace`);
  }

  const viewElementIds = getViewElementIds(view);
  const viewRelationshipIds = getViewRelationshipIds(view);

  // Check if positions are all zero (needs auto-layout)
  const needsLayout =
    !view.elements ||
    view.elements.length === 0 ||
    view.elements.every((e) => e.x === 0 && e.y === 0);

  // Compute layout
  let layouts: Map<string, { id: string; x: number; y: number; width: number; height: number }>;
  let bands: RankBand[] = [];
  let totalWidth = 800;

  if (needsLayout) {
    const layoutOpts = layoutOptionsFromView(view.automaticLayout);
    if (options.nodeWidth) layoutOpts.nodeWidth = options.nodeWidth;
    if (options.nodeHeight) layoutOpts.nodeHeight = options.nodeHeight;
    if (options.maxColumns) layoutOpts.maxColumns = options.maxColumns;

    const result = computeResponsiveLayout(viewElementIds, elements, relationships, layoutOpts);
    layouts = result.boxes;
    bands = result.bands;
    totalWidth = result.totalWidth;
  } else {
    // Use existing positions from the view
    const nodeWidth = options.nodeWidth ?? 240;
    const nodeHeight = options.nodeHeight ?? 160;
    layouts = new Map();
    for (const ev of view.elements!) {
      layouts.set(ev.id, {
        id: ev.id,
        x: ev.x,
        y: ev.y,
        width: nodeWidth,
        height: nodeHeight,
      });
    }
  }

  const config = workspace.views.configuration;

  // Render elements
  const elementsSvg = viewElementIds
    .map((id) => {
      const el = elements.get(id);
      const box = layouts.get(id);
      if (!el || !box) return '';

      const style = resolveElementStyle(el.tags, config);
      return renderElement(el, box, style);
    })
    .filter(Boolean)
    .join('\n  ');

  // Collect relationship data for two-pass rendering
  const relData = viewRelationshipIds
    .map((id) => {
      const rel = relationships.get(id);
      if (!rel) return null;
      const sourceBox = layouts.get(rel.sourceId);
      const destBox = layouts.get(rel.destinationId);
      if (!sourceBox || !destBox) return null;
      const style = resolveRelationshipStyle(rel.tags, config);
      return { rel, sourceBox, destBox, style };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  // Pass 1: render all arrow lines (drawn behind everything else)
  const linesSvg = relData
    .map((d) => renderRelationshipLine(d.rel, d.sourceBox, d.destBox, d.style))
    .join('\n  ');

  // Pass 2: render all labels ON TOP of lines and elements
  const labelsSvg = relData
    .map((d) => renderRelationshipLabel(d.rel, d.sourceBox, d.destBox))
    .filter(Boolean)
    .join('\n  ');

  // Compute bounding box
  const bbox = computeBoundingBox(layouts);
  const padding = 40;

  // Render band backgrounds
  const bandsSvg = renderBands(bands, totalWidth, padding);

  // Assemble SVG: bands → lines → elements → labels (labels always on top)
  const content = `${renderArrowDefs()}
  <g class="c4-bands">${bandsSvg}</g>
  <g class="c4-lines">${linesSvg}</g>
  ${elementsSvg}
  <g class="c4-labels">${labelsSvg}</g>`;

  const svg = wrapResponsiveSvg(content, bbox, options);

  return {
    key: viewKey,
    title: view.title ?? view.description ?? viewKey,
    description: view.description ?? '',
    svg,
  };
}

/**
 * Render all views in the workspace.
 */
export function renderAllViews(
  parsed: ParsedWorkspace,
  options: RenderOptions = {}
): RenderedView[] {
  const { workspace } = parsed;

  const allViews: ViewBase[] = [
    ...(workspace.views.systemContextViews ?? []),
    ...(workspace.views.containerViews ?? []),
    ...(workspace.views.componentViews ?? []),
  ];

  return allViews.map((v) => renderView(parsed, v.key, options));
}
