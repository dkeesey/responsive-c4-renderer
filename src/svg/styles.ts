/**
 * Tag-based style resolution for C4 elements and relationships.
 * Most-specific-tag wins (e.g., "WebApp" > "Container" > "Element").
 */

import type { ElementStyle, RelationshipStyle, ViewConfiguration } from '../types.js';

// Tag specificity: more specific tags have higher priority
const TAG_SPECIFICITY: Record<string, number> = {
  Element: 0,
  Person: 1,
  'Software System': 1,
  Container: 2,
  Component: 3,
  // Shape-related tags
  WebBrowser: 10,
  MobileDeviceLandscape: 10,
  MobileDevicePortrait: 10,
  Database: 10,
  Pipe: 10,
  Folder: 10,
  // Custom tags
  External: 5,
  WebApp: 8,
};

const DEFAULT_ELEMENT_STYLE: ElementStyle = {
  tag: '',
  background: '#438DD5',
  color: '#ffffff',
  shape: 'RoundedBox',
  fontSize: 14,
  width: 240,
  height: 160,
};

const DEFAULT_RELATIONSHIP_STYLE: RelationshipStyle = {
  tag: '',
  thickness: 2,
  color: '#707070',
  dashed: false,
  fontSize: 12,
};

/**
 * Resolve the effective style for an element by matching its tags
 * against the style definitions. Most specific tag wins for each property.
 */
export function resolveElementStyle(
  tags: string[],
  config?: ViewConfiguration
): ElementStyle {
  const styles = config?.styles?.elements ?? [];
  const result = { ...DEFAULT_ELEMENT_STYLE };

  // Sort matched styles by specificity (lowest first, so later overwrites)
  const matched = styles
    .filter((s) => tags.includes(s.tag))
    .sort((a, b) => (TAG_SPECIFICITY[a.tag] ?? 5) - (TAG_SPECIFICITY[b.tag] ?? 5));

  for (const style of matched) {
    if (style.background !== undefined) result.background = style.background;
    if (style.color !== undefined) result.color = style.color;
    if (style.shape !== undefined) result.shape = style.shape;
    if (style.fontSize !== undefined) result.fontSize = style.fontSize;
    if (style.width !== undefined) result.width = style.width;
    if (style.height !== undefined) result.height = style.height;
    if (style.stroke !== undefined) result.stroke = style.stroke;
    if (style.border !== undefined) result.border = style.border;
    if (style.opacity !== undefined) result.opacity = style.opacity;
  }

  return result;
}

/**
 * Resolve the effective style for a relationship by matching its tags.
 */
export function resolveRelationshipStyle(
  tags: string[],
  config?: ViewConfiguration
): RelationshipStyle {
  const styles = config?.styles?.relationships ?? [];
  const result = { ...DEFAULT_RELATIONSHIP_STYLE };

  const matched = styles.filter((s) => tags.includes(s.tag));
  for (const style of matched) {
    if (style.thickness !== undefined) result.thickness = style.thickness;
    if (style.color !== undefined) result.color = style.color;
    if (style.dashed !== undefined) result.dashed = style.dashed;
    if (style.fontSize !== undefined) result.fontSize = style.fontSize;
    if (style.routing !== undefined) result.routing = style.routing;
  }

  return result;
}

/**
 * Get the default element style (used when no styles are configured).
 */
export function getDefaultElementStyle(): ElementStyle {
  return { ...DEFAULT_ELEMENT_STYLE };
}

/**
 * Get the default relationship style.
 */
export function getDefaultRelationshipStyle(): RelationshipStyle {
  return { ...DEFAULT_RELATIONSHIP_STYLE };
}
