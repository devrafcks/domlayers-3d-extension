import type { Layer } from '../core/types';

interface Vec {
  x: number;
  y: number;
  z: number;
}
export interface Ray {
  origin: Vec;
  direction: Vec;
}

/**
 * Raio contra o topo de cada placa. São planos horizontais, então dispensa o
 * raycast de triângulos do Three.js. Acetato só ganha se nada sólido foi atingido.
 */
export function pickLayer(layers: readonly Layer[], { origin, direction }: Ray, viewport: { width: number; height: number }, heightOf: (level: number) => number): Layer | null {
  if (Math.abs(direction.y) < 1e-6) return null;
  let solid: { layer: Layer; t: number } | null = null;
  let glass: { layer: Layer; t: number } | null = null;
  for (const layer of layers) {
    const t = (heightOf(layer.level) - origin.y) / direction.y;
    if (t <= 0) continue;
    const x = origin.x + direction.x * t + viewport.width / 2;
    const y = origin.z + direction.z * t + viewport.height / 2;
    const { rect } = layer;
    if (x < rect.x || y < rect.y || x > rect.x + rect.width || y > rect.y + rect.height) continue;
    if (layer.skin === 'glass') {
      if (!glass || t < glass.t) glass = { layer, t };
    } else if (!solid || t < solid.t || (t === solid.t && layer.order > solid.layer.order)) solid = { layer, t };
  }
  if (solid && solid.layer.id !== 0) return solid.layer;
  return glass?.layer ?? solid?.layer ?? null;
}
