import type { Layer } from '../core/types';

/** Lado da célula, em pixels da página. */
export const COVER_CELL = 4;

/**
 * Mapa de quem aparece em cada ponto da foto: [id, ordem de pintura] da camada
 * opaca mais alta. O shader usa isso para não estampar numa placa coberta a
 * imagem de quem está na frente dela.
 */
export function coverMap(layers: readonly Layer[], size: { width: number; height: number }): Float32Array<ArrayBuffer> {
  const map = new Float32Array(size.width * size.height * 2);
  const opaque = layers.filter((l) => l.clip.width > 0 && l.clip.height > 0 && isOpaque(l)).sort((a, b) => a.order - b.order);
  for (const layer of opaque) {
    const x0 = Math.max(0, Math.round(layer.clip.x / COVER_CELL));
    const x1 = Math.min(size.width, Math.round((layer.clip.x + layer.clip.width) / COVER_CELL));
    const y0 = Math.max(0, Math.round(layer.clip.y / COVER_CELL));
    const y1 = Math.min(size.height, Math.round((layer.clip.y + layer.clip.height) / COVER_CELL));
    for (let y = y0; y < y1; y++) {
      for (let i = (y * size.width + x0) * 2, end = (y * size.width + x1) * 2; i < end; i += 2) {
        map[i] = layer.id;
        map[i + 1] = layer.order;
      }
    }
  }
  return map;
}

function isOpaque({ tag, color, skin }: Layer): boolean {
  if (tag === 'img' || tag === 'video' || tag === 'iframe') return true;
  return skin !== 'glass' && color !== '' && color !== 'transparent' && !/[,/]\s*0(\.\d+)?\)$/.test(color);
}

/** Os ids seguem a ordem do documento, então cada subárvore é um intervalo. */
export function lastDescendants(layers: readonly Layer[]): number[] {
  const last = layers.map((l) => l.id);
  for (let i = layers.length - 1; i > 0; i--) {
    const layer = layers[i];
    if (layer && layer.parent >= 0) last[layer.parent] = Math.max(last[layer.parent] ?? 0, last[i] ?? i);
  }
  return last;
}
