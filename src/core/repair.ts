import { branchIn, compareLayers, isInside, isLayered, sharedContext } from './explain';
import { type Extraction, extract, type Source } from './extract';
import { overlaps } from './paint';
import type { Layer, Reason } from './types';

/**
 * raise: dá z-index a quem perde; open: desfaz o contexto que prende;
 * lower: baixa quem está na frente; uncut: tira o corte do overflow.
 */
export type FixKind = 'raise' | 'open' | 'lower' | 'uncut';

export interface Change {
  layer: number;
  property: string;
  value: string;
  /** Valor atual, para comparar e para o comentário do CSS. */
  before: string;
}

export interface Fix {
  kind: FixKind;
  changes: Change[];
  /** Outras camadas que trocariam de ordem junto. */
  moved: number[];
  /** Mexe em algo além da ordem, como transform ou opacity. */
  visual: boolean;
}

const MAX_FIXES = 3;

/** Consertos que põem `layer` na frente de `rival`, já conferidos por simulação. */
export function fixesFor(source: Source, model: Extraction, layer: Layer, rival: Layer): Fix[] {
  const { layers } = model;
  const { why } = compareLayers(layers, layer, rival);
  if (layer.order > rival.order || why.rule === 'topLayer') return [];
  const context = sharedContext(layers, rival, layer);
  const mine = branchIn(layers, layer, context);
  const theirs = branchIn(layers, rival, context);
  const goal = Math.max(theirs.z, 0) + 1;

  const drafts: [FixKind, Draft[]][] = [
    ['raise', raise(layer, theirs, goal)],
    ['raise', raise(mine, theirs, goal)],
    ...(mine === layer ? [] : [['open', dissolve(mine)] as [FixKind, Draft[]]]),
    ...(mine.z > 0 && theirs.z >= mine.z ? [['lower', [{ layer: theirs, property: 'z-index', value: String(mine.z - 1) }]] as [FixKind, Draft[]]] : []),
  ];
  return settle(source, model, drafts, (after) => {
    const [a, b] = [after.layers[layer.id], after.layers[rival.id]];
    return a !== undefined && b !== undefined && a.order > b.order;
  }, [mine, theirs]);
}

/** Conserto para quem está sendo cortado por um `overflow`. */
export function uncutFor(source: Source, model: Extraction, layer: Layer): Fix[] {
  const clipper = layer.clippedBy === null ? undefined : model.layers[layer.clippedBy];
  if (!clipper) return [];
  return settle(source, model, [['uncut', [{ layer: clipper, property: 'overflow', value: 'visible' }]]], (after) => after.layers[layer.id]?.clippedBy !== clipper.id, [layer, clipper]);
}

/** Regras prontas para colar, com o valor antigo ao lado. */
export function cssFor(layers: readonly Layer[], changes: readonly Change[], was: string): string {
  const rules = new Map<number, string[]>();
  for (const { layer, property, value, before } of changes) {
    const lines = rules.get(layer) ?? [];
    lines.push(`  ${property}: ${value}; /* ${was} ${before} */`);
    rules.set(layer, lines);
  }
  return [...rules].map(([id, lines]) => `${layers[id]?.selector ?? '*'} {\n${lines.join('\n')}\n}`).join('\n');
}

interface Draft {
  layer: Layer;
  property: string;
  value: string;
}

function raise(target: Layer, rival: Layer, goal: number): Draft[] {
  const drafts: Draft[] = target.zWorks ? [] : [{ layer: target, property: 'position', value: 'relative' }];
  const enough = target.zIgnored ? Number(target.zIndex) >= goal : !target.zWorks && !isLayered(rival);
  if (!enough) drafts.push({ layer: target, property: 'z-index', value: String(goal) });
  return drafts;
}

const INITIAL: Record<string, string> = { opacity: '1', 'mix-blend-mode': 'normal', isolation: 'auto', 'transform-style': 'flat', 'will-change': 'auto', 'content-visibility': 'visible' };

/** Estas também seguram filhos absolutos: sem elas o filho se prenderia a outro ancestral e sairia do lugar. */
const ANCHORS = /^(transform|translate|rotate|scale|filter|backdrop-filter|perspective|contain|content-visibility|will-change|transform-style)$/;

