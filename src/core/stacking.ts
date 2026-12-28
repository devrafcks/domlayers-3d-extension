import type { Reason } from './types';

/**
 * Quais regras criam um contexto de empilhamento.
 *
 * A lista foi conferida contra o Chromium, regra por regra, em
 * tests/e2e/stacking.spec.ts. Vale notar: `container-type` já não cria
 * contexto, e `contain: size` ou `contain: style` sozinhos nunca criaram.
 */

export interface StackingInput {
  style: CSSStyleDeclaration;
  parentDisplay: string;
  isRoot: boolean;
  topLayer: boolean;
  /** Propriedades animadas agora; transform e opacity valem mesmo parados em `none`. */
  animated: readonly string[];
}

type Property = readonly [css: string, initial: readonly string[]];

const EFFECTS: readonly Property[] = [
  ['opacity', ['1']],
  ['transform', ['none']],
  ['translate', ['none']],
  ['rotate', ['none']],
  ['scale', ['none']],
  ['filter', ['none']],
  ['backdrop-filter', ['none']],
  ['perspective', ['none']],
  ['clip-path', ['none']],
  ['mask-image', ['none']],
  ['-webkit-mask-box-image-source', ['none']],
  ['-webkit-box-reflect', ['none']],
  ['mix-blend-mode', ['normal']],
  ['isolation', ['auto']],
  ['offset-path', ['none']],
  ['transform-style', ['flat']],
  ['view-transition-name', ['none']],
];

const ANIMATABLE = new Set(['opacity', 'transform', 'translate', 'rotate', 'scale', 'filter', 'backdrop-filter', 'offset-path', 'offset-distance']);

/** `will-change` cria contexto se citar algo que criaria com outro valor. */
const HINTS = new Set([
  ...EFFECTS.map(([name]) => name),
  'position',
  'contain',
  'mask',
  'mask-border',
  '-webkit-mask-image',
  '-webkit-mask-box-image',
  '-webkit-transform',
  '-webkit-filter',
]);

export function zIndexOf(style: CSSStyleDeclaration): number | 'auto' {
  const value = Number.parseInt(style.zIndex, 10);
  return Number.isNaN(value) ? 'auto' : value;
}

export function isFlexOrGrid(display: string): boolean {
  return /\b(inline-)?(flex|grid)\b/.test(display);
}

export function stackingReasons({ style, parentDisplay, isRoot, topLayer, animated }: StackingInput): Reason[] {
  const reasons: Reason[] = [];
  if (isRoot) reasons.push({ kind: 'root', property: 'html', value: '' });
  if (topLayer) reasons.push({ kind: 'topLayer', property: 'overlay', value: 'auto' });

  const { position } = style;
  const z = zIndexOf(style);
  if (position === 'fixed' || position === 'sticky') {
    reasons.push({ kind: 'position', property: 'position', value: position });
  } else if (z !== 'auto') {
    if (position !== 'static' && position !== '') reasons.push({ kind: 'position', property: 'z-index', value: `${z} + position: ${position}` });
    else if (isFlexOrGrid(parentDisplay)) reasons.push({ kind: 'item', property: 'z-index', value: String(z) });
  }

  for (const [property, initial] of EFFECTS) {
    const value = style.getPropertyValue(property).trim();
    if (value && !initial.includes(value)) reasons.push({ kind: 'effect', property, value: shorten(value) });
  }

  const contain = style.getPropertyValue('contain');
  if (/\b(layout|paint|strict|content)\b/.test(contain)) reasons.push({ kind: 'contain', property: 'contain', value: contain });
  const visibility = style.getPropertyValue('content-visibility');
  if (visibility === 'auto' || visibility === 'hidden') reasons.push({ kind: 'contain', property: 'content-visibility', value: visibility });

  const hints = style
    .getPropertyValue('will-change')
    .split(',')
    .map((v) => v.trim())
    .filter((v) => HINTS.has(v));
  if (hints.length > 0) reasons.push({ kind: 'hint', property: 'will-change', value: hints.join(', ') });

  const moving = animated.filter((p) => ANIMATABLE.has(p) && !reasons.some((r) => r.property === p));
  if (moving.length > 0) reasons.push({ kind: 'animation', property: 'animation', value: moving.join(', ') });
  return reasons;
}

function shorten(value: string): string {
  if (value.startsWith('matrix')) return `${value.slice(0, value.indexOf('('))}(…)`;
  return value.length > 48 ? `${value.slice(0, 47)}…` : value;
}
