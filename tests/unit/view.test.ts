import { describe, expect, it } from 'vitest';
import { parseRgb } from '../../src/core/color';
import { COVER_CELL, coverMap, lastDescendants } from '../../src/view/cover';
import { pickLayer } from '../../src/view/pick';
import { page } from './tree';

const solid = { 'background-color': 'rgb(1, 2, 3)' };

describe('pickLayer', () => {
  const p = page([
    { id: 'baixo', box: [400, 300, 200, 200], css: solid },
    { id: 'alto', box: [450, 350, 100, 100], css: { ...solid, position: 'absolute', 'z-index': '1' } },
    { id: 'vidro', box: [0, 0, 1000, 800], css: { position: 'absolute', 'z-index': '2' } },
  ]);
  const down = (x: number, y: number) => ({ origin: { x: x - 500, y: 1000, z: y - 400 }, direction: { x: 0, y: -1, z: 0 } });
  const pick = (x: number, y: number) => {
    const layer = pickLayer(p.layers, down(x, y), { width: 1000, height: 800 }, (level) => level * 30);
    return layer ? p.elements[layer.id]?.id : null;
  };

  it('pega a placa mais alta sob o raio e ignora o acetato', () => {
    expect(pick(500, 400)).toBe('alto');
    expect(pick(410, 310)).toBe('baixo');
  });
  it('sem nada sólido, pega o acetato', () => expect(pick(20, 20)).toBe('vidro'));
  it('raio paralelo à mesa não acerta nada', () => {
    expect(pickLayer(p.layers, { origin: { x: 0, y: 10, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, { width: 1000, height: 800 }, () => 0)).toBeNull();
  });
});

describe('coverMap', () => {
  const p = page([
    { id: 'a', box: [0, 0, 40, 40], css: solid, children: [{ id: 'filho', box: [0, 0, 20, 20], css: solid }] },
    { id: 'b', box: [20, 0, 40, 40], css: { ...solid, position: 'absolute' } },
  ]);
  const size = { width: 1000 / COVER_CELL, height: 800 / COVER_CELL };
  const map = coverMap(p.layers, size);
  const at = (x: number, y: number) => map[(Math.floor(y / COVER_CELL) * size.width + Math.floor(x / COVER_CELL)) * 2];

  it('guarda quem aparece em cada ponto', () => {
    expect([at(8, 8), at(8, 30), at(30, 30)]).toEqual([p.get('filho').id, p.get('a').id, p.get('b').id]);
  });
  it('subárvore é um intervalo de ids', () => {
    expect(lastDescendants(p.layers)).toEqual([3, 2, 2, 3]);
  });
});

describe('parseRgb', () => {
  it('compõe transparência sobre branco', () => {
    expect(parseRgb('rgb(255, 0, 0)')).toEqual([1, 0, 0]);
    expect(parseRgb('rgba(0, 0, 0, 0.5)')).toEqual([0.5, 0.5, 0.5]);
  });
  it('deixa os outros formatos para o canvas', () => expect(parseRgb('oklch(0.7 0.1 200)')).toBeNull());
});
