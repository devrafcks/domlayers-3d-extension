# DOMLayers 3D

Extensão Manifest V3 (WXT + TypeScript + Three.js) que abre a página em camadas 3D, acha defeitos de z-index e testa o conserto. Chrome e Firefox. Leia [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) antes de mexer em `core/`.

## Mapa

- `src/core/`: extração, contextos, ordem de pintura, problemas (`problems.ts`) e consertos (`repair.ts`). Sem Three.js e sem tocar na página.
- `src/view/`: o 3D. Só recebe `Layer[]`.
- `src/ui/`: painel, controles, frases e `trial.ts`, o único lugar que muda estilo da página.
- `demo/playground.html`: painel de vendas com quatro bugs de propósito, porta 4175. Os testes dependem dos ids e das posições dali.
- `site/`: página do projeto. `src/live.ts` roda a interface da extensão sobre a página de teste.
- `scripts/store/`: filma e fotografa a extensão real. Nada de imagem desenhada à mão.

## Regras deste projeto

- Mudou `stacking.ts` ou `paint.ts`? `chromium-truth.spec.ts` tem de continuar passando: a verdade é o navegador.
- Todo conserto proposto passa por `simulate` antes de aparecer, e o teste de navegador confere com `elementsFromPoint`.
- Tudo que o Three.js cria entra em `#disposables`. Sem exceção.
- Nada de laço contínuo: peça um quadro só quando algo mudar.
- O texto fala com quem não decorou a especificação.
- Visual: minimalista. Fundo branco (ou quase preto no tema escuro), Inter, um azul de destaque, vermelho só para defeito. Sem mascote, sem textura, sem fonte decorativa.

## Regras que não se negociam

- **Permissões**: só as que estão em `wxt.config.ts`. Nunca `host_permissions`, `<all_urls>` ou content script declarado no manifesto. A página só é tocada depois do clique ou do atalho.
- **100% local**: nenhum pedido de rede, telemetria, conta ou código remoto.
- **CSP**: nada de `eval`, `new Function` ou `innerHTML` com dado da página. Monte DOM com o ajudante `h()` ou JSX.
- **Service worker sem estado**: ele pode morrer entre dois eventos. O que precisa durar vai para `storage.local`.
- **Desmontagem perfeita**: todo listener recebe `signal`; todo observer, timer e recurso tem quem o solte. Depois de fechar, a página fica como estava. Há teste para isso.
- **Isolamento**: UI injetada vive em Shadow DOM (`createShadowRootUi`), com reset próprio.
- **Zero jank**: leitura de estilo e geometria em lote, sem intercalar com escrita. Nada de laço de quadros quando nada muda.
- **Acessibilidade**: tudo pelo teclado, foco visível, contraste AA, `prefers-reduced-motion` respeitado.

## Convenções

- TypeScript estrito, sem `any`. Importe de `wxt/*` explicitamente (auto-import desligado na prática).
- Textos da interface em `i18n.ts`, com pt e en. Nome e descrição em `public/_locales`.
- Comentário explica o porquê, em português. O que o código já diz não se comenta.
- Commits pequenos, por etapa, em português: `feat:`, `fix:`, `docs:`, `test:`, `build:`.
- Imagens (`assets/`, `public/icon`, `site/public`, `store/images`) são geradas por script. Mude a fonte, não o PNG.

## Antes de terminar

```bash
npm run typecheck && npm run lint && npm test
npm run build && npm run build:firefox && npm run lint:firefox
npm run site:build && npm run test:e2e
```

Os testes de navegador rodam sem janela. Não abra navegador visível nem prenda o ponteiro.
