import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const projectRoot = join(import.meta.dirname, '..');
const fixturePath = join(import.meta.dirname, 'fixtures', 'workspace.json');
const cliPath = join(projectRoot, 'dist', 'cli.js');

function runCli(...args: string[]): string {
  return execFileSync('node', [cliPath, ...args], {
    encoding: 'utf-8',
    cwd: projectRoot,
  });
}

// These tests require the project to be built first
describe('CLI', () => {
  it('shows help with --help', () => {
    const output = runCli('--help');
    expect(output).toContain('responsive-c4');
    expect(output).toContain('render');
    expect(output).toContain('list');
    expect(output).toContain('validate');
    expect(output).toContain('serve');
  });

  it('lists views', () => {
    const output = runCli('list', fixturePath);
    expect(output).toContain('SystemContext');
    expect(output).toContain('PrometheusContainers');
    expect(output).toContain('5 view(s) found');
  });

  it('validates workspace', () => {
    const output = runCli('validate', fixturePath);
    expect(output).toContain('valid');
  });

  it('renders all views to output directory', () => {
    const outDir = join(projectRoot, 'test-output');
    if (existsSync(outDir)) rmSync(outDir, { recursive: true });

    const output = runCli('render', fixturePath, '-o', outDir);
    expect(output).toContain('Rendered 5 view(s)');

    expect(existsSync(join(outDir, 'SystemContext.svg'))).toBe(true);
    expect(existsSync(join(outDir, 'PrometheusContainers.svg'))).toBe(true);
    expect(existsSync(join(outDir, 'CoachComponents.svg'))).toBe(true);

    // Verify SVG content
    const svg = readFileSync(join(outDir, 'SystemContext.svg'), 'utf-8');
    expect(svg).toContain('viewBox');
    expect(svg).toContain('preserveAspectRatio');

    // Cleanup
    rmSync(outDir, { recursive: true });
  });

  it('renders single view', () => {
    const outDir = join(projectRoot, 'test-output-single');
    if (existsSync(outDir)) rmSync(outDir, { recursive: true });

    const output = runCli('render', fixturePath, '--view', 'SystemContext', '-o', outDir);
    expect(output).toContain('SystemContext');

    expect(existsSync(join(outDir, 'SystemContext.svg'))).toBe(true);
    // Other views should NOT be rendered
    expect(existsSync(join(outDir, 'PrometheusContainers.svg'))).toBe(false);

    rmSync(outDir, { recursive: true });
  });

  it('errors on missing file', () => {
    expect(() => runCli('render', '/tmp/nonexistent.json')).toThrow();
  });

  it('errors on unknown command', () => {
    try {
      runCli('badcommand', fixturePath);
      expect.unreachable('should have thrown');
    } catch (e: any) {
      expect(e.status).not.toBe(0);
    }
  });
});
