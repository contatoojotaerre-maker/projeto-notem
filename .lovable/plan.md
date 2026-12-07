# Margem no horário de emissão (E0008)

## Objetivo
Evitar recusas E0008 quando o relógio do governo estiver alguns segundos atrasado, sem mudar a data de competência e com mensagens corretas para o parceiro.

## Regras
1. Horário de emissão (dhEmi) = hora atual de Brasília − 3 minutos.
2. O horário de emissão nunca fica antes de 00:00:00 do dia atual em Brasília. Entre 00:00:00 e 00:02:59, usa-se 00:00:00.
3. A competência padrão (quando o parceiro não informa) vem da data real em Brasília, não do horário de emissão ajustado. Com a regra 2, as duas datas ficam sempre no mesmo dia.
4. O fuso continua fixo em −03:00, sem horário de verão, com segundos inteiros.
5. A regra vale igualmente para nt004 e nt009r2, porque os dois leiautes montam o horário de emissão no mesmo ponto do código.
6. Nova mensagem do E0008: "A data e hora de emissão ficaram posteriores ao processamento pelo governo. Esta nota foi recusada e o número foi usado. Emita novamente com novo id_externo e nova Idempotency-Key."
7. Nas recusas, gravar a hora de processamento do governo (dhProc, quando vier) e a resposta sanitizada, para auditoria.

## Testes
- Horário normal: 15:10:55 gera 15:07:55−03:00.
- 00:00:30, 00:02:59 → 00:00:00−03:00, competência no mesmo dia.
- 00:03:01 → 00:00:01−03:00.
- 23:59:59 → 23:56:59−03:00, mesma data.
- Relógio em UTC (ex.: 02:59 UTC = 23:59 Brasília) → fuso −03:00 e data de Brasília.
- Competência padrão = data real; competência informada pelo parceiro continua aceita pelas regras atuais.
- DPS montada em nt004 e nt009r2 com o horário ajustado passa na trava XSD dos dois leiautes.
- Mensagem do E0008 com o texto novo.
- Recusa grava dhProc e resposta; sem dhProc, grava a resposta e deixa a hora vazia.

## Documentação
- Atualizar docs/api (guia de emissão e erros): o horário de emissão fica até 3 minutos antes do pedido, e o E0008 exige nova emissão com novas chaves.
- Registrar a regra em AGENTS.md e na memória fiscal.

## Fora do escopo
- Não reenviar as notas nº 5, 6 e 7 já recusadas.
- Não alterar o transmissor.
- Não publicar sem aprovação.

## Detalhes técnicos
- Ponto único: função pura em src/lib (ex.: emission-clock.ts) com `now` injetável, usada em api-invoices.server.ts na linha que hoje calcula `emittedAt`. O mesmo vale para qualquer outro caminho de emissão que monte o horário (painel, substituição), que será verificado.
- A validação de dps.ts (competência ≤ data do dhEmi) continua valendo.
- Gravação da recusa: usar a tabela de tentativas/respostas existente ou um campo da nota, com migração que revoga os acessos herdados e devolve só o necessário.

## Risco conhecido
Nos primeiros segundos após 00:00:00, se o relógio do governo estiver atrasado (medimos de 3 a 4 s), o horário 00:00:00 ainda pode cair depois do processamento dele, e a nota pode receber E0008. A janela é de poucos segundos por dia.
