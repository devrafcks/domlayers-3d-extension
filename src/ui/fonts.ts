import body from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2?inline';
import strong from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2?inline';
import display from '@fontsource/grandstander/files/grandstander-latin-800-normal.woff2?inline';

/**
 * Fontes embutidas como bytes: não passam pela CSP da página nem pela rede.
 * @font-face não vale dentro de Shadow DOM, por isso entram em document.fonts
 * com nome próprio e saem no fechamento.
 */
export function mountFonts(): () => void {
  const faces = [
    new FontFace('DOMLayers Grandstander', bytes(display), { weight: '800' }),
    new FontFace('DOMLayers Atkinson', bytes(body), { weight: '400' }),
    new FontFace('DOMLayers Atkinson', bytes(strong), { weight: '700' }),
  ];
  for (const face of faces) {
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
  return () => {
    for (const face of faces) document.fonts.delete(face);
  };
}

function bytes(dataUrl: string): ArrayBuffer {
  return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
}
