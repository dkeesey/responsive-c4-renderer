/**
 * SVG templates for C4 element shapes: Person, Box, WebBrowser, Database.
 * All shapes render name, description, and technology label.
 *
 * Font sizes use SVG coordinate units (not em/px) so they scale
 * proportionally with the viewBox — text stays readable at any container size.
 */

import type { ElementStyle, ResolvedElement, LayoutBox } from '../types.js';

// Font sizes in SVG coordinate units — proportional to node dimensions
const FONT = {
  name: 18,
  desc: 13,
  tech: 12,
  nameLineHeight: 22,
  descLineHeight: 16,
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Wrap text into lines that fit a given width.
 * maxChars is tuned to the node width and font size.
 */
function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (current.length + word.length + 1 > maxChars && current.length > 0) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);

  return lines;
}

function renderTextBlock(
  lines: string[],
  cx: number,
  startY: number,
  lineHeight: number,
  fontSize: number,
  fill: string,
  cssClass: string,
  fontWeight?: string
): string {
  const weight = fontWeight ? ` font-weight="${fontWeight}"` : '';
  return lines
    .map(
      (line, i) =>
        `<text x="${cx}" y="${startY + i * lineHeight}" ` +
        `text-anchor="middle" font-size="${fontSize}"${weight} fill="${fill}" ` +
        `class="${cssClass}">${escapeXml(line)}</text>`
    )
    .join('\n    ');
}

/**
 * Render a Person shape: rounded rectangle with circle head.
 */
export function renderPerson(
  el: ResolvedElement,
  box: LayoutBox,
  style: ElementStyle
): string {
  const cx = box.x + box.width / 2;
  const bg = style.background ?? '#08427B';
  const fg = style.color ?? '#ffffff';

  // Human figure proportions
  const headR = 16;
  const headCY = box.y + headR + 4;
  const shoulderY = headCY + headR + 2;
  const torsoW = 40;
  const torsoH = 28;
  const armW = 14;
  const hipY = shoulderY + torsoH;
  const legH = 20;
  const legW = 12;
  const figureBottom = hipY + legH;

  // Card starts below figure
  const cardTop = figureBottom + 6;
  const cardHeight = box.height - (cardTop - box.y) - 4;

  const nameLines = wrapText(el.name, Math.floor(box.width / 12));
  const descLines = el.description ? wrapText(el.description, Math.floor(box.width / 8)) : [];
  const techLabel = el.technology ? `[${el.technology}]` : '';

  const nameBlockH = nameLines.length * FONT.nameLineHeight;
  const descStartY = cardTop + 24 + nameBlockH + 4;

  return `<g class="c4-element c4-person" data-id="${el.id}">
    <!-- Human figure -->
    <circle cx="${cx}" cy="${headCY}" r="${headR}" fill="${bg}" />
    <rect x="${cx - torsoW / 2}" y="${shoulderY}" width="${torsoW}" height="${torsoH}" rx="4" fill="${bg}" />
    <rect x="${cx - torsoW / 2 - armW}" y="${shoulderY}" width="${armW}" height="${torsoH - 4}" rx="4" fill="${bg}" />
    <rect x="${cx + torsoW / 2}" y="${shoulderY}" width="${armW}" height="${torsoH - 4}" rx="4" fill="${bg}" />
    <rect x="${cx - torsoW / 4 - legW / 2}" y="${hipY}" width="${legW}" height="${legH}" rx="4" fill="${bg}" />
    <rect x="${cx + torsoW / 4 - legW / 2}" y="${hipY}" width="${legW}" height="${legH}" rx="4" fill="${bg}" />
    <!-- Info card -->
    <rect x="${box.x}" y="${cardTop}" width="${box.width}" height="${cardHeight}" rx="6" fill="${bg}" />
    ${renderTextBlock(nameLines, cx, cardTop + 24, FONT.nameLineHeight, FONT.name, fg, 'c4-name', '600')}
    ${descLines.length > 0 ? renderTextBlock(descLines, cx, descStartY, FONT.descLineHeight, FONT.desc, fg, 'c4-desc') : ''}
    ${techLabel ? `<text x="${cx}" y="${box.y + box.height - 12}" text-anchor="middle" font-size="${FONT.tech}" fill="${fg}" class="c4-tech" font-style="italic">${escapeXml(techLabel)}</text>` : ''}
  </g>`;
}

/**
 * Render a WebBrowser shape: rectangle with browser chrome (address bar hint).
 */
