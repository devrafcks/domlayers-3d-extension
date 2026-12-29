import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

/**
 * Sem estado: o clique fotografa a aba, deixa a foto no mundo isolado da página e
 * injeta a maquete. Se ela já estiver aberta, a mesma injeção a fecha.
 */
export default defineBackground(() => {
  const photograph = (windowId: number) => browser.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 92 }).catch(() => null);

  browser.action.onClicked.addListener(async (tab) => {
    if (tab.id == null || tab.windowId == null) return;
    const target = { tabId: tab.id };
    try {
      const [open] = await browser.scripting.executeScript({ target, func: () => Boolean(globalThis.__domlayers?.close) });
      if (!open?.result) {
        const photo = await photograph(tab.windowId);
        await browser.scripting.executeScript({
          target,
          func: (data: string | null) => {
            globalThis.__domlayers = { photo: data };
          },
          args: [photo],
        });
      }
      await browser.scripting.executeScript({ target, files: ['/maquette.js'] });
      await browser.action.setBadgeText({ tabId: tab.id, text: '' });
    } catch {
      // Páginas internas do navegador e lojas de extensões não aceitam scripts.
      await browser.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#E5343D' });
      await browser.action.setBadgeText({ tabId: tab.id, text: '×' });
    }
  });

  browser.runtime.onMessage.addListener((message: { type?: string } | null, sender, reply) => {
    if (message?.type !== 'photo' || sender.tab?.windowId == null) return undefined;
    void photograph(sender.tab.windowId).then(reply);
    return true;
  });
});
