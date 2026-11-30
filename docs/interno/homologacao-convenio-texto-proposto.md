# Homologação — texto para aprovação antes de publicar

Destino proposto: seção **Homologação** de `docs/api/primeiros-passos/ambientes.md`, substituindo o item genérico sobre disponibilidade municipal; referência complementar ao guia de emissão já publicado. Nenhuma alteração foi feita no guia público nesta solicitação.

## Parágrafo proposto

Em homologação, a consulta dos parâmetros de convênio de um município pode retornar HTTP 404 sem conteúdo. Essa resposta não informa o motivo e não significa que o município esteja sem convênio: apenas nesse caso, a consulta gera um aviso e não bloqueia a prontidão para emitir. As demais pendências cadastrais e fiscais continuam bloqueando. O governo valida as regras do município no envio da nota e pode rejeitá-la; o aviso não garante a autorização. Em produção, o município precisa estar verificado antes da emissão.

## Limites do texto

- A exceção vale somente para homologação, HTTP 404 com corpo vazio e sem erro de comunicação.
- Não apresenta o resultado como confirmação de convênio ou autorização garantida.
- Produção e outros bloqueios permanecem inalterados.
- Texto aguardando aprovação; não publicado e não inserido em `docs/api`.