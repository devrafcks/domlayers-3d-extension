export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A regra CSS que criou o contexto de empilhamento. */
export interface Reason {
  property: string;
  value: string;
  kind: 'root' | 'position' | 'item' | 'effect' | 'contain' | 'hint' | 'animation' | 'topLayer';
}

export type Flow = 'block' | 'float' | 'inline' | 'atomic';
/** Como a placa é desenhada: cor chapada, recorte da foto ou só acetato. */
export type Skin = 'flat' | 'photo' | 'glass';

export interface Layer {
  id: number;
  parent: number;
  tag: string;
  selector: string;
  label: string;
  rect: Rect;
  /** Área realmente visível depois dos cortes por overflow e janela. */
  clip: Rect;
  clippedBy: number | null;
  depth: number;
  position: string;
  zIndex: number | 'auto';
  /** z-index declarado que o navegador ignora por falta de posicionamento. */
  zIgnored: boolean;
  /** Verdadeiro quando um z-index declarado aqui teria efeito. */
  zWorks: boolean;
  /** Valor que entra na disputa; 0 quando `auto` ou sem efeito. */
  z: number;
  flow: Flow;
  positioned: boolean;
  topLayer: boolean;
  reasons: Reason[];
  /** Contexto em que esta camada disputa espaço (-1 só para a raiz). */
  context: number;
  skin: Skin;
  color: string;
  /** Falso para ancestrais fora da tela, guardados só para explicar a cadeia. */
  shown: boolean;
  /** Ordem de pintura na página: quem tem número maior fica por cima. */
  order: number;
  /** Andar na maquete: um acima de tudo que ela cobre. */
  level: number;
}
