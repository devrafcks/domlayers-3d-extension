import type { Page } from '@playwright/test';
import { expect, test } from '../../tests/e2e/fixtures';
import { capture, dataUrl, OUT, poster, svg, Reel } from './compose';

const app = (page: Page) => page.locator('domlayers-maquette');

test('capturas', async ({ page, context, clickIcon }) => {
  test.setTimeout(60_000);
  const easel = await context.newPage();
  const shoot = async (name: string, title: string) => {
    await page.mouse.move(2, 2);
    await page.waitForTimeout(1000);
    await capture(easel, name, title, await page.screenshot());
    await page.bringToFront();
  };
  await page.bringToFront();
  await clickIcon();
  await expect(app(page).getByRole('heading', { name: /camadas em \d+ andares/ })).toBeVisible();
  await page.waitForTimeout(900);
  await shoot('1-maquete', 'Descasque qualquer página em camadas');
  await app(page).getByRole('button', { name: /^#price/ }).click();
  await page.mouse.move(2, 2);
  await shoot('2-explicacao', 'O z-index 9999 perdeu. Aqui diz por quê');
  await page.keyboard.press('Escape');
  await page.keyboard.press('s');
  await shoot('3-de-lado', 'De lado, dá para contar os andares');
  await page.keyboard.press('r');
  await app(page).getByRole('button', { name: 'Só contextos' }).click();
  await shoot('4-so-contextos', 'Só os contextos de empilhamento');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shoot('5-tema-escuro', 'Também trabalha de noite');
});

test('cartazes', async ({ context }) => {
  // A maquete da landing já vem com fundo transparente.
  const site = await context.newPage();
  await site.setViewportSize({ width: 1700, height: 1000 });
  await site.goto('http://localhost:4275/');
  await site.waitForTimeout(2600);
  await site.addStyleTag({ content: 'html,body{background:none!important}body *{visibility:hidden!important}#model{visibility:visible!important}' });
  const model = dataUrl(await site.screenshot({ omitBackground: true, clip: { x: 640, y: 130, width: 1060, height: 780 } }));
  const onion = await svg('assets/icon.svg');
  const easel = await context.newPage();
  await poster(easel, `${OUT}/bloco-440x280.png`, [440, 280], `<img src="${onion}" width="132" style="position:absolute;right:22px;top:20px;rotate:6deg"><h1 style="position:absolute;left:30px;bottom:28px;font-size:46px">Descasque<br>o z-index</h1>`);
  const wide = (h: number) => `<img src="${model}" style="position:absolute;right:-2%;top:50%;translate:0 -50%;height:${h * 1.02}px"><h1 style="position:absolute;left:5.5%;top:50%;translate:0 -50%;width:42%;font-size:${h * 0.16}px">Descasque qualquer página</h1>`;
  await poster(easel, `${OUT}/letreiro-1400x560.png`, [1400, 560], wide(560));
  await poster(easel, 'site/public/og.png', [1200, 630], wide(560));
});

test('filme do README', async ({ page, clickIcon }) => {
  test.setTimeout(60_000);
  const reel = new Reel();
  await reel.add(await page.screenshot(), 1100);
  await clickIcon();
  await reel.roll(page, 2200);
  await page.keyboard.press('s');
  await reel.roll(page, 1500);
  await page.keyboard.press('r');
  await reel.roll(page, 1100);
  await app(page).getByRole('button', { name: /^#price/ }).click();
  await page.mouse.move(2, 2);
  await reel.roll(page, 800);
  await reel.add(await page.screenshot(), 3200);
  await reel.save();
});
