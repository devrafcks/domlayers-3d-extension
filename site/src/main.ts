import marks from './filme.json';

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`falta ${selector}`);
  return found;
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('stuck', scrollY > 8), { passive: true });

const risen = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('in');
      risen.unobserve(target);
    }
  },
  { rootMargin: '0px 0px -12%' },
);
document.querySelectorAll('.rise').forEach((element) => risen.observe(element));

// ---------- filme: só roda à vista, e nunca sozinho para quem pediu menos movimento
const film = $<HTMLVideoElement>('#film');
const pause = $<HTMLButtonElement>('#pause');
const steps = [...document.querySelectorAll<HTMLButtonElement>('#marks button')];
let wanted = !calm;

const paint = () => {
  $('#pause path').setAttribute('d', film.paused ? 'M4 2.500l9 5.500-9 5.500z' : 'M4 2.500h3v11H4zM9 2.500h3v11H9z');
  pause.ariaLabel = film.paused ? 'Tocar o vídeo' : 'Pausar o vídeo';
};
const play = () => void film.play().catch(() => undefined);
film.addEventListener('play', () => {
  paint();
  requestAnimationFrame(track);
});
film.addEventListener('pause', paint);
paint();
pause.addEventListener('click', () => {
  wanted = film.paused;
  if (wanted) play();
  else film.pause();
});
new IntersectionObserver(([entry]) => (entry?.isIntersecting ? wanted && play() : film.pause()), { threshold: 0.25 }).observe(film);

function track(): void {
  steps.forEach((step, i) => {
    const [from = 0, to = marks.end] = [marks.at[i], marks.at[i + 1] ?? marks.end];
    step.style.setProperty('--p', String(Math.min(1, Math.max(0, (film.currentTime - from) / (to - from)))));
  });
  if (!film.paused) requestAnimationFrame(track);
}
steps.forEach((step, i) =>
  step.addEventListener('click', () => {
    film.currentTime = marks.at[i] ?? 0;
    film.addEventListener('seeked', track, { once: true });
    if (!calm) {
      wanted = true;
      play();
    }
  }),
);

// ---------- antes e depois
const compare = $('#compare');
const range = $<HTMLInputElement>('#compare input');
range.addEventListener('input', () => compare.style.setProperty('--at', `${range.value}%`));
