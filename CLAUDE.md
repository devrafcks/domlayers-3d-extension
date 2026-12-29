# DOMLayers 3D

Extensão Manifest V3 (WXT + TypeScript + Three.js) que transforma a página numa maquete de camadas e explica o z-index. Chrome e Firefox. Leia [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) antes de mexer em `core/`.

## Mapa

- `src/core/`: extração, contextos, ordem de pintura e explicação. Sem Three.js.
- `src/view/`: maquete. Só recebe `Layer[]`.
- `src/ui/`: painel, controles e frases.
- `demo/playground.html`: Feira da Dona Cebola, porta 4175. Os testes dependem dos ids dali.
- `site/`: landing page com a maquete real. `npm run site:snapshot` refaz os dados da feira.

## Regras deste projeto

- Mudou `stacking.ts` ou `paint.ts`? `chromium-truth.spec.ts` tem de continuar passando: a verdade é o navegador.
- Tudo que o Three.js cria entra em `#disposables`. Sem exceção.
- Nada de laço contínuo: peça um quadro só quando algo mudar.
- O texto fala com quem não decorou a especificação. "Caixa fechada" antes de "contexto de empilhamento".
- Identidade: tapete de corte verde, uva, laranja e cebola roxa. Fontes Grandstander e Atkinson Hyperlegible.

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
