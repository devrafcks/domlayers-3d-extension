import { describe, expect, it } from 'vitest';
import { page } from './tree';

const abs = (z?: number) => ({ position: 'absolute', ...(z == null ? {} : { 'z-index': String(z) }) });
const orderOf = (p: ReturnType<typeof page>, ...ids: string[]) => ids.sort((a, b) => p.get(a).order - p.get(b).order);

describe('ordem de pintura', () => {
  it('segue o Apêndice E: negativo, bloco, float, linha, auto/0, positivo', () => {
    const p = page([
      { id: 'pos2', css: abs(2) },
      { id: 'auto', css: abs() },
      { id: 'inline', css: { display: 'inline' } },
      { id: 'float', css: { float: 'left' } },
      { id: 'block' },
      { id: 'neg', css: abs(-1) },
      { id: 'pos1', css: abs(1) },
    ]);
    expect(orderOf(p, 'pos1', 'pos2', 'auto', 'inline', 'float', 'block', 'neg')).toEqual(['neg', 'block', 'float', 'inline', 'auto', 'pos1', 'pos2']);
  });

  it('z-index 9999 não escapa do contexto do pai', () => {
    const p = page([
      { id: 'a', css: abs(1), children: [{ id: 'preso', css: abs(9999) }] },
      { id: 'b', css: abs(2) },
    ]);
    expect(orderOf(p, 'b', 'preso', 'a')).toEqual(['a', 'preso', 'b']);
  });

  it('filho com z-index escapa de pai posicionado sem z-index', () => {
    const p = page([
      { id: 'a', css: abs(), children: [{ id: 'livre', css: abs(5) }] },
      { id: 'b', css: abs(2) },
    ]);
    expect(orderOf(p, 'livre', 'b', 'a')).toEqual(['a', 'b', 'livre']);
  });

  it('empate mantém a ordem do documento', () => {
    const p = page([{ id: 'x', css: abs(1) }, { id: 'y', css: { opacity: '.5' } }, { id: 'z', css: abs(1) }]);
    expect(orderOf(p, 'z', 'y', 'x')).toEqual(['y', 'x', 'z']);
  });

  it('camada superior vence tudo, na ordem em que aparece', () => {
    const p = page([{ id: 'modal', top: true, css: { position: 'fixed' }, children: [{ id: 'dentro' }] }, { id: 'alto', css: abs(2147483647) }]);
    expect(orderOf(p, 'modal', 'alto', 'dentro')).toEqual(['alto', 'modal', 'dentro']);
  });

  it('toda camada recebe uma posição única', () => {
    const p = page([
      { id: 'a', css: { float: 'left' }, children: [{ css: abs(), children: [{ css: { display: 'inline-block' }, children: [{}] }] }] },
      { id: 'b', css: { display: 'flex' }, children: [{ css: { 'z-index': '3' } }, { css: { 'z-index': '-1' } }, {}] },
    ]);
    expect(new Set(p.layers.map((l) => l.order)).size).toBe(p.layers.length);
  });
});

describe('andares', () => {
  it('só sobe quem cobre alguém', () => {
    const p = page([
      { id: 'a', css: { 'background-color': 'rgb(1, 2, 3)' }, box: [0, 0, 100, 100] },
      { id: 'b', css: { 'background-color': 'rgb(1, 2, 3)' }, box: [200, 0, 100, 100] },
      { id: 'c', box: [50, 0, 200, 50], css: abs(1) },
    ]);
    expect([p.get('a').level, p.get('b').level, p.get('c').level]).toEqual([1, 1, 2]);
    expect(p.levels).toBe(2);
  });
});
