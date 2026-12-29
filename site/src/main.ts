import { parseColorWith } from '../../src/core/color';
import { compareLayers } from '../../src/core/explain';
import { stackingReasons } from '../../src/core/stacking';
import type { Layer } from '../../src/core/types';
import { messages, reasonText } from '../../src/ui/i18n';
import { phrase } from '../../src/ui/phrases';
import { type Mark, Maquette } from '../../src/view/maquette';
import feira from './feira.json';
import { $, $$, calm, clamp, crossing, enter, loose, part, pinned, rail, strips } from './kit';

const m = messages('pt-BR');
const layers = feira as unknown as Layer[];
const byLabel = (label: string) => layers.find((l) => l.label === label) as Layer;

// ---------- a maquete que acompanha a rolagem
const canvas = $<HTMLCanvasElement>('#model');
const chapters = $$('#chapters article');
const floors = $$('#floors i');
const photos = $('#photos');

const price = byLabel('#price');
const crate = byLabel('#crate-milho');
$('#verdict').textContent = phrase(m, layers, compareLayers(layers, price, crate)).join(' ');

interface Pose {
  zoom: number;
  phi: number;
  theta: number;
  gap: number;
  height: number;
  /** Deslocamento do alvo na página, para olhar de perto a banca. */
  x: number;
}
/** Uma pose de câmera por capítulo; a rolagem interpola entre elas. */
const POSES: readonly Pose[] = [
  { zoom: 0.92, phi: 0.9, theta: -0.5, gap: 34, height: 60, x: 0 },
  { zoom: 1, phi: 0.0001, theta: 0, gap: 0, height: 0, x: 0 },
  { zoom: 0.94, phi: 1.34, theta: -0.3, gap: 52, height: 230, x: 0 },
  { zoom: 0.94, phi: 0.9, theta: -0.5, gap: 60, height: 120, x: 0 },
  { zoom: 1.5, phi: 1.02, theta: -0.45, gap: 48, height: 270, x: 330 },
  { zoom: 1.5, phi: 1.02, theta: -0.45, gap: 48, height: 270, x: 330 },
];

let model: Maquette | null = null;
let chapter = -1;
let progress = 0;

const small = matchMedia('(max-width: 760px)');
/** No zoom 1 a página de 1280x800 ocupa a altura da tela; aqui ela passa a caber na coluna livre. */
const fit = () => ((small.matches ? 1.16 : 0.56) * innerWidth) / (1.6 * innerHeight);
const insets = () => (small.matches ? { right: 0, bottom: -innerHeight * 0.52 } : { right: -innerWidth * 0.44, bottom: 0 });

const smooth = (t: number) => t * t * (3 - 2 * t);
function poseAt(p: number): Pose {
  const at = p * (POSES.length - 1);
  const i = Math.min(POSES.length - 2, Math.floor(at));
  // Cada capítulo descansa no começo e no fim do trecho.
  const t = smooth(part(at - i, 0.22, 0.78));
  const [a, b] = [POSES[i] as Pose, POSES[i + 1] as Pose];
  const mix = (k: keyof Pose) => a[k] + (b[k] - a[k]) * t;
  return { zoom: mix('zoom') * fit(), x: mix('x'), phi: mix('phi'), theta: mix('theta'), gap: mix('gap'), height: mix('height') };
}

function tell(p: number): void {
  progress = p;
  if (p > 0.012) model?.pose(poseAt(p));
  const next = Math.round(p * (POSES.length - 1));
  photos.style.setProperty('--fix', String(smooth(part(p, 0.93, 0.985))));
  if (next === chapter) return;
  chapter = next;
  chapters.forEach((article, i) => {
    article.classList.toggle('on', i === next);
    article.classList.toggle('past', i < next);
    article.inert = i !== next;
  });
  floors.forEach((floor, i) => floor.classList.toggle('on', i <= next));
  photos.classList.toggle('on', next === 5);
  dress();
}

