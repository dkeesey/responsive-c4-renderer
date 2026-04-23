# responsive-c4-renderer

Zero-dependency CLI that renders [Structurizr](https://structurizr.com/) `workspace.json` exports into responsive, mobile-friendly C4 architecture diagrams as SVG.

## The Problem

Structurizr's static site export renders C4 diagrams with JointJS (2.5MB JavaScript), producing fixed-pixel SVGs with absolute font sizes. These diagrams don't scale, don't work on mobile, and can't be embedded in responsive web pages without iframes.

## The Solution

`responsive-c4` takes the same `workspace.json` and produces lightweight SVGs (3-11KB) with:

- **`viewBox`** for responsive scaling to any container size
- **`em` font units** instead of fixed pixels
- **CSS media queries** embedded in the SVG for progressive detail suppression
- **`preserveAspectRatio`** for proper centering
- **Zero runtime dependencies** - just Node.js built-ins

## Installation

```bash
npm install -g responsive-c4-renderer
```

Or use directly:

```bash
npx responsive-c4-renderer render workspace.json -o output/
```

## Usage

```bash
# Render all views to SVG files
responsive-c4 render workspace.json -o output/

# Render a specific view
responsive-c4 render workspace.json --view SystemContext -o output/

# List available views
responsive-c4 list workspace.json

# Validate workspace.json
responsive-c4 validate workspace.json

# Dev server with live reload
responsive-c4 serve workspace.json --port 3000
```

## How It Works

### Input

Standard Structurizr `workspace.json` - the same file you get from `structurizr export` or the Structurizr Lite Docker container. Write your architecture in [Structurizr DSL](https://docs.structurizr.com/dsl), export to JSON, render to responsive SVG.

### Auto-Layout

When element positions are all `(0, 0)` (as with `autoLayout` in DSL), the renderer computes positions using a rank-based topological sort. Elements with no incoming edges go in rank 0, their targets in rank 1, etc. Respects `rankDirection` and `nodeSeparation` from the view config.

### Style Resolution

Styles are resolved by tag specificity. Given an element tagged `"Element,Container,WebApp"`, the renderer matches against the styles array. More specific tags (`WebApp`) override less specific ones (`Container` > `Element`).

### Responsive Behavior

SVGs embed CSS media queries that progressively hide detail at smaller viewports:

- **< 600px**: Descriptions hidden
- **< 500px**: Relationship labels hidden
- **< 400px**: Technology labels hidden

Element names and shapes always remain visible.

### Supported Shapes

| Shape | Tag/Style | Rendering |
|-------|-----------|-----------|
| Person | `shape: Person` | Circle head + rounded body |
| WebBrowser | `shape: WebBrowser` | Browser chrome with dots + address bar |
| Database/Cylinder | `shape: Cylinder` or `Database` tag | Elliptical top/bottom caps |
| Box (default) | Any other | Rounded rectangle |

## Development

```bash
npm install
npm run build
npm test
```

## Architecture

```
src/
  cli.ts              - Entry point, parseArgs, command routing
  parser.ts           - workspace.json → typed model with element/relationship maps
  layout.ts           - Rank-based auto-layout engine
  renderer.ts         - Orchestrates layout + styles + SVG generation
  types.ts            - Full TypeScript types for workspace.json schema
  svg/
    elements.ts       - SVG templates for Person, Box, WebBrowser, Database
    relationships.ts  - Arrow/line SVG with labels
    styles.ts         - Tag-based style resolution (most-specific wins)
    responsive.ts     - viewBox, em scaling, CSS media queries
```

## License

MIT
