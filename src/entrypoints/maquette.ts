import { browser } from 'wxt/browser';
import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script';
import { layerGap, nodeLimit } from '../core/settings';
import { mountApp } from '../ui/app';
import css from '../ui/style.css?inline';

declare global {
  var __domlayers: { close?: () => void; photo?: string | null } | undefined;
}

/** Injetado sob demanda, com a foto da página já deixada em `__domlayers`. */
export default defineUnlistedScript(async () => {
  const shared = (globalThis.__domlayers ??= {});
  if (shared.close) return shared.close();

  const photo = shared.photo ?? null;
  const ctx = new ContentScriptContext('domlayers');
  const before = document.activeElement;
  const close = () => {
    globalThis.__domlayers = undefined;
    ctx.abort();
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
  };
  globalThis.__domlayers = { close };

  const [limit, gap] = await Promise.all([nodeLimit.getValue(), layerGap.getValue()]);
  const ui = await createShadowRootUi(ctx, {
    name: 'domlayers-maquette',
    css,
    position: 'overlay',
    zIndex: 2147483647,
    anchor: 'html',
    isolateEvents: ['keydown', 'keyup', 'keypress', 'click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel', 'contextmenu'],
    onMount: (container, _shadow, host) => mountApp({ container, host, ctx, photo, limit, gap, close, takePhoto: () => browser.runtime.sendMessage({ type: 'photo' }).catch(() => null) }),
    onRemove: (stop) => stop?.(),
  });
  if (!ctx.signal.aborted) ui.mount();
});
