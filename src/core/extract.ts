import { assignLevels, assignPaintOrder } from './paint';
import { selectorFor } from './selector';
import { isFlexOrGrid, stackingReasons, zIndexOf } from './stacking';
import type { Flow, Layer, Rect, Skin } from './types';

/** O que o extrator pergunta à página. Trocável nos testes. */
export interface Source {
  root: Element;
  viewport: { width: number; height: number };
  style(element: Element): CSSStyleDeclaration;
  rect(element: Element): Rect;
  topLayer(element: Element): boolean;
  animated(element: Element): readonly string[];
  ignore(element: Element): boolean;
}

export interface Extraction {
  layers: Layer[];
  elements: Element[];
  levels: number;
  /** Quantas camadas visíveis ficaram de fora por causa do limite. */
  dropped: number;
}

export interface ExtractOptions {
  limit: number;
  minSize?: number;
}

const SKIP = new Set(['script', 'style', 'link', 'meta', 'title', 'head', 'template', 'noscript', 'br', 'wbr', 'source', 'track', 'param', 'option', 'optgroup', 'datalist']);
const LEAF = new Set(['svg', 'img', 'video', 'canvas', 'iframe', 'object', 'embed', 'picture', 'select', 'textarea', 'input', 'math', 'audio']);
const MEDIA = new Set(['img', 'video', 'canvas', 'iframe', 'object', 'embed', 'picture', 'input', 'select', 'textarea']);
const MAX_VISITED = 20_000;

export function extract(source: Source, { limit, minSize = 4 }: ExtractOptions): Extraction {
  const layers: Layer[] = [];
  const elements: Element[] = [];
  const window: Rect = { x: 0, y: 0, width: source.viewport.width, height: source.viewport.height };
  /** Dados do caminho atual, necessários só durante a descida. */
  const clips: (Rect | null)[] = [];
  const containers: { absolute: boolean; fixed: boolean }[] = [];

  const visit = (element: Element, parent: number, context: number, depth: number, parentDisplay: string): void => {
    if (layers.length >= MAX_VISITED || SKIP.has(element.localName) || source.ignore(element)) return;
    const style = source.style(element);
    if (style.display === 'none') return;
    if (style.display === 'contents') {
      for (const child of childElements(element)) visit(child, parent, context, depth, parentDisplay);
      return;
    }

    const id = layers.length;
    const isRoot = parent < 0;
    const position = style.position || 'static';
    const positioned = position !== 'static';
    const zIndex = zIndexOf(style);
    const topLayer = !isRoot && source.topLayer(element);
    const reasons = stackingReasons({ style, parentDisplay, isRoot, topLayer, animated: source.animated(element) });
    const zApplies = positioned || isFlexOrGrid(parentDisplay);
    const rect = isRoot ? window : source.rect(element);
    const { area, by } = clipFor(rect, parent, position, topLayer);
    const visible = intersect(rect, area);
    const hidden = style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0';

    layers.push({
      id,
      parent,
      tag: element.localName,
      selector: '',
      label: '',
      rect,
      clip: visible,
      clippedBy: by,
      depth,
      position,
      zIndex,
      zWorks: zApplies,
      zIgnored: zIndex !== 'auto' && !zApplies,
      z: zApplies && zIndex !== 'auto' ? zIndex : 0,
      flow: flowOf(style, parentDisplay),
      positioned,
      topLayer,
      reasons,
      context: isRoot ? -1 : topLayer ? 0 : context,
      ...skinOf(element, style),
      shown: isRoot || (!hidden && visible.width >= minSize && visible.height >= minSize),
      order: 0,
      level: 0,
    });
    elements.push(element);

    // overflow do <body> sobe para a janela quando o <html> não define o dele.
    const propagated = element.localName === 'body' && parent === 0 && clips[0] === null;
    clips[id] = propagated || (/visible/.test(style.overflowX || 'visible') && /visible/.test(style.overflowY || 'visible') && !/paint|strict|content/.test(style.contain)) ? null : rect;
    const transforms = reasons.some((r) => /^(transform|translate|rotate|scale|filter|backdrop-filter|perspective|contain|will-change|content-visibility)$/.test(r.property));
    containers[id] = { absolute: positioned || transforms, fixed: transforms };

    if (LEAF.has(element.localName)) return;
    const inner = reasons.length > 0 ? id : context;
    for (const child of childElements(element)) visit(child, id, inner, depth + 1, style.display);
  };

  /** Interseção dos cortes que valem para quem tem esta posição. */
  const clipFor = (rect: Rect, parent: number, position: string, topLayer: boolean): { area: Rect; by: number | null } => {
    let area = window;
    let by: number | null = null;
    if (topLayer) return { area, by };
    let need: 'any' | 'absolute' | 'fixed' = position === 'fixed' ? 'fixed' : position === 'absolute' ? 'absolute' : 'any';
    for (let node = parent; node > 0; node = layers[node]?.parent ?? -1) {
      const container = containers[node];
      const reached = need === 'any' || (need === 'absolute' ? container?.absolute : container?.fixed);
      if (!reached) continue;
      const clip = clips[node];
      if (clip) {
        area = intersect(area, clip);
        by ??= cuts(rect, clip) ? node : null;
      }
      const own = layers[node]?.position;
      need = own === 'fixed' ? 'fixed' : own === 'absolute' ? 'absolute' : 'any';
    }
    return { area, by };
  };

  visit(source.root, -1, -1, 0, 'block');
  assignPaintOrder(layers);
  tidyBody(layers);
  foldPlain(layers);
  const dropped = enforceLimit(layers, limit);
  const levels = assignLevels(layers);
  for (const layer of layers) {
    const element = elements[layer.id];
    if (element && (layer.shown || layer.reasons.length > 0)) {
      layer.selector = selectorFor(element);
      layer.label = nameFor(element);
    }
  }
  return { layers, elements, levels, dropped };
}

