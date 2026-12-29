import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { parseColorWith } from '../core/color';
import { compareLayers, contextChain, culprit, neighbours } from '../core/explain';
import { type Extraction, extract, type Source } from '../core/extract';
import { liveSource } from '../core/page';
import { findProblems, type Problem } from '../core/problems';
import { cssFor, type Fix, fixesFor, uncutFor } from '../core/repair';
import { LIMITS, layerGap, nodeLimit } from '../core/settings';
import type { Layer } from '../core/types';
import { type Mark, Maquette } from '../view/maquette';
import { h } from './dom';
import { copyButton, doneCard, fixCard } from './fixcard';
import { mountFonts } from './fonts';
import { fill, messages, reasonText } from './i18n';
import { icons, logo } from './icons';
import { nameOf, phrase, problemText } from './phrases';
import { live, type Applied, Trial } from './trial';

type Filter = 'all' | 'contexts' | 'raised' | 'clipped';

const TESTS: Record<Filter, (layer: Layer) => boolean> = {
  all: () => true,
  contexts: (l) => l.reasons.length > 0,
  raised: (l) => l.id === 0 || l.z > 0,
  clipped: (l) => l.id === 0 || l.clippedBy !== null,
};
const FILTERS = Object.keys(TESTS) as Filter[];
const GAP_MAX = 160;
const PANEL = 360;

/** Conserto valendo na página. Guarda elementos: os ids mudam a cada leitura. */
interface Running {
  kind: Fix['kind'];
  layer: Element;
  rival: Element;
  changes: Applied[];
  css: string;
}

export interface AppOptions {
  container: HTMLElement;
  host: HTMLElement;
  ctx: Pick<ContentScriptContext, 'onInvalidated'>;
  photo: string | null;
  limit: number;
  gap: number;
  close: () => void;
  /** Fotografa a aba de novo; quem monta decide como. */
  takePhoto: () => Promise<string | null>;
}

