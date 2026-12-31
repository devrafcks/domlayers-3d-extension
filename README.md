<p align="center"><a href="https://devrafcks.github.io/domlayers-3d-extension/"><img src="site/public/og.png" alt="DOMLayers 3D: seu z-index não funciona, veja por quê" width="760"></a></p>

# DOMLayers 3D

> **In English:** DOMLayers 3D opens any page as a 3D stack of layers, lists the z-index bugs it finds, explains each one in plain words and tests the CSS fix right on the page. No accounts, no network, no tracking. Works on Chrome and Firefox.

Você pôs `z-index: 9999` e o elemento continua atrás. O DOMLayers abre a página em 3D, aponta quem está cobrindo quem, diz por quê e testa o conserto na hora.

**[Página do projeto](https://devrafcks.github.io/domlayers-3d-extension/)** · [Testar sem instalar](https://devrafcks.github.io/domlayers-3d-extension/demo.html) · [Chrome Web Store](https://chromewebstore.google.com/detail/domlayers-3d-conserte-o-z/cabkejmldmigepmnphidoilojleaonkc) · [Arquitetura](docs/ARCHITECTURE.md)

![Demonstração: o menu abre atrás dos cartões, a extensão explica e testa o conserto](docs/media/demo.gif)

## O que ele faz

- **Acha os defeitos sozinho**: z-index preso numa caixa, z-index sem efeito e menu cortado por `overflow`.
- **Explica em uma frase**: "o z-index 9999 de `#period-menu` só vale dentro de `#toolbar`".
- **Propõe o CSS e testa na página**: aplica, fotografa de novo, confere se funcionou e deixa você copiar ou desfazer.
- **Avisa dos efeitos colaterais**: diz quem mais mudaria de lugar e quando a aparência pode mudar.
- **Mostra tudo em 3D**: gire, aproxime, olhe de cima ou de lado, filtre por contexto.
- **Some sem deixar rastro** ao fechar.

| | |
| --- | --- |
| ![Problemas encontrados](store/images/1-problemas.png) | ![Explicação e conserto](store/images/2-conserto.png) |
| ![Conserto testado](store/images/3-teste.png) | ![Tema escuro](store/images/5-tema-escuro.png) |

## Atalhos

| Tecla | Ação |
| --- | --- |
| <kbd>Alt</kbd>+<kbd>L</kbd> | Abre e fecha |
| <kbd>[</kbd> <kbd>]</kbd> | Junta e separa as camadas |
| <kbd>+</kbd> <kbd>-</kbd> | Aproxima e afasta |
| <kbd>T</kbd> <kbd>S</kbd> <kbd>R</kbd> | Vista de cima, de lado e inicial |
| Setas | Gira (com o foco no 3D) |
| <kbd>U</kbd> | Lê a página de novo |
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
  F --> G["Ordem de pintura<br/>e níveis"]
  G --> H["3D em Three.js"]
  G --> I["Problemas e motivos"]
  I --> J["Consertos simulados"]
  J -->|"Testar"| K["Estilo em linha na página"]
  K -->|"foto nova"| E
```

## Instalar

**Chrome, Edge, Brave, Opera (116 ou mais novo)**

Instale pela [Chrome Web Store](https://chromewebstore.google.com/detail/domlayers-3d-conserte-o-z/cabkejmldmigepmnphidoilojleaonkc). Depois é só fixar o ícone na barra e clicar nele ou usar <kbd>Alt+L</kbd>.

Se preferir instalar à mão:

1. Baixe o `domlayers-3d-…-chrome.zip` em [Releases](https://github.com/devrafcks/domlayers-3d-extension/releases/latest) e descompacte.
2. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta descompactada.
4. Fixe o ícone na barra. Clique nele ou use <kbd>Alt+L</kbd>.

**Firefox (142 ou mais novo)**

1. Baixe o `domlayers-3d-…-firefox.zip` em Releases.
2. Abra `about:debugging#/runtime/this-firefox` → **Carregar extensão temporária** e escolha o zip.

A instalação temporária do Firefox some ao fechar o navegador; a definitiva depende de assinatura da Mozilla.

## Privacidade

**100% local.** A foto da aba fica na memória enquanto a extensão está aberta e é descartada ao fechar. Nunca é gravada nem enviada. A extensão não faz nenhum pedido de rede.

| Permissão | Para quê |
| --- | --- |
| `activeTab` | Acesso temporário à aba em que você clicou, inclusive para fotografá-la |
| `scripting` | Abrir a interface nessa aba |
| `storage` | Lembrar o espaçamento e o limite de camadas |

Texto completo: [política de privacidade](https://devrafcks.github.io/domlayers-3d-extension/privacidade.html).

## Limites conhecidos

- Mostra o que está visível na janela. Role e aperte <kbd>U</kbd> para ver outro trecho.
- O que está escondido atrás de outra camada não aparece na foto; essas placas ganham a cor do elemento.
- Por padrão são 800 camadas (até 3 mil). Acima disso ficam primeiro as que explicam o empilhamento.
- `iframe` e Shadow DOM fechado aparecem como uma placa só.
- O conserto testado vale para o estado atual da página. Menus que abrem depois podem precisar de nova leitura.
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
| `npm run store:images` | Refaz capturas da loja, telas do site, vídeo e GIF, tudo filmado da extensão real |

## Licença

[MIT](LICENSE). A fonte Inter usa a SIL Open Font License; veja [docs/CREDITS.md](docs/CREDITS.md).
