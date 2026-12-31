import { cpSync, readFileSync, writeFileSync } from 'node:fs';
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
    rolldownOptions: {
      input: { index: at('index.html'), privacidade: at('privacidade.html'), termos: at('termos.html'), lost: at('404.html'), live: at('src/live.ts') },
      output: { entryFileNames: (chunk) => (chunk.name === 'live' ? 'live.js' : 'assets/[name]-[hash].js') },
    },
  },
  plugins: [
    {
      // A página de teste vai para o site com a interface da extensão ligada nela.
      name: 'demo',
      apply: 'build',
      closeBundle: () => {
        cpSync(at('../demo/fonts'), at('../site-dist/demo/fonts'), { recursive: true });
        const page = readFileSync(at('../demo/playground.html'), 'utf8').replace('url(fonts/', 'url(demo/fonts/').replace('</head>', '<meta name="robots" content="noindex">\n<link rel="icon" href="favicon.svg">\n<script type="module" src="live.js"></script>\n</head>');
        writeFileSync(at('../site-dist/demo.html'), page);
      },
    },
    {
      name: 'links',
      transformIndexHtml: (html) =>
        html
          .replace(STORE_URL ? /<!--manual-->[\s\S]*?<!--\/manual-->/ : /<!--store-->[\s\S]*?<!--\/store-->/, '')
          .replaceAll('{{install}}', STORE_URL || `${REPO}/releases/latest`)
          .replaceAll('{{repo}}', REPO)
          .replaceAll('{{site}}', process.env['SITE_URL'] ?? '')
          // O Vite só ajusta recursos; links comuns para outras páginas são por nossa conta.
          .replaceAll(/<a ([^>]*)href="\/(?!\/)/g, `<a $1href="${base}`)
          .replaceAll(/<iframe ([^>]*)src="\/(?!\/)/g, `<iframe $1src="${base}`),
    },
  ],
});
