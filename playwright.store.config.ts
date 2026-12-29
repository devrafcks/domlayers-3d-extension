import base from './playwright.config';

/** Gera as imagens da loja e a de compartilhamento: `npm run store:images`. */
export default { ...base, testDir: 'scripts/store', testMatch: '*.images.ts', retries: 0, use: { trace: 'off' as const } };
