# Produção de volta ao nt004 e sinais de troca de leiaute (07/12/2026)

## Mudança aplicada (autorizada)
- Data de início do NT 009 em produção: 07/12/2026 03:00 UTC → 31/12/2027 03:00 UTC (auditoria 17:39:10 UTC).
- Release 4: sem data em nenhum ambiente (nada sobreposto).
- Regra resultante: produção = nt004 (trava XSD nt004); homologação = nt009r2.
- Evidência: NFS-e nº 56 da JR (Emissor Nacional, 07/12 14:30, cStat 100) sem finNFSe/indDest valida no XSD antigo e falha no release 2.
- DPS 463709ef convertida para nt004 valida no XSD antigo (não enviada; não será reenviada).

## Sinais (não publicados)
- ADN: nota de produção baixada cuja DPS já está no NT 009 → alerta "governo já emite no leiaute NT 009 em produção".
- Emissão: DPS nt004 de produção recusada com E1235 → alerta.
- Bloco "Leiaute do governo em produção" na Saúde; só enquanto a produção usa nt004 e só sinais após a última troca da data.
- Tabela privada government_layout_signals (90 dias), deduplicada por chave/nota; gravação nunca bloqueia emissão nem sincronização.
- Testes: src/test/layout-signals.test.ts (9).

## Limites
- Avisos por e-mail da Saúde estão desligados e sem destinatários: o alerta aparece só na tela até serem ligados.
- O sinal ADN depende de alguém sincronizar notas de produção (sincronização manual pelo painel).
- Troca abrupta do governo ainda pode custar uma nota recusada antes do alerta.
