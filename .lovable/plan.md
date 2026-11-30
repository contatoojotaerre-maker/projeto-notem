# Plano B — convênio municipal em homologação

## Regra
- **Somente em homologação:** quando a última consulta de convênio tiver **HTTP 404 e corpo vazio**, o item municipal será **aviso**, sem entrar em `pendencias` nem bloquear `pronta_para_emitir` por esse motivo. Não marcar o município como verificado ou sem convênio.
- Texto exato: **“Não foi possível confirmar os parâmetros de convênio deste município em homologação (HTTP 404). A resposta do governo não informa o motivo.”**
- **Produção:** nada muda; município precisa estar verificado.
- Certificado, cadastro, configuração fiscal, serviços e demais requisitos continuam bloqueando normalmente. Ausência de consulta, 404 com conteúdo, outros erros/status não recebem esta exceção.

## Implementação
- Ajustar a regra compartilhada de prontidão usada pelo painel e pela API; conferir também a exibição da última consulta, alertas e validação anterior à reserva de número.
- Preservar HTTP 404, corpo, horário e identificadores já disponíveis nos registros; não reescrever verificações históricas nem inventar confirmação do governo.
- Atualizar documentação pública da prontidão e orientação de homologação, sem alterar endpoints ou o envelope da API.
- Não alterar `transmissor/`, trocar URLs, testar Sefin, enviar certificados ou emitir notas. O diagnóstico Sefin fica arquivado como especificação.

## Testes
1. Homologação + 404 vazio + demais requisitos válidos: pronta para emitir, município fora das pendências e presente nos avisos.
2. Mesmo 404 em produção: continua bloqueando.
3. Homologação + 404 vazio com cada outra pendência: continua bloqueando por essa pendência.
4. Sem consulta, 404 com corpo, 401/403/5xx e falha de comunicação: comportamento bloqueante preservado; 200 continua verificado.
5. Painel/API e validação pré-numeração coerentes; nenhuma numeração consumida nos testes.
6. Rodar testes focados e regressões, validar documentação/OpenAPI e conferir prévia; identificar explicitamente fluxos autenticados não verificados.

## Entrega e publicação
- Aguardar sua aprovação deste plano; depois implementar, testar, publicar e entregar relatório com evidências e limitações, conforme autorização desta solicitação.
- Esta prioridade antecede o restante da etapa B; não executar C3, B restante, C2 ou C1 junto.
- **Etapa A já publicada:** plataforma confirma atualização em **30/11/2026 às 14:46:55 UTC**; documentação pública consultada contém PIS/COFINS.
