import type { Source } from './extract';

/** Source do navegador real. Estilos e retângulos são lidos uma vez por extração. */
export function liveSource(ignore: (element: Element) => boolean): Source {
  const animations = new Map<Element, string[]>();
  for (const animation of document.getAnimations()) {
    const effect = animation.effect as KeyframeEffect | null;
    if (!effect?.target || effect.pseudoElement) continue;
    const names = effect.getKeyframes().flatMap((k) => Object.keys(k).map((p) => p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)));
    animations.set(effect.target, [...new Set([...(animations.get(effect.target) ?? []), ...names])]);
  }
  return {
    root: document.documentElement,
    viewport: { width: innerWidth, height: innerHeight },
    style: (element) => getComputedStyle(element),
    rect: (element) => element.getBoundingClientRect(),
    topLayer: (element) => matches(element, ':modal') || matches(element, ':popover-open') || matches(element, ':fullscreen'),
    animated: (element) => animations.get(element) ?? [],
    ignore,
  };
}

function matches(element: Element, selector: string): boolean {
  try {
    return element.matches(selector);
  } catch {
    return false;
  }
}
