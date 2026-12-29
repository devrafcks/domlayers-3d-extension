# Permissões

Cada permissão existe por um motivo. O que não está aqui não é pedido: nem `host_permissions`, nem `<all_urls>`, nem histórico, nem leitura de todas as abas.

## activeTab

Dá acesso à aba somente quando a pessoa clica no ícone ou usa Alt+L. Permite ler as camadas da página atual e capturar a imagem visível usada para desenhar as camadas, sem acesso permanente a nenhum site.

## scripting

Injeta na aba atual, depois do clique, o arquivo maquette.js que vem no pacote. Ele lê os estilos dos elementos, desenha as camadas e, quando a pessoa clica em Testar, aplica uma correção temporária de CSS. Nenhum código é baixado.

## storage

Guarda localmente o espaçamento entre camadas e o limite de camadas escolhidos pela pessoa. Nada mais é armazenado.
