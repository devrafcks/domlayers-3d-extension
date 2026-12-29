# Ficha da Chrome Web Store: DOMLayers 3D

Copie cada bloco para o campo de mesmo nome no painel.

## Detalhes do app

**Título** (vem do pacote): DOMLayers 3D: conserte o z-index

**Resumo** (vem do pacote): Abre qualquer página em 3D, aponta quem está cobrindo quem e testa o conserto do z-index na hora. 100% local.

**Categoria**: Ferramentas para desenvolvedores

**Idioma**: Português (Brasil)

**Descrição**

```text
Você pôs z-index: 9999 e o elemento continua atrás. O DOMLayers 3D mostra por quê e testa o conserto na hora.

Clique no ícone ou use Alt+L. A página se abre em camadas 3D e os defeitos já aparecem listados.

O QUE ELE FAZ
• Acha z-index preso numa caixa, z-index sem efeito e menus cortados por overflow.
• Explica cada caso em uma frase: quem está na frente, qual caixa prende o elemento e qual regra de CSS criou essa caixa.
• Propõe o CSS que resolve, com alternativas, e avisa quem mais mudaria de lugar.
• Testa o conserto na própria página. Gostou, copie. Não gostou, desfaça. Ao fechar, tudo volta ao que era.
• Deixa girar, aproximar, ver de cima ou de lado e filtrar por contexto.

ATALHOS
Alt+L abre e fecha. Colchetes juntam e separam as camadas. T, S e R mudam a vista. U lê a página de novo. Esc volta.

PRIVACIDADE
Tudo acontece no seu navegador. A foto da aba usada no 3D fica só na memória e é descartada ao fechar. Sem conta, sem servidor, sem anúncio e sem métrica de uso.

BOM SABER
Mostra o trecho visível da página. Precisa de WebGL 2. Páginas internas do navegador não aceitam extensões.

Código aberto, licença MIT: https://github.com/devrafcks/domlayers-3d-extension
```

## Privacidade

**Finalidade única**

```text
Mostrar as camadas da página aberta em 3D, explicar a ordem de empilhamento (z-index) dos elementos e testar correções de CSS para ela.
```

**Justificativa de activeTab**

```text
Dá acesso à aba somente quando a pessoa clica no ícone ou usa Alt+L. Permite ler as camadas da página atual e capturar a imagem visível usada para desenhar as camadas, sem acesso permanente a nenhum site.
```

**Justificativa de scripting**

```text
Injeta na aba atual, depois do clique, o arquivo maquette.js que vem no pacote. Ele lê os estilos dos elementos, desenha as camadas e, quando a pessoa clica em Testar, aplica uma correção temporária de CSS. Nenhum código é baixado.
```

**Justificativa de storage**

```text
Guarda localmente o espaçamento entre camadas e o limite de camadas escolhidos pela pessoa. Nada mais é armazenado.
```

**Uso de código remoto**: Não, não estou usando código remoto.

**Uso de dados**: não marque nenhuma categoria. Marque as três declarações do fim da página: não vender dados, não usar para outra finalidade, não usar para avaliar crédito.

**URL da política de privacidade**: https://devrafcks.github.io/domlayers-3d-extension/privacidade.html

## Elementos gráficos

| Campo | Arquivo |
| --- | --- |
| Ícone da loja, 128 × 128 | `public/icon/128.png` |
| Capturas de tela, 1280 × 800, nesta ordem | `store/images/1-problemas.png`<br>`store/images/2-conserto.png`<br>`store/images/3-teste.png`<br>`store/images/4-de-lado.png`<br>`store/images/5-tema-escuro.png` |
| Bloco promocional pequeno, 440 × 280 | `store/images/bloco-440x280.png` |
| Bloco de letreiro, 1400 × 560 | `store/images/letreiro-1400x560.png` |

## Campos adicionais

| Campo | Valor |
| --- | --- |
| URL oficial | Nenhuma |
| URL da página inicial | https://devrafcks.github.io/domlayers-3d-extension/ |
| URL de suporte | https://github.com/devrafcks/domlayers-3d-extension/issues |
| Conteúdo adulto | Não |

## Distribuição

Gratuita, pública, em todas as regiões.

## Instruções de teste para a revisão

```text
Não há login. Abra qualquer página com https:// e clique no ícone da extensão (ou use Alt+L). Para um caso completo, use a página de teste: https://devrafcks.github.io/domlayers-3d-extension/demo.html
```
