import { expect, test } from './fixtures';

test('as teclas continuam valendo depois de escolher uma camada pela lista', async ({ page, clickIcon }) => {
  const app = page.locator('domlayers-maquette');
  await clickIcon();
  await app.getByRole('button', { name: /^#period-menu/ }).click();
  await expect(app.getByRole('button', { name: 'Voltar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(app.getByRole('button', { name: 'Voltar' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(app).toHaveCount(0);
});
