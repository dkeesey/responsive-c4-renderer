/**
 * Responsive SVG wrapper: viewBox, em scaling, readable text at any size.
 *
 * Philosophy: never hide details. Keep everything readable by letting the
 * SVG scale naturally via viewBox. The container controls the size;
 * the diagram keeps all its content.
 */

export interface ResponsiveOptions {
  /** Include embedded CSS for base styling */
  embedCss?: boolean;
}

const DEFAULT_OPTIONS: Required<ResponsiveOptions> = {
  embedCss: true,
};

/**
 * Generate embedded CSS for readable text at any scale.
 * No media queries that hide content — everything stays visible.
 */
export function generateResponsiveCss(): string {
  return `
    /* Base styles — text stays readable via viewBox scaling */
    svg { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .c4-name { font-weight: 600; }
    .c4-desc { opacity: 0.9; }
    .c4-tech { opacity: 0.8; font-style: italic; }
    .c4-rel-label { font-family: inherit; }
    .c4-element { cursor: default; }
    .c4-relationship line { transition: stroke-width 0.2s; }
  `;
}

/**
 * Wrap SVG content in a responsive SVG root element.
 */
export function wrapResponsiveSvg(
  content: string,
  viewBox: { x: number; y: number; width: number; height: number },
  options: ResponsiveOptions = {}
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const css = opts.embedCss ? `<style>${generateResponsiveCss()}</style>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg"
  viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}"
  preserveAspectRatio="xMidYMid meet"
  role="img"
  aria-label="C4 Architecture Diagram"
  style="width: 100%; height: auto; max-width: 100%;">
  ${css}
  ${content}
</svg>`;
}
