type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** createElement com atributos, `on*` e filhos. Texto sempre vira nó de texto. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  return assign(document.createElement(tag), props, children);
}

export function s<K extends keyof SVGElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): SVGElementTagNameMap[K] {
  return assign(document.createElementNS('http://www.w3.org/2000/svg', tag), props, children);
}

function assign<T extends Element>(element: T, props: Props, children: Child[]): T {
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    } else element.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children) if (child) element.append(child);
  return element;
}
