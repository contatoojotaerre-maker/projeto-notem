# Leiaute NT 009 por release oficial + trava XSD antes do envio

## Objetivo
Corrigir o E1235 de homologação (falta indDest no nível principal da DPS) e evitar que qualquer DPS fora do esquema oficial chegue ao governo.

## Mudanças
1. Perfis de leiaute alinhados aos releases oficiais do governo
   - `nt004` produção atual (sem mudança).
   - `nt009r1` release 1 (sem mudança).
   - Novo `nt009r2` = release 1 + `indDest` no nível principal de infDPS (entre toma/dest e serv) e fora do grupo IBSCBS; sem regApIBSCBSSN/cAtvSN.
   - O perfil completo atual (Anexo VI v1.04.01) passa a se chamar `nt009r4` (Simples Nacional, release 4, 24/12), desligado por padrão.
2. Escolha do leiaute
   - Homologação: `nt009r2` desde já.
   - Produção: `nt004` até a data configurada (agora 07/12/2026 00:00 Brasília) e então direto para `nt009r2` (releases 1 e 2 entram juntos). O valor padrão interno passa a 07/12/2026 03:00 UTC.
   - Data do release 4 fica nas configurações existentes (renomeadas), sem ativação.
3. Conversão da DPS-base guardada entre nt004, nt009r1 e nt009r2 com o mesmo número, sob o lease de envio; nt009r4 continua sem conversão.
4. Trava XSD antes do envio
   - Esquemas oficiais guardados intactos em docs/referencias (ZIP de produção restrita 20261124 com SHA-256 registrado).
   - Validação no servidor (Worker) com validador XSD compatível, ou, se não couber no limite do Worker, no transmissor em especificação separada (não editar `transmissor/`). A primeira tarefa é medir essa viabilidade; resultado vem no relatório antes de seguir.
   - Falha = não enviado: validação na reserva (antes do número) quando possível; depois da reserva, nota termina como não enviada sem chamada ao governo e sem reaproveitar número.
5. Release 3 (produção e homologação em 07/12, sem esquema publicado ainda)
   - Série na chave: as 9 últimas posições antes do DV passam a ser série + 4 alfanuméricos. A chave é gerada pelo governo, não pela DPS; mas a notem a lê e reenvia (resposta autorizada, cancelamento/análise, `chSubstda`, ADN, DANFSe). O padrão atual exige dígitos nessas posições e recusaria chaves novas. Ajuste: aceitar [0-9A-Z] nessas 9 posições em fiscal-ids.ts e no SQL equivalente, com testes; estrutura de CNPJ inalterada.
   - Grupo de terceiros representantes: gerado pela Sefin na NFS-e; leitores tolerantes a grupo desconhecido (teste com NFS-e contendo grupo extra).
   - Condomínio: não emitido pela notem; sem mudança.
   - Perfil `nt009r3` só se a nova NT009/esquema alterar a DPS; hoje nada publicado indica isso. Recheco diário do portal até 07/12.
6. Documentação: histórico da API e guia de ambientes mencionam o novo leiaute de homologação; AGENTS.md atualizado.

## Testes
- DPS da nota aa7e2a2e (dados mascarados) falha no XSD 20261124 e passa após a correção.
- Matriz da emissão (regimes, PIS/COFINS, IBS/CBS, substituição, PF/PJ/exterior) válida em XSD 20261124 (homologação) e XSD 09/02/2026 (produção até 07/12).
- Escolha por data: produção antes/depois de 07/12; homologação sempre nt009r2; padrão 07/12.
- Conversão nt004/nt009r1 → nt009r2 idêntica à geração direta, mesmo número.
- Trava: DPS inválida não chega ao transmissor e não consome número quando detectável antes.
- Regressão: nota 3 da JR igual no leiaute de produção atual; timeouts de emissão/eventos inalterados.

## Publicação
Relatório com testes antes de publicar; publicar só com aprovação; depois aviso para refazer a emissão de teste da JR com novo id_externo e nova Idempotency-Key.