export function renderWebBrowser(
  el: ResolvedElement,
  box: LayoutBox,
  style: ElementStyle
): string {
  const bg = style.background ?? '#438DD5';
  const fg = style.color ?? '#ffffff';
  const chromeH = 30;
  const cx = box.x + box.width / 2;

  const nameLines = wrapText(el.name, Math.floor(box.width / 12));
  const descLines = el.description ? wrapText(el.description, Math.floor(box.width / 8)) : [];
  const techLabel = el.technology ? `[${el.technology}]` : '';

  const nameStartY = box.y + chromeH + 28;
  const nameBlockH = nameLines.length * FONT.nameLineHeight;
  const descStartY = nameStartY + nameBlockH + 6;

  return `<g class="c4-element c4-webbrowser" data-id="${el.id}">
    <rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="8" fill="${bg}" />
    <rect x="${box.x}" y="${box.y}" width="${box.width}" height="${chromeH}" rx="8" fill="${bg}" opacity="0.7" />
    <circle cx="${box.x + 16}" cy="${box.y + chromeH / 2}" r="5" fill="${fg}" opacity="0.5" />
    <circle cx="${box.x + 32}" cy="${box.y + chromeH / 2}" r="5" fill="${fg}" opacity="0.5" />
    <circle cx="${box.x + 48}" cy="${box.y + chromeH / 2}" r="5" fill="${fg}" opacity="0.5" />
    <rect x="${box.x + 64}" y="${box.y + 8}" width="${box.width - 80}" height="${chromeH - 16}" rx="4" fill="${fg}" opacity="0.2" />
    ${renderTextBlock(nameLines, cx, nameStartY, FONT.nameLineHeight, FONT.name, fg, 'c4-name', '600')}
    ${descLines.length > 0 ? renderTextBlock(descLines, cx, descStartY, FONT.descLineHeight, FONT.desc, fg, 'c4-desc') : ''}
    ${techLabel ? `<text x="${cx}" y="${box.y + box.height - 12}" text-anchor="middle" font-size="${FONT.tech}" fill="${fg}" class="c4-tech" font-style="italic">${escapeXml(techLabel)}</text>` : ''}
  </g>`;
}

/**
 * Render a Database shape: cylinder (rect with elliptical top/bottom).
 */
export function renderDatabase(
  el: ResolvedElement,
  box: LayoutBox,
  style: ElementStyle
): string {
  const bg = style.background ?? '#438DD5';
  const fg = style.color ?? '#ffffff';
  const cx = box.x + box.width / 2;
  const rx = box.width / 2;
  const ry = 20;

  const nameLines = wrapText(el.name, Math.floor(box.width / 12));
  const descLines = el.description ? wrapText(el.description, Math.floor(box.width / 8)) : [];
  const techLabel = el.technology ? `[${el.technology}]` : '';

  const nameStartY = box.y + ry + 30;
  const nameBlockH = nameLines.length * FONT.nameLineHeight;
  const descStartY = nameStartY + nameBlockH + 6;

  return `<g class="c4-element c4-database" data-id="${el.id}">
    <rect x="${box.x}" y="${box.y + ry}" width="${box.width}" height="${box.height - 2 * ry}" fill="${bg}" />
    <ellipse cx="${cx}" cy="${box.y + ry}" rx="${rx}" ry="${ry}" fill="${bg}" />
    <ellipse cx="${cx}" cy="${box.y + box.height - ry}" rx="${rx}" ry="${ry}" fill="${bg}" />
    <ellipse cx="${cx}" cy="${box.y + ry}" rx="${rx}" ry="${ry}" fill="${bg}" opacity="0.8" stroke="${fg}" stroke-width="0.5" stroke-opacity="0.3" />
    ${renderTextBlock(nameLines, cx, nameStartY, FONT.nameLineHeight, FONT.name, fg, 'c4-name', '600')}
    ${descLines.length > 0 ? renderTextBlock(descLines, cx, descStartY, FONT.descLineHeight, FONT.desc, fg, 'c4-desc') : ''}
    ${techLabel ? `<text x="${cx}" y="${box.y + box.height - ry - 8}" text-anchor="middle" font-size="${FONT.tech}" fill="${fg}" class="c4-tech" font-style="italic">${escapeXml(techLabel)}</text>` : ''}
  </g>`;
}

/**
 * Render a default rounded rectangle element.
 */
export function renderBox(
  el: ResolvedElement,
  box: LayoutBox,
  style: ElementStyle
): string {
  const bg = style.background ?? '#438DD5';
  const fg = style.color ?? '#ffffff';
  const cx = box.x + box.width / 2;

  const nameLines = wrapText(el.name, Math.floor(box.width / 12));
  const descLines = el.description ? wrapText(el.description, Math.floor(box.width / 8)) : [];
  const techLabel = el.technology ? `[${el.technology}]` : '';

  const nameStartY = box.y + 34;
  const nameBlockH = nameLines.length * FONT.nameLineHeight;
  const descStartY = nameStartY + nameBlockH + 6;

  return `<g class="c4-element c4-box" data-id="${el.id}">
    <rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="10" fill="${bg}" />
    ${renderTextBlock(nameLines, cx, nameStartY, FONT.nameLineHeight, FONT.name, fg, 'c4-name', '600')}
    ${descLines.length > 0 ? renderTextBlock(descLines, cx, descStartY, FONT.descLineHeight, FONT.desc, fg, 'c4-desc') : ''}
    ${techLabel ? `<text x="${cx}" y="${box.y + box.height - 14}" text-anchor="middle" font-size="${FONT.tech}" fill="${fg}" class="c4-tech" font-style="italic">${escapeXml(techLabel)}</text>` : ''}
  </g>`;
}

/**
 * Render an element using the appropriate shape based on style/tags.
 */
export function renderElement(
  el: ResolvedElement,
  box: LayoutBox,
  style: ElementStyle
): string {
  const shape = style.shape ?? 'RoundedBox';

  switch (shape) {
    case 'Person':
      return renderPerson(el, box, style);
    case 'WebBrowser':
      return renderWebBrowser(el, box, style);
    case 'Cylinder':
      return renderDatabase(el, box, style);
    default:
      if (el.tags.includes('Database')) {
        return renderDatabase(el, box, style);
      }
      return renderBox(el, box, style);
  }
}
