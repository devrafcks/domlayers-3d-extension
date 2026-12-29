import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const app = (page: Page) => page.locator('domlayers-maquette');
const open = async (page: Page, clickIcon: () => Promise<void>) => {
  await clickIcon();
  await expect(app(page).getByRole('heading', { name: /camadas em \d+ andares/ })).toBeVisible({ timeout: 20_000 });
};

test('explica por que o z-index 9999 perde', async ({ page, clickIcon }) => {
  await open(page, clickIcon);
  await app(page).getByRole('button', { name: /^#price/ }).click();
  await expect(app(page).getByRole('heading', { name: '#price', exact: true })).toBeVisible();
  const covers = app(page).locator('section', { hasText: 'O que cobre esta camada' });
  await expect(covers).toContainText('O z-index 9999 de #price não ajuda: ele só vale dentro de #crate-tomate');
  const chain = app(page).locator('.chain li');
  await expect(chain).toHaveCount(3);
  await expect(chain.nth(1)).toContainText('z-index: 1 + position: absolute');
  await expect(chain.last()).toContainText('html');
});

test('clicar na placa seleciona a camada e girar não conta como clique', async ({ page, clickIcon }) => {
  await open(page, clickIcon);
  await page.keyboard.press('t');
  await page.waitForTimeout(900);
  const canvas = app(page).locator('canvas');
  const found: string[] = [];
  for (const [x, y] of [[200, 200], [440, 330], [600, 230]] as const) {
    await canvas.hover({ position: { x, y } });
    if (await app(page).locator('.label').isVisible()) found.push((await app(page).locator('.label').textContent()) ?? '');
  }
  expect(found.length).toBeGreaterThan(0);
  await canvas.click({ position: { x: 440, y: 330 } });
  await expect(app(page).getByRole('button', { name: 'Voltar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(app(page).getByRole('button', { name: 'Voltar' })).toBeHidden();
  await page.mouse.move(440, 330);
  await page.mouse.down();
  await page.mouse.move(520, 360, { steps: 4 });
  await page.mouse.up();
  await expect(app(page).getByRole('button', { name: 'Voltar' })).toBeHidden();
});

test('filtros, espaçamento e limite', async ({ page, clickIcon }) => {
  await open(page, clickIcon);
  const contexts = app(page).getByRole('button', { name: 'Só contextos' });
  await contexts.click();
  await expect(contexts).toHaveAttribute('aria-pressed', 'true');
  const gap = app(page).getByRole('slider');
  const before = Number(await gap.inputValue());
  await page.keyboard.press(']');
  expect(Number(await gap.inputValue())).toBe(before + 8);
  await app(page).getByRole('button', { name: 'Fechar a maquete' }).click();
  await page.locator('#heap-btn').click();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await open(page, clickIcon);
  await app(page).getByRole('combobox').selectOption('300');
  await expect(app(page).getByRole('heading', { name: /^300 camadas/ })).toBeVisible();
  await expect(app(page)).toContainText('ficaram de fora do limite');
});

test('Esc desmonta tudo e devolve a página intacta', async ({ page, clickIcon }) => {
  const snapshot = () => page.evaluate(() => ({ html: new XMLSerializer().serializeToString(document), fonts: document.fonts.size, scroll: scrollY, focus: document.activeElement?.id }));
  await page.locator('#buy').focus();
  await page.waitForTimeout(200);
  const before = await snapshot();
  for (let i = 0; i < 3; i++) {
    await open(page, clickIcon);
    await page.keyboard.press('Escape');
    await expect(app(page)).toHaveCount(0);
  }
  expect(await snapshot()).toEqual(before);
});

test('segundo clique no ícone fecha', async ({ page, clickIcon }) => {
  await open(page, clickIcon);
  await clickIcon();
  await expect(app(page)).toHaveCount(0);
});

test('teclas não vazam para a página e o Tab fica dentro da maquete', async ({ page, clickIcon }) => {
  await page.evaluate(() => {
    (window as unknown as { keys: string[] }).keys = [];
    addEventListener('keydown', (e) => (window as unknown as { keys: string[] }).keys.push(e.key));
  });
  await open(page, clickIcon);
  await page.keyboard.press('t');
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.localName)).toBe('domlayers-maquette');
  expect(await page.evaluate(() => (window as unknown as { keys: string[] }).keys)).toEqual([]);
});

test('parada, a maquete não desenha', async ({ page, clickIcon }) => {
  await open(page, clickIcon);
  await page.waitForTimeout(2500);
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const tasks = async () => (await session.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration')?.value ?? 0;
  const start = await tasks();
  await page.waitForTimeout(1500);
  expect(await tasks() - start).toBeLessThan(0.15);
});

test('fica acima de z-index máximo da página', async ({ page, clickIcon }) => {
  await page.evaluate(() => {
    const wall = document.createElement('div');
    wall.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:red';
    document.body.append(wall);
  });
  await open(page, clickIcon);
  expect(await page.evaluate(() => document.elementFromPoint(1100, 40)?.localName)).toBe('domlayers-maquette');
});