/** Atravessa Shadow DOM aberto e slots, na ordem em que a página é montada. */
export function childElements(element: Element): Element[] {
  if (element.shadowRoot) return [...element.shadowRoot.children];
  if (element.localName === 'slot') {
    const assigned = (element as HTMLSlotElement).assignedElements?.({ flatten: true }) ?? [];
    if (assigned.length > 0) return assigned;
  }
  return [...element.children];
}

/** Um <body> chapado do tamanho da janela só esconderia a planta da base. */
function tidyBody(layers: Layer[]): void {
  const body = layers.find((l) => l.tag === 'body');
  if (body && body.reasons.length === 0 && body.skin !== 'photo') body.shown = false;
}

/**
 * Texto solto e caixas sem pintura não disputam nada: viram estampa do cartão
 * onde estão. Sem isso cada palavra da página seria uma placa.
 */
function foldPlain(layers: Layer[]): void {
  const plain = (l: Layer) => l.id !== 0 && l.shown && l.color === '' && l.zIndex === 'auto' && !l.positioned && l.reasons.length === 0 && !MEDIA.has(l.tag);
  const folded = layers.filter(plain);
  for (const layer of folded) layer.shown = false;
  for (const layer of folded) {
    let home = layers[layer.parent];
    while (home && !home.shown) home = layers[home.parent];
    if (home && layer.skin === 'photo') home.skin = 'photo';
  }
}

function flowOf(style: CSSStyleDeclaration, parentDisplay: string): Flow {
  if (isFlexOrGrid(parentDisplay)) return 'atomic';
  const float = style.cssFloat || style.getPropertyValue('float');
  if (float && float !== 'none') return 'float';
  if (style.display === 'inline') return 'inline';
  return /^inline-/.test(style.display) ? 'atomic' : 'block';
}

function skinOf(element: Element, style: CSSStyleDeclaration): { skin: Skin; color: string } {
  const color = style.backgroundColor;
  const painted = Boolean(color) && color !== 'transparent' && !/[,/]\s*0\)$/.test(color);
  const hasImage = Boolean(style.backgroundImage) && style.backgroundImage !== 'none';
  if (LEAF.has(element.localName) || hasImage || hasOwnText(element)) return { skin: 'photo', color: painted ? color : '' };
  return { skin: painted ? 'flat' : 'glass', color: painted ? color : '' };
}

function hasOwnText(element: Element): boolean {
  for (const node of element.childNodes) if (node.nodeType === 3 && (node as Text).data.trim()) return true;
  return false;
}

/** Acima do limite, ficam os contextos, depois quem tem z-index e depois os maiores. */
export function enforceLimit(layers: Layer[], limit: number): number {
  const shown = layers.filter((l) => l.shown);
  if (shown.length <= limit) return 0;
  const weight = (l: Layer) => (l.id === 0 ? 1e15 : 0) + (l.reasons.length > 0 ? 1e12 : 0) + (l.z !== 0 ? 1e10 : 0) + (l.skin === 'glass' ? 0 : 1e6) + l.clip.width * l.clip.height;
  shown.sort((a, b) => weight(b) - weight(a));
  for (const layer of shown.slice(limit)) layer.shown = false;
  return shown.length - limit;
}

export function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
  };
}

function cuts(rect: Rect, area: Rect): boolean {
  return rect.x < area.x - 1 || rect.y < area.y - 1 || rect.x + rect.width > area.x + area.width + 1 || rect.y + rect.height > area.y + area.height + 1;
}

function nameFor(element: Element): string {
  if (element.id) return `#${element.id}`;
  const first = element.classList[0];
  return first ? `${element.localName}.${first}` : element.localName;
}
