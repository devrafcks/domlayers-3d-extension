import type { Locator } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '../../tests/e2e/fixtures';
import { Film } from './reel';

test.use({ scale: 1.5 });

test('filme', async ({ page, clickIcon }) => {
  test.setTimeout(170_000);
  const app = page.locator('domlayers-maquette');
  const middle = async (target: Locator) => {
    const box = await target.boundingBox();
    if (!box) throw new Error('fora da tela');
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  // O bug se mostra sozinho: o menu abre atrás dos cartões.
  await page.locator('#period').click();
  await page.locator('#row-dots').click();
  await page.mouse.move(640, 470);
  const film = await Film.start(page);
  await page.waitForTimeout(500);
  await film.click(...(await middle(page.locator('#period'))), 800);
  await page.waitForTimeout(1500);
  const at = [0, film.now()];
  await clickIcon();
  await expect(app.locator('.problems')).toBeVisible();
  await page.waitForTimeout(2100);
  await film.click(...(await middle(app.getByRole('button', { name: /^#period-menu/ }).first())), 800);
  await page.waitForTimeout(1900);
  await film.move(...(await middle(app.getByRole('button', { name: 'Testar na página' }))), 700);
  at.push(film.now());
  await film.click(...(await middle(app.getByRole('button', { name: 'Testar na página' }))), 60);
  await expect(app.locator('.fix.done')).toBeVisible();
  await page.waitForTimeout(2200);
  await film.click(...(await middle(app.getByRole('button', { name: 'Copiar CSS' }))), 600);
  await page.waitForTimeout(1500);
  const end = film.now();
  await film.stop();
  await writeFile('site/src/filme.json', `${JSON.stringify({ at: at.map((s) => Number(s.toFixed(1))), end: Number(end.toFixed(1)) })}\n`);
  console.log('quadros por segundo nas animações:', film.rate);
  await mkdir('docs/media', { recursive: true });
  await film.webm('site/public/domlayers.webm', 1600);
  await film.gif('docs/media/demo.gif', 800);
});
