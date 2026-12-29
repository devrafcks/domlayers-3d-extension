import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { browser } from 'wxt/browser';
import { parseColorWith } from '../core/color';
import { compareLayers, contextChain, neighbours } from '../core/explain';
import { type Extraction, extract } from '../core/extract';
import { liveSource } from '../core/page';
import { LIMITS, layerGap, nodeLimit } from '../core/settings';
import type { Layer } from '../core/types';
import { type Mark, Maquette } from '../view/maquette';
import { icons, onion } from './art';
import { h } from './dom';
import { mountFonts } from './fonts';
import { fill, messages, reasonText } from './i18n';
import { phrase } from './phrases';

type Filter = 'all' | 'contexts' | 'raised' | 'clipped';

const TESTS: Record<Filter, (layer: Layer) => boolean> = {
  all: () => true,
  contexts: (l) => l.reasons.length > 0,
  raised: (l) => l.id === 0 || l.z > 0,
  clipped: (l) => l.id === 0 || l.clippedBy !== null,
};
const GAP_MAX = 160;

export interface AppOptions {
  container: HTMLElement;
  host: HTMLElement;
  ctx: ContentScriptContext;
  photo: string | null;
  limit: number;
  gap: number;
  close: () => void;
}

/** Monta a maquete no Shadow DOM e devolve a função que desfaz tudo. */
export function mountApp({ container, host, ctx, photo, limit, gap, close }: AppOptions): () => void {
  const m = messages();
  const listeners = new AbortController();
  const { signal } = listeners;
  const unmountFonts = mountFonts();
  const color = parseColorWith();

  let model: Extraction;
  let maquette: Maquette | null = null;
  let filter: Filter = 'all';
  let selected: Layer | null = null;
  let hovered: Layer | null = null;
  let currentGap = gap;
  let run = 0;

  // ---------- peças fixas
  const label = h('div', { class: 'label', hidden: true });
  const heading = h('h2');
  const body = h('div', { class: 'scroll', tabindex: -1 });
  const backButton = h('button', { class: 'round', type: 'button', 'aria-label': m.back, title: m.back, hidden: true, onclick: () => select(null) }, icons.back());
  const side = h('aside', { class: 'side', 'aria-live': 'polite' }, h('div', { class: 'side-head' }, backButton, heading, h('button', { class: 'round', type: 'button', 'aria-label': m.close, title: `${m.close} (Esc)`, onclick: close }, icons.close())), body);

  const range = h('input', { type: 'range', min: 0, max: GAP_MAX, step: 1, value: gap, 'aria-label': m.gap });
  range.addEventListener('input', () => setGap(range.valueAsNumber));
  range.addEventListener('change', () => void layerGap.setValue(currentGap));

  const filterChips = (['all', 'contexts', 'raised', 'clipped'] as const).map((name) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(name === 'all'), onclick: () => setFilter(name) }, m[name]));
  const limitSelect = h('select', {}, ...LIMITS.map((n) => h('option', { value: n, selected: n === limit }, String(n))));
  limitSelect.addEventListener('change', () => {
    limit = Number(limitSelect.value);
    void nodeLimit.setValue(limit);
    void rebuild();
  });
  const tool = (name: 'home' | 'top' | 'side' | 'refresh', key: string, action: () => void) => h('button', { class: 'chip icon', type: 'button', 'aria-label': m[name], title: `${m[name]} (${key})`, onclick: action }, icons[name]());
  const tools = h(
    'div',
    { class: 'tools', role: 'toolbar', 'aria-label': m.title },
    h('label', { class: 'ruler' }, m.gap, h('span', { class: 'track' }, range)),
    h('fieldset', { 'aria-label': m.filters }, ...filterChips),
    h('label', { class: 'limit' }, m.limit, limitSelect),
    h('fieldset', {}, tool('home', 'R', () => maquette?.view('home')), tool('top', 'T', () => maquette?.view('top')), tool('side', 'S', () => maquette?.view('side')), tool('refresh', 'U', () => void rebuild(true))),
  );

  let canvas = newCanvas();
  const root = h('div', { class: 'root', tabindex: -1, role: 'dialog', 'aria-modal': 'true', 'aria-label': m.title }, canvas, h('div', { class: 'brand' }, onion(), 'DOMLayers 3D'), label, tools, side);
  container.append(root);

  // ---------- modelo
  async function build(photoUrl: string | null): Promise<void> {
    const ticket = ++run;
    model = extract(
      liveSource((element) => element === host),
      { limit },
    );
    const bitmap = photoUrl ? await decode(photoUrl) : null;
    if (signal.aborted || ticket !== run) return bitmap?.close();
    try {
      maquette = new Maquette({
        canvas,
        layers: model.layers,
        photo: bitmap,
        viewport: { width: innerWidth, height: innerHeight },
        gap: currentGap,
        insets: innerWidth > 900 ? { right: 376, bottom: tools.offsetHeight + 16 } : { right: 0, bottom: innerHeight * 0.38 + tools.offsetHeight + 40 },
        calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        parseColor: color,
        onFrame: placeLabel,
      });
    } catch {
      root.replaceChildren(h('div', { class: 'failed' }, onion(), m.failed, h('button', { class: 'chip', type: 'button', onclick: close }, m.close)));
      return;
    }
    maquette.setVisible(TESTS[filter]);
    select(null);
  }

  /** Fotografa de novo a página (com a maquete escondida) e refaz tudo. */
  async function rebuild(newPhoto = false): Promise<void> {
    if (newPhoto) {
      root.style.visibility = 'hidden';
      await frames(2);
      photo = await browser.runtime.sendMessage({ type: 'photo' }).catch(() => null);
      root.style.visibility = '';
    }
    if (signal.aborted) return;
    maquette?.dispose();
    maquette = null;
    const fresh = newCanvas();
    canvas.replaceWith(fresh);
    canvas = fresh;
    await build(photo);
  }

  // ---------- interação
  function newCanvas(): HTMLCanvasElement {
    const element = h('canvas', { tabindex: 0, 'aria-label': `${m.title}. ${m.keys}` });
    let pointer: { x: number; y: number } | null = null;
    let request = 0;
    let down: { x: number; y: number } | null = null;
    element.addEventListener('pointermove', (event) => {
      pointer = event.buttons === 0 ? { x: event.clientX, y: event.clientY } : null;
      request ||= requestAnimationFrame(() => {
        request = 0;
        if (pointer && !signal.aborted) hover(maquette?.pick(pointer.x, pointer.y) ?? null);
      });
    });
    element.addEventListener('pointerleave', () => hover(null));
    element.addEventListener('pointerdown', (event) => (down = { x: event.clientX, y: event.clientY }));
    element.addEventListener('pointerup', (event) => {
      // Soltar depois de girar não é clique.
      if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 5) select(maquette?.pick(event.clientX, event.clientY) ?? null);
      down = null;
    });
    return element;
  }

  function setGap(value: number): void {
    currentGap = Math.min(GAP_MAX, Math.max(0, value));
    range.value = String(currentGap);
    maquette?.setGap(currentGap);
  }

  function setFilter(next: Filter): void {
    filter = next;
    filterChips.forEach((chip, i) => chip.setAttribute('aria-pressed', String((['all', 'contexts', 'raised', 'clipped'] as const)[i] === next)));
    maquette?.setVisible(TESTS[next]);
    if (selected && !TESTS[next](selected)) select(null);
  }

  function hover(layer: Layer | null): void {
    if (layer?.id === 0) layer = null;
    if (layer === hovered) return;
    hovered = layer;
    canvas.classList.toggle('over', layer !== null);
    paintMarks();
  }

  function select(layer: Layer | null): void {
    selected = layer && layer.id !== 0 ? layer : null;
    hovered = null;
    paintMarks();
    renderSide();
  }

  function paintMarks(): void {
    const marks = new Map<number, Mark>();
    if (selected) {
      // A linhagem de contextos continua acesa; o resto apaga.
      for (const owner of contextChain(model.layers, selected)) marks.set(owner.id, 'none');
      const { above, below } = neighbours(model.layers, selected);
      for (const layer of [...above, ...below]) marks.set(layer.id, 'none');
      marks.set(selected.id, 'selected');
    }
    if (hovered && hovered !== selected) marks.set(hovered.id, 'hover');
    maquette?.mark(marks, selected ? 'dim' : 'none');
    const focus = hovered ?? selected;
    label.hidden = !focus;
    if (focus) label.textContent = focus.zIndex === 'auto' ? focus.label : `${focus.label}  z-index ${focus.zIndex}`;
    placeLabel();
  }

  function placeLabel(): void {
    const focus = hovered ?? selected;
    if (!focus || !maquette) return;
    const at = maquette.project(focus);
    const x = Math.min(innerWidth - label.offsetWidth - 8, Math.max(8, at.x - label.offsetWidth / 2));
    label.style.transform = `translate(${x}px, ${Math.max(8, at.y - label.offsetHeight - 12)}px)`;
  }

  // ---------- painel lateral
  function renderSide(): void {
    const focused = (root.getRootNode() as ShadowRoot).activeElement;
    const held = focused !== null && (body.contains(focused) || focused === backButton);
    backButton.hidden = !selected;
    heading.textContent = selected ? selected.label : fill(m.stats, model.layers.filter((l) => l.shown).length, model.levels + 1);
    body.replaceChildren(...(selected ? detail(selected) : overview()));
    body.scrollTop = 0;
    // O botão clicado acabou de sair da tela: sem isto o foco cai na página e as teclas morrem.
    if (held) (selected ? backButton : root).focus({ preventScroll: true });
  }

  function overview(): HTMLElement[] {
    const contexts = model.layers.filter((l) => l.reasons.length > 0 && l.shown && l.id !== 0).slice(0, 120);
    return [
      h('p', {}, m.pickHint, model.dropped > 0 ? ` ${fill(m.dropped, model.dropped)}.` : '', photo ? '' : ` ${m.noPhoto}`),
      h(
        'ul',
        { class: 'legend' },
        ...([['r', m.legendRaised], ['c', m.legendContext], ['', m.legendPlain], ['g', m.legendGlass], ['x', m.legendClipped]] as const).map(([kind, text]) => h('li', {}, h('i', { class: kind }), text)),
      ),
      h('section', {}, h('h3', {}, m.contextList), h('p', {}, m.contextLead), h('ul', { class: 'list' }, ...contexts.map((layer) => h('li', {}, row(layer, layer.reasons.map((r) => reasonText(m, r)).join(' · ')))))),
      h('p', {}, m.keys),
    ];
  }

  function detail(layer: Layer): HTMLElement[] {
    const { layers } = model;
    const chain = contextChain(layers, layer);
    const near = neighbours(layers, layer, 12);
    const fact = (name: string, value: string) => [h('dt', {}, name), h('dd', {}, value)];
    const clipper = layer.clippedBy === null ? null : layers[layer.clippedBy];
    const outside = layer.clippedBy === null && (layer.clip.width < layer.rect.width - 1 || layer.clip.height < layer.rect.height - 1);
    const zText = layer.zIndex === 'auto' ? 'auto' : layer.zIgnored ? fill(m.ignored, layer.zIndex) : String(layer.zIndex);
    const why = (other: Layer) => phrase(m, layers, compareLayers(layers, layer, other)).join(' ');
    const versus = (list: Layer[]) => h('ul', { class: 'list' }, ...list.map((other) => h('li', {}, row(other, why(other)))));

    // Dez filhos do mesmo culpado dariam dez vezes a mesma frase.
    const distinct = (list: Layer[]) => {
      const seen = new Set<string>();
      return list.filter((other) => !seen.has(why(other)) && seen.add(why(other))).slice(0, 3);
    };
    const above = distinct(near.above);
    const below = distinct(near.below);

    return [
      h('code', {}, layer.selector),
      h('dl', {}, ...fact(m.zIndex, zText), ...fact(m.position, layer.position), ...fact(m.size, `${Math.round(layer.rect.width)} × ${Math.round(layer.rect.height)} px`), ...fact(m.floor, String(layer.level))),
      ...(layer.zIgnored && layer.zIndex !== 'auto' ? [h('p', { class: 'tip bad' }, fill(m.ignoredWhy, layer.zIndex))] : []),
      ...(clipper ? [h('p', { class: 'tip bad' }, fill(m.clippedWhy, clipper.label || clipper.tag))] : outside ? [h('p', { class: 'tip' }, m.clippedWindow)] : []),
      ...(above.length > 0 ? [h('section', {}, h('h3', {}, m.above), versus(above))] : []),
      ...(below.length > 0 ? [h('section', {}, h('h3', {}, m.below), versus(below))] : []),
      ...(above.length + below.length === 0 ? [h('p', {}, m.alone)] : []),
      h(
        'section',
        {},
        h('h3', {}, m.chain),
        h('p', {}, m.chainLead),
        h('ol', { class: 'list chain' }, ...(layer.reasons.length > 0 ? [layer, ...chain] : chain).map((owner) => h('li', {}, row(owner, owner.reasons.map((r) => reasonText(m, r)).join(' · '))))),
      ),
    ];
  }

  function row(layer: Layer, text: string): HTMLElement {
    return h(
      'button',
      {
        class: `row ${layer.z > 0 ? 'raised' : layer.reasons.length > 0 ? 'context' : ''}`,
        type: 'button',
        onclick: () => {
          if (filter !== 'all' && !TESTS[filter](layer)) setFilter('all');
          select(layer);
        },
        onpointerenter: () => hover(layer),
        onpointerleave: () => hover(null),
      },
      h('b', {}, layer.label || layer.tag),
      h('small', {}, text),
    );
  }

  // ---------- teclado e janela
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') return trapFocus(event);
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (selected) select(null);
      else close();
      return;
    }
    if (target === limitSelect || target === range) return;
    const actions: Record<string, () => void> = {
      '[': () => setGap(currentGap - 8),
      ']': () => setGap(currentGap + 8),
      '+': () => maquette?.zoom(0.88),
      '=': () => maquette?.zoom(0.88),
      '-': () => maquette?.zoom(1.14),
      r: () => maquette?.view('home'),
      t: () => maquette?.view('top'),
      s: () => maquette?.view('side'),
      u: () => void rebuild(true),
    };
    if (target === canvas || target === root) {
      actions['ArrowLeft'] = () => maquette?.orbit(-0.12, 0);
      actions['ArrowRight'] = () => maquette?.orbit(0.12, 0);
      actions['ArrowUp'] = () => maquette?.orbit(0, -0.09);
      actions['ArrowDown'] = () => maquette?.orbit(0, 0.09);
    }
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });

  function trapFocus(event: KeyboardEvent): void {
    const stops = [...root.querySelectorAll<HTMLElement>('canvas, button:not([hidden]), input, select')];
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = host.shadowRoot?.activeElement;
    if (event.shiftKey ? active === first : active === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  let resizing: ReturnType<typeof setTimeout> | undefined;
  addEventListener(
    'resize',
    () => {
      maquette?.resize();
      clearTimeout(resizing);
      resizing = setTimeout(() => void rebuild(true), 400);
    },
    { passive: true, signal },
  );

  void build(photo).then(() => root.focus({ preventScroll: true }));

  const stop = () => {
    if (signal.aborted) return;
    listeners.abort();
    clearTimeout(resizing);
    maquette?.dispose();
    maquette = null;
    unmountFonts();
  };
  ctx.onInvalidated(stop);
  return stop;
}

async function decode(dataUrl: string): Promise<ImageBitmap | null> {
  try {
    const comma = dataUrl.indexOf(',');
    const bytes = Uint8Array.from(atob(dataUrl.slice(comma + 1)), (c) => c.charCodeAt(0));
    return await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), { imageOrientation: 'flipY' });
  } catch {
    return null;
  }
}

function frames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const step = () => (count-- <= 0 ? resolve() : requestAnimationFrame(step));
    step();
  });
}
