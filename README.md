<p align="center"><a href="https://devrafcks.github.io/domlayers-3d-extension/"><img src="site/public/og.png" alt="DOMLayers 3D: descasque qualquer página" width="760"></a></p>

# DOMLayers 3D

> **In English:** DOMLayers 3D peels a page into a 3D model of its layers. One click (or <kbd>Alt+L</kbd>) lifts every element to the floor where the browser paints it. Pick one and read, in plain words, which stacking context traps it and why your `z-index: 9999` still loses. No accounts, no network, no tracking. Works on Chrome and Firefox.

Você pôs `z-index: 9999` e o elemento continua atrás. O DOMLayers 3D descasca a página numa maquete: cada elemento no andar em que o navegador pinta. Clique num deles e leia, em português claro, quem está cobrindo e qual regra criou a caixa que o prende.

**[Conheça a página do projeto](https://devrafcks.github.io/domlayers-3d-extension/)** · [Baixar](https://github.com/devrafcks/domlayers-3d-extension/releases/latest) · [Arquitetura](docs/ARCHITECTURE.md)

![Demonstração: a página vira maquete e explica o z-index](docs/media/demo.gif)

## O que ele faz

- **Levanta a página de verdade**: as placas usam uma foto da própria aba, não caixinhas cinzas.
- **Explica quem cobre quem**: "o z-index 9999 de `#price` não ajuda: ele só vale dentro de `#crate-tomate`".
- **Mostra a regra culpada**: `transform`, `opacity`, `position`, `will-change`, `isolation` e todas as outras que criam contexto de empilhamento.
- **Filtra** por contextos, por z-index acima de zero e por elementos cortados pelo `overflow`.
- **Gira, aproxima e afasta os andares**, com vista de cima e de lado.
- **Some sem deixar rastro** ao fechar.

| | |
| --- | --- |
| ![Maquete](store/images/1-maquete.png) | ![Explicação](store/images/2-explicacao.png) |
| ![De lado](store/images/3-de-lado.png) | ![Só contextos](store/images/4-so-contextos.png) |

## Atalhos

| Tecla | Ação |
| --- | --- |
| <kbd>Alt</kbd>+<kbd>L</kbd> | Monta e desmonta a maquete |
| <kbd>[</kbd> <kbd>]</kbd> | Junta e separa os andares |
| <kbd>+</kbd> <kbd>-</kbd> | Aproxima e afasta |
| <kbd>T</kbd> <kbd>S</kbd> <kbd>R</kbd> | Vista de cima, de lado e inicial |
| Setas | Gira (com o foco na maquete) |
| <kbd>U</kbd> | Refaz com o estado atual da página |
| <kbd>Esc</kbd> | Volta um nível; no fim, fecha |

## Como funciona

```mermaid
flowchart LR
  A["Clique ou Alt+L"] --> B["Service worker<br/>sem estado"]
  B -->|"captureVisibleTab"| C["Foto da aba"]
  B -->|"scripting.executeScript"| D["maquette.js na aba"]
  C --> D
  D --> E["Extração do DOM"]
  E --> F["Contextos de<br/>empilhamento"]
  F --> G["Ordem de pintura<br/>e andares"]
  G --> H["Maquete em Three.js"]
  G --> I["Explicação em frases"]
```

## Instalar

**Chrome, Edge, Brave, Opera (116 ou mais novo)**

1. Baixe o `domlayers-3d-…-chrome.zip` em [Releases](https://github.com/devrafcks/domlayers-3d-extension/releases/latest) e descompacte.
2. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta descompactada.
4. Fixe o ícone na barra. Clique nele ou use <kbd>Alt+L</kbd>.

**Firefox (142 ou mais novo)**

1. Baixe o `domlayers-3d-…-firefox.zip` em Releases.
2. Abra `about:debugging#/runtime/this-firefox` → **Carregar extensão temporária** e escolha o zip.

A instalação temporária do Firefox some ao fechar o navegador; a definitiva depende de assinatura da Mozilla.

## Privacidade

**100% local.** A foto da aba fica na memória enquanto a maquete está aberta e é descartada ao fechar. Nunca é gravada nem enviada. A extensão não faz nenhum pedido de rede.

| Permissão | Para quê |
| --- | --- |
| `activeTab` | Acesso temporário à aba em que você clicou, inclusive para fotografá-la |
| `scripting` | Colocar a maquete nessa aba |
| `storage` | Lembrar o espaçamento e o limite de camadas |

Texto completo: [política de privacidade](https://devrafcks.github.io/domlayers-3d-extension/privacidade.html).

## Limites conhecidos

- Mostra o que está visível na janela. Role e aperte <kbd>U</kbd> para ver outro trecho.
- O que está escondido atrás de outra camada não aparece na foto; essas placas ganham a cor do elemento.
- Por padrão são 800 camadas (até 3 mil). Acima disso ficam primeiro as que explicam o empilhamento.
- `iframe` e Shadow DOM fechado aparecem como uma placa só.
- Precisa de WebGL 2.

## Desenvolvimento

Node 24 e npm. Nada mais.

```bash
npm install
npm run dev            # Chrome com recarga automática
npm run dev:firefox    # Firefox
npm run playground     # página de teste em http://localhost:4175
npm run site           # landing page
```

| Comando | O que faz |
| --- | --- |
| `npm run typecheck` | TypeScript estrito, sem emitir |
| `npm run lint` | ESLint |
| `npm test` | Testes de unidade (Vitest) |
| `npm run build` · `npm run build:firefox` | Pacotes em `.output/` |
| `npm run lint:firefox` | Validador oficial da Mozilla |
| `npm run test:e2e` | Extensão real no Chromium sem janela (antes: `npx playwright install chromium`, `build` e `site:build`) |
| `npm run zip` · `npm run zip:firefox` | Zips para as lojas |
| `npm run store:images` | Refaz capturas da loja, imagem de compartilhamento e GIF |

## Licença

[MIT](LICENSE). As fontes usam a SIL Open Font License; veja [docs/CREDITS.md](docs/CREDITS.md).
