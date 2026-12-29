import { layerGap, nodeLimit } from '../../src/core/settings';
import { mountApp } from '../../src/ui/app';
import css from '../../src/ui/style.css?inline';

/**
 * A página de teste com a interface da extensão, sem instalar nada. Muda só o que
 * depende das APIs de extensão: em vez de fotografar a aba, a página é
 * redesenhada numa imagem pelo próprio navegador.
 */
const bar = document.createElement('div');
const shade = bar.attachShadow({ mode: 'open' });
const button = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Abrir o DOMLayers' });
const row = document.createElement('div');
row.append(Object.assign(document.createElement('span'), { textContent: 'Repare no menu, na dica do gráfico e no aviso.' }), button);
shade.append(Object.assign(document.createElement('style'), { textContent: `
  :host { all:initial; }
  div { position:fixed; left:50%; bottom:20px; translate:-50% 0; z-index:2147483646; display:flex; align-items:center; gap:14px; width:max-content; max-width:calc(100% - 24px); padding:8px 8px 8px 18px; border:1px solid #E8EAEE; border-radius:14px; background:#fff; box-shadow:0 16px 40px -12px rgb(16 32 64 / .3); font:500 14px/1.4 Inter,system-ui,sans-serif; color:#111318; }
  button { font:600 14px/1.2 Inter,system-ui,sans-serif; padding:11px 16px; border:0; border-radius:10px; background:#006CFF; color:#fff; cursor:pointer; white-space:nowrap; } button:hover { background:#0059D6; } button:focus-visible { outline:2px solid #006CFF; outline-offset:2px; }
` }), row);
document.body.append(bar);

let close: (() => void) | null = null;

async function open(): Promise<void> {
  if (close) return close();
  close = () => undefined;
  bar.remove();
  scrollTo(0, 0);
  const photo = await photograph(null);
  const host = document.createElement('domlayers-maquette');
  const shadow = host.attachShadow({ mode: 'open' });
  const container = document.createElement('div');
  // Fora da extensão não há o isolamento do WXT: as teclas param aqui.
  for (const type of ['keydown', 'keyup', 'keypress', 'click', 'wheel']) container.addEventListener(type, (event) => event.stopPropagation());
  shadow.append(Object.assign(document.createElement('style'), { textContent: css }), container);
  document.documentElement.append(host);
  const [limit, gap] = await Promise.all([nodeLimit.getValue(), layerGap.getValue()]);
  const stop = mountApp({ container, host, ctx: { onInvalidated: () => () => undefined }, photo, limit, gap, takePhoto: () => photograph(host), close: () => close?.() });
  close = () => {
    close = null;
    stop();
    host.remove();
    document.body.append(bar);
    button.focus({ preventScroll: true });
  };
}

let font: Promise<string> | undefined;

/** Desenha o documento num canvas por meio de um SVG. No Safari o canvas fica bloqueado e a foto vira cor lisa. */
async function photograph(host: Element | null): Promise<string | null> {
  try {
    font ??= fetch(new URL('demo/fonts/inter.woff2', document.baseURI)).then(async (r) => `data:font/woff2;base64,${btoa(Array.from(new Uint8Array(await r.arrayBuffer()), (c) => String.fromCharCode(c)).join(''))}`);
    const copy = document.documentElement.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('script, link, domlayers-maquette').forEach((element) => element.remove());
    if (host) copy.querySelector(host.localName)?.remove();
    const data = await font;
    copy.querySelectorAll('style').forEach((style) => (style.textContent = (style.textContent ?? '').replace(/url\([^)]*woff2\)/, `url(${data})`)));
    const markup = new XMLSerializer().serializeToString(copy);
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${innerWidth}" height="${innerHeight}"><foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.max(1.5, Math.min(2, devicePixelRatio));
    canvas.width = innerWidth * scale;
    canvas.height = innerHeight * scale;
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return null;
  }
}

button.addEventListener('click', () => void open());
addEventListener('keydown', (event) => {
  if (event.altKey && event.code === 'KeyL') {
    event.preventDefault();
    void open();
  }
});
