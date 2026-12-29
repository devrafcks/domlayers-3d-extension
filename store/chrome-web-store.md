# Ficha da Chrome Web Store: DOMLayers 3D

Copie cada bloco para o campo de mesmo nome no painel.

## Detalhes do app

**Título** (vem do pacote): DOMLayers 3D: maquete de z-index

**Resumo** (vem do pacote): Transforma a página numa maquete 3D e explica, em português claro, por que uma camada cobre a outra. 100% local.

**Categoria**: Ferramentas para desenvolvedores

**Idioma**: Português (Brasil)

**Descrição**

```text
Você pôs z-index: 9999 e o elemento continua atrás. O DOMLayers 3D mostra por quê.

Clique no ícone ou use Alt+L. A página se descasca numa maquete: cada elemento sobe para o andar em que o navegador o pinta.

O QUE DÁ PARA FAZER
• Clicar numa camada e ler, em frases, quem está por cima dela e por qual regra.
• Ver todos os contextos de empilhamento e a propriedade CSS que criou cada um: transform, opacity, position, will-change e as outras.
• Filtrar por contextos, por z-index acima de zero e por elementos cortados pelo overflow.
• Girar, aproximar, afastar os andares e olhar de cima ou de lado.

ATALHOS
Alt+L monta e desmonta. Colchetes juntam e separam os andares. T, S e R mudam a vista. U refaz a maquete. Esc volta.

PRIVACIDADE
Tudo acontece no seu navegador. A foto da aba usada na maquete fica só na memória e é descartada ao fechar. Sem conta, sem servidor, sem anúncio e sem métrica de uso.

BOM SABER
A maquete mostra o trecho visível da página. Precisa de WebGL 2. Páginas internas do navegador não aceitam extensões.

Código aberto, licença MIT: https://github.com/devrafcks/domlayers-3d-extension
```

## Privacidade

**Finalidade única**

```text
Mostrar as camadas da página aberta em uma maquete 3D e explicar a ordem de empilhamento (z-index) dos elementos.
```

**Justificativa de activeTab**

```text
Dá acesso à aba somente quando a pessoa clica no ícone ou usa Alt+L. Permite ler as camadas da página atual e capturar a imagem visível que estampa a maquete, sem acesso permanente a nenhum site.
```

**Justificativa de scripting**

```text
Injeta na aba atual, depois do clique, o arquivo maquette.js que vem no pacote. Ele lê os estilos dos elementos e desenha a maquete. Nenhum código é baixado.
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
| Capturas de tela, 1280 × 800, nesta ordem | `store/images/1-maquete.png`<br>`store/images/2-explicacao.png`<br>`store/images/3-de-lado.png`<br>`store/images/4-so-contextos.png`<br>`store/images/5-tema-escuro.png` |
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
Não há login. Abra qualquer página com https:// e clique no ícone da extensão (ou use Alt+L). Para um caso completo, use a página de teste: https://devrafcks.github.io/domlayers-3d-extension/demo/playground.html
```
