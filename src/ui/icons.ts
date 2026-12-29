import { s } from './dom';

const icon = (...paths: string[]) =>
  s('svg', { viewBox: '0 0 20 20', width: 18, height: 18, 'aria-hidden': 'true' }, ...paths.map((d) => s('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));

export const icons = {
  close: () => icon('M5 5l10 10M15 5L5 15'),
  refresh: () => icon('M16.500 9.200A6.600 6.600 0 1 0 15 14.300', 'M16.700 4.800v4.400h-4.400'),
  back: () => icon('M12 4.500L6.500 10l5.500 5.500'),
  check: () => icon('M4.500 10.500l3.500 3.500 7.500-8'),
  chevron: () => icon('M8 5l5 5-5 5'),
};

/** Três folhas empilhadas, a do meio puxada para fora. */
export function logo(): SVGSVGElement {
  return s(
    'svg',
    { viewBox: '0 0 32 32', width: 22, height: 22, class: 'logo', 'aria-hidden': 'true' },
    s('path', { class: 'l3', d: 'M15 17.500l10 4.750-10 4.750-10-4.750z' }),
    s('path', { class: 'l2', d: 'M19 11.250l10 4.750-10 4.750-10-4.750z' }),
    s('path', { class: 'l1', d: 'M15 5l10 4.750-10 4.750L5 9.750z' }),
  );
}
