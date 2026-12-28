import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifestVersion: 3,
  targetBrowsers: ['chrome', 'firefox'],
  // Three.js é o grosso do pacote e só entra na página depois do clique.
  vite: () => ({ build: { chunkSizeWarningLimit: 900 } }),
  zip: { name: 'domlayers-3d', excludeSources: ['store/images/**', 'test-results/**', 'playwright-report/**'] },
  manifest: ({ browser }) => ({
    name: '__MSG_extName__',
    short_name: 'DOMLayers 3D',
    description: '__MSG_extDescription__',
    default_locale: 'pt_BR',
    // activeTab também cobre captureVisibleTab: a foto da página não pede mais nada.
    permissions: ['activeTab', 'scripting', 'storage'],
    icons: { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' },
    action: {
      default_title: '__MSG_actionTitle__',
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png' },
    },
    commands: { _execute_action: { suggested_key: { default: 'Alt+L' } } },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: { id: 'domlayers-3d@devrafcks.dev', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } },
          },
        }
      : { minimum_chrome_version: '116' }),
  }),
});
