import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline';

/**
 * Fonte embutida como bytes: não passa pela CSP da página nem pela rede.
 * @font-face não vale dentro de Shadow DOM, por isso ela entra em document.fonts
 * com nome próprio e sai no fechamento.
 */
export function mountFonts(): () => void {
  const face = new FontFace('DOMLayers Inter', Uint8Array.from(atob(inter.slice(inter.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer, { weight: '100 900' });
  document.fonts.add(face);
  face.load().catch(() => undefined);
  return () => void document.fonts.delete(face);
}
