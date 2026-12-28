import { s } from './dom';

/** Dona Cebola: tem camadas e chora quando o z-index não funciona. */
export function onion(): SVGSVGElement {
  const line = { stroke: '#2B0B26', 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  return s(
    'svg',
    { viewBox: '0 0 120 128', class: 'onion', 'aria-hidden': 'true' },
    s('path', { ...line, d: 'M52 34c-4-12-14-18-22-20 12-4 22 0 28 8 0-9 5-17 13-20-2 10-1 16 0 21 6-7 14-9 22-7-12 5-18 11-22 19z', fill: '#8FD14F' }),
    s('path', { ...line, d: 'M60 30c10 8 48 22 48 54 0 24-20 38-48 38S12 108 12 84c0-32 38-46 48-54z', fill: '#C2388E' }),
    s('path', { d: 'M60 36c-22 14-34 28-34 48 0 18 8 28 18 33M60 36c22 14 34 28 34 48 0 18-8 28-18 33', fill: 'none', stroke: '#FFB3E0', 'stroke-width': 4, 'stroke-linecap': 'round' }),
    s('circle', { cx: 44, cy: 80, r: 5.5, fill: '#2B0B26' }),
    s('circle', { cx: 76, cy: 80, r: 5.5, fill: '#2B0B26' }),
    s('path', { ...line, 'stroke-width': 4, d: 'M52 92c5 6 11 6 16 0', fill: 'none' }),
    s('path', { ...line, 'stroke-width': 3, d: 'M84 88c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z', fill: '#8DE3FF', class: 'tear' }),
  );
}

const icon = (...paths: string[]) =>
  s('svg', { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true' }, ...paths.map((d) => s('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));

export const icons = {
  close: () => icon('M5 5l14 14M19 5L5 19'),
  home: () => icon('M3 9l9-5 9 5-9 5z', 'M3 15l9 5 9-5'),
  top: () => icon('M4 5h16v14H4z'),
  side: () => icon('M3 6h18M3 12h18M3 18h18'),
  refresh: () => icon('M20 11a8 8 0 1 0-2.5 6.5', 'M20 4v7h-7'),
  back: () => icon('M14 5l-7 7 7 7'),
};
