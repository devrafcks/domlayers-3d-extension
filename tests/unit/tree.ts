import { type Extraction, type ExtractOptions, extract, type Source } from '../../src/core/extract';
import type { Layer, Rect } from '../../src/core/types';

export interface Node {
  tag?: string;
  id?: string;
  css?: Record<string, string>;
  box?: [x: number, y: number, width: number, height: number];
  text?: string;
  top?: boolean;
  animated?: string[];
  children?: Node[];
}

const INITIAL: Record<string, string> = {
  display: 'block', position: 'static', 'z-index': 'auto', opacity: '1', float: 'none', visibility: 'visible',
  'overflow-x': 'visible', 'overflow-y': 'visible', contain: 'none', 'background-color': 'rgba(0, 0, 0, 0)', 'background-image': 'none',
};

export function style(css: Record<string, string> = {}): CSSStyleDeclaration {
  const values = { ...INITIAL, ...css };
  const byName = (name: string) => values[name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)] ?? '';
  return new Proxy({} as CSSStyleDeclaration, {
    get: (_, key) => (key === 'getPropertyValue' ? byName : key === 'cssFloat' ? values['float'] : byName(String(key))),
  });
}

/** Monta uma página de mentira: estilos e caixas vêm do objeto, não do layout. */
export function page(body: Node[], options: Partial<ExtractOptions> = {}): Extraction & { source: Source; get(id: string): Layer; reread(css: [Element, string, string][]): Extraction } {
  const info = new Map<Element, Node>();
  const build = (node: Node): Element => {
    const element = document.createElement(node.tag ?? 'div');
    if (node.id) element.id = node.id;
    if (node.text) element.append(node.text);
    info.set(element, node);
    element.append(...(node.children ?? []).map(build));
    return element;
  };
  const root = build({ tag: 'main', children: body, box: [0, 0, 1000, 800] });
  document.body.replaceChildren(root);
  const source: Source = {
      root,
      viewport: { width: 1000, height: 800 },
      style: (e) => style(info.get(e)?.css),
      rect: (e): Rect => {
        const [x, y, width, height] = info.get(e)?.box ?? [0, 0, 100, 100];
        return { x, y, width, height };
      },
      topLayer: (e) => info.get(e)?.top ?? false,
      animated: (e) => info.get(e)?.animated ?? [],
      ignore: () => false,
  };
  const result = extract(source, { limit: 800, ...options });
  return {
    ...result,
    source,
    reread(css) {
      for (const [element, property, value] of css) {
        const node = info.get(element);
        if (node) node.css = { ...node.css, [property]: value };
      }
      return extract(source, { limit: 800, ...options });
    },
    get(id) {
      const layer = result.layers[result.elements.findIndex((e) => e.id === id)];
      if (!layer) throw new Error(`sem camada #${id}`);
      return layer;
    },
  };
}
