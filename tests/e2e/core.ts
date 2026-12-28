import type { Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

let bundle: Promise<string> | undefined;

/** Injeta o núcleo da extensão na página como `core`, para conferi-lo contra o navegador. */
export async function injectCore(page: Page): Promise<void> {
  bundle ??= build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, minify: false, lib: { entry: fileURLToPath(new URL('./core.entry.ts', import.meta.url)), formats: ['iife'], name: 'core' } },
  }).then((result) => {
    const [output] = Array.isArray(result) ? result : [result];
    if (!output || !('output' in output)) throw new Error('núcleo não compilou');
    return output.output[0].code;
  });
  await page.addScriptTag({ content: await bundle });
}
