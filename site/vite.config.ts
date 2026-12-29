import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { REPO, STORE_URL } from './src/links';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const base = process.env['SITE_BASE'] ?? '/';

// SITE_BASE muda no GitHub Pages, onde o site mora em /<repositório>/.
export default defineConfig({
  root: at('.'),
  base,
  // A página usa o código real da extensão; só as APIs do navegador são trocadas.
  resolve: { alias: { 'wxt/browser': at('./src/shim-browser.ts'), 'wxt/utils/storage': at('./src/shim-storage.ts') } },
  build: {
    outDir: at('../site-dist'),
    emptyOutDir: true,
    target: 'es2023',
    chunkSizeWarningLimit: 900,
    rolldownOptions: { input: ['index.html', 'privacidade.html', 'termos.html', '404.html'].map(at) },
  },
  plugins: [
    { name: 'playground', apply: 'build', closeBundle: () => cpSync(at('../demo'), at('../site-dist/demo'), { recursive: true }) },
    {
      name: 'links',
      transformIndexHtml: (html) =>
        html
          .replaceAll('{{install}}', STORE_URL || `${REPO}/releases/latest`)
          .replaceAll('{{repo}}', REPO)
          .replaceAll('{{site}}', process.env['SITE_URL'] ?? '')
          // O Vite só ajusta recursos; links comuns para outras páginas são por nossa conta.
          .replaceAll(/<a ([^>]*)href="\/(?!\/)/g, `<a $1href="${base}`),
    },
  ],
});
