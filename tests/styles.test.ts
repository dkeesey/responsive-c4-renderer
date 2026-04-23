import { describe, it, expect } from 'vitest';
import {
  resolveElementStyle,
  resolveRelationshipStyle,
  getDefaultElementStyle,
} from '../src/svg/styles.js';
import type { ViewConfiguration } from '../src/types.js';

const testConfig: ViewConfiguration = {
  styles: {
    elements: [
      { tag: 'Person', shape: 'Person', background: '#08427B', color: '#ffffff' },
      { tag: 'Software System', background: '#1168BD', color: '#ffffff' },
      { tag: 'External', background: '#999999', color: '#ffffff' },
      { tag: 'Container', background: '#438DD5', color: '#ffffff' },
      { tag: 'Component', background: '#85BBF0', color: '#000000' },
      { tag: 'WebApp', shape: 'WebBrowser' },
    ],
    relationships: [
      { tag: 'Async', dashed: true, color: '#999' },
    ],
  },
};

describe('resolveElementStyle', () => {
  it('applies Person shape', () => {
    const style = resolveElementStyle(['Element', 'Person'], testConfig);
    expect(style.shape).toBe('Person');
    expect(style.background).toBe('#08427B');
  });

  it('most-specific tag wins for shape', () => {
    // WebApp is more specific than Container
    const style = resolveElementStyle(['Element', 'Container', 'WebApp'], testConfig);
    expect(style.shape).toBe('WebBrowser');
  });

  it('Container overrides Software System background', () => {
    const style = resolveElementStyle(['Element', 'Container'], testConfig);
    expect(style.background).toBe('#438DD5');
  });

  it('External overrides Software System', () => {
    const style = resolveElementStyle(['Element', 'Software System', 'External'], testConfig);
    expect(style.background).toBe('#999999');
  });

  it('Component has dark text', () => {
    const style = resolveElementStyle(['Element', 'Component'], testConfig);
    expect(style.color).toBe('#000000');
    expect(style.background).toBe('#85BBF0');
  });

  it('returns defaults for unknown tags', () => {
    const style = resolveElementStyle(['Unknown'], testConfig);
    const defaults = getDefaultElementStyle();
    expect(style.background).toBe(defaults.background);
  });

  it('works without config', () => {
    const style = resolveElementStyle(['Person']);
    expect(style.background).toBeDefined();
    expect(style.shape).toBe('RoundedBox');
  });
});

describe('resolveRelationshipStyle', () => {
  it('applies dashed style for Async tag', () => {
    const style = resolveRelationshipStyle(['Relationship', 'Async'], testConfig);
    expect(style.dashed).toBe(true);
    expect(style.color).toBe('#999');
  });

  it('returns defaults for unmatched tags', () => {
    const style = resolveRelationshipStyle(['Relationship'], testConfig);
    expect(style.dashed).toBe(false);
    expect(style.color).toBe('#707070');
  });
});
