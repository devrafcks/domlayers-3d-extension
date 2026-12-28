import type * as Core from './core.entry';
import { injectCore } from './core';
import { expect, test } from './fixtures';

declare const core: typeof Core;

const CREATE = [
  'position:relative;z-index:0', 'position:absolute;z-index:3', 'position:fixed', 'position:sticky;top:0', 'opacity:.99', 'mix-blend-mode:multiply',
  'transform:translateX(0)', 'scale:1.01', 'rotate:1deg', 'translate:1px', 'filter:blur(0)', 'backdrop-filter:blur(1px)', 'perspective:100px',
  'clip-path:inset(0)', 'mask-image:linear-gradient(#000,#000)', 'isolation:isolate', 'contain:layout', 'contain:paint', 'contain:strict', 'contain:content',
  'content-visibility:auto', 'view-transition-name:x', 'transform-style:preserve-3d', 'offset-path:path("M0 0L1 1")', '-webkit-box-reflect:below',
  'will-change:transform', 'will-change:opacity', 'will-change:position', 'will-change:filter', 'will-change:isolation', 'will-change:contain', 'will-change:clip-path',
  'will-change:view-transition-name', 'will-change:mask-image', 'will-change:offset-path', 'animation:fade 9s infinite', 'animation:move 9s infinite',
];
const IGNORE = [
  '', 'position:relative', 'z-index:9', 'contain:size', 'contain:style', 'container-type:inline-size', 'container-type:size', 'will-change:z-index', 'will-change:top',
  'will-change:scroll-position', 'overflow:hidden', 'columns:2', 'backface-visibility:hidden', 'border-radius:9px', 'animation:tint 9s infinite',
];

test('as regras de contexto batem com o Chromium', async ({ page }) => {
  await injectCore(page);
  const results = await page.evaluate(
    async ({ all }) => {
      const css = document.createElement('style');
      css.textContent = '@keyframes fade{from{opacity:1}to{opacity:1}} @keyframes move{from{transform:none}to{transform:none}} @keyframes tint{to{color:red}}';
      const stage = document.createElement('div');
      stage.style.cssText = 'position:fixed;inset:0;z-index:2147483647;isolation:isolate;background:#fff';
      document.body.append(css, stage);
      const results = [];
      for (const [rule, parent] of all) {
        const wrap = document.createElement('div');
        wrap.style.cssText = `margin:300px;${parent}`;
        const box = document.createElement('div');
        box.style.cssText = `width:200px;height:200px;background:#eee;${rule}`;
        const child = document.createElement('div');
        // Negativo: só fica na frente do fundo de `box` se `box` for um contexto.
        child.style.cssText = 'position:absolute;z-index:-1;width:200px;height:200px;background:red';
        box.append(child);
        wrap.append(box);
        stage.replaceChildren(wrap);
        // content-visibility só desenha o conteúdo depois de um quadro.
        if (rule.startsWith('content-visibility')) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const at = box.getBoundingClientRect();
        const chromium = document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2) === child;
        const source = core.liveSource(() => false);
        const ours =
          core.stackingReasons({ style: getComputedStyle(box), parentDisplay: getComputedStyle(wrap).display, isRoot: false, topLayer: false, animated: source.animated(box) }).length > 0;
        results.push({ rule: `${parent} > ${rule}`, chromium, ours });
      }
      return results;
    },
    { all: [...CREATE, ...IGNORE].map((r) => [r, ''] as [string, string]).concat([['z-index:1', 'display:flex'], ['z-index:1', 'display:grid'], ['z-index:1', 'display:inline-flex'], ['', 'display:flex']]) },
  );
  expect(results.filter((r) => r.chromium !== r.ours)).toEqual([]);
  expect(results.filter((r) => r.ours)).toHaveLength(CREATE.length + 3);
});

test('a ordem de pintura bate com elementsFromPoint em toda a página', async ({ page }) => {
  await injectCore(page);
  await page.locator('#heap-btn').click();
  for (const scroll of [0, 500, 1400]) {
    await page.evaluate((y) => scrollTo(0, y), scroll);
    const { pairs, wrong } = await page.evaluate(() => {
      const { layers, elements } = core.extract(core.liveSource(() => false), { limit: 5000 });
      const byElement = new Map(elements.map((e, i) => [e, layers[i]]));
      let pairs = 0;
      const wrong = new Set<string>();
      for (let y = 6; y < innerHeight; y += 22) {
        for (let x = 6; x < innerWidth; x += 22) {
          const stack = document.elementsFromPoint(x, y).flatMap((e) => byElement.get(e) ?? []);
          for (let i = 1; i < stack.length; i++) {
            const [above, below] = [stack[i - 1], stack[i]];
            pairs++;
            if (above && below && above.order < below.order) wrong.add(`${above.label || above.tag} deveria cobrir ${below.label || below.tag}`);
          }
        }
      }
      return { pairs, wrong: [...wrong] };
    });
    expect(pairs).toBeGreaterThan(3000);
    expect(wrong).toEqual([]);
  }
});

test('dialog modal e popover ficam acima de qualquer z-index', async ({ page }) => {
  await injectCore(page);
  await page.evaluate(() => (document.getElementById('modal') as HTMLDialogElement).showModal());
  const top = await page.evaluate(() => {
    const { layers, elements } = core.extract(core.liveSource(() => false), { limit: 800 });
    const best = layers.reduce((a, b) => (b.order > a.order ? b : a));
    return elements[best.id]?.closest('dialog')?.id;
  });
  expect(top).toBe('modal');
});
