/** Converte qualquer cor CSS computada em sRGB 0..1, compondo sobre branco. */
export function parseColorWith(): (css: string) => [number, number, number] {
  const cache = new Map<string, [number, number, number]>();
  let canvas: OffscreenCanvasRenderingContext2D | null = null;
  return (css) => {
    const known = cache.get(css);
    if (known) return known;
    let value = parseRgb(css);
    if (!value) {
      canvas ??= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
      if (canvas) {
        canvas.fillStyle = '#fff';
        canvas.fillRect(0, 0, 1, 1);
        canvas.fillStyle = css;
        canvas.fillRect(0, 0, 1, 1);
        const [r = 255, g = 255, b = 255] = canvas.getImageData(0, 0, 1, 1).data;
        value = [r / 255, g / 255, b / 255];
      } else value = [1, 1, 1];
    }
    cache.set(css, value);
    return value;
  };
}

export function parseRgb(css: string): [number, number, number] | null {
  const match = /^rgba?\(([^)]+)\)$/.exec(css.trim());
  if (!match?.[1]) return null;
  const [r, g, b, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number.parseFloat);
  if (r == null || g == null || b == null || [r, g, b, a].some(Number.isNaN)) return null;
  const onWhite = (v: number) => (v * a) / 255 + 1 - a;
  return [onWhite(r), onWhite(g), onWhite(b)];
}
