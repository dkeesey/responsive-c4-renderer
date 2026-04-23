import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseWorkspace, listViews, validateWorkspace } from '../src/parser.js';

const fixturePath = join(import.meta.dirname, 'fixtures', 'workspace.json');
const fixtureJson = readFileSync(fixturePath, 'utf-8');

describe('parseWorkspace', () => {
  it('parses valid workspace.json', () => {
    const parsed = parseWorkspace(fixtureJson);
    expect(parsed.workspace.name).toBe('Prometheus + Prettify Platform');
  });

  it('builds element map with all levels', () => {
    const { elements } = parseWorkspace(fixtureJson);

    // People
    expect(elements.get('1')?.name).toBe('Job Seeker');
    expect(elements.get('2')?.name).toBe('Recruiter / ATS');

    // Software Systems
    expect(elements.get('3')?.name).toBe('Prometheus Careers');
    expect(elements.get('7')?.name).toBe('Prettify AI');

    // Containers
    expect(elements.get('8')?.name).toBe('Web Application');
    expect(elements.get('9')?.name).toBe('AI Coach Engine');

    // Components
    expect(elements.get('15')?.name).toBe('Phase State Machine');
    expect(elements.get('18')?.name).toBe('LLM Model Router');
  });

  it('resolves tags as arrays', () => {
    const { elements } = parseWorkspace(fixtureJson);

    const person = elements.get('1')!;
    expect(person.tags).toContain('Person');
    expect(person.tags).toContain('Element');

    const webapp = elements.get('8')!;
    expect(webapp.tags).toContain('WebApp');
    expect(webapp.tags).toContain('Container');
  });

  it('tracks parent IDs', () => {
    const { elements } = parseWorkspace(fixtureJson);

    // Container parent is software system
    expect(elements.get('8')?.parentId).toBe('3');
    // Component parent is container
    expect(elements.get('15')?.parentId).toBe('9');
    // Top-level has no parent
    expect(elements.get('1')?.parentId).toBeUndefined();
  });

  it('builds relationship map', () => {
    const { relationships } = parseWorkspace(fixtureJson);

    expect(relationships.size).toBeGreaterThan(0);

    const rel = relationships.get('20')!;
    expect(rel.sourceId).toBe('1');
    expect(rel.destinationId).toBe('3');
    expect(rel.description).toContain('Submits JD');
  });

  it('throws on invalid JSON', () => {
    expect(() => parseWorkspace('not json')).toThrow();
  });

  it('throws on missing model', () => {
    expect(() => parseWorkspace('{"views":{}}')).toThrow('missing "model"');
  });

  it('throws on missing views', () => {
    expect(() => parseWorkspace('{"model":{}}')).toThrow('missing "views"');
  });
});

describe('listViews', () => {
  it('lists all views with type and title', () => {
    const { workspace } = parseWorkspace(fixtureJson);
    const views = listViews(workspace);

    expect(views.length).toBe(5);

    const keys = views.map((v) => v.key);
    expect(keys).toContain('SystemContext');
    expect(keys).toContain('PrometheusContainers');
    expect(keys).toContain('PrettifyContainers');
    expect(keys).toContain('CoachComponents');
    expect(keys).toContain('ExportComponents');
  });

  it('includes correct view types', () => {
    const { workspace } = parseWorkspace(fixtureJson);
    const views = listViews(workspace);

    const sc = views.find((v) => v.key === 'SystemContext')!;
    expect(sc.type).toBe('SystemContext');

    const cc = views.find((v) => v.key === 'CoachComponents')!;
    expect(cc.type).toBe('Component');
  });
});

describe('validateWorkspace', () => {
  it('returns no errors for valid workspace', () => {
    const errors = validateWorkspace(fixtureJson);
    expect(errors).toHaveLength(0);
  });

  it('reports invalid JSON', () => {
    const errors = validateWorkspace('{bad}');
    expect(errors.length).toBe(1);
    expect(errors[0]).toMatch(/Invalid JSON/);
  });

  it('reports missing model', () => {
    const errors = validateWorkspace('{"views":{}}');
    expect(errors).toContain('Missing "model" field');
  });

  it('reports empty model', () => {
    const errors = validateWorkspace(
      '{"model":{"people":[],"softwareSystems":[]},"views":{"systemContextViews":[{"key":"test"}]}}'
    );
    expect(errors).toContain('Model has no people or software systems');
  });
});
