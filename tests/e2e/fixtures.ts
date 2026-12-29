import { type BrowserContext, type Page, chromium, test as base } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const EXTENSION = fileURLToPath(new URL('../../.output/chrome-mv3', import.meta.url));
export const PLAYGROUND = 'http://localhost:4175/';

interface Fixtures {
  context: BrowserContext;
  page: Page;
  /** Clica no ícone da extensão de verdade, concedendo activeTab. */
  clickIcon: (page?: Page) => Promise<void>;
}

/** Sempre headless e sobre o build de produção, com as permissões reais. */
export const test = base.extend<Fixtures & { scale: number }>({
  scale: [1, { option: true }],
  context: async ({ scale }, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: scale,
      locale: 'pt-BR',
      // No Linux o idioma da interface vem do ambiente, não de --lang.
      env: { ...(process.env as Record<string, string>), LANGUAGE: 'pt_BR' },
      args: [
        `--disable-extensions-except=${EXTENSION}`,
        `--load-extension=${EXTENSION}`,
        '--enable-unsafe-extension-debugging',
        '--lang=pt-BR',
        // Só para gravar o filme: com a placa de vídeo o 3D sai fluido.
        ...(process.env.FILM ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : []),
      ],
    });
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(PLAYGROUND);
    await use(page);
  },
  clickIcon: async ({ context, page: main }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = new URL(worker.url()).host;
    await use(async (page = main) => {
      const session = await context.newCDPSession(page);
      const { targetInfo } = await session.send('Target.getTargetInfo');
      const browser = await context.browser()?.newBrowserCDPSession();
      if (!browser) throw new Error('sem sessão CDP do navegador');
      // triggerAction pede o alvo "tab", pai do alvo "page".
      const { targetInfos } = await browser.send('Target.getTargets', { filter: [{ type: 'tab' }] });
      const tab = targetInfos.find((t) => t.url === targetInfo.url) ?? targetInfos[0];
      if (!tab) throw new Error('aba não encontrada');
      await browser.send('Extensions.triggerAction', { id, targetId: tab.targetId });
      await session.detach();
    });
  },
});

export { expect } from '@playwright/test';
