import { expect, test } from '@playwright/test';

const SITE = 'http://localhost:4275/';
test.use({ channel: 'chromium', viewport: { width: 1280, height: 800 }, locale: 'pt-BR' });

test('a maquete conta a história e o laboratório concorda com o navegador', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(SITE);
  await expect(page.locator('#flat')).toBeHidden();
  await expect(page.locator('#verdict')).toContainText('9999');
  await page.evaluate(() => {
    const story = document.querySelector<HTMLElement>('#topo');
    if (story) scrollTo({ top: (story.offsetHeight - innerHeight) * 0.8, behavior: 'instant' });
  });
  await expect(page.getByRole('heading', { name: 'Pronto, achamos a etiqueta' })).toBeVisible();
  await expect(page.locator('#tag')).toHaveClass(/on/);

  await page.locator('#laboratorio').scrollIntoViewIfNeeded();
  const speech = page.locator('#speech');
  for (const [rule, trapped] of [
    ['opacity: .99', true],
    ['overflow: visible', false],
    ['transform: scale(1)', true],
    ['border-radius: 30px', false],
    ['contain: layout', true],
    ['z-index: 0', true],
  ] as const) {
    const button = page.getByRole('button', { name: rule });
    await button.click();
    await expect(speech).toContainText(trapped ? 'Preso' : 'Livre');
    // O que o texto diz tem de bater com quem o navegador pintou por cima.
    await expect(speech).toHaveAttribute('data-menu-on-top', String(!trapped));
    await button.click();
  }
  expect(errors).toEqual([]);
});

test('páginas legais e recursos existem', async ({ page, request }) => {
  for (const path of ['privacidade.html', 'termos.html']) {
    await page.goto(SITE + path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.content()).not.toContain('{{');
  }
  for (const file of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'site.webmanifest', 'og.png']) expect((await request.get(SITE + file)).headers()['content-type'], file).not.toContain('html');
});

test('não rola de lado em tela pequena', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(SITE);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
