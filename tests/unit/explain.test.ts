import { describe, expect, it } from 'vitest';
import { compareLayers, contextChain, neighbours } from '../../src/core/explain';
import { messages, reasonText } from '../../src/ui/i18n';
import { phrase } from '../../src/ui/phrases';
import { type Node, page } from './tree';

const abs = (z?: number) => ({ position: 'absolute', ...(z == null ? {} : { 'z-index': String(z) }) });
function versus(nodes: Node[], a: string, b: string) {
  const p = page(nodes);
  const result = compareLayers(p.layers, p.get(a), p.get(b));
  return { p, winner: p.elements[result.upper]?.id, why: result.why, text: phrase(messages('pt-BR'), p.layers, result).join(' ') };
}

describe('compareLayers', () => {
  it('explica o z-index 9999 preso', () => {
    const { winner, why, text } = versus([{ id: 'a', css: abs(1), children: [{ id: 'preco', css: abs(9999) }] }, { id: 'b', css: abs(2) }], 'preco', 'b');
    expect(winner).toBe('b');
    expect(why).toMatchObject({ rule: 'z', upperZ: 2, lowerZ: 1, trapped: true });
    expect(text).toContain('z-index 9999 de #preco não ajuda');
    expect(text).toContain('Aumente o z-index de #a');
  });

  it('dá a mesma resposta nas duas direções', () => {
    const nodes = [{ id: 'a', css: abs(3) }, { id: 'b', css: abs(2) }];
    expect(versus(nodes, 'a', 'b').why).toEqual(versus(nodes, 'b', 'a').why);
  });

  it.each<[string, Node[], string, string]>([
    ['topLayer', [{ id: 'a', top: true }, { id: 'b', css: abs(9) }], 'a', 'topLayer'],
    ['filho', [{ id: 'b', children: [{ id: 'a' }] }], 'a', 'child'],
    ['negativo', [{ id: 'b', css: abs(-1) }, { id: 'a' }], 'a', 'negative'],
    ['posicionado', [{ id: 'a', css: { opacity: '.9' } }, { id: 'b' }], 'a', 'layered'],
    ['empate', [{ id: 'b', css: abs(4) }, { id: 'a', css: abs(4) }], 'a', 'order'],
    ['fluxo', [{ id: 'a', css: { float: 'left' } }, { id: 'b' }], 'a', 'flow'],
  ])('reconhece %s', (_, nodes, winner, rule) => {
    const result = versus(nodes, 'a', 'b');
    expect(result.winner).toBe(winner);
    expect(result.why.rule).toBe(rule);
    expect(result.text).not.toMatch(/\{\d\}|undefined/);
  });

  it('conteúdo comum dentro de um posicionado é representado por ele', () => {
    const { why } = versus([{ id: 'pai', css: abs(), children: [{ id: 'a' }] }, { id: 'b' }], 'a', 'b');
    expect(why).toMatchObject({ rule: 'layered', branch: 1 });
  });
});

describe('contextos e vizinhos', () => {
  const p = page([{ id: 'fora', css: abs(1), children: [{ children: [{ id: 'meio', css: { opacity: '.5' }, children: [{ id: 'dentro' }] }] }] }, { id: 'topo', css: abs(7) }]);

  it('a cadeia vai de dentro até a raiz, só com contextos', () => {
    expect(contextChain(p.layers, p.get('dentro')).map((l) => p.elements[l.id]?.id || 'raiz')).toEqual(['meio', 'fora', 'raiz']);
  });

  it('vizinhos não incluem a própria linhagem', () => {
    p.get('topo').skin = 'flat';
    expect(neighbours(p.layers, p.get('dentro')).above.map((l) => l.id)).toEqual([p.get('topo').id]);
  });
});

it('traduções têm as mesmas lacunas nos dois idiomas', () => {
  const pt = messages('pt-BR');
  const en = messages('en-US');
  for (const key of Object.keys(pt) as (keyof typeof pt)[]) expect(en[key].match(/\{\d\}/g)?.sort() ?? [], key).toEqual(pt[key].match(/\{\d\}/g)?.sort() ?? []);
  expect(reasonText(pt, { kind: 'item', property: 'z-index', value: '2' })).toBe('z-index: 2, item de flex ou grid');
});
