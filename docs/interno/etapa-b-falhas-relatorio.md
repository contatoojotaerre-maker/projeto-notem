# Etapa B — falhas do transmissor (relatório, não publicado)

## C3 (ativada 30/11 19:43:22 UTC)
VistoCash `24d11bd3-…`: pdf 60/60, geral 600/60, geral_organizacao 600/60, geral_rajada 100/10. Auditoria `af1e0857-e39e-4af1-a40e-02056ad5dbd8` (api.limites_alterados, before=[] , source c3_approved_activation, pdf_concurrency 2). Total de ajustes na plataforma: 4 (só VistoCash).

## Mudanças
- `POST /empresas/{id}/certificado` (método confirmado na rota e na OpenAPI): falha de rede, tempo esgotado, 5xx, credencial ou exceção inesperada → 503 `TRANSMISSAO_INDISPONIVEL`, `Retry-After: 30`, "O serviço de transmissão está temporariamente indisponível. Nada foi gravado; tente novamente em alguns instantes." Antes: 500 ERRO_INTERNO.
- Código renomeado de TRANSMISSOR_ para TRANSMISSAO_INDISPONIVEL: o teste da documentação pública proíbe o termo interno "transmissor".
- `ERRO_INTERNO`: "Falha interna. Tente novamente em instantes." Emissão/eventos mantêm suas mensagens próprias de "não enviado" (mesma Idempotency-Key).
- Tempos limite: emissão/evento 22 s, consultas 12 s, ADN 30/15 s inalterados; certificado 40→30 s, convênio 40→20 s.
- Log privado `TRANSMISSOR_FALHA rota= tipo= status= ms=` sem corpo/senha/envelope.
- Produção, convênio 404 vazio: "O governo não retornou os parâmetros de convênio deste município (HTTP 404). Confirme se o município aderiu à NFS-e Nacional." — continua pendência.
- Convênio (API/painel) e sync ADN já não lançavam erro: registram o código e respondem normalmente; mantidos.

## "Nada foi gravado"
- Certificado: só é gravado pela RPC `replace_company_certificate` depois da resposta de sucesso do transmissor; na falha a RPC não é chamada (teste). Certificado anterior intacto.
- Idempotência: `apiRoute` apaga a chave quando o status é ≥500 (api.server.ts linha 121), então o mesmo pedido pode ser repetido.
- Ficam apenas registros de log/auditoria: `certificate_audit_events` (ação failed, sem senha/arquivo) e `api_request_logs`.

## Testes
987/987 em 65 arquivos; novo `src/test/transmissor-failures.test.ts` (13). OpenAPI 3.1 e exemplos válidos; build OK.
Não verificado: falha real do transmissor em produção; tela do painel.
