import {
  BoxGeometry,
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NoColorSpace,
  RGFormat,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Spherical,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { intersect } from '../core/extract';
import type { Layer, Rect } from '../core/types';
import { COVER_CELL, coverMap } from './cover';
import { BOARD_FRAGMENT, BOARD_VERTEX, SHADOW_FRAGMENT, SHADOW_VERTEX } from './shaders';
import { type Ray, pickLayer } from './pick';

const FOV = 34;
const THICKNESS = 5;
const VIEW = { phi: 0.92, theta: -0.55 };

export type Mark = 'none' | 'hover' | 'selected' | 'dim' | 'rival';
const MARK: Record<Mark, number> = { none: 0, hover: 1, selected: 2, dim: 3, rival: 4 };

type Rgb = [number, number, number];

export interface Theme {
  base: Rgb;
  edge: Rgb;
  blue: Rgb;
  soft: Rgb;
  red: Rgb;
}

export const THEMES: Record<'light' | 'dark', Theme> = {
  light: { base: [1, 1, 1], edge: [0.86, 0.875, 0.9], blue: [0, 0.424, 1], soft: [0.6, 0.78, 1], red: [1, 0.27, 0.3] },
  dark: { base: [0.055, 0.06, 0.07], edge: [0.42, 0.44, 0.48], blue: [0.3, 0.6, 1], soft: [0.2, 0.4, 0.75], red: [1, 0.45, 0.45] },
};

export interface MaquetteOptions {
  canvas: HTMLCanvasElement;
  layers: readonly Layer[];
  photo: ImageBitmap | null;
  viewport: { width: number; height: number };
  gap: number;
  /** Faixas da tela ocupadas pela interface: a maquete se centraliza no que sobra. */
  insets: { right: number; bottom: number };
  calm: boolean;
  /** Dentro de uma página que rola: sem capturar roda e toque. */
  embedded?: boolean;
  parseColor: (css: string) => Rgb;
  theme: keyof typeof THEMES;
  /** Camadas com defeito ganham borda vermelha. */
  problems?: ReadonlySet<number>;
  /** Chamado depois de cada quadro desenhado (para reposicionar a etiqueta HTML). */
  onFrame: () => void;
}

/**
 * Maquete desenhada em três chamadas: placas, sombras e acetatos, todas
 * instanciadas. Só desenha quando algo muda; parada, custa zero.
 */
export class Maquette {
  readonly #renderer: WebGLRenderer;
  readonly #scene = new Scene();
  readonly #camera: PerspectiveCamera;
  readonly #controls: OrbitControls;
  readonly #uniforms;
  readonly #layers: Layer[];
  readonly #index = new Map<number, number>();
  readonly #state: InstancedBufferAttribute;
  readonly #targets: Float32Array;
  readonly #disposables: { dispose(): void }[] = [];
  readonly #distance: number;
  /** 0 = alinhada com a página, 1 = centralizada na área livre. */
  #framing = 0;
  #frame = 0;
  #gap: number;
  #tween: { from: Spherical; to: Spherical; gapFrom: number; gapTo: number; framing: number; target: Vector3; start: number; ms: number } | null = null;
  #last = 0;
  #disposed = false;

  constructor(private readonly options: MaquetteOptions) {
    const { canvas, layers, photo, viewport } = options;
    this.#layers = layers.filter((l) => l.shown);
    this.#layers.forEach((l, i) => this.#index.set(l.id, i));

    this.#renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.#renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.#camera = new PerspectiveCamera(FOV, 1, 20, 40_000);

    const texture = new Texture(photo ?? undefined);
    texture.colorSpace = NoColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    // ImageBitmap ignora flipY: a imagem já chega virada de quem a criou.
    texture.flipY = false;
    texture.needsUpdate = photo !== null;

    const size = { width: Math.ceil(viewport.width / COVER_CELL), height: Math.ceil(viewport.height / COVER_CELL) };
    const cover = new DataTexture(coverMap(layers, size), size.width, size.height, RGFormat, FloatType);
    cover.needsUpdate = true;

    this.#uniforms = {
      uCover: { value: cover },
      uPhoto: { value: texture },
      uHasPhoto: { value: photo ? 1 : 0 },
      uView: { value: new Vector2(viewport.width, viewport.height) },
      uGap: { value: 0 },
      uBase: { value: [0, 0, 0] as Rgb },
      uEdge: { value: [0, 0, 0] as Rgb },
      uBlue: { value: [0, 0, 0] as Rgb },
      uSoft: { value: [0, 0, 0] as Rgb },
      uRed: { value: [0, 0, 0] as Rgb },
    };
    this.#gap = 0;
    this.setTheme(options.theme);

    const attributes = this.#attributes();
    this.#state = attributes.aState;
    this.#targets = new Float32Array(this.#layers.length).fill(1);

    const boards = this.#instanced(new BoxGeometry(1, 1, 1), attributes);
    const sheet = this.#instanced(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), attributes);
    const solid = new ShaderMaterial({ vertexShader: BOARD_VERTEX, fragmentShader: BOARD_FRAGMENT, uniforms: { ...this.#uniforms, uGlass: { value: 0 } } });
    const glass = new ShaderMaterial({ vertexShader: BOARD_VERTEX, fragmentShader: BOARD_FRAGMENT, uniforms: { ...this.#uniforms, uGlass: { value: 1 } }, transparent: true, depthWrite: false });
    // Cada passada pula as peles que não são dela.
    solid.vertexShader = BOARD_VERTEX.replace('float size =', 'if (abs(aLook.x - 2.0) < 0.1) { gl_Position = vec4(2.0); return; }\n    float size =');
    glass.vertexShader = BOARD_VERTEX.replace('float size =', 'if (abs(aLook.x - 2.0) > 0.1) { gl_Position = vec4(2.0); return; }\n    float size =');
    const shadow = new ShaderMaterial({ vertexShader: SHADOW_VERTEX.replace('vec2 p =', 'if (abs(aLook.x - 2.0) < 0.1) { gl_Position = vec4(2.0); return; }\n    vec2 p ='), fragmentShader: SHADOW_FRAGMENT, uniforms: this.#uniforms, transparent: true, depthWrite: false });

    const meshes = [new Mesh(boards, solid), new Mesh(sheet, shadow), new Mesh(boards, glass)];
    meshes.forEach((mesh, i) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
    });
    this.#scene.add(...meshes);
    this.#disposables.push(texture, cover, boards, sheet, solid, glass, shadow);

    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.enableDamping = !options.calm;
    this.#controls.dampingFactor = 0.09;
    this.#controls.maxPolarAngle = Math.PI * 0.495;
    this.#controls.minDistance = 160;
    this.#controls.maxDistance = 9000;
    this.#controls.zoomToCursor = true;
    if (options.embedded) {
      this.#controls.enableZoom = false;
      this.#controls.enablePan = false;
      canvas.style.touchAction = 'pan-y';
    }
    this.#controls.addEventListener('change', this.invalidate);

    this.#distance = viewport.height / 2 / Math.tan((FOV * Math.PI) / 360);
    this.resize();
    // Começa de cima, alinhada pixel a pixel com a página, e só depois inclina.
    this.#place(new Spherical(this.#distance, 1e-4, 0), new Vector3());
    this.#moveTo(new Spherical(this.#home * 1.32, VIEW.phi, VIEW.theta), options.gap, new Vector3(0, 40, 0), options.calm ? 0 : 1300);
  }

  setTheme(name: keyof typeof THEMES): void {
    const { base, edge, blue, soft, red } = THEMES[name];
    Object.assign(this.#uniforms.uBase, { value: base });
    Object.assign(this.#uniforms.uEdge, { value: edge });
    Object.assign(this.#uniforms.uBlue, { value: blue });
    Object.assign(this.#uniforms.uSoft, { value: soft });
    Object.assign(this.#uniforms.uRed, { value: red });
    this.invalidate();
  }

  get gap(): number {
    return this.#gap;
  }

  readonly invalidate = (): void => {
    if (!this.#frame && !this.#disposed) this.#frame = requestAnimationFrame(this.#render);
  };

  setGap(gap: number): void {
    if (this.#tween) {
      this.#tween.gapTo = gap;
      this.#tween.gapFrom = this.#gap;
    }
    this.#applyGap(gap);
    this.invalidate();
  }

  /** Vista de cima ou a três quartos. */
  view(name: 'top' | 'side' | 'home'): void {
    const to = name === 'top' ? new Spherical(this.#home * 1.12, 1e-4, 0) : name === 'side' ? new Spherical(this.#home * 1.25, Math.PI * 0.47, 0) : new Spherical(this.#home * 1.32, VIEW.phi, VIEW.theta);
    this.#moveTo(to, this.#gap, new Vector3(0, name === 'side' ? this.#height(Math.max(...this.#layers.map((l) => l.level))) / 2 : 40, 0), this.options.calm ? 0 : 650);
  }

  /** Posição exata, sem animação: usada por quem rege a câmera de fora (a rolagem). */
  pose({ zoom, phi, theta, gap, height = 40, x = 0 }: { zoom: number; phi: number; theta: number; gap: number; height?: number; x?: number }): void {
    this.#tween = null;
    this.#controls.enabled = true;
    this.#applyGap(gap);
    this.#frameTo(1);
    this.#place(new Spherical(this.#home / zoom, Math.max(1e-4, phi), theta), new Vector3(x, height, 0));
    this.invalidate();
  }

  orbit(theta: number, phi: number): void {
    this.#nudge((s) => {
      s.theta += theta;
      s.phi = Math.min(Math.PI * 0.49, Math.max(1e-3, s.phi + phi));
    });
  }

  zoom(factor: number): void {
    this.#nudge((s) => {
      s.radius = Math.min(9000, Math.max(160, s.radius * factor));
    });
  }

  /** Filtro: quem fica de fora encolhe até sumir. */
  setVisible(test: (layer: Layer) => boolean): void {
    this.#layers.forEach((layer, i) => (this.#targets[i] = test(layer) ? 1 : 0));
    this.invalidate();
  }

  mark(marks: ReadonlyMap<number, Mark>, rest: Mark = 'none'): void {
    this.#layers.forEach((layer, i) => this.#state.setY(i, MARK[marks.get(layer.id) ?? (layer.id === 0 ? 'none' : rest)]));
    this.#state.needsUpdate = true;
    this.invalidate();
  }

  /** Camada sob o ponteiro, em coordenadas da janela. */
  pick(clientX: number, clientY: number): Layer | null {
    const box = this.options.canvas.getBoundingClientRect();
    const point = new Vector3(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1, 0.5).unproject(this.#camera);
    const origin = this.#camera.position;
    const ray: Ray = { origin, direction: point.sub(origin).normalize() };
    return pickLayer(this.#layers.filter((_, i) => (this.#targets[i] ?? 0) > 0.5), ray, this.options.viewport, (level) => this.#height(level));
  }

  /** Posição na tela do topo da camada, para a etiqueta. */
  project(layer: Layer): { x: number; y: number } {
    const { width, height } = this.options.viewport;
    const box = this.options.canvas.getBoundingClientRect();
    const p = new Vector3(layer.rect.x + layer.rect.width / 2 - width / 2, this.#height(layer.level), layer.rect.y - height / 2).project(this.#camera);
    return { x: box.left + ((p.x + 1) / 2) * box.width, y: box.top + ((1 - p.y) / 2) * box.height };
  }

  /** Muda a área livre da tela sem refazer a maquete. */
  reframe(insets: { right: number; bottom: number }): void {
    this.options.insets = insets;
    this.resize();
  }

  isVisible(id: number): boolean {
    const i = this.#index.get(id);
    return i != null && (this.#targets[i] ?? 0) > 0.5;
  }

  resize(): void {
    const { clientWidth, clientHeight } = this.options.canvas;
    this.#camera.aspect = clientWidth / Math.max(1, clientHeight);
    this.#camera.updateProjectionMatrix();
    this.#frameTo(this.#framing);
    this.#renderer.setSize(clientWidth, clientHeight, false);
    this.invalidate();
  }

  /** Solta GPU, eventos e memória. Depois disso o objeto não serve mais. */
  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    cancelAnimationFrame(this.#frame);
    this.#controls.removeEventListener('change', this.invalidate);
    this.#controls.dispose();
    for (const item of this.#disposables) item.dispose();
    this.options.photo?.close();
    this.#scene.clear();
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
  }

  get #home(): number {
    const { clientWidth, clientHeight } = this.options.canvas;
    const { right, bottom } = this.options.insets;
    return this.#distance * Math.max(clientWidth / Math.max(320, clientWidth - right), clientHeight / Math.max(240, clientHeight - bottom));
  }

  readonly #render = (now: number): void => {
    this.#frame = 0;
    const delta = Math.min(50, now - (this.#last || now));
    this.#last = now;
    let busy = this.#stepTween(now);
    if (!this.#tween) busy = this.#controls.update() || busy;
    busy = this.#stepPresence(delta) || busy;
    this.#renderer.render(this.#scene, this.#camera);
    this.options.onFrame();
    if (busy) this.invalidate();
    else this.#last = 0;
  };

  #stepTween(now: number): boolean {
    const tween = this.#tween;
    if (!tween) return false;
    tween.start ||= now;
    const t = tween.ms === 0 ? 1 : Math.min(1, (now - tween.start) / tween.ms);
    const e = t === 1 ? 1 : 1 - 2 ** (-10 * t);
    const mix = (a: number, b: number) => a + (b - a) * e;
    this.#applyGap(mix(tween.gapFrom, tween.gapTo));
    this.#frameTo(mix(tween.framing, 1));
    this.#place(new Spherical(mix(tween.from.radius, tween.to.radius), mix(tween.from.phi, tween.to.phi), mix(tween.from.theta, tween.to.theta)), this.#controls.target.clone().lerp(tween.target, e));
    if (t < 1) return true;
    this.#tween = null;
    this.#controls.enabled = true;
    return true;
  }

  #stepPresence(delta: number): boolean {
    let moving = false;
    for (let i = 0; i < this.#targets.length; i++) {
      const goal = this.#targets[i] ?? 0;
      const current = this.#state.getX(i);
      if (current === goal) continue;
      const next = this.options.calm ? goal : current + Math.sign(goal - current) * Math.min(Math.abs(goal - current), delta / 200);
      this.#state.setX(i, next);
      this.#state.needsUpdate = true;
      moving = true;
    }
    return moving;
  }

  #moveTo(to: Spherical, gap: number, target: Vector3, ms: number): void {
    const from = new Spherical().setFromVector3(this.#camera.position.clone().sub(this.#controls.target));
    // Dá a volta pelo lado mais curto.
    from.theta = to.theta + Math.atan2(Math.sin(from.theta - to.theta), Math.cos(from.theta - to.theta));
    this.#tween = { from, to, gapFrom: this.#gap, gapTo: gap, framing: this.#framing, target, start: 0, ms };
    this.#controls.enabled = false;
    this.invalidate();
  }

  #nudge(change: (s: Spherical) => void): void {
    if (this.#tween) return;
    const s = new Spherical().setFromVector3(this.#camera.position.clone().sub(this.#controls.target));
    change(s);
    this.#place(s, this.#controls.target);
    this.invalidate();
  }

  #place(s: Spherical, target: Vector3): void {
    this.#controls.target.copy(target);
    this.#camera.position.setFromSpherical(s).add(target);
    this.#camera.lookAt(target);
  }

  #frameTo(amount: number): void {
    const { clientWidth, clientHeight } = this.options.canvas;
    const { right, bottom } = this.options.insets;
    this.#framing = amount;
    this.#camera.setViewOffset(clientWidth, clientHeight, (right / 2) * amount, (bottom / 2) * amount, clientWidth, clientHeight);
  }

  #applyGap(gap: number): void {
    this.#gap = gap;
    this.#uniforms.uGap.value = gap;
  }

  #height(level: number): number {
    return level * (this.#gap + 0.5);
  }

  #attributes() {
    const n = this.#layers.length;
    const rect = new Float32Array(n * 4);
    const clip = new Float32Array(n * 4);
    const look = new Float32Array(n * 4);
    const color = new Float32Array(n * 3);
    const state = new Float32Array(n * 2);
    const self = new Float32Array(n * 2);
    this.#layers.forEach((layer, i) => {
      const r = tame(layer.rect, this.options.viewport);
      rect.set([r.x, r.y, r.width, r.height], i * 4);
      clip.set([layer.clip.x, layer.clip.y, layer.clip.x + layer.clip.width, layer.clip.y + layer.clip.height], i * 4);
      const skin = layer.id === 0 ? 3 : layer.skin === 'photo' ? 1 : layer.skin === 'glass' ? 2 : 0;
      look.set([skin, layer.id === 0 ? 0 : this.options.problems?.has(layer.id) ? 3 : layer.z > 0 ? 2 : layer.reasons.length > 0 ? 1 : 0, layer.level, layer.skin === 'glass' ? 1.5 : THICKNESS], i * 4);
      // Vermelho negativo avisa o shader: sem cor própria.
      const painted = layer.color !== '' && !/[,/]\s*0\)$/.test(layer.color) && layer.color !== 'transparent';
      color.set(painted ? this.options.parseColor(layer.color) : layer.id === 0 ? [1, 1, 1] : [-1, -1, -1], i * 3);
      self.set([layer.id, layer.order], i * 2);
      state.set([1, 0], i * 2);
    });
    return {
      aRect: new InstancedBufferAttribute(rect, 4),
      aClip: new InstancedBufferAttribute(clip, 4),
      aLook: new InstancedBufferAttribute(look, 4),
      aColor: new InstancedBufferAttribute(color, 3),
      aSelf: new InstancedBufferAttribute(self, 2),
      aState: new InstancedBufferAttribute(state, 2),
    };
  }

  #instanced(base: BoxGeometry | PlaneGeometry, attributes: Record<string, InstancedBufferAttribute>): InstancedBufferGeometry {
    const geometry = new InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute('position', base.getAttribute('position'));
    geometry.setAttribute('normal', base.getAttribute('normal'));
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.instanceCount = this.#layers.length;
    this.#disposables.push(base);
    return geometry;
  }
}

/** Páginas de 20 mil pixels não cabem na mesa: apara o que passa da janela. */
export function tame(rect: Rect, viewport: { width: number; height: number }): Rect {
  const visible = intersect(rect, { x: 0, y: 0, ...viewport });
  return { ...visible, width: Math.max(1, visible.width), height: Math.max(1, visible.height) };
}
