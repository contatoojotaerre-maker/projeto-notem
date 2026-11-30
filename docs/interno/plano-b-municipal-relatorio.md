# Plano B — convênio municipal inconclusivo em homologação

## Resultado
Somente homologação (`sandbox`), HTTP 404 com corpo vazio e sem erro de comunicação passa a aviso municipal, não a pendência. `municipio.ok` continua falso (não foi verificado), mas `pronta_para_emitir` não é bloqueada por esse motivo. Produção mantém a exigência de município verificado. Ausência de consulta, 404 com corpo, outros status e erros continuam com a regra anterior.

Texto: “Não foi possível confirmar os parâmetros de convênio deste município em homologação (HTTP 404). A resposta do governo não informa o motivo.”

A exceção não garante autorização de emissão pelo governo e não converte 404 em sem convênio.

## Arquivos
- `src/lib/certificates.ts`: classificação pura compartilhada, sem alterar URL.
- `src/lib/api-contract.ts`: prontidão, aviso e lista dos bloqueios efetivos.
- `src/lib/api-invoices.server.ts`: detalhes de recusa só incluem pendências reais, antes da reserva.
- `src/components/notem/certificate-tabs.tsx`: Resumo e última consulta mostram aviso; demais pendências seguem visíveis.
- `src/lib/alerts.ts`: impeditivos não incluem o aviso municipal.
- `src/test/municipal-warning.test.ts`: 22 testes novos, incluindo pré-numeração com banco simulado.
- `docs/api/guias/emissao.md`, `docs/api/openapi.yaml`, `docs/api/historico.md`: contrato atualizado; `avisos.item` aceita municipio e pendencias documenta a exceção.

## Verificado
- 967 testes em 63 arquivos: todos passaram (30/11/2026, 18:03–18:04 UTC), incluindo OpenAPI 3.1 e exemplos.
- Homologação 404 vazio fica pronta quando demais requisitos válidos; produção bloqueia.
- Certificado, configuração, empresa ativa, serviço e classificação IBS/CBS obrigatória continuam bloqueando.
- 200 continua verificado; 404 com corpo, 401/403/5xx e falhas continuam bloqueando.
- Fluxo de emissão simulado chega uma única vez à reserva simulada no caso permitido; caso recusado não chama reserva. Nenhuma numeração real consumida.
- Prévia: documentação em computador 1280×1800 e celular 390×844, sem erros de execução, conferida por imagem.
- Compilação da prévia: build OK, último registro consultado 18:03:13 UTC.
- Exame de segurança do banco 18:04:04 UTC: seis informativos conhecidos, nenhum crítico. Não foi uma nova auditoria profunda do aplicativo.
- Registro real mais recente da JR, consultado somente por leitura: id `23fc2372-28c2-4ea6-8b29-6f1dbc721a2f`, 30/11/2026 17:37:57.975 UTC, sandbox, 404, 65 ms, corpo vazio, sem error_code. Nenhuma nova consulta governamental feita.

## Não verificado / preservado
- Tela autenticada real da JR e chamada com chave real: não verificadas; a ferramenta não consegue fornecer sessão para este banco gerenciado pelo proprietário. Não solicitado usuário/senha e não criado usuário de teste.
- Emissão real não executada. Nenhum certificado enviado. Nenhum cadastro ou consulta histórica reescrito; não há migração de banco neste plano B.
- Prontidão persistida será atualizada pelos mecanismos já existentes de recomputação (alteração/verificação/rotina); não há atualização em massa neste trabalho. Leituras painel/API calculam a regra nova diretamente.
- `transmissor/` intocado. Diagnóstico Sefin permanece arquivado.

## Publicação
Autorizada pelo proprietário em 30/11/2026 às 18:01 UTC. Publicação confirmada pela plataforma em **30/11/2026 18:05:16.310838 UTC**. Conferência externa em `https://docs.notemfiscal.com.br/guias/emissao`: mensagem exata do plano B presente no conteúdo servido, assim como PIS/COFINS. O fluxo autenticado da JR permanece não verificado. Etapa A já publicada: plataforma informou 30/11/2026 14:46:55.628938 UTC, e a documentação pública contém PIS/COFINS.
