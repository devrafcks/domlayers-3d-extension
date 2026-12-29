import type { Page } from '@playwright/test';
import { expect, test } from '../../tests/e2e/fixtures';
import { capture, OUT, png, poster, screen, svg } from './compose';

test.use({ scale: 1.5 });

const app = (page: Page) => page.locator('domlayers-maquette');
const problem = (page: Page, id: string) => app(page).locator('.problems').getByRole('button', { name: new RegExp(`^#${id}`) });
async function still(page: Page): Promise<Buffer> {
  await page.mouse.move(2, 2);
  await page.waitForTimeout(1700);
  return page.screenshot();
}
async function fix(page: Page, id: string): Promise<void> {
  await problem(page, id).click();
  await app(page).getByRole('button', { name: 'Testar na página' }).click();
  await expect(app(page).locator('.fix.done')).toBeVisible();
}

test('telas', async ({ page, context, clickIcon }) => {
  test.setTimeout(90_000);
  const easel = await context.newPage();
  await page.bringToFront();
  const area = { left: 580, top: 56, width: 700, height: 436 };
  await screen('antes', await page.screenshot(), area);
  await clickIcon();
  await expect(app(page).locator('.problems')).toBeVisible();
  const overview = await still(page);
  await problem(page, 'period-menu').click();
  const detail = await still(page);
  await app(page).getByRole('button', { name: 'Testar na página' }).click();
  await expect(app(page).locator('.fix.done')).toBeVisible();
  const tested = await still(page);
  await app(page).getByRole('button', { name: 'Voltar' }).click();
  await fix(page, 'tip');
  await app(page).evaluate((host: HTMLElement) => host.style.setProperty('visibility', 'hidden', 'important'));
  await app(page).locator('.root').evaluate((root: HTMLElement) => (root.style.visibility = 'hidden'));
  await screen('depois', await page.screenshot(), area);

  await screen('problemas', overview, { left: 440, top: 0, width: 840, height: 600 });
  await screen('conserto', detail, { left: 920, top: 52, width: 360, height: 421 });
  await capture(easel, '1-problemas', 'Os defeitos de z-index aparecem sozinhos', overview);
  await capture(easel, '2-conserto', 'O motivo em uma frase, e o CSS que resolve', detail);
  await capture(easel, '3-teste', 'O conserto é testado na própria página', tested);
});

test('mais telas', async ({ page, context, clickIcon }) => {
  test.setTimeout(90_000);
  const easel = await context.newPage();
  await page.bringToFront();
  await page.locator('#period').click();
  await page.locator('#row-dots').click();
  await page.mouse.move(640, 470);
  await screen('pagina', await page.screenshot());
  await page.locator('#period').click();
  await page.locator('#row-dots').click();
  await clickIcon();
  await expect(app(page).locator('.problems')).toBeVisible();
  await still(page);
  // Só o 3D, sem painel, para os cartazes.
  const bare = (on: boolean) => app(page).locator('.root').evaluate((root: HTMLElement, hide: boolean) => root.querySelectorAll<HTMLElement>('.side,.tools,.filters').forEach((e) => (e.style.visibility = hide ? 'hidden' : '')), on);
  await bare(true);
  const model = png(await page.screenshot({ clip: { x: 20, y: 80, width: 880, height: 620 } }));
  await bare(false);
  await app(page).getByRole('slider').fill('90');
  await app(page).getByRole('button', { name: 'De lado' }).click();
  await capture(easel, '4-de-lado', 'De lado, dá para contar os níveis', await still(page));
  await page.bringToFront();
  await app(page).getByRole('slider').fill('34');
  await app(page).getByRole('button', { name: '3D', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await capture(easel, '5-tema-escuro', 'Acompanha o tema escuro', await still(page));

  const icon = await svg('assets/icon-small.svg');
  await poster(easel, `${OUT}/bloco-440x280.png`, [440, 280], `<img src="${icon}" width="64" style="position:absolute;left:32px;top:32px"><h1 style="position:absolute;left:32px;right:32px;bottom:32px;font-size:36px">Veja por que o <span style="white-space:nowrap">z-index</span> não funciona</h1>`);
  const wide = (h: number, icon64 = 0.11) => `<img src="${model}" style="position:absolute;right:-3%;top:50%;translate:0 -50%;height:${h * 0.98}px"><div style="position:absolute;left:6%;top:50%;translate:0 -50%;width:38%"><img src="${icon}" width="${h * icon64}" style="margin-bottom:${h * 0.05}px"><h1 style="font-size:${h * 0.098}px">Seu z-index não funciona. Veja por quê.</h1></div>`;
  await poster(easel, `${OUT}/letreiro-1400x560.png`, [1400, 560], wide(560));
  await poster(easel, 'site/public/og.png', [1200, 630], wide(560));
});
