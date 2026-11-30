# Etapa B — tratamento de falhas do transmissor (notem)

## Situação atual (confirmada no código)
- Envio de certificado pela API (`PUT /empresas/{id}/certificado`): falha de comunicação com o transmissor vira erro genérico interno; o parceiro recebe 500 `ERRO_INTERNO` com o texto "Falha interna da notem. Tente novamente com a mesma Idempotency-Key." (foi o que aconteceu no incidente 500/503).
- O transmissor já é chamado por um único módulo com códigos `INDISPONIVEL`/`CREDENCIAL`/erros de regra; o motivo técnico só vai para o log em parte (sem status em alguns caminhos, sem caminho/duração padronizados).
- Consulta de convênio: 404 em homologação já tratado pelo plano B; o texto do item no painel/API para 404 em produção ainda é genérico.

## O que muda
1. Novo erro público `TRANSMISSOR_INDISPONIVEL` (HTTP 503, com `Retry-After: 30`) para toda falha de comunicação, tempo esgotado, 5xx ou recusa de credencial entre a notem e o transmissor. Mensagem fixa: "O serviço de transmissão da notem está temporariamente indisponível. Nada foi gravado; tente novamente em alguns instantes." Sem citar Idempotency-Key.
2. Aplicar em: envio de certificado (API e painel), consulta de convênio municipal (API e painel), sincronização ADN manual. Emissão/eventos mantêm o fluxo atual (não enviado → 503 `GOVERNO_INDISPONIVEL` com mesma chave; incerto → verificação), pois lá a reutilização da chave é necessária e correta.
3. `ERRO_INTERNO` (500) deixa de citar Idempotency-Key fora de emissão/eventos: texto passa a "Falha interna da notem. Tente novamente em instantes."
4. Log técnico padronizado, uma linha por falha: `TRANSMISSOR_FALHA` + rota, status HTTP, tipo (rede/tempo/credencial/status), duração e request ID da notem; nunca certificado, senha, envelope ou corpo.
5. Tempo limite explícito por chamada ao transmissor (certificado 30 s, demais 20 s) para não depender do limite do Cloudflare.
6. Município em produção com 404 vazio: mensagem clara "O governo não retornou os parâmetros de convênio deste município (HTTP 404). Confirme se o município aderiu à NFS-e Nacional." — continua pendência (bloqueia), sem virar "sem convênio".
7. Documentação pública (erros, certificado, municípios, OpenAPI) e histórico atualizados com o novo código 503.

## Especificação do transmissor (documento separado, para você aplicar)
`/mnt/documents/notem-transmissor-especificacao-falhas.md`: capturar exceções em todas as rotas, devolver JSON `{codigo, erro}` com códigos fixos (`ERRO_INTERNO_TRANSMISSOR`, `GOVERNO_TEMPO_ESGOTADO`, `GOVERNO_INDISPONIVEL`, `CERTIFICADO_INVALIDO`, `SENHA_INCORRETA`), log estruturado sem dados sensíveis, e repassar status/ID externo do governo quando houver. Nada dentro de `transmissor/` é tocado.

## Testes
- Falha de rede, tempo esgotado, 500, 503, 401/403 do transmissor no envio de certificado → 503 `TRANSMISSOR_INDISPONIVEL`, `Retry-After`, mensagem sem Idempotency-Key, nada gravado.
- Erros de regra (senha/certificado inválido) continuam 422 com os códigos atuais.
- Convênio municipal e sync ADN com transmissor fora → mesma resposta 503.
- Emissão/eventos: comportamento atual inalterado (regressão).
- Log contém rota/status/duração e não contém senha, base64 ou envelope.
- Produção 404 vazio: texto novo, continua em `pendencias`; homologação segue o plano B.
- OpenAPI 3.1 e exemplos validados; suíte completa.

## Fora desta etapa
C2 (link público de 30 dias do PDF) e C1 (investigação certificado matriz/filiais). Publicação só com sua aprovação.
