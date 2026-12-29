import { cssFor, type Fix } from '../core/repair';
import type { Layer } from '../core/types';
import { h } from './dom';
import { fill, type Messages } from './i18n';
import { icons } from './icons';
import { fixText, nameOf } from './phrases';

interface Props {
  m: Messages;
  layers: readonly Layer[];
  fixes: readonly Fix[];
  test: (fix: Fix) => void;
}

/** Conserto proposto: um CSS pronto, com alternativas quando há mais de um caminho. */
export function fixCard({ m, layers, fixes, test }: Props): HTMLElement {
  const card = h('section', { class: 'fix', 'aria-label': m.fix });
  const show = (index: number) => {
    const fix = fixes[index];
    if (!fix) return;
    const tabs = fixes.length > 1 && h('div', { class: 'tabs' }, ...fixes.map((_, i) => h('button', { type: 'button', 'aria-pressed': String(i === index), 'aria-label': fill(m.fixOption, i + 1), onclick: () => show(i) }, String(i + 1))));
    const moved = fix.moved.slice(0, 3).map((id) => nameOf(layers, id)).join(', ');
    const notes = [moved && fill(m.fixMoved, moved), fix.visual && m.fixVisual].filter(Boolean).join(' ');
    const held = card.contains((card.getRootNode() as ShadowRoot).activeElement ?? null);
    card.replaceChildren(
      h('div', { class: 'top' }, h('h3', {}, m.fix), tabs),
      h('p', { class: 'what' }, fixText(m, layers, fix)),
      ...(notes ? [h('p', { class: 'note' }, notes)] : []),
      code(cssFor(layers, fix.changes, m.was)),
      h('div', { class: 'do' }, h('button', { class: 'button main', type: 'button', onclick: () => test(fix) }, m.test), copyButton(m, m.copy, () => cssFor(layers, fix.changes, m.was))),
    );
    if (held) card.querySelectorAll<HTMLElement>('.tabs button')[index]?.focus();
  };
  show(0);
  return card;
}

/** Conserto que já está valendo na página, com o resultado conferido. */
export function doneCard(m: Messages, { ok, text, css, undo }: { ok: boolean; text: string; css: string; undo: () => void }): HTMLElement {
  return h(
    'section',
    { class: `fix ${ok ? 'done' : 'bad'}`, 'aria-label': m.testing },
    h('div', { class: 'top' }, ok && icons.check(), h('h3', {}, m.testing)),
    h('p', { class: 'what' }, text),
    h('p', { class: 'note' }, m.testingNote),
    code(css),
    h('div', { class: 'do' }, copyButton(m, m.copy, () => css, true), h('button', { class: 'button', type: 'button', onclick: undo }, m.undo)),
  );
}

export function copyButton(m: Messages, label: string, text: () => string, main = false): HTMLElement {
  const button = h('button', { class: main ? 'button main' : 'button', type: 'button' }, label);
  button.addEventListener('click', () => {
    void copy(text(), button).then((done) => {
      if (!done) return;
      button.textContent = m.copied;
      setTimeout(() => (button.textContent = label), 1600);
    });
  });
  return button;
}

/** `navigator.clipboard` não existe em páginas http; o caminho antigo ainda funciona nelas. */
async function copy(text: string, near: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = h('textarea', { style: 'position:fixed;opacity:0' });
    field.value = text;
    near.after(field);
    field.select();
    const done = document.execCommand('copy');
    field.remove();
    near.focus();
    return done;
  }
}

function code(css: string): HTMLElement {
  return h('pre', {}, ...css.split(/(\/\*.*?\*\/)/).map((part) => (part.startsWith('/*') ? h('i', {}, part) : part)));
}
