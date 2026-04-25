#!/usr/bin/env node

/**
 * responsive-c4 CLI — Zero-dependency C4 diagram renderer
 *
 * Commands:
 *   render <workspace.json> [-o output/] [--view key]
 *   list <workspace.json>
 *   validate <workspace.json>
 *   serve <workspace.json> [--port 3000]
 */

import { parseArgs } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, basename, dirname } from 'node:path';
import { createServer } from 'node:http';

import { parseWorkspace, listViews, validateWorkspace } from './parser.js';
import { renderView, renderAllViews } from './renderer.js';

interface CliOptions {
  output?: string;
  view?: string;
  port?: number;
  help?: boolean;
}

function printUsage(): void {
  console.log(`
responsive-c4 — Responsive C4 diagram renderer

Usage:
  responsive-c4 render <workspace.json> [-o output/] [--view key]
  responsive-c4 list <workspace.json>
  responsive-c4 validate <workspace.json>
  responsive-c4 serve <workspace.json> [--port 3000]

Commands:
  render     Render workspace views to responsive SVG files
  list       List all available views in the workspace
  validate   Validate a workspace.json file
  serve      Start a dev server with live reload

Options:
  -o, --output   Output directory (default: ./output)
  --view         Render only a specific view by key
  --port         Dev server port (default: 3000)
  -h, --help     Show this help
`);
}

async function cmdRender(file: string, opts: CliOptions): Promise<void> {
  const json = await readFile(file, 'utf-8');
  const parsed = parseWorkspace(json);

  const outputDir = opts.output ?? './output';
  await mkdir(outputDir, { recursive: true });

  if (opts.view) {
    const result = renderView(parsed, opts.view);
    const outPath = join(outputDir, `${result.key}.svg`);
    await writeFile(outPath, result.svg, 'utf-8');
    console.log(`  ${result.key} → ${outPath}`);
  } else {
    const results = renderAllViews(parsed);
    for (const result of results) {
      const outPath = join(outputDir, `${result.key}.svg`);
      await writeFile(outPath, result.svg, 'utf-8');
      console.log(`  ${result.key} → ${outPath}`);
    }
    console.log(`\nRendered ${results.length} view(s) to ${outputDir}/`);
  }
}

async function cmdList(file: string): Promise<void> {
  const json = await readFile(file, 'utf-8');
  const parsed = parseWorkspace(json);
  const views = listViews(parsed.workspace);

  console.log(`\nViews in ${basename(file)}:\n`);
  for (const v of views) {
    console.log(`  [${v.type}] ${v.key} — ${v.title}`);
  }
  console.log(`\n${views.length} view(s) found`);
}

async function cmdValidate(file: string): Promise<void> {
  const json = await readFile(file, 'utf-8');
  const errors = validateWorkspace(json);

  if (errors.length === 0) {
    console.log(`${basename(file)}: valid`);
  } else {
    console.error(`${basename(file)}: ${errors.length} error(s)\n`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
}

async function cmdServe(file: string, opts: CliOptions): Promise<void> {
  const port = opts.port ?? 3000;

  const server = createServer(async (req, res) => {
    try {
      const json = await readFile(file, 'utf-8');
      const parsed = parseWorkspace(json);

      if (req.url === '/' || req.url === '/index.html') {
        const views = listViews(parsed.workspace);
        const links = views
          .map((v) => `<li><a href="/view/${v.key}">${v.key}</a> — ${v.title} (${v.type})</li>`)
          .join('\n');

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html>
<html><head><title>responsive-c4</title>
<style>body{font-family:system-ui;max-width:800px;margin:2em auto;padding:0 1em}
a{color:#1168BD}li{margin:0.5em 0}</style></head>
<body><h1>responsive-c4</h1><h2>${parsed.workspace.name}</h2>
<ul>${links}</ul></body></html>`);
        return;
      }

      const viewMatch = req.url?.match(/^\/view\/([^?]+)(\?.*)?$/);
      if (viewMatch) {
        const viewKey = decodeURIComponent(viewMatch[1]);
        const urlParams = new URLSearchParams(viewMatch[2] ?? '');
        const maxCols = urlParams.get('cols') ? parseInt(urlParams.get('cols')!, 10) : undefined;
        const result = renderView(parsed, viewKey, { maxColumns: maxCols });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html>
<html><head><title>${result.title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box}
body{margin:0;padding:0.5em;font-family:system-ui;background:#f5f5f5}
h1{font-size:1.2em;color:#333;margin:0.5em 0 0.25em}
p{margin:0.25em 0}
.diagram{background:white;border-radius:8px;padding:0.5em;box-shadow:0 2px 8px rgba(0,0,0,0.1);overflow:visible}
.diagram svg{display:block;width:100%;height:auto}
</style></head>
<body><h1>${result.title}</h1><p>${result.description}</p>
<div class="diagram">${result.svg}</div>
<p><a href="/">← Back to index</a></p></body></html>`);
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    } catch (err) {
      res.writeHead(500);
      res.end(`Error: ${(err as Error).message}`);
    }
  });

  server.listen(port, () => {
    console.log(`\nresponsive-c4 dev server running at http://localhost:${port}`);
    console.log(`Watching: ${file}\n`);
  });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    printUsage();
    process.exit(0);
  }

  const command = args[0];
  const rest = args.slice(1);

  const { values, positionals } = parseArgs({
    args: rest,
    options: {
      output: { type: 'string', short: 'o' },
      view: { type: 'string' },
      port: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    allowPositionals: true,
  });

  if (values.help) {
    printUsage();
    process.exit(0);
  }

  const file = positionals[0];
  if (!file) {
    console.error('Error: workspace.json file path required');
    process.exit(1);
  }

  const opts: CliOptions = {
    output: values.output as string | undefined,
    view: values.view as string | undefined,
    port: values.port ? parseInt(values.port as string, 10) : undefined,
  };

  switch (command) {
    case 'render':
      await cmdRender(file, opts);
      break;
    case 'list':
      await cmdList(file);
      break;
    case 'validate':
      await cmdValidate(file);
      break;
    case 'serve':
      await cmdServe(file, opts);
      break;
    default:
      console.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
