import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseWorkspace } from '../src/parser.js';
import { renderView, renderAllViews } from '../src/renderer.js';

const fixturePath = join(import.meta.dirname, 'fixtures', 'workspace.json');
const fixtureJson = readFileSync(fixturePath, 'utf-8');

describe('renderView', () => {
  it('renders SystemContext view as SVG', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.key).toBe('SystemContext');
    expect(result.svg).toContain('<svg');
    expect(result.svg).toContain('</svg>');
  });

  it('includes viewBox for responsive scaling', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toMatch(/viewBox="[\d\s.-]+"/);
  });

  it('includes preserveAspectRatio', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('preserveAspectRatio="xMidYMid meet"');
  });

  it('uses SVG coordinate units for font sizes (not px/em)', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    // Should use bare numbers (SVG coordinate units) for font-size
    expect(result.svg).toMatch(/font-size="\d+"/);
    // Should NOT have font-size in px or em
    expect(result.svg).not.toMatch(/font-size="\d+px"/);
    expect(result.svg).not.toMatch(/font-size="[\d.]+em"/);
  });

  it('embeds base CSS styles (no detail suppression)', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('<style>');
    expect(result.svg).toContain('.c4-name');
    expect(result.svg).toContain('font-weight');
    // Should NOT hide details via media queries
    expect(result.svg).not.toContain('display: none');
  });

  it('renders Person elements with correct shape', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('c4-person');
    expect(result.svg).toContain('Job Seeker');
  });

  it('renders element names and descriptions', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('Prometheus Careers');
    expect(result.svg).toContain('Prettify AI');
  });

  it('renders relationships with arrows', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('c4-relationship');
    expect(result.svg).toContain('marker-end');
    expect(result.svg).toContain('arrowhead');
  });

  it('renders container view with WebBrowser shape', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'PrometheusContainers');

    expect(result.svg).toContain('c4-webbrowser');
    expect(result.svg).toContain('Web Application');
  });

  it('renders component view', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'CoachComponents');

    expect(result.svg).toContain('Phase State Machine');
    expect(result.svg).toContain('System Prompt Builder');
  });

  it('throws for unknown view key', () => {
    const parsed = parseWorkspace(fixtureJson);
    expect(() => renderView(parsed, 'NonexistentView')).toThrow('not found');
  });

  it('includes aria-label for accessibility', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('aria-label');
    expect(result.svg).toContain('role="img"');
  });

  it('sets width 100% for responsive container fit', () => {
    const parsed = parseWorkspace(fixtureJson);
    const result = renderView(parsed, 'SystemContext');

    expect(result.svg).toContain('width: 100%');
    expect(result.svg).toContain('height: auto');
  });
});

describe('renderAllViews', () => {
  it('renders all 5 views', () => {
    const parsed = parseWorkspace(fixtureJson);
    const results = renderAllViews(parsed);

    expect(results.length).toBe(5);

    const keys = results.map((r) => r.key);
    expect(keys).toContain('SystemContext');
    expect(keys).toContain('PrometheusContainers');
    expect(keys).toContain('CoachComponents');
    expect(keys).toContain('ExportComponents');
  });

  it('all views have valid SVG', () => {
    const parsed = parseWorkspace(fixtureJson);
    const results = renderAllViews(parsed);

    for (const result of results) {
      expect(result.svg).toContain('<svg');
      expect(result.svg).toContain('viewBox');
      expect(result.svg).toContain('</svg>');
    }
  });
});
