# Ficha do Firefox Add-ons (AMO): DOMLayers 3D

Material pronto. O envio ainda não foi feito.

| Campo | Valor |
| --- | --- |
| Pacote | `npm run zip:firefox` gera `domlayers-3d-…-firefox.zip` e o código-fonte `…-sources.zip` |
| Nome e resumo | Vêm do pacote (`public/_locales`) |
| Descrição | A mesma da [ficha do Chrome](chrome-web-store.md) |
| Categorias | Desenvolvimento web |
| Página inicial | https://devrafcks.github.io/domlayers-3d-extension/ |
| Suporte | https://github.com/devrafcks/domlayers-3d-extension/issues |
| Licença | MIT |
| Política de privacidade | Texto de [privacy-policy.md](privacy-policy.md) |
| Coleta de dados | Nenhuma (`data_collection_permissions: none` no manifesto) |
| Capturas | As mesmas de `store/images` |
| Versão mínima | Firefox 142 |

## Notas para quem revisa

```text
O código é empacotado com WXT (Vite). Envie junto o sources.zip.

Como reproduzir, com Node 24:
  npm ci
  npm run build:firefox
O resultado fica em .output/firefox-mv3.

Sem código remoto, sem pedidos de rede e sem coleta de dados. A extensão só age na aba ativa, depois do clique no ícone ou de Alt+L.
```
