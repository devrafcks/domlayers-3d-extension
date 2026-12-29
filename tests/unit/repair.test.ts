import { describe, expect, it } from 'vitest';
import { findProblems } from '../../src/core/problems';
import { cssFor, fixesFor, uncutFor } from '../../src/core/repair';
import { type Node, page } from './tree';

const solid = { 'background-color': 'rgb(1, 2, 3)' };
const abs = (z?: number, more: Record<string, string> = {}) => ({ ...solid, position: 'absolute', ...(z == null ? {} : { 'z-index': String(z) }), ...more });

function fix(nodes: Node[], a = 'a', b = 'b') {
  const p = page(nodes);
  const fixes = fixesFor(p.source, p, p.get(a), p.get(b));
  return { p, fixes, css: fixes.map((f) => cssFor(p.layers, f.changes, 'era').replace(/\s+/g, ' ')) };
}

describe('fixesFor', () => {
  it('sobe a caixa quando o z-index está preso, e oferece outros caminhos', () => {
    const { fixes, css } = fix([{ id: 'caixa', css: abs(1), children: [{ id: 'a', css: abs(9999) }] }, { id: 'b', css: abs(2) }]);
    expect(css[0]).toBe('#caixa { z-index: 3; /* era 1 */ }');
    expect(fixes.map((f) => f.kind)).toEqual(['raise', 'open', 'lower']);
    expect(css[1]).toBe('#caixa { z-index: auto; /* era 1 */ }');
    expect(css[2]).toBe('#b { z-index: 0; /* era 2 */ }');
  });

  it('só dá position a quem já tem z-index suficiente', () => {
    const { css } = fix([{ id: 'a', css: { ...solid, 'z-index': '5' } }, { id: 'b', css: abs(2) }]);
    expect(css[0]).toBe('#a { position: relative; /* era static */ }');
  });

  it('sobe o próprio elemento quando nada o prende', () => {
    expect(fix([{ id: 'a', css: abs(1) }, { id: 'b', css: abs(1) }]).css[0]).toBe('#a { z-index: 2; /* era 1 */ }');
  });

  it('desfaz contexto criado por transform e avisa que muda a aparência', () => {
    const { fixes, css } = fix([{ id: 'cartao', css: { ...solid, transform: 'matrix(1, 0, 0, 1, 0, 0)' }, children: [{ id: 'a', css: abs(50) }] }, { id: 'b', css: { ...solid, opacity: '.9' } }]);
    const open = fixes.findIndex((f) => f.kind === 'open');
    expect(css[open]).toContain('transform: none');
    expect(css[open]).toContain('position: relative');
    expect(fixes[open]?.visual).toBe(true);
  });

  it('não propõe desfazer position: fixed nem vencer a camada superior', () => {
    expect(fix([{ id: 'caixa', css: { ...solid, position: 'fixed', 'z-index': '1' }, children: [{ id: 'a', css: abs(9) }] }, { id: 'b', css: abs(2) }]).fixes.some((f) => f.kind === 'open')).toBe(false);
    expect(fix([{ id: 'a', css: abs(9) }, { id: 'b', top: true, css: solid }]).fixes).toEqual([]);
    expect(fix([{ id: 'b', css: abs(1) }, { id: 'a', css: abs(2) }]).fixes).toEqual([]);
  });

  it('conta quem mais troca de lugar e deixa esse conserto por último', () => {
    const { p, fixes } = fix([{ id: 'caixa', css: abs(1), children: [{ id: 'a', css: abs(9) }] }, { id: 'c', css: abs(2) }, { id: 'b', css: abs(3) }]);
    const raise = fixes.find((f) => f.kind === 'raise');
    expect(raise?.moved).toEqual([p.get('c').id]);
    expect(fixes.at(0)?.moved.length).toBeLessThanOrEqual(fixes.at(-1)?.moved.length ?? 0);
  });

  it('todo conserto proposto funciona mesmo em árvores sorteadas', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let checked = 0;
    for (let round = 0; round < 60; round++) {
      const make = (depth: number): Node => ({
        id: `n${round}-${depth}-${random(1e9)}`,
        css: [abs(random(5)), abs(), { ...solid, opacity: '.5' }, solid, { ...solid, 'z-index': '4' }, abs(-1)][random(6)] as Record<string, string>,
        children: depth > 2 ? [] : Array.from({ length: random(4) }, () => make(depth + 1)),
      });
      const p = page(Array.from({ length: 3 }, () => make(0)));
      const [a, b] = [p.layers[1 + random(p.layers.length - 1)], p.layers[1 + random(p.layers.length - 1)]];
      if (!a || !b || a === b || a.order > b.order) continue;
      for (const { changes } of fixesFor(p.source, p, a, b)) {
        const after = p.reread(changes.map((c) => [p.elements[c.layer] as Element, c.property, c.value]));
        expect(after.layers[a.id]?.order ?? 0).toBeGreaterThan(after.layers[b.id]?.order ?? 0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe('findProblems', () => {
  it('acha preso, ignorado e cortado, uma vez cada', () => {
    const p = page([
      { id: 'caixa', css: abs(1), children: [{ id: 'menu', css: abs(9999), children: [{ id: 'item', css: abs(10000) }] }] },
      { id: 'cartoes', css: abs(2), children: [{ css: solid }] },
      { id: 'selo', css: { ...solid, 'z-index': '5' }, box: [500, 500, 20, 20] },
      { id: 'sino', css: abs(), box: [500, 505, 40, 40] },
      { id: 'tabela', css: { ...solid, 'overflow-x': 'hidden', 'overflow-y': 'hidden', position: 'relative' }, box: [700, 100, 100, 100], children: [{ id: 'acoes', css: abs(20), box: [700, 180, 80, 80] }] },
    ]);
    expect(findProblems(p.layers).map((x) => [x.kind, p.elements[x.layer]?.id, p.elements[x.rival]?.id])).toEqual([
      ['trapped', 'menu', 'cartoes'],
      ['ignored', 'selo', 'sino'],
      ['clipped', 'acoes', 'tabela'],
    ]);
    const acoes = p.get('acoes');
    expect(uncutFor(p.source, p, acoes)[0]?.changes).toMatchObject([{ property: 'overflow', value: 'visible' }]);
  });

  it('página sem defeito não acusa nada', () => {
    expect(findProblems(page([{ id: 'a', css: abs(1) }, { id: 'b', css: abs(2) }]).layers)).toEqual([]);
  });
});
