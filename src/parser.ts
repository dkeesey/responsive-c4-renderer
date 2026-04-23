/**
 * Parses workspace.json into flat lookup maps for elements and relationships.
 * DFS traversal of model.people → model.softwareSystems → containers → components.
 */

import type {
  Workspace,
  Element,
  Relationship,
  ResolvedElement,
  ResolvedRelationship,
} from './types.js';

export interface ParsedWorkspace {
  workspace: Workspace;
  elements: Map<string, ResolvedElement>;
  relationships: Map<string, ResolvedRelationship>;
}

function resolveElement(el: Element, parentId?: string): ResolvedElement {
  return {
    id: el.id,
    name: el.name,
    description: el.description,
    technology: el.technology,
    tags: el.tags ? el.tags.split(',').map((t) => t.trim()) : [],
    parentId,
  };
}

function collectRelationships(model: Workspace['model']): Relationship[] {
  const rels: Relationship[] = [];

  function walkElement(el: Element) {
    if (el.containers) {
      for (const c of el.containers) {
        walkElement(c);
      }
    }
    if (el.components) {
      for (const c of el.components) {
        walkElement(c);
      }
    }
  }

  // Relationships can live at any level in the model
  // Structurizr export puts them on the elements that own them
  for (const p of model.people ?? []) {
    walkElement(p);
  }
  for (const ss of model.softwareSystems ?? []) {
    walkElement(ss);
  }

  return rels;
}

/**
 * Parse a raw workspace.json string into structured maps.
 * Throws if JSON is invalid or missing required fields.
 */
export function parseWorkspace(json: string): ParsedWorkspace {
  const workspace: Workspace = JSON.parse(json);

  if (!workspace.model) {
    throw new Error('Invalid workspace: missing "model" field');
  }
  if (!workspace.views) {
    throw new Error('Invalid workspace: missing "views" field');
  }

  const elements = new Map<string, ResolvedElement>();
  const relationships = new Map<string, ResolvedRelationship>();

  // DFS traversal to build element map
  function walkElements(el: Element, parentId?: string) {
    elements.set(el.id, resolveElement(el, parentId));

    if (el.containers) {
      for (const c of el.containers) {
        walkElements(c, el.id);
      }
    }
    if (el.components) {
      for (const c of el.components) {
        walkElements(c, el.id);
      }
    }
  }

  for (const person of workspace.model.people ?? []) {
    walkElements(person);
  }
  for (const system of workspace.model.softwareSystems ?? []) {
    walkElements(system);
  }

  // Collect relationships from all levels
  function walkForRelationships(el: Element) {
    // Structurizr puts relationships array on elements
    const elAny = el as Element & { relationships?: Relationship[] };
    if (elAny.relationships) {
      for (const rel of elAny.relationships) {
        relationships.set(rel.id, {
          id: rel.id,
          sourceId: rel.sourceId,
          destinationId: rel.destinationId,
          description: rel.description,
          technology: rel.technology,
          tags: rel.tags ? rel.tags.split(',').map((t) => t.trim()) : [],
        });
      }
    }
    if (el.containers) {
      for (const c of el.containers) walkForRelationships(c);
    }
    if (el.components) {
      for (const c of el.components) walkForRelationships(c);
    }
  }

  for (const person of workspace.model.people ?? []) {
    walkForRelationships(person);
  }
  for (const system of workspace.model.softwareSystems ?? []) {
    walkForRelationships(system);
  }

  return { workspace, elements, relationships };
}

/**
 * List all available view keys with their type and title.
 */
export function listViews(
  workspace: Workspace
): Array<{ key: string; type: string; title: string }> {
  const views: Array<{ key: string; type: string; title: string }> = [];

  for (const v of workspace.views.systemContextViews ?? []) {
    views.push({
      key: v.key,
      type: 'SystemContext',
      title: v.title ?? v.description ?? v.key,
    });
  }
  for (const v of workspace.views.containerViews ?? []) {
    views.push({
      key: v.key,
      type: 'Container',
      title: v.title ?? v.description ?? v.key,
    });
  }
  for (const v of workspace.views.componentViews ?? []) {
    views.push({
      key: v.key,
      type: 'Component',
      title: v.title ?? v.description ?? v.key,
    });
  }

  return views;
}

/**
 * Get element IDs that belong to a specific view.
 */
export function getViewElementIds(view: {
  elements?: Array<{ id: string }>;
}): string[] {
  return (view.elements ?? []).map((e) => e.id);
}

/**
 * Get relationship IDs that belong to a specific view.
 */
export function getViewRelationshipIds(view: {
  relationships?: Array<{ id: string }>;
}): string[] {
  return (view.relationships ?? []).map((r) => r.id);
}

/**
 * Validate a workspace JSON string. Returns array of error messages (empty = valid).
 */
export function validateWorkspace(json: string): string[] {
  const errors: string[] = [];

  let workspace: Workspace;
  try {
    workspace = JSON.parse(json);
  } catch (e) {
    return [`Invalid JSON: ${(e as Error).message}`];
  }

  if (!workspace.model) errors.push('Missing "model" field');
  if (!workspace.views) errors.push('Missing "views" field');

  if (workspace.model) {
    const people = workspace.model.people ?? [];
    const systems = workspace.model.softwareSystems ?? [];
    if (people.length === 0 && systems.length === 0) {
      errors.push('Model has no people or software systems');
    }

    // Check for elements without IDs
    for (const p of people) {
      if (!p.id) errors.push(`Person "${p.name}" has no ID`);
    }
    for (const ss of systems) {
      if (!ss.id) errors.push(`Software system "${ss.name}" has no ID`);
    }
  }

  if (workspace.views) {
    const allViews = [
      ...(workspace.views.systemContextViews ?? []),
      ...(workspace.views.containerViews ?? []),
      ...(workspace.views.componentViews ?? []),
    ];
    if (allViews.length === 0) {
      errors.push('No views defined');
    }
    for (const v of allViews) {
      if (!v.key) errors.push('View missing "key" field');
    }
  }

  return errors;
}
