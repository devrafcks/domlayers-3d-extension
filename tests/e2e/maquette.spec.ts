import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const app = (page: Page) => page.locator('domlayers-maquette');
const open = async (page: Page, clickIcon: () => Promise<void>) => {
  await clickIcon();
  await expect(app(page).getByText(/camadas em \d+ níveis/)).toBeVisible({ timeout: 20_000 });
};

test('acha os quatro bugs da página e explica o z-index 9999', async ({ page, clickIcon }) => {
  await open(page, clickIcon);
  await expect(app(page).getByRole('heading', { name: '4 problemas nesta tela' })).toBeVisible();
  await expect(app(page).locator('.problems b')).toHaveText(['#badge', '#period-menu', '#tip', '#row-menu']);
  await app(page).getByRole('button', { name: /^#period-menu/ }).click();
  await expect(app(page).locator('.verdict')).toContainText('Está atrás de #cards');
  await expect(app(page).locator('.verdict')).toContainText('O z-index 9999 de #period-menu só vale dentro de #toolbar.');
  const chain = app(page).locator('.chain li');
  await expect(chain).toHaveCount(3);
  await expect(chain.nth(1)).toContainText('z-index: 1 + position: relative');
  await expect(chain.last()).toContainText('html');
});

/** Quem o navegador pinta por cima no meio do pedaço que os dois dividem, fora da extensão. */
const onTop = (page: Page, id: string, x: number, y: number) =>
  page.evaluate(([id, x, y]) => document.elementsFromPoint(x, y).find((e) => e.localName !== 'domlayers-maquette')?.closest(`#${id}`) !== null, [id, x, y] as const);

for (const [id, x, y] of [
  ['period-menu', 1060, 200],
  ['tip', 950, 364],
  ['badge', 1192, 20],
  ['row-menu', 1150, 720],
] as const) {
  test(`cada conserto proposto para #${id} funciona na página e some ao desfazer`, async ({ page, clickIcon }) => {
    const styles = () => page.evaluate(() => [...document.querySelectorAll('[style]')].filter((e) => e.localName !== 'domlayers-maquette').map((e) => `${e.localName}#${e.id} ${e.getAttribute('style')}`));
    const before = await styles();
    expect(await onTop(page, id, x, y)).toBe(false);
    await open(page, clickIcon);
    await app(page).getByRole('button', { name: new RegExp(`^#${id}`) }).first().click();
    const options = Math.max(1, await app(page).getByRole('button', { name: /^Opção/ }).count());
    for (let i = 0; i < options; i++) {
      if (options > 1) await app(page).getByRole('button', { name: `Opção ${i + 1}` }).click();
      await app(page).getByRole('button', { name: 'Testar na página' }).click();
      await expect(app(page).locator('.fix.done')).toBeVisible();
      expect(await onTop(page, id, x, y), `opção ${i + 1}`).toBe(true);
      await app(page).getByRole('button', { name: 'Desfazer' }).click();
      await expect(app(page).locator('.fix.done')).toHaveCount(0);
      expect(await styles()).toEqual(before);
    }
    // Fechar com um conserto ainda ligado também devolve a página.
    await app(page).getByRole('button', { name: 'Testar na página' }).click();
    await expect(app(page).locator('.fix.done')).toBeVisible();
    await app(page).getByRole('button', { name: 'Fechar' }).click();
    await expect(app(page)).toHaveCount(0);
    expect(await styles()).toEqual(before);
  });
}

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
  const contexts = app(page).getByRole('button', { name: 'Contextos', exact: true });
  await contexts.click();
  await expect(contexts).toHaveAttribute('aria-pressed', 'true');
  const gap = app(page).getByRole('slider');
  const before = Number(await gap.inputValue());
  await page.keyboard.press(']');
  expect(Number(await gap.inputValue())).toBe(before + 8);
  await app(page).getByRole('button', { name: 'Fechar' }).click();
  await page.evaluate(() => {
    const wall = document.createElement('div');
    wall.style.cssText = 'position:fixed;inset:0;display:grid;grid-template-columns:repeat(30,1fr);gap:4px';
    for (let i = 0; i < 600; i++) wall.append(Object.assign(document.createElement('i'), { style: 'background:#ddd;min-height:20px' }));
    document.body.append(wall);
  });
  await open(page, clickIcon);
  await app(page).getByText('Atalhos').click();
  await app(page).getByRole('combobox').selectOption('300');
  await expect(app(page).getByText(/^300 camadas/)).toBeVisible();
  await expect(app(page)).toContainText('ficaram de fora do limite');
});

test('Esc desmonta tudo e devolve a página intacta', async ({ page, clickIcon }) => {
  const snapshot = () => page.evaluate(() => ({ html: new XMLSerializer().serializeToString(document), fonts: document.fonts.size, scroll: scrollY, focus: document.activeElement?.id }));
  await page.locator('#export').focus();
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
