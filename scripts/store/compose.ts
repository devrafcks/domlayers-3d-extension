import type { Page } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

export const OUT = 'store/images';
export const SCREENS = 'site/public/telas';

const CSS = `
*{box-sizing:border-box;margin:0}
body{position:relative;overflow:hidden;width:100vw;height:100vh;background:#fff;color:#111318;font-family:Inter;-webkit-font-smoothing:antialiased}
h1{font-weight:650;line-height:1.06;letter-spacing:-.035em;text-wrap:balance}
p{color:#5F6672;line-height:1.45}
img{display:block}
.shot{background:#F5F7FA;height:100%}
.shot h1{position:absolute;inset:0 0 auto;height:138px;display:grid;place-items:center;font-size:42px}
.shot img{position:absolute;left:110px;top:138px;border:1px solid #E1E5EB;border-bottom:0;border-radius:14px 14px 0 0;box-shadow:0 20px 60px -30px rgb(16 32 64 / .35)}`;

const dataUrl = (image: Buffer, type = 'image/png') => `data:${type};base64,${image.toString('base64')}`;
export const png = dataUrl;
export const svg = async (path: string) => dataUrl(await readFile(path), 'image/svg+xml');

/** Desenha um cartaz em HTML e grava no tamanho exato pedido. */
export async function poster(page: Page, file: string, [width, height]: [number, number], body: string): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const inter = await readFile('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>@font-face{font-family:Inter;font-weight:100 900;src:url(${dataUrl(inter, 'font/woff2')})}${CSS}</style>${body}`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
  await sharp(await page.screenshot()).resize(width, height).flatten().png().toFile(file);
}

/** Captura da loja: título curto em cima, tela real embaixo. */
export async function capture(page: Page, name: string, title: string, shot: Buffer): Promise<void> {
  await poster(page, `${OUT}/${name}.png`, [1280, 800], `<main class="shot"><h1>${title}</h1><img src="${dataUrl(shot)}" width="1060"></main>`);
}

/** Tela para a página, em webp; com recorte em pixels da janela, se pedido. */
export async function screen(name: string, shot: Buffer, crop?: { left: number; top: number; width: number; height: number }): Promise<void> {
  await mkdir(SCREENS, { recursive: true });
  const { width = 1280 } = await sharp(shot).metadata();
  const k = width / 1280;
  const image = crop ? sharp(shot).extract({ left: Math.round(crop.left * k), top: Math.round(crop.top * k), width: Math.round(crop.width * k), height: Math.round(crop.height * k) }) : sharp(shot);
  await image.webp({ quality: 90 }).toFile(`${SCREENS}/${name}.webp`);
}
