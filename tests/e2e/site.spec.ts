import { expect, test } from '@playwright/test';

const SITE = 'http://localhost:4275/';
test.use({ channel: 'chromium', viewport: { width: 1280, height: 800 }, locale: 'pt-BR' });

test('a página abre, o filme toca e o antes e depois responde', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(SITE);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Seu z-index não funciona');
  const film = page.locator('#film');
  await film.scrollIntoViewIfNeeded();
  await expect.poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.3);
  await page.getByRole('button', { name: 'Pausar o vídeo' }).click();
  expect(await film.evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
  await page.getByRole('button', { name: 'O conserto entra na página' }).click();
  expect(await film.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(6);
  await page.getByRole('slider', { name: 'Comparar' }).fill('20');
  await expect(page.locator('#compare')).toHaveCSS('--at', '20%');
  expect(errors).toEqual([]);
});

test('a demonstração roda a interface da extensão e devolve a página ao fechar', async ({ page }) => {
  await page.goto(SITE + 'demo.html');
  const menu = () => page.evaluate(() => document.elementFromPoint(1060, 200)?.closest('#period-menu') !== null);
  expect(await menu()).toBe(false);
  await page.getByRole('button', { name: 'Abrir o DOMLayers' }).click();
  const app = page.locator('domlayers-maquette');
  await expect(app.getByRole('heading', { name: '4 problemas nesta tela' })).toBeVisible();
  // Sem foto o painel avisaria: ela sai do próprio navegador, com as fontes embutidas.
  await expect(app.locator('.head')).not.toContainText('Sem a foto');
  await app.getByRole('button', { name: /^#period-menu/ }).click();
  await app.getByRole('button', { name: 'Testar na página' }).click();
  await expect(app.locator('.fix.done')).toContainText('agora fica na frente de #cards');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(app).toHaveCount(0);
  expect(await menu()).toBe(false);
  await expect(page.getByRole('button', { name: 'Abrir o DOMLayers' })).toBeFocused();
});

test('com menos movimento, o filme espera o clique', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(SITE);
  await page.locator('#film').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await expect(page.getByRole('button', { name: 'Tocar o vídeo' })).toBeVisible();
});

test('páginas legais e recursos existem', async ({ page, request }) => {
  for (const path of ['privacidade.html', 'termos.html']) {
    await page.goto(SITE + path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.content()).not.toContain('{{');
  }
  for (const file of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'site.webmanifest', 'og.png', 'domlayers.webm']) expect((await request.get(SITE + file)).headers()['content-type'], file).not.toContain('html');
});

test('não rola de lado em tela pequena', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(SITE);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
