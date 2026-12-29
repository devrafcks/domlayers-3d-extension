# Arquitetura do DOMLayers 3D

## Visão geral

```mermaid
sequenceDiagram
  participant P as Pessoa
  participant S as Service worker
  participant M as maquette.js (na aba)
  participant G as GPU
  P->>S: clique ou Alt+L
  S->>S: captureVisibleTab
  S->>M: foto + scripting.executeScript
  M->>M: extrai camadas (uma leitura em lote)
  M->>M: contextos, ordem de pintura, andares
  M->>G: três chamadas de desenho instanciadas
  P->>M: Esc
  M->>G: dispose
  M->>M: ctx.abort() e devolve o foco
```

| Pasta | Papel |
| --- | --- |
| `src/entrypoints/background.ts` | Fotografa e injeta. Nenhum estado. |
| `src/core/extract.ts` | Percorre o DOM e calcula a área visível de cada camada. |
| `src/core/stacking.ts` | Diz se um elemento cria contexto e por qual regra. |
| `src/core/paint.ts` | Ordem de pintura e andares. |
| `src/core/explain.ts` | Por que A cobre B, em dados. |
| `src/ui/phrases.ts` | Os mesmos dados em frases. |
| `src/view/` | Maquete em Three.js. |

## Decisões

### A ordem vem da especificação, e o navegador confere

A ordem de pintura segue o Apêndice E do CSS 2.1, com as regras de Flexbox e Grid. Para não confiar só na leitura do texto, `chromium-truth.spec.ts` monta páginas e compara o resultado com `elementsFromPoint` do Chromium.

### Andares, não índices

Se cada camada ganhasse um andar, a página viraria uma torre. Cada camada sobe só o necessário para ficar um andar acima de tudo que ela cobre e do próprio pai. A altura passa a significar alguma coisa.

### Foto única

`captureVisibleTab` já é coberto por `activeTab`. Cada placa recorta seu pedaço da foto por coordenadas de textura. Onde outra camada tapava, um mapa de cobertura manda usar a cor computada do elemento em vez de mostrar o vizinho errado.

### Explicação separada da frase

`explain.ts` devolve um motivo em dados e `phrases.ts` traduz. Os testes verificam o raciocínio sem depender de redação ou idioma.

## Desempenho

- **Três chamadas de desenho**: placas, sombras e acetatos, todas instanciadas. O número de camadas não muda isso.
- **Só desenha quando algo muda**: parada, a maquete não pede quadros.
- **Uma leitura por extração**: estilos e retângulos são lidos em lote antes de qualquer escrita.
- **Limites**: 20 mil elementos visitados e 800 camadas por padrão. Quando corta, ficam primeiro os contextos, depois quem tem z-index e depois os maiores.
- Three.js só entra na página depois do clique.

## Desmontagem

Fechar chama `dispose()` em geometrias, materiais, texturas, controles e no renderizador, libera o contexto WebGL, aborta o `AbortSignal` de todos os listeners e devolve o foco a quem o tinha.

## Permissões

`activeTab`, `scripting` e `storage`. A foto não pede permissão extra.

## O que ficou de fora de propósito

- **Uma foto por elemento**: exigiria mexer na página para esconder vizinhos, com piscadas e efeitos colaterais.
- **Página inteira**: rolar a página da pessoa para fotografar dispararia carregamentos e animações.
- **Editar CSS na maquete**: o DevTools já faz. Aqui a ideia é entender.