function dress(): void {
  if (!model) return;
  canvas.style.opacity = chapter === 5 ? '0' : '1';
  model.setVisible(chapter === 3 ? (l) => l.reasons.length > 0 : chapter >= 4 ? (l) => inStall(l.id) : () => true);
  if (chapter === 4) {
    const marks = new Map<number, Mark>([[price.id, 'selected'], [price.context, 'none'], [crate.id, 'none']]);
    model.mark(marks, 'none');
  } else model.mark(new Map());
}

const stall = byLabel('#stall').id;
const onions = byLabel('#crate-cebola').id;
const parents = new Map(layers.map((l) => [l.id, l.parent]));
/** Só a banca, sem o caixote de cebola que taparia a vista. */
function inStall(id: number | null | undefined): boolean {
  for (let at = id; at !== null && at !== undefined && at >= 0 && at !== onions; at = parents.get(at)) if (at === stall) return true;
  return false;
}

const tag = $('#tag');
function pin(): void {
  tag.classList.toggle('on', chapter === 4);
  if (!model || chapter !== 4) return;
  const at = model.project(price);
  const stage = canvas.getBoundingClientRect();
  tag.style.transform = `translate(${at.x - stage.left}px, ${at.y - stage.top}px)`;
}

/** Abre alinhada, como a página, e inclina: o mesmo gesto da extensão. */
function open(): void {
  const start = performance.now();
  const [from, to] = [poseAt(0.2), poseAt(0)];
  const step = (now: number) => {
    if (progress > 0.012) return;
    const t = 1 - (1 - clamp((now - start) / 1300)) ** 3;
    const mix = (k: keyof Pose) => from[k] + (to[k] - from[k]) * t;
    model?.pose({ zoom: mix('zoom'), phi: mix('phi'), theta: mix('theta'), gap: mix('gap'), height: mix('height'), x: mix('x') });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function raise(): Promise<void> {
  const image = await fetch($<HTMLImageElement>('#flat').src).then((r) => r.blob());
  const photo = await createImageBitmap(image, { imageOrientation: 'flipY' });
  const first = POSES[0] as Pose;
  model = new Maquette({ canvas, layers, photo, viewport: { width: 1280, height: 800 }, gap: first.gap, insets: insets(), calm: calm.matches, embedded: true, parseColor: parseColorWith(), onFrame: pin });
  model.pose(poseAt(progress > 0.012 || calm.matches ? progress : 0.2));
  if (progress <= 0.012 && !calm.matches) open();
  dress();
  let width = innerWidth;
  addEventListener('resize', () => {
    // No celular, a barra do navegador muda só a altura ao rolar.
    if (small.matches && innerWidth === width) return;
    width = innerWidth;
    model?.reframe(insets());
    model?.pose(poseAt(progress));
  });
}
canvas.style.transition = 'opacity 420ms';
pinned($('#topo'), tell);
raise().catch(() => {
  // Sem WebGL a história continua, com a foto da página no lugar.
  canvas.hidden = true;
  $('#flat').hidden = false;
});

// ---------- régua: marca de verdade quantos pixels você rolou
const ruler = $('.ruler');
const mark = $('#ruler-mark');
let rulerFrame = 0;
addEventListener(
  'scroll',
  () => {
    rulerFrame ||= requestAnimationFrame(() => {
      rulerFrame = 0;
      ruler.style.setProperty('--y', `${-scrollY % 50}px`);
      mark.textContent = `${Math.round(scrollY).toLocaleString('pt-BR')} px`;
    });
  },
  { passive: true },
);

// ---------- laboratório: CSS de verdade e as regras da extensão
const parent = $('#parent');
const speech = $('#speech');
const RULES = ['opacity: .99', 'transform: scale(1)', 'filter: blur(0)', 'isolation: isolate', 'will-change: transform', 'contain: layout', 'z-index: 0', 'overflow: visible', 'border-radius: 30px', 'container-type: inline-size'];
const active = new Set<string>();
$('#switches').append(
  ...RULES.map((rule) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = rule;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const [property = '', value = ''] = rule.split(': ');
      const on = !active.has(rule);
      if (on) active.add(rule);
      else active.delete(rule);
      if (on) parent.style.setProperty(property, value);
      else parent.style.removeProperty(property);
      button.setAttribute('aria-pressed', String(on));
      judge(on ? rule : null);
    });
    return button;
  }),
);
function judge(last: string | null): void {
  const reasons = stackingReasons({ style: getComputedStyle(parent), parentDisplay: 'block', isRoot: false, topLayer: false, animated: [] });
  // A resposta vem do navegador: quem está por cima no ponto em que os dois se cruzam?
  const menu = $('#menu').getBoundingClientRect();
  const notice = $('#notice').getBoundingClientRect();
  const hit = document.elementFromPoint(menu.left + 40, notice.top + 14);
  const free = hit ? $('#menu').contains(hit) : reasons.length === 0;
  if (reasons.length > 0) {
    const names = reasons.map((r) => reasonText(m, r)).join(' e ');
    speech.textContent = `Preso. O pai virou uma caixa fechada por causa de ${names}. O 999 só vale lá dentro; para fora, conta o 0 do pai, e o aviso tem 1.`;
  } else if (last) speech.textContent = `Livre. ${last} não cria contexto, então o 999 do menu disputa direto com o 1 do aviso.`;
  else speech.textContent = 'Livre. Sem caixa em volta, o 999 do menu disputa direto com o 1 do aviso e ganha.';
  speech.dataset['menuOnTop'] = String(free);
}
judge(null);

