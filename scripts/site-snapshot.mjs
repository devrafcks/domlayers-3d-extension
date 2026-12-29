// Fotografa a feira do playground e grava as camadas extraídas, para a landing page.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { build } from 'vite';

const built = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tests/e2e/core.entry.ts', formats: ['iife'], name: 'core' } } });
const { code } = (Array.isArray(built) ? built[0] : built).output[0];
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '4395' }, stdio: 'ignore' });
for (let i = 0; i < 40 && !(await fetch('http://localhost:4395/').then(() => true, () => false)); i++) await new Promise((r) => setTimeout(r, 150));

const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  await page.goto('http://localhost:4395/');
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ content: code });
  await page.screenshot({ path: 'site/public/feira.jpg', type: 'jpeg', quality: 84 });
  const layers = await page.evaluate(() => globalThis.core.extract(globalThis.core.liveSource(() => false), { limit: 800 }).layers);
  await writeFile('site/src/feira.json', JSON.stringify(layers));
  const stall = await page.locator('#stall').boundingBox();
  const clip = { x: stall.x - 14, y: stall.y - 6, width: 560, height: 404 };
  await page.screenshot({ path: 'site/public/antes.jpg', type: 'jpeg', quality: 84, clip });
  await page.evaluate(() => (document.getElementById('crate-tomate').style.zIndex = '3'));
  await page.screenshot({ path: 'site/public/depois.jpg', type: 'jpeg', quality: 84, clip });
} finally {
  await browser.close();
  server.kill();
}
