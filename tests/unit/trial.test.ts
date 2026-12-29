import { expect, it } from 'vitest';
import { Trial } from '../../src/ui/trial';

function box(style: string | null): HTMLElement {
  const element = document.createElement('div');
  if (style !== null) element.setAttribute('style', style);
  document.body.append(element);
  return element;
}

it('desfazer devolve o atributo style letra por letra', () => {
  const texts = [null, '', 'z-index:1', 'z-index: 1 !important;color:red', 'transition:all .3s;top:0'];
  const boxes = texts.map(box);
  const trial = new Trial();
  trial.apply(boxes.flatMap((element) => [{ element, property: 'z-index', value: '7' }, { element, property: 'position', value: 'relative' }]));
  for (const b of boxes) expect([b.style.zIndex, b.style.position, b.style.getPropertyPriority('z-index')]).toEqual(['7', 'relative', 'important']);
  trial.undo();
  expect(boxes.map((b) => b.getAttribute('style'))).toEqual(texts);
});

it('não apaga o que a página escreveu durante o teste', () => {
  const element = box('z-index:1');
  const trial = new Trial();
  trial.apply([{ element, property: 'z-index', value: '7' }]);
  element.style.setProperty('left', '10px');
  trial.undo();
  expect([element.style.zIndex, element.style.left]).toEqual(['1', '10px']);
});
