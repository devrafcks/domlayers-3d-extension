/** Peças de movimento da página. Tudo some com `prefers-reduced-motion`. */

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function $<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`falta ${selector}`);
  return found;
}
export const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
/** Trecho [from, to] de um progresso, reescalado para 0..1. */
export const part = (p: number, from: number, to: number) => clamp((p - from) / (to - from));

/**
 * Seção alta com um palco `sticky` dentro: devolve 0..1 conforme a rolagem.
 * Só escuta a rolagem enquanto a seção está por perto.
 */
export function pinned(section: HTMLElement, onProgress: (progress: number) => void): void {
  let frame = 0;
  const update = () => {
    frame = 0;
    const { top, height } = section.getBoundingClientRect();
    onProgress(clamp(-top / Math.max(1, height - innerHeight)));
  };
  const request = () => (frame ||= requestAnimationFrame(update));
  new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        addEventListener('scroll', request, { passive: true });
        addEventListener('resize', request, { passive: true });
        request();
      } else {
        removeEventListener('scroll', request);
        removeEventListener('resize', request);
      }
    },
    { rootMargin: '20%' },
  ).observe(section);
  update();
}

/** Progresso de um elemento atravessando a tela: 0 ao entrar por baixo, 1 ao sair. */
export function crossing(element: HTMLElement, onProgress: (progress: number) => void): void {
  let frame = 0;
  const update = () => {
    frame = 0;
    const { top, height } = element.getBoundingClientRect();
    onProgress(clamp((innerHeight - top) / (innerHeight + height)));
  };
  const request = () => (frame ||= requestAnimationFrame(update));
  new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) addEventListener('scroll', request, { passive: true });
    else removeEventListener('scroll', request);
    request();
  }).observe(element);
}

/** Marca `[data-enter]` quando aparece. Sem JS ou sem movimento, já nasce visível. */
export function enter(): void {
  if (calm.matches) return;
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove('waiting');
        watch.unobserve(target);
      }
    },
    { threshold: 0.18 },
  );
  for (const element of $$('[data-enter]')) {
    if (element.getBoundingClientRect().top < innerHeight) continue;
    element.classList.add('waiting');
    watch.observe(element);
  }
}

/** Trilho que rola de lado: arraste com o mouse, dedo, setas ou botões. */
export function rail(track: HTMLElement, previous: HTMLElement, next: HTMLElement): void {
  let start: { x: number; left: number } | null = null;
  let moved = false;
  track.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    start = { x: event.clientX, left: track.scrollLeft };
    moved = false;
  });
  addEventListener('pointermove', (event) => {
    if (!start) return;
    const delta = event.clientX - start.x;
    if (Math.abs(delta) > 4) moved = true;
    track.classList.toggle('dragging', moved);
    track.scrollLeft = start.left - delta;
  });
  addEventListener('pointerup', () => {
    start = null;
    track.classList.remove('dragging');
  });
  track.addEventListener('click', (event) => moved && event.preventDefault(), true);
  const by = (direction: number) => track.scrollBy({ left: direction * track.clientWidth * 0.7, behavior: calm.matches ? 'auto' : 'smooth' });
  previous.addEventListener('click', () => by(-1));
  next.addEventListener('click', () => by(1));
  const ends = () => {
    previous.toggleAttribute('disabled', track.scrollLeft < 8);
    next.toggleAttribute('disabled', track.scrollLeft > track.scrollWidth - track.clientWidth - 8);
  };
  track.addEventListener('scroll', ends, { passive: true });
  ends();
}

export async function copy(button: HTMLButtonElement, text: string, done: string): Promise<void> {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = done;
  } catch {
    button.textContent = 'Selecione e copie';
  }
  setTimeout(() => (button.textContent = label), 1600);
}
