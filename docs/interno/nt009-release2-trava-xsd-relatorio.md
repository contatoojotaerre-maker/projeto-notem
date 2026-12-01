# NT 009 release 2 + trava XSD — relatório (01/12/2026, não publicado)

## Feito
- Data de produção nt009r1_production_starts_at: 01/12 03:00 UTC → 07/12/2026 03:00 UTC (00:11:43 UTC, auditado), conforme cronograma oficial de 27/11/2026.
- Perfis: nt004 (produção até 07/12), nt009r1 (só leitura/conversão), **nt009r2** (indDest na raiz, fora de IBSCBS), **nt009r4** (Simples; antigo perfil completo, desligado; colunas nt009r2_* da administração agora regem o release 4).
- Escolha: homologação = nt009r2; produção = nt004 até 07/12 e nt009r2 depois; padrão interno 07/12.
- Conversão nt004/nt009r1 ↔ nt009r2 com mesmo número sob o lease (idêntica a montar direto).
- Trava XSD no Worker (libxml2-wasm 0.7.2 adaptado, esquemas oficiais em memória):
  - DPS inválida antes da numeração → 422, nenhum número usado; inválida no envio → "não enviada", nada vai ao governo.
  - Validador indisponível → envia e grava em `dps_xsd_bypasses`; bloco "Validação XSD da DPS" na Saúde vira Problema e dispara e-mail com a contagem de 24 h.
- Release 3: chave aceita série + 4 alfanuméricos antes do DV (TS + restrições SQL + filtro de listas).
- Esquemas oficiais de produção restrita 20261124 guardados intactos em docs/referencias/rtc-release2 (SHA-256 1ca83c1a…902c0).

## Verificado
- 1009 testes passam (67 arquivos), incluindo: regressão E1235 (release 1 falha no XSD 24/11 por indDest; release 2 válido), matriz de cenários nos três XSD, escolha por data, conversão, trava nas duas situações, Saúde/e-mail, chave release 3, cópias de XSD idênticas aos ZIPs.
- Build de publicação OK; o pacote gerado, executado no runtime local dos Workers (wrangler 4), validou a DPS rejeitada (inválida: indDest) e a corrigida (válida) em ~35 ms na primeira chamada.
- Banco: restrições e filtro novos conferidos; health_snapshot inclui xsd_bypass.

## Não verificado
- Execução no ambiente publicado (Cloudflare real) e aceitação pelo governo após a correção.
- Release 3: nova versão da NT009/XSD ainda não publicada; se mudar a DPS, criar perfil nt009r3 antes de 07/12.