// ---------- casos, final e entradas
rail($('#rail'), $('#prev'), $('#next'));

const SVG = 'http://www.w3.org/2000/svg';
function shape(tag: string, attributes: Record<string, string>): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}
const INK = { stroke: '#2B0B26', 'stroke-width': '4', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
const LEFT = 'M100 14C82 32 18 52 18 112c0 44 36 66 82 66z';
const RIGHT = 'M100 14c18 18 82 38 82 98 0 44-36 66-82 66z';
const onion = shape('svg', { viewBox: '0 0 200 200' });
// Cada casca tem duas metades que giram pelo pé, de fora para dentro.
const halves = ['#5E0F45', '#8E1C69', '#C2388E', '#E04FA6'].flatMap((fill, i) =>
  [LEFT, RIGHT].map((d, side) => {
    const half = shape('g', {});
    half.append(shape('path', { ...INK, d, fill, transform: `translate(${i * 9} ${i * 16}) scale(${1 - i * 0.09})` }));
    onion.append(half);
    return { half, turn: (side ? 1 : -1) * (82 - i * 19) };
  }),
);
const heart = shape('g', { transform: 'translate(41 73) scale(.59)' });
heart.append(
  shape('path', { ...INK, 'stroke-width': '6', d: 'M88 26C80 4 62-8 46-10 62-20 84-14 94 0c0-16 8-30 24-36-4 18-2 28 0 38 10-12 26-16 40-12-22 8-34 20-42 36z', fill: '#8FD14F' }),
  shape('path', { ...INK, 'stroke-width': '6', d: 'M100 18c18 16 78 36 78 94 0 44-34 66-78 66s-78-22-78-66c0-58 60-78 78-94z', fill: '#FFC4E8' }),
  shape('path', { ...INK, 'stroke-width': '9', d: 'M74 106v8M126 106v8M86 132c8 9 20 9 28 0', fill: 'none' }),
);
onion.append(heart);
$('#peel').append(onion);
crossing($('#final'), (p) => {
  const open = calm.matches ? 1 : clamp((p - 0.24) / 0.34);
  halves.forEach(({ half, turn }, i) => {
    const mine = smooth(clamp(open * 1.6 - Math.floor(i / 2) * 0.2));
    half.setAttribute('transform', `rotate(${turn * mine} 100 178)`);
  });
});
strips($('#telas'), '118deg', 11);
loose($('#final'));
enter();
