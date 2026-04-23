/**
 * TypeScript types for the Structurizr workspace.json schema.
 * Covers people, software systems, containers, components, relationships, views, and styles.
 */

// ─── Model Elements ───────────────────────────────────────────────────────────

export interface Element {
  id: string;
  name: string;
  description?: string;
  technology?: string;
  tags: string;
  url?: string;
  properties?: Record<string, string>;
  // Containers live inside software systems, components inside containers
  containers?: Element[];
  components?: Element[];
}

export interface Person extends Element {}

export interface SoftwareSystem extends Element {
  containers?: Element[];
}

export interface Relationship {
  id: string;
  sourceId: string;
  destinationId: string;
  description?: string;
  technology?: string;
  tags: string;
  url?: string;
  properties?: Record<string, string>;
}

export interface Model {
  people?: Person[];
  softwareSystems?: SoftwareSystem[];
}

// ─── Views ────────────────────────────────────────────────────────────────────

export interface AutomaticLayout {
  implementation?: string;
  rankDirection?: 'TopBottom' | 'BottomTop' | 'LeftRight' | 'RightLeft';
  rankSeparation?: number;
  nodeSeparation?: number;
  edgeSeparation?: number;
  applied?: boolean;
}

export interface ElementView {
  id: string;
  x: number;
  y: number;
}

export interface RelationshipView {
  id: string;
  vertices?: Array<{ x: number; y: number }>;
  routing?: string;
  position?: number;
}

export interface ViewBase {
  key: string;
  title?: string;
  description?: string;
  elements?: ElementView[];
  relationships?: RelationshipView[];
  automaticLayout?: AutomaticLayout;
  paperSize?: string;
}

export interface SystemContextView extends ViewBase {
  softwareSystemId: string;
}

export interface ContainerView extends ViewBase {
  softwareSystemId: string;
}

export interface ComponentView extends ViewBase {
  containerId: string;
}

export interface Views {
  systemContextViews?: SystemContextView[];
  containerViews?: ContainerView[];
  componentViews?: ComponentView[];
  configuration?: ViewConfiguration;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

export interface ElementStyle {
  tag: string;
  shape?: string;
  icon?: string;
  width?: number;
  height?: number;
  background?: string;
  color?: string;
  stroke?: string;
  fontSize?: number;
  border?: string;
  opacity?: number;
  metadata?: boolean;
  description?: boolean;
}

export interface RelationshipStyle {
  tag: string;
  thickness?: number;
  color?: string;
  dashed?: boolean;
  routing?: string;
  fontSize?: number;
  width?: number;
  position?: number;
  opacity?: number;
}

export interface ViewConfiguration {
  styles?: {
    elements?: ElementStyle[];
    relationships?: RelationshipStyle[];
  };
}

// ─── Workspace ────────────────────────────────────────────────────────────────

export interface Workspace {
  id?: number;
  name: string;
  description?: string;
  model: Model;
  views: Views;
}

// ─── Internal Rendering Types ─────────────────────────────────────────────────

export interface ResolvedElement {
  id: string;
  name: string;
  description?: string;
  technology?: string;
  tags: string[];
  parentId?: string;
}

export interface ResolvedRelationship {
  id: string;
  sourceId: string;
  destinationId: string;
  description?: string;
  technology?: string;
  tags: string[];
}

export interface LayoutBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RenderedView {
  key: string;
  title: string;
  description: string;
  svg: string;
}
