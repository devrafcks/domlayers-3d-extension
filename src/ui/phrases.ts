import type { Comparison } from '../core/explain';
import type { Layer } from '../core/types';
import { fill, type Messages } from './i18n';

/** Transforma o motivo em frase. Cada item é uma sentença completa. */
export function phrase(m: Messages, layers: readonly Layer[], { upper, lower, why }: Comparison): string[] {
  const name = (id: number) => layers[id]?.label || layers[id]?.tag || '?';
  switch (why.rule) {
    case 'topLayer':
      return [fill(m.whyTopLayer, name(upper))];
    case 'child':
      return [fill(m.whyChild, name(upper), name(lower))];
    case 'negative':
      return [fill(m.whyNegative, name(why.branch), why.z)];
    case 'z': {
      const main = fill(m.whyZ, name(why.context), name(why.upperBranch), why.upperZ, name(why.lowerBranch), why.lowerZ);
      return why.trapped ? [main, fill(m.whyTrapped, layers[lower]?.z ?? 0, name(lower), name(why.lowerBranch))] : [main];
    }
    case 'layered':
      return [fill(m.whyLayered, name(why.branch))];
    case 'order':
      return [why.z === null ? fill(m.whyOrder, name(why.upperBranch)) : fill(m.whyOrderZ, why.z, name(why.upperBranch))];
    case 'flow':
      return [m.whyFlow];
  }
}
