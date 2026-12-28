import type { Layer, Rect } from './types';

/**
 * Ordem de pintura, seguindo o Apêndice E do CSS 2.1 (e Flexbox/Grid).
 *
 * Dentro de cada contexto: fundo do dono, z-index negativos, blocos no fluxo,
 * floats, conteúdo em linha, posicionados com z-index 0/auto e, por fim, os
 * positivos. Um posicionado `auto` pinta como se fosse um contexto, mas os
 * descendentes posicionados dele continuam disputando com os de fora.
 */
export function assignPaintOrder(layers: Layer[]): void {
  const children = childrenOf(layers);
  let next = 0;

  const paintContext = (owner: Layer): void => {
    owner.order = next++;
    const layered: Layer[] = [];
    const flow = collectFlow(owner, layered);
    // sort() é estável: empate de z-index mantém a ordem do documento.
    layered.sort((a, b) => a.z - b.z);
    for (const layer of layered) if (layer.z < 0) paintLayered(layer);
    paintFlow(flow);
    for (const layer of layered) if (layer.z >= 0) paintLayered(layer);
  };

  const paintLayered = (layer: Layer): void => {
    if (layer.reasons.length > 0) paintContext(layer);
    else paintAtomic(layer);
  };

  /** Tudo que está no fluxo e ainda não foi pintado, com os posicionados já separados. */
  const flowOf = new Map<Layer, Layer[]>();
  const collectFlow = (owner: Layer, layered: Layer[]): Layer[] => {
    const flow: Layer[] = [];
    const visit = (parent: Layer) => {
      for (const child of children.get(parent.id) ?? []) {
        if (child.topLayer) continue;
        if (child.reasons.length > 0) layered.push(child);
        else if (child.positioned) {
          layered.push(child);
          flowOf.set(child, collectFlow(child, layered));
        } else if (child.flow === 'float' || child.flow === 'atomic') {
          flow.push(child);
          flowOf.set(child, collectFlow(child, layered));
        } else {
          flow.push(child);
          visit(child);
        }
      }
    };
    visit(owner);
    return flow;
  };

  const paintAtomic = (layer: Layer): void => {
    layer.order = next++;
    paintFlow(flowOf.get(layer) ?? []);
  };

  const paintFlow = (flow: Layer[]): void => {
    for (const layer of flow) if (layer.flow === 'block') layer.order = next++;
    for (const layer of flow) if (layer.flow === 'float') paintAtomic(layer);
    for (const layer of flow) {
      if (layer.flow === 'inline') layer.order = next++;
      else if (layer.flow === 'atomic') paintAtomic(layer);
    }
  };

  const root = layers[0];
  if (!root) return;
  paintContext(root);
  for (const layer of layers) if (layer.topLayer) paintContext(layer);
}

/**
 * Andares da maquete: cada camada sobe só o necessário para ficar um andar acima
 * de tudo que ela cobre e do próprio pai. Sem isso, 800 camadas virariam 800 andares.
 */
export function assignLevels(layers: readonly Layer[]): number {
  const shown = layers.filter((l) => l.shown).sort((a, b) => a.order - b.order);
  const done: Layer[] = [];
  let highest = 0;
  for (const layer of shown) {
    let level = 0;
    for (const below of done) {
      if (below.level >= level && overlaps(below.clip, layer.clip)) level = below.level + 1;
    }
    layer.level = level;
    highest = Math.max(highest, level);
    done.push(layer);
  }
  return highest;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x + 1 < b.x + b.width && b.x + 1 < a.x + a.width && a.y + 1 < b.y + b.height && b.y + 1 < a.y + a.height;
}

export function childrenOf(layers: readonly Layer[]): Map<number, Layer[]> {
  const map = new Map<number, Layer[]>();
  for (const layer of layers) {
    if (layer.parent < 0) continue;
    const list = map.get(layer.parent);
    if (list) list.push(layer);
    else map.set(layer.parent, [layer]);
  }
  return map;
}
