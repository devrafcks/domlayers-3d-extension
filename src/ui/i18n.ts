import { browser } from 'wxt/browser';
import type { Reason } from '../core/types';

const pt = {
  title: 'Maquete 3D desta página',
  close: 'Fechar a maquete',
  gap: 'Espaço entre camadas',
  filters: 'Mostrar',
  all: 'Tudo',
  contexts: 'Só contextos',
  raised: 'Só z-index > 0',
  clipped: 'Cortados por overflow',
  limit: 'Limite de camadas',
  refresh: 'Refazer a maquete',
  home: 'Vista padrão',
  top: 'De cima',
  side: 'De lado',
  stats: '{0} camadas em {1} andares',
  dropped: '{0} ficaram de fora do limite',
  pickHint: 'Clique numa placa para saber por que ela está ali.',
  contextList: 'Contextos de empilhamento',
  contextLead: 'Cada um é uma caixa fechada: z-index de dentro não compete com o de fora.',
  back: 'Voltar',
  size: 'ocupa',
  zIndex: 'z-index',
  position: 'position',
  floor: 'andar',
  ignored: '{0}, ignorado',
  ignoredWhy: 'z-index {0} não tem efeito: o elemento é position: static e o pai não é flex nem grid. Dê a ele position: relative.',
  clippedWhy: 'Parte dela é cortada por {0}. O pedaço listrado não aparece na página.',
  clippedWindow: 'Parte dela está fora da janela.',
  chain: 'Caixas até o <html>',
  chainLead: 'De dentro para fora, com a regra que criou cada caixa.',
  above: 'O que cobre esta camada',
  below: 'O que ela cobre',
  alone: 'Ninguém disputa este espaço com ela.',
  legendContext: 'cria contexto',
  legendRaised: 'z-index > 0',
  legendPlain: 'comum',
  legendGlass: 'caixa sem pintura',
  legendClipped: 'cortado',
  keys: 'Arraste para girar, role para aproximar. Setas giram, + e − aproximam, [ e ] abrem as camadas, T vê de cima, R volta, Esc fecha.',
  failed: 'Não deu para abrir o 3D: o WebGL está desligado neste navegador.',
  noPhoto: 'Sem a foto da página: as placas ficam em cor chapada.',
  whyTopLayer: '{0} está na camada superior do navegador (dialog, popover ou tela cheia). Nenhum z-index alcança.',
  whyChild: '{0} está dentro de {1}, e filhos pintam por cima do fundo do pai.',
  whyNegative: '{0} tem z-index {1}, negativo: vai para trás do conteúdo comum da mesma caixa.',
  whyZ: 'Dentro de {0}, {1} entra com z-index {2} e {3} entra com {4}. O maior fica por cima.',
  whyTrapped: 'O z-index {0} de {1} não ajuda: ele só vale dentro de {2}. Aumente o z-index de {2} ou tire {1} de lá.',
  whyLayered: '{0} é posicionado ou cria contexto, e isso pinta por cima do conteúdo comum mesmo sem z-index.',
  whyOrderZ: 'Empate em z-index {0}. Vence quem vem depois no HTML: {1}.',
  whyOrder: 'Nenhum dos dois é posicionado. Vence quem vem depois no HTML: {0}.',
  whyFlow: 'Na mesma caixa, blocos pintam primeiro, depois floats e por último o conteúdo em linha.',
  reasonRoot: 'raiz do documento',
  reasonTopLayer: 'camada superior (dialog, popover ou tela cheia)',
  reasonItem: '{0}: {1}, item de flex ou grid',
  reasonAnimation: 'animação de {1}',
};

const en: typeof pt = {
  title: '3D model of this page',
  close: 'Close the model',
  gap: 'Space between layers',
  filters: 'Show',
  all: 'Everything',
  contexts: 'Contexts only',
  raised: 'z-index > 0 only',
  clipped: 'Clipped by overflow',
  limit: 'Layer limit',
  refresh: 'Rebuild the model',
  home: 'Default view',
  top: 'From above',
  side: 'From the side',
  stats: '{0} layers on {1} floors',
  dropped: '{0} left out by the limit',
  pickHint: 'Click a board to learn why it sits there.',
  contextList: 'Stacking contexts',
  contextLead: 'Each one is a sealed box: z-index inside never competes with the outside.',
  back: 'Back',
  size: 'takes up',
  zIndex: 'z-index',
  position: 'position',
  floor: 'floor',
  ignored: '{0}, ignored',
  ignoredWhy: 'z-index {0} has no effect: the element is position: static and its parent is neither flex nor grid. Give it position: relative.',
  clippedWhy: 'Part of it is cut by {0}. The striped piece never shows on the page.',
  clippedWindow: 'Part of it is outside the window.',
  chain: 'Boxes up to <html>',
  chainLead: 'From the inside out, with the rule that made each box.',
  above: 'What covers this layer',
  below: 'What it covers',
  alone: 'Nothing competes with it for this space.',
  legendContext: 'makes a context',
  legendRaised: 'z-index > 0',
  legendPlain: 'plain',
  legendGlass: 'box with no paint',
  legendClipped: 'clipped',
  keys: 'Drag to orbit, scroll to zoom. Arrows orbit, + and − zoom, [ and ] spread layers, T looks from above, R resets, Esc closes.',
  failed: 'Could not open the 3D view: WebGL is off in this browser.',
  noPhoto: 'No page photo: boards use flat colors.',
  whyTopLayer: '{0} is in the browser top layer (dialog, popover or fullscreen). No z-index reaches it.',
  whyChild: '{0} is inside {1}, and children paint over their parent background.',
  whyNegative: '{0} has z-index {1}, negative: it goes behind the regular content of the same box.',
  whyZ: 'Inside {0}, {1} competes with z-index {2} and {3} with {4}. The higher one stays on top.',
  whyTrapped: 'The z-index {0} on {1} does not help: it only counts inside {2}. Raise the z-index of {2} or move {1} out of it.',
  whyLayered: '{0} is positioned or makes a context, which paints over regular content even without z-index.',
  whyOrderZ: 'Tie at z-index {0}. Whoever comes later in the HTML wins: {1}.',
  whyOrder: 'Neither is positioned. Whoever comes later in the HTML wins: {0}.',
  whyFlow: 'In the same box, blocks paint first, then floats, and inline content last.',
  reasonRoot: 'document root',
  reasonTopLayer: 'top layer (dialog, popover or fullscreen)',
  reasonItem: '{0}: {1}, flex or grid item',
  reasonAnimation: 'animating {1}',
};

export type Messages = typeof pt;

export function messages(language = browser.i18n?.getUILanguage?.() ?? 'pt-BR'): Messages {
  return language.toLowerCase().startsWith('pt') ? pt : en;
}

export function fill(template: string, ...values: (string | number)[]): string {
  return template.replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)] ?? ''));
}

export function reasonText(m: Messages, { kind, property, value }: Reason): string {
  if (kind === 'root') return m.reasonRoot;
  if (kind === 'topLayer') return m.reasonTopLayer;
  if (kind === 'item') return fill(m.reasonItem, property, value);
  if (kind === 'animation') return fill(m.reasonAnimation, property, value);
  return `${property}: ${value}`;
}
