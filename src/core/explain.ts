import { overlaps } from './paint';
import type { Layer } from './types';

/** Motivo pelo qual `upper` cobre `lower`, em dados. A frase sai da tradução. */
export type Why =
  | { rule: 'topLayer' }
  | { rule: 'child' }
  | { rule: 'negative'; branch: number; z: number }
  | { rule: 'z'; upperZ: number; lowerZ: number; upperBranch: number; lowerBranch: number; context: number; trapped: boolean }
  | { rule: 'layered'; branch: number; context: number }
  | { rule: 'order'; context: number; upperBranch: number; lowerBranch: number; z: number | null; trapped: boolean }
  | { rule: 'flow'; context: number };

export interface Comparison {
  upper: number;
  lower: number;
  why: Why;
}

/** Contextos do elemento até o <html>, do mais próximo ao mais distante. */
export function contextChain(layers: readonly Layer[], layer: Layer): Layer[] {
  const chain: Layer[] = [];
  let current = layer.context;
  while (current >= 0) {
    const owner = layers[current];
    if (!owner) break;
    chain.push(owner);
    current = owner.context;
  }
  return chain;
}

export function compareLayers(layers: readonly Layer[], a: Layer, b: Layer): Comparison {
  const [upper, lower] = a.order > b.order ? [a, b] : [b, a];
  return { upper: upper.id, lower: lower.id, why: explain(layers, upper, lower) };
}

function explain(layers: readonly Layer[], upper: Layer, lower: Layer): Why {
  if (topOwner(layers, upper) !== topOwner(layers, lower) && topOwner(layers, upper) !== null) return { rule: 'topLayer' };
  if (isInside(layers, upper, lower)) return { rule: 'child' };

  const context = sharedContext(layers, upper, lower);
  const upperBranch = branchIn(layers, upper, context);
  const lowerBranch = branchIn(layers, lower, context);
  // Quem perde tinha z-index maior, mas ele só vale dentro do próprio contexto.
  const trapped = lower !== lowerBranch && lower.z > upperBranch.z;

  if (lowerBranch.z < 0 && upperBranch.z >= 0) return { rule: 'negative', branch: lowerBranch.id, z: lowerBranch.z };
  if (upperBranch.z !== lowerBranch.z) {
    return {
      rule: 'z',
      upperZ: upperBranch.z,
      lowerZ: lowerBranch.z,
      upperBranch: upperBranch.id,
      lowerBranch: lowerBranch.id,
      context: context.id,
      trapped,
    };
  }
  const upperLayered = isLayered(upperBranch);
  const lowerLayered = isLayered(lowerBranch);
  if (upperLayered && !lowerLayered) return { rule: 'layered', branch: upperBranch.id, context: context.id };
  if (upperLayered && lowerLayered) return { rule: 'order', context: context.id, upperBranch: upperBranch.id, lowerBranch: lowerBranch.id, z: upperBranch.z, trapped };
  return upper.flow !== lower.flow && upper.id < lower.id
    ? { rule: 'flow', context: context.id }
    : { rule: 'order', context: context.id, upperBranch: upperBranch.id, lowerBranch: lowerBranch.id, z: null, trapped };
}

export function isLayered(layer: Layer): boolean {
  return layer.positioned || layer.reasons.length > 0;
}

function topOwner(layers: readonly Layer[], layer: Layer): number | null {
  for (let node: Layer | undefined = layer; node; node = layers[node.parent]) if (node.topLayer) return node.id;
  return null;
}

export function isInside(layers: readonly Layer[], inner: Layer, outer: Layer): boolean {
  for (let node = layers[inner.parent]; node; node = layers[node.parent]) if (node === outer) return true;
  return false;
}

/** Contexto mais próximo que contém os dois (o próprio dono conta). */
export function sharedContext(layers: readonly Layer[], a: Layer, b: Layer): Layer {
  const own = (l: Layer) => (l.reasons.length > 0 ? [l, ...contextChain(layers, l)] : contextChain(layers, l));
  const others = new Set(own(b));
  return own(a).find((c) => others.has(c)) ?? (layers[0] as Layer);
}

/** Quem representa `layer` na disputa daquele contexto. */
export function branchIn(layers: readonly Layer[], layer: Layer, context: Layer): Layer {
  let branch = layer;
  while (branch.context !== context.id && branch.context >= 0) {
    const owner = layers[branch.context];
    if (!owner || owner === context) break;
    branch = owner;
  }
  // Dentro de um posicionado `auto`, quem disputa é ele, não o conteúdo em fluxo.
  if (!isLayered(branch)) {
    for (let node = layers[branch.parent]; node && node !== context; node = layers[node.parent]) if (isLayered(node)) return node;
  }
  return branch;
}

/** Quem de fato está na disputa: a caixa que `other` representa, se `layer` não estiver nela. */
export function culprit(layers: readonly Layer[], layer: Layer, other: Layer): Layer {
  const { why } = compareLayers(layers, layer, other);
  const branch = 'upperBranch' in why ? layers[other.order > layer.order ? why.upperBranch : why.lowerBranch] : undefined;
  return branch?.shown && branch !== layer && !isInside(layers, layer, branch) ? branch : other;
}

export interface Neighbours {
  above: Layer[];
  below: Layer[];
}

/** Camadas de fora da linhagem que cobrem ou são cobertas por esta. */
export function neighbours(layers: readonly Layer[], layer: Layer, max = 3): Neighbours {
  const touching = layers.filter(
    (other) => other.shown && other !== layer && other.skin !== 'glass' && overlaps(other.clip, layer.clip) && !isInside(layers, other, layer) && !isInside(layers, layer, other),
  );
  return {
    above: touching.filter((o) => o.order > layer.order).sort((a, b) => a.order - b.order).slice(0, max),
    below: touching.filter((o) => o.order < layer.order).sort((a, b) => b.order - a.order).slice(0, max),
  };
}
