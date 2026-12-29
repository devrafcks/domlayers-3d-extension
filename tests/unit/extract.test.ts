import { describe, expect, it } from 'vitest';
import { page } from './tree';

const solid = { 'background-color': 'rgb(1, 2, 3)' };

describe('extract', () => {
  it('ignora display none, vazios e o que está fora da janela', () => {
    const p = page([{ id: 'none', css: { display: 'none' } }, { id: 'tiny', box: [0, 0, 1, 1] }, { id: 'far', box: [0, 5000, 100, 100] }, { id: 'ok', css: solid }]);
    expect(p.elements.some((e) => e.id === 'none')).toBe(false);
    expect([p.get('tiny').shown, p.get('far').shown, p.get('ok').shown]).toEqual([false, false, true]);
  });

  it('display: contents some, mas os filhos ficam com o avô', () => {
    const p = page([{ css: { display: 'contents' }, children: [{ id: 'neto' }] }]);
    expect(p.get('neto').parent).toBe(0);
  });

  it('marca quem foi cortado e por quem', () => {
    const p = page([
      { id: 'caixa', css: { 'overflow-x': 'hidden', 'overflow-y': 'hidden' }, box: [0, 0, 100, 100], children: [{ id: 'longo', box: [50, 0, 200, 40] }, { id: 'cabe', box: [0, 0, 50, 50] }] },
    ]);
    expect(p.get('longo').clippedBy).toBe(p.get('caixa').id);
    expect(p.get('longo').clip).toEqual({ x: 50, y: 0, width: 50, height: 40 });
    expect(p.get('cabe').clippedBy).toBeNull();
  });

  it('absolute escapa do overflow de quem não é o bloco de contenção', () => {
    const child = { id: 'solto', css: { position: 'absolute' }, box: [50, 0, 200, 40] as [number, number, number, number] };
    const clip = { 'overflow-x': 'hidden', 'overflow-y': 'hidden' };
    expect(page([{ css: clip, box: [0, 0, 100, 100], children: [child] }]).get('solto').clippedBy).toBeNull();
    expect(page([{ css: { ...clip, position: 'relative' }, box: [0, 0, 100, 100], children: [child] }]).get('solto').clippedBy).not.toBeNull();
    expect(page([{ css: { ...clip, transform: 'matrix(1,0,0,1,0,0)' }, box: [0, 0, 100, 100], children: [{ ...child, css: { position: 'fixed' } }] }]).get('solto').clippedBy).not.toBeNull();
  });

  it('avisa quando o z-index declarado não vale', () => {
    const p = page([{ id: 'a', css: { 'z-index': '50' } }, { id: 'b', css: { 'z-index': '50', position: 'relative' } }]);
    expect([p.get('a').zIgnored, p.get('a').z]).toEqual([true, 0]);
    expect([p.get('b').zIgnored, p.get('b').z]).toEqual([false, 50]);
  });

  it('acima do limite, preserva os contextos e conta o que saiu', () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ id: `n${i}`, css: solid }));
    const p = page([...many, { id: 'ctx', css: { opacity: '.5' }, box: [0, 0, 10, 10] }], { limit: 10 });
    expect(p.layers.filter((l) => l.shown)).toHaveLength(10);
    expect(p.dropped).toBe(42);
    expect(p.get('ctx').shown).toBe(true);
  });

  it('texto solto vira estampa do cartão onde está', () => {
    const p = page([{ id: 'cartao', css: solid, children: [{ id: 'linha', children: [{ id: 'texto', text: 'oi' }] }] }]);
    expect([p.get('linha').shown, p.get('texto').shown]).toEqual([false, false]);
    expect(p.get('cartao')).toMatchObject({ shown: true, skin: 'photo' });
  });
});
