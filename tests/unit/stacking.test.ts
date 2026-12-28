import { describe, expect, it } from 'vitest';
import { stackingReasons } from '../../src/core/stacking';
import { style } from './tree';

const reasons = (css: Record<string, string>, extra: { parentDisplay?: string; animated?: string[]; topLayer?: boolean; isRoot?: boolean } = {}) =>
  stackingReasons({ style: style(css), parentDisplay: 'block', isRoot: false, topLayer: false, animated: [], ...extra }).map((r) => r.property);

describe('stackingReasons', () => {
  it.each([
    [{ position: 'relative', 'z-index': '0' }, 'z-index'],
    [{ position: 'fixed' }, 'position'],
    [{ position: 'sticky' }, 'position'],
    [{ opacity: '0.9' }, 'opacity'],
    [{ transform: 'matrix(1, 0, 0, 1, 0, 0)' }, 'transform'],
    [{ filter: 'blur(1px)' }, 'filter'],
    [{ isolation: 'isolate' }, 'isolation'],
    [{ 'mix-blend-mode': 'multiply' }, 'mix-blend-mode'],
    [{ contain: 'layout style' }, 'contain'],
    [{ 'content-visibility': 'auto' }, 'content-visibility'],
    [{ 'will-change': 'scroll-position, transform' }, 'will-change'],
  ])('%o cria contexto por %s', (css, property) => {
    expect(reasons(css as Record<string, string>)).toEqual([property]);
  });

  it.each([
    [{ position: 'relative' }],
    [{ 'z-index': '50' }],
    [{ contain: 'size' }],
    [{ contain: 'style' }],
    [{ 'container-type': 'inline-size' }],
    [{ 'will-change': 'top, z-index' }],
    [{ 'overflow-x': 'hidden' }],
    [{ filter: 'none', transform: 'none', opacity: '1' }],
  ])('%o não cria', (css) => {
    expect(reasons(css as Record<string, string>)).toEqual([]);
  });

  it('z-index vale em item de flex e grid, mesmo sem position', () => {
    expect(reasons({ 'z-index': '1' }, { parentDisplay: 'inline-flex' })).toEqual(['z-index']);
    expect(reasons({ 'z-index': '1' }, { parentDisplay: 'grid' })).toEqual(['z-index']);
    expect(reasons({ 'z-index': '1' }, { parentDisplay: 'table' })).toEqual([]);
  });

  it('junta todos os motivos', () => {
    expect(reasons({ position: 'absolute', 'z-index': '3', opacity: '.5', filter: 'blur(2px)' })).toEqual(['z-index', 'opacity', 'filter']);
  });

  it('animação de transform conta; de cor, não; e não repete motivo', () => {
    expect(reasons({}, { animated: ['transform'] })).toEqual(['animation']);
    expect(reasons({}, { animated: ['color'] })).toEqual([]);
    expect(reasons({ opacity: '.5' }, { animated: ['opacity'] })).toEqual(['opacity']);
  });

  it('raiz e camada superior', () => {
    expect(reasons({}, { isRoot: true })).toEqual(['html']);
    expect(reasons({}, { topLayer: true })).toEqual(['overlay']);
  });
});
