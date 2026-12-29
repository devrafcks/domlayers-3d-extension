import { compareLayers, culprit, neighbours } from './explain';
import type { Layer } from './types';

/** Um defeito de empilhamento que dá para apontar sem saber a intenção de quem escreveu a página. */
export interface Problem {
  kind: 'trapped' | 'ignored' | 'clipped';
  layer: number;
  /** Quem cobre (trapped, ignored) ou quem corta (clipped). */
  rival: number;
}

const MAX = 20;
/** Menos que isto escondido costuma ser sombra ou arredondamento. */
const MIN_HIDDEN = 0.08;

export function findProblems(layers: readonly Layer[]): Problem[] {
  const found: Problem[] = [];
  const seen = new Set<string>();
  const add = (problem: Problem, key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    found.push(problem);
  };

  for (const layer of layers) {
    if (!layer.shown || layer.id === 0 || layer.zIndex === 'auto' || layer.zIndex <= 0) continue;
    const { above } = neighbours(layers, layer, Infinity);
    if (layer.zIgnored) {
      const rival = above[0];
      if (rival) add({ kind: 'ignored', layer: layer.id, rival: culprit(layers, layer, rival).id }, `i${layer.id}`);
      continue;
    }
    for (const rival of above) {
      const { why } = compareLayers(layers, layer, rival);
      if (!('trapped' in why) || !why.trapped) continue;
      // Itens do mesmo menu, presos na mesma caixa, contam uma vez só.
      add({ kind: 'trapped', layer: layer.id, rival: culprit(layers, layer, rival).id }, `t${why.lowerBranch}:${why.upperBranch}`);
      break;
    }
    if (layer.position === 'absolute' && layer.clippedBy !== null && hiddenShare(layer) >= MIN_HIDDEN) add({ kind: 'clipped', layer: layer.id, rival: layer.clippedBy }, `c${layer.id}`);
  }
  return found.slice(0, MAX);
}

function hiddenShare({ rect, clip }: Layer): number {
  const area = rect.width * rect.height;
  return area > 0 ? 1 - (clip.width * clip.height) / area : 0;
}
