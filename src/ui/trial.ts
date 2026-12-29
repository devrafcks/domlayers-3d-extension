import type { Change } from '../core/repair';

type Styled = HTMLElement | SVGElement;

export interface Applied {
  element: Element;
  property: string;
  value: string;
}

/**
 * Consertos aplicados só para teste, como estilo em linha. `undo` devolve cada
 * atributo `style` com o texto exato que ele tinha.
 */
export class Trial {
  #saved: { element: Styled; raw: string | null; old: [property: string, value: string, priority: string][] }[] = [];

  apply(changes: readonly Applied[]): void {
    const groups = new Map<Styled, Applied[]>();
    for (const change of changes) {
      const element = change.element as Styled;
      if ('style' in element) groups.set(element, [...(groups.get(element) ?? []), change]);
    }
    for (const [element, list] of groups) {
      const raw = element.getAttribute('style');
      const old = list.map(({ property }): [string, string, string] => [property, element.style.getPropertyValue(property), element.style.getPropertyPriority(property)]);
      instantly(element, () => {
        for (const { property, value } of list) element.style.setProperty(property, value, 'important');
      });
      this.#saved.push({ element, raw, old });
    }
  }

  undo(): void {
    for (const { element, raw, old } of this.#saved.reverse()) {
      instantly(element, () => {
        for (const [property, value, priority] of old) element.style.setProperty(property, value, priority);
      });
      // Se a página mexeu no mesmo atributo enquanto isso, o que é dela fica.
      if (!sameAs(element, raw)) continue;
      if (raw === null) element.removeAttribute('style');
      else element.setAttribute('style', raw);
    }
    this.#saved = [];
  }
}

export function live(elements: readonly Element[], changes: readonly Change[]): Applied[] {
  return changes.flatMap(({ layer, property, value }) => {
    const element = elements[layer];
    return element ? [{ element, property, value }] : [];
  });
}

/** Sem isto, `transition: all` faria a foto sair no meio do caminho. */
function instantly(element: Styled, change: () => void): void {
  const value = element.style.getPropertyValue('transition');
  const priority = element.style.getPropertyPriority('transition');
  element.style.setProperty('transition', 'none', 'important');
  change();
  void getComputedStyle(element).transform;
  element.style.setProperty('transition', value, priority);
}

function sameAs(element: Styled, raw: string | null): boolean {
  const probe = document.createElement('i');
  probe.setAttribute('style', raw ?? '');
  const flat = ({ style }: ElementCSSInlineStyle) => Array.from(style, (p) => `${p}:${style.getPropertyValue(p)}${style.getPropertyPriority(p)}`).sort().join(';');
  return flat(probe) === flat(element);
}