/** Valores que fazem a caixa deixar de ser um contexto, quando isso é possível. */
function dissolve(box: Layer): Draft[] {
  const drafts: Draft[] = [];
  for (const { kind, property } of box.reasons) {
    if (kind === 'root' || kind === 'topLayer' || kind === 'animation' || property === 'position') return [];
    drafts.push({ layer: box, property, value: kind === 'position' || kind === 'item' ? 'auto' : (INITIAL[property] ?? 'none') });
  }
  if (!box.positioned && box.reasons.some((r) => ANCHORS.test(r.property))) drafts.push({ layer: box, property: 'position', value: 'relative' });
  return drafts;
}

function settle(source: Source, model: Extraction, drafts: [FixKind, Draft[]][], works: (after: Extraction) => boolean, pair: [Layer, Layer]): Fix[] {
  const fixes: Fix[] = [];
  const seen = new Set<string>();
  for (const [kind, list] of drafts) {
    const changes = list.map(({ layer, property, value }) => ({ layer: layer.id, property, value, before: current(source, model, layer, property) })).filter((c) => c.value !== c.before);
    const key = changes.map((c) => `${c.layer}${c.property}${c.value}`).join();
    if (changes.length === 0 || seen.has(key)) continue;
    seen.add(key);
    const after = simulate(source, model, changes);
    if (!works(after)) continue;
    fixes.push({ kind, changes, moved: displaced(model.layers, after.layers, changes, pair), visual: changes.some((c) => isVisual(c, model.layers[c.layer]?.reasons ?? [])) });
  }
  const cost = (fix: Fix) => (fix.moved.length > 0 ? 2 : 0) + (fix.visual ? 1 : 0);
  return fixes.sort((a, b) => cost(a) - cost(b)).slice(0, MAX_FIXES);
}

function isVisual({ property }: Change, reasons: readonly Reason[]): boolean {
  return property === 'overflow' || reasons.some((r) => r.property === property && r.kind === 'effect' && property !== 'isolation' && property !== 'transform-style');
}

function current(source: Source, { elements }: Extraction, layer: Layer, property: string): string {
  const element = elements[layer.id];
  return element ? source.style(element).getPropertyValue(property).trim() : '';
}

/** Lê a página como se as mudanças já valessem, sem tocar em nenhum elemento. */
function simulate(source: Source, { elements, layers }: Extraction, changes: readonly Change[]): Extraction {
  const overrides = new Map<Element, Map<string, string>>();
  for (const { layer, property, value } of changes) {
    const element = elements[layer];
    if (!element) continue;
    const own = overrides.get(element) ?? new Map<string, string>();
    own.set(property, value);
    if (property === 'overflow') own.set('overflow-x', value).set('overflow-y', value);
    overrides.set(element, own);
  }
  const style = (element: Element): CSSStyleDeclaration => {
    const real = source.style(element);
    const own = overrides.get(element);
    if (!own) return real;
    return new Proxy(real, {
      get(_, key) {
        if (key === 'getPropertyValue') return (name: string) => own.get(name) ?? real.getPropertyValue(name);
        return own.get(String(key).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)) ?? Reflect.get(real, key, real);
      },
    });
  };
  return extract({ ...source, style }, { limit: layers.length });
}

/** Quem está fora da disputa mas troca de lugar com o que foi mexido. */
function displaced(before: readonly Layer[], after: readonly Layer[], changes: readonly Change[], [mine, theirs]: [Layer, Layer]): number[] {
  const within = (layer: Layer, root: Layer) => layer === root || isInside(before, layer, root);
  const roots = [...new Set(changes.map((c) => c.layer))].flatMap((id) => before[id] ?? []);
  const inside = before.filter((l) => l.shown && l.skin !== 'glass' && roots.some((root) => within(l, root)));
  const moved = before.filter(
    (other) =>
      other.shown &&
      other.skin !== 'glass' &&
      !roots.some((root) => within(other, root)) &&
      !within(other, mine) &&
      !within(other, theirs) &&
      inside.some((l) => overlaps(l.clip, other.clip) && l.order > other.order !== (after[l.id]?.order ?? 0) > (after[other.id]?.order ?? 0)),
  );
  const ids = new Set(moved.map((l) => l.id));
  return moved.filter((l) => !ids.has(l.parent)).map((l) => l.id);
}
