import type { Comparison } from '../core/explain';
import type { Problem } from '../core/problems';
import type { Fix } from '../core/repair';
import type { Layer } from '../core/types';
import { fill, type Messages } from './i18n';

export const nameOf = (layers: readonly Layer[], id: number): string => layers[id]?.label || layers[id]?.tag || '?';

/** Transforma o motivo em frase. Cada item é uma sentença completa. */
export function phrase(m: Messages, layers: readonly Layer[], { upper, lower, why }: Comparison): string[] {
  const name = (id: number) => nameOf(layers, id);
  switch (why.rule) {
    case 'topLayer':
      return [fill(m.whyTopLayer, name(upper))];
    case 'child':
      return [fill(m.whyChild, name(upper), name(lower))];
    case 'negative':
      return [fill(m.whyNegative, name(why.branch), why.z)];
    case 'z':
    case 'order': {
      const main =
        why.rule === 'z'
          ? fill(m.whyZ, name(why.context), name(why.upperBranch), why.upperZ, name(why.lowerBranch), why.lowerZ)
          : why.z === null
            ? fill(m.whyOrder, name(why.upperBranch))
            : fill(m.whyOrderZ, why.z, name(why.upperBranch), name(why.lowerBranch));
      return why.trapped ? [fill(m.whyTrapped, layers[lower]?.z ?? 0, name(lower), name(why.lowerBranch)), main] : [main];
    }
    case 'layered':
      return [fill(m.whyLayered, name(why.branch))];
    case 'flow':
      return [m.whyFlow];
  }
}

export function problemText(m: Messages, layers: readonly Layer[], { kind, layer, rival }: Problem): string {
  const z = layers[layer]?.zIndex ?? 0;
  if (kind === 'clipped') return fill(m.problemClipped, nameOf(layers, rival));
  return fill(kind === 'ignored' ? m.problemIgnored : m.problemTrapped, z, nameOf(layers, rival));
}

/** O que o conserto faz, em uma linha. */
export function fixText(m: Messages, layers: readonly Layer[], { kind, changes }: Fix): string {
  const target = nameOf(layers, changes[0]?.layer ?? -1);
  if (kind === 'raise' && changes.every((c) => c.property === 'position')) return fill(m.fixPosition, target);
  return fill({ raise: m.fixRaise, open: m.fixOpen, lower: m.fixLower, uncut: m.fixUncut }[kind], target);
}
