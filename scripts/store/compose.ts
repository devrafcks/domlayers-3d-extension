import type { Page } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

export const OUT = 'store/images';
/** Tamanho das telas dentro da moldura; a janela é fotografada em 1280x800. */
export const SHOT = { width: 1056, height: 660 };

const FONTS: [family: string, weight: number, file: string][] = [
  [
    'Grandstander',
    800,
    'grandstander/files/grandstander-latin-800-normal'
  ],
  [
    'Atkinson Hyperlegible',
    400,
    'atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal'
  ]
];

async function styles(): Promise<string> {
  const faces = await Promise.all(
    FONTS.map(async ([family, weight, file]) => {
      const data = await readFile(`node_modules/@fontsource/${file}.woff2`);
      return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${data.toString('base64')})}`;
    }),
  );
  return faces.join('') + CSS;
}

const CSS = `
*{box-sizing:border-box;margin:0}
body{position:relative;overflow:hidden;width:100vw;height:100vh}
h1{line-height:.96;letter-spacing:-.02em;text-wrap:balance}
img{display:block}
body{background:repeating-linear-gradient(90deg,#8FDCC24d 0 2px,#0000 2px 250px),repeating-linear-gradient(#8FDCC24d 0 2px,#0000 2px 250px),repeating-linear-gradient(90deg,#8FDCC21f 0 1px,#0000 1px 50px),repeating-linear-gradient(#8FDCC21f 0 1px,#0000 1px 50px),#0B6B5A;color:#fff;font-family:'Atkinson Hyperlegible'}h1{font-family:Grandstander;font-weight:800;--shot:54px}.shot img{box-shadow:0 20px 40px #0008}.shot h1{position:absolute;left:112px;right:64px;top:0;height:140px;display:flex;align-items:center;font-size:var(--shot)}.shot img{position:absolute;left:112px;top:140px;border-radius:14px 14px 0 0}`;

export const dataUrl = (image: Buffer | string, type = 'image/png') => `data:${type};base64,${Buffer.from(image).toString('base64')}`;
export const svg = async (path: string) => dataUrl(await readFile(path), 'image/svg+xml');

/** Desenha um cartaz em HTML e grava no tamanho exato pedido. */
export async function poster(page: Page, file: string, [width, height]: [number, number], body: string): Promise<void> {
  await mkdir(OUT, { recursive: true });
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>${await styles()}</style>${body}`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
  await page.screenshot({ path: file });
}

/** Captura da loja: título curto em cima, tela real embaixo. A mesma tela vai para a galeria da landing. */
export async function capture(page: Page, name: string, title: string, shot: Buffer): Promise<void> {
  await mkdir('site/public/telas', { recursive: true });
  await sharp(shot).webp({ quality: 88 }).toFile(`site/public/telas/${name}.webp`);
  await poster(page, `${OUT}/${name}.png`, [1280, 800], `<main class="shot"><h1>${title}</h1><img src="${dataUrl(shot)}" width="${SHOT.width}" height="${SHOT.height}"></main>`);
}

/** Filme curto para o README. Cada quadro dura o tempo real que levou, então o ritmo é o de verdade. */
export class Reel {
  readonly #frames: Buffer[] = [];
  readonly #delays: number[] = [];

  async add(shot: Buffer, ms: number): Promise<void> {
    this.#frames.push(await sharp(shot).resize(760).png().toBuffer());
    this.#delays.push(Math.round(ms));
  }

  async roll(page: Page, ms: number): Promise<void> {
    const shots: [Buffer, number][] = [];
    for (let left = ms; left > 0; ) {
      const begin = performance.now();
      const shot = await page.screenshot({ type: 'jpeg', quality: 92 });
      await page.waitForTimeout(Math.max(0, 90 - (performance.now() - begin)));
      const spent = performance.now() - begin;
      shots.push([shot, spent]);
      left -= spent;
    }
    for (const [shot, spent] of shots) await this.add(shot, spent);
  }

  async save(): Promise<void> {
    await mkdir('docs/media', { recursive: true });
    await sharp(this.#frames, { join: { animated: true } }).gif({ delay: this.#delays, loop: 0, colours: 128, effort: 7, interFrameMaxError: 6 }).toFile('docs/media/demo.gif');
  }
}