/** Monta a interface no Shadow DOM e devolve a função que desfaz tudo. */
export function mountApp({ container, host, ctx, photo, limit, gap, close, takePhoto }: AppOptions): () => void {
  const m = messages();
  const listeners = new AbortController();
  const { signal } = listeners;
  const unmountFonts = mountFonts();
  const color = parseColorWith();

  const dark = matchMedia('(prefers-color-scheme: dark)');

  let source: Source;
  let model: Extraction;
  let problems: Problem[] = [];
  let running: Running[] = [];
  const trial = new Trial();
  let maquette: Maquette | null = null;
  let filter: Filter = 'all';
  let selected: Layer | null = null;
  let rival: Layer | null = null;
  let hovered: Layer | null = null;
  let currentGap = gap;
  let run = 0;

  // ---------- peças fixas
  const label = h('div', { class: 'label', hidden: true });
  const body = h('div', { class: 'scroll', tabindex: -1, 'aria-live': 'polite' });
  const backButton = h('button', { class: 'back', type: 'button', hidden: true, onclick: () => select(null) }, icons.back(), m.back);
  const brand = h('span', { style: 'display:flex;align-items:center;gap:8px' }, logo(), 'DOMLayers');
  const side = h(
    'aside',
    { class: 'side' },
    h('div', { class: 'bar' }, backButton, brand, h('button', { class: 'icon', type: 'button', 'aria-label': m.refresh, title: `${m.refresh} (U)`, onclick: () => void rebuild(true) }, icons.refresh()), h('button', { class: 'icon', type: 'button', 'aria-label': m.close, title: `${m.close} (Esc)`, onclick: close }, icons.close())),
    body,
  );

  const range = h('input', { type: 'range', min: 0, max: GAP_MAX, step: 1, value: gap, 'aria-label': m.gap });
  range.addEventListener('input', () => setGap(range.valueAsNumber));
  range.addEventListener('change', () => void layerGap.setValue(currentGap));

  const filterButtons = FILTERS.map((name) => h('button', { class: 'seg', type: 'button', 'aria-pressed': String(name === 'all'), onclick: () => setFilter(name) }, m[name]));
  const views = (['home', 'top', 'side'] as const).map((name) => h('button', { class: 'seg', type: 'button', 'aria-pressed': String(name === 'home'), onclick: () => look(name) }, m[name]));
  const tools = h('div', { class: 'tools', role: 'toolbar', 'aria-label': m.views }, h('label', { class: 'ruler' }, m.gap, range), h('fieldset', { 'aria-label': m.views }, ...views));
  const filters = h('fieldset', { class: 'filters', 'aria-label': m.filters }, ...filterButtons);

  const limitSelect = h('select', {}, ...LIMITS.map((n) => h('option', { value: n, selected: n === limit }, String(n))));
  limitSelect.addEventListener('change', () => {
    limit = Number(limitSelect.value);
    void nodeLimit.setValue(limit);
    void rebuild();
  });

  let canvas = newCanvas();
  const root = h('div', { class: 'root', tabindex: -1, role: 'dialog', 'aria-modal': 'true', 'aria-label': m.title }, canvas, label, filters, tools, side);
  container.append(root);

  // ---------- modelo
  async function build(photoUrl: string | null): Promise<void> {
    const ticket = ++run;
    // Quem estava aberto continua aberto: os ids mudam, os elementos não.
    const [keep, against] = [selected && model.elements[selected.id], rival && model.elements[rival.id]];
    source = liveSource((element) => element === host);
    model = extract(source, { limit });
    problems = findProblems(model.layers);
    const bitmap = photoUrl ? await decode(photoUrl) : null;
    if (signal.aborted || ticket !== run) return bitmap?.close();
    try {
      maquette = new Maquette({
        canvas,
        layers: model.layers,
        photo: bitmap,
        viewport: { width: innerWidth, height: innerHeight },
        gap: currentGap,
        insets: innerWidth > 900 ? { right: PANEL, bottom: 72 } : { right: 0, bottom: innerHeight * 0.46 + 60 },
        calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        parseColor: color,
        theme: dark.matches ? 'dark' : 'light',
        problems: new Set(problems.map((p) => p.layer)),
        onFrame: placeLabel,
      });
    } catch {
      root.replaceChildren(h('div', { class: 'failed' }, m.failed, h('button', { class: 'button', type: 'button', onclick: close }, m.close)));
      return;
    }
    maquette.setVisible(TESTS[filter]);
    press(views, 0);
    select(layerOf(keep), layerOf(against));
  }

  function layerOf(element: Element | null | undefined): Layer | null {
    return element ? (model.layers[model.elements.indexOf(element)] ?? null) : null;
  }

  /** Aplica o conserto na página de verdade, fotografa e lê tudo outra vez. */
  function test(fix: Fix, layer: Layer, against: Layer): Promise<void> {
    const [a, b] = [model.elements[layer.id], model.elements[against.id]];
    if (!a || !b) return Promise.resolve();
    const next: Running = { kind: fix.kind, layer: a, rival: b, changes: live(model.elements, fix.changes), css: cssFor(model.layers, fix.changes, m.was) };
    return runFixes([...running, next]);
  }

  function runFixes(next: Running[]): Promise<void> {
    trial.undo();
    running = next;
    trial.apply(running.flatMap((r) => r.changes));
    return rebuild(true);
  }

  /** Lê a página de novo; com foto nova, a interface some por dois quadros. */
  async function rebuild(newPhoto = false): Promise<void> {
    if (newPhoto) {
      root.style.visibility = 'hidden';
      await frames(2);
      photo = await takePhoto();
      root.style.visibility = '';
    }
    if (signal.aborted) return;
    maquette?.dispose();
    maquette = null;
    const fresh = newCanvas();
    canvas.replaceWith(fresh);
    canvas = fresh;
    await build(photo);
    // Esconder a interface para a foto derruba o foco; sem ele o Esc não chega aqui.
    if ((root.getRootNode() as ShadowRoot).activeElement === null) (selected ? backButton : root).focus({ preventScroll: true });
  }

  // ---------- interação
  function newCanvas(): HTMLCanvasElement {
    const element = h('canvas', { tabindex: 0, 'aria-label': m.title });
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

  function press(buttons: readonly HTMLElement[], active: number): void {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === active)));
  }

  function look(name: 'home' | 'top' | 'side'): void {
    press(views, ['home', 'top', 'side'].indexOf(name));
    maquette?.view(name);
  }

  function setFilter(next: Filter): void {
    filter = next;
    press(filterButtons, FILTERS.indexOf(next));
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

  function select(layer: Layer | null, against: Layer | null = null): void {
    selected = layer && layer.id !== 0 ? layer : null;
    rival = selected && against !== selected ? against : null;
    if (selected && !rival) {
      const known = problems.find((p) => p.layer === selected?.id);
      rival = (known && model.layers[known.rival]) ?? coverOf(selected);
    }
    hovered = null;
    paintMarks();
    renderSide();
  }

  function coverOf(layer: Layer): Layer | null {
    const [first] = neighbours(model.layers, layer, 1).above;
    return first ? culprit(model.layers, layer, first) : null;
  }

  function fixOf(layer: Layer): Running | undefined {
    return running.findLast((r) => r.layer === model.elements[layer.id]);
  }

  function paintMarks(): void {
    const marks = new Map<number, Mark>();
    if (selected) {
      // A linhagem de contextos continua acesa; o resto apaga.
      for (const owner of contextChain(model.layers, selected)) marks.set(owner.id, 'none');
      if (rival) marks.set(rival.id, rival.order > selected.order || selected.clippedBy === rival.id ? 'rival' : 'none');
      marks.set(selected.id, 'selected');
    }
    if (hovered && hovered !== selected) marks.set(hovered.id, 'hover');
    // Logo depois de um conserto interessa ver a página inteira, sem nada apagado.
    maquette?.mark(marks, selected && !fixOf(selected) ? 'dim' : 'none');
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
    backButton.style.marginRight = 'auto';
    brand.hidden = Boolean(selected);
    body.replaceChildren(...(selected ? detail(selected) : overview()));
    body.scrollTop = 0;
    // O botão clicado acabou de sair da tela: sem isto o foco cai na página e as teclas morrem.
    if (held) (selected ? backButton : root).focus({ preventScroll: true });
  }

  function overview(): HTMLElement[] {
    const { layers } = model;
    const contexts = layers.filter((l) => l.reasons.length > 0 && l.shown && l.id !== 0).slice(0, 120);
    const count = problems.length;
    const stats = fill(m.stats, layers.filter((l) => l.shown).length, model.levels + 1);
    const key = (name: string, ...keys: string[]) => [h('dt', {}, name), h('dd', {}, ...keys.flatMap((k, i) => [i > 0 && ' ', h('kbd', {}, k)]))];
    return [
      h(
        'div',
        { class: 'head' },
        h('h2', {}, count === 0 ? m.problemsNone : count === 1 ? m.problemsOne : fill(m.problemsMany, count)),
        count === 0 && h('p', {}, m.problemsNoneLead),
        h('p', {}, stats + (model.dropped > 0 ? `. ${fill(m.dropped, model.dropped)}.` : ''), photo ? '' : `. ${m.noPhoto}`),
      ),
      ...(count > 0 ? [h('ul', { class: 'list problems' }, ...problems.map((p) => h('li', {}, row(layers[p.layer] as Layer, problemText(m, layers, p), 'problem', layers[p.rival]))))] : []),
      ...running.map((r) => result(r)),
      ...(running.length > 1 ? [copyButton(m, m.copyAll, () => running.map((r) => r.css).join('\n'))] : []),
      h(
        'ul',
        { class: 'legend' },
        ...([['p', m.legendProblem], ['r', m.legendRaised], ['c', m.legendContext], ['', m.legendPlain]] as const).map(([kind, text]) => h('li', {}, h('i', { class: kind }), text)),
      ),
      fold(m.contextList, contexts.length, count === 0, h('p', { class: 'muted' }, m.contextLead), h('ul', { class: 'list' }, ...contexts.map((layer) => h('li', {}, row(layer, because(layer)))))),
      fold(
        m.shortcuts,
        null,
        false,
        h('dl', { class: 'keys' }, ...key(m.keyOrbit, m.drag, m.arrows), ...key(m.keyZoom, m.scroll, '+', '−'), ...key(m.keyGap, '[', ']'), ...key(m.keyViews, 'R', 'T', 'S'), ...key(m.keyRefresh, 'U'), ...key(m.keyClose, 'Esc')),
        h('label', { class: 'limit' }, m.limit, limitSelect),
      ),
    ];
  }

  function fold(title: string, count: number | null, open: boolean, ...children: HTMLElement[]): HTMLElement {
    return h('details', { open }, h('summary', {}, icons.chevron(), title, count !== null && h('span', {}, String(count))), ...children);
  }

  const because = (layer: Layer) => layer.reasons.map((r) => reasonText(m, r)).join(' · ');

  /** Confere na página refeita se o conserto fez o que prometeu. */
  function result(r: Running): HTMLElement {
    const [layer, against] = [layerOf(r.layer), layerOf(r.rival)];
    const ok = layer !== null && against !== null && (r.kind === 'uncut' ? layer.clippedBy !== against.id : layer.order > against.order);
    const names = [layer, against].map((l) => (l ? nameOf(model.layers, l.id) : '?'));
    const text = fill(!ok ? m.testedFail : r.kind === 'uncut' ? m.testedUncut : m.testedOver, ...names);
    return doneCard(m, { ok, text, css: r.css, undo: () => void runFixes(running.filter((other) => other !== r)) });
  }

  function detail(layer: Layer): HTMLElement[] {
    const { layers } = model;
    const chain = contextChain(layers, layer);
    const near = neighbours(layers, layer, 12);
    const fact = (name: string, value: string) => [h('dt', {}, name), h('dd', {}, value)];
    const clipper = layer.clippedBy === null ? null : (layers[layer.clippedBy] ?? null);
    const outside = !clipper && (layer.clip.width < layer.rect.width - 1 || layer.clip.height < layer.rect.height - 1);
    const zText = layer.zIndex === 'auto' ? 'auto' : layer.zIgnored ? fill(m.ignored, layer.zIndex) : String(layer.zIndex);
    const sentences = (other: Layer) => phrase(m, layers, compareLayers(layers, layer, other));
    const why = (other: Layer) => sentences(other).join(' ');
    const applied = running.filter((r) => r.layer === model.elements[layer.id]);

    // O corte só vira assunto principal quando é ele o defeito; carrossel cortado é normal.
    const cutIsIssue = clipper !== null && (rival === clipper || problems.some((p) => p.layer === layer.id && p.kind === 'clipped'));
    const over = rival && rival !== clipper && rival.order > layer.order ? rival : coverOf(layer);
    const verdict = (title: string, ...text: string[]) => h('div', { class: 'verdict' }, h('p', {}, title), ...text.map((t) => h('p', {}, t)));
    const propose = (fixes: Fix[], against: Layer) => (fixes.length > 0 ? fixCard({ m, layers, fixes, test: (fix) => void test(fix, layer, against) }) : null);

    const cover = over && [
      verdict(fill(m.behind, nameOf(layers, over.id)), ...(layer.zIgnored ? [fill(m.ignoredWhy, layer.zIndex)] : sentences(over))),
      propose(fixesFor(source, model, layer, over), over) ?? h('p', { class: 'muted' }, compareLayers(layers, layer, over).why.rule === 'topLayer' ? m.fixTop : m.fixNone),
    ];
    const cut = cutIsIssue && clipper ? [verdict(fill(m.cut, nameOf(layers, clipper.id)), fill(m.clippedWhy, nameOf(layers, clipper.id))), propose(uncutFor(source, model, layer), clipper)] : null;
    const issues = [cut, cover].filter((group) => group !== null);

    // Dez filhos do mesmo culpado dariam dez vezes a mesma frase.
    const distinct = (list: Layer[], skip: string | null) => {
      const seen = new Set<string>(skip ? [skip] : []);
      return list.filter((other) => !seen.has(why(other)) && seen.add(why(other))).slice(0, 3);
    };
    const versus = (title: string, list: Layer[]) => (list.length > 0 ? [h('section', {}, h('h3', {}, title), h('ul', { class: 'list' }, ...list.map((other) => h('li', {}, row(other, why(other))))))] : []);

    return [
      h('div', { class: 'head' }, h('h2', {}, layer.label), layer.selector !== layer.label && h('code', {}, layer.selector)),
      ...applied.map((r) => result(r)),
      ...(issues.length > 0 ? issues.flatMap((group) => group.filter((e) => e !== null)) : applied.length > 0 ? [] : [verdict(m.free, ...(outside ? [m.clippedWindow] : []))]),
      h('dl', {}, ...fact(m.zIndex, zText), ...fact(m.position, layer.position), ...fact(m.size, `${Math.round(layer.rect.width)} × ${Math.round(layer.rect.height)}`), ...fact(m.floor, String(layer.level))),
      ...versus(m.above, distinct(near.above, over && why(over))),
      ...versus(m.below, distinct(near.below, null)),
      h(
        'section',
        {},
        h('h3', {}, m.chain),
        h('p', { class: 'muted' }, m.chainLead),
        h('ol', { class: 'list chain' }, ...(layer.reasons.length > 0 ? [layer, ...chain] : chain).map((owner) => h('li', {}, row(owner, because(owner))))),
      ),
    ];
  }

  function row(layer: Layer, text: string, kind = layer.z > 0 ? 'raised' : layer.reasons.length > 0 ? 'context' : '', against: Layer | null = null): HTMLElement {
    return h(
      'button',
      {
        class: `row ${kind}`,
        type: 'button',
        onclick: () => {
          if (filter !== 'all' && !TESTS[filter](layer)) setFilter('all');
          select(layer, against);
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
      r: () => look('home'),
      t: () => look('top'),
      s: () => look('side'),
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
    const stops = [...root.querySelectorAll<HTMLElement>('canvas, button, input, select, summary')].filter((stop) => stop.checkVisibility());
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = host.shadowRoot?.activeElement;
    if (event.shiftKey ? active === first : active === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  dark.addEventListener('change', () => maquette?.setTheme(dark.matches ? 'dark' : 'light'), { signal });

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
    trial.undo();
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
