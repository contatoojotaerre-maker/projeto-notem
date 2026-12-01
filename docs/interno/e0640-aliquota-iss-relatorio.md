# E0640 — alíquota do ISS do município (implementado, não publicado)

- Campo `aliquota_iss` na configuração fiscal (coluna `municipal_iss_rate_percent`, CHECK >0 e ≤5 e só ME/EPP regime 2/3); painel em Configuração fiscal; GET/PUT da API; PUT sem o campo limpa o valor.
- Decisão de "Ativo" (critério do dono, não oficial): resultado válido mais recente do convênio da empresa no ambiente (até 20 consultas). 200 com aderenteAmbienteNacional=1 = ativo; 0 ou 404 vazio = não ativo; falhas são ignoradas; nenhum resultado válido = não ativo.
- Emissão: ME/EPP regime 2/3 e não ativo → pAliq com a alíquota configurada (com ou sem retenção, como na regra oficial); sem alíquota → 422 `configuracao_fiscal.aliquota_iss` antes da numeração. Ativo → sem pAliq (E0635).
- Situação: aviso `aliquota_iss`, sem bloquear a prontidão.
- Rejeições E0640/E0635/E0595: orientação própria em pt-BR e log `municipal_iss_rate_rejection` (id da nota, ambiente, códigos).
- O município de incidência é o da empresa (a consulta de convênio é por empresa). Não foi tratado o caso de serviço com incidência em outro município.
- Testes: 13 novos (critério ativo/último válido, exigência por regime, DPS com pAliq válida nos XSD nt004 e nt009r2, sem pAliq em município ativo e no regime 1, faixa, PUT, aviso, 422 sem RPC, emissão com alíquota). Suíte: 1.022 passam. OpenAPI válido. Build OK.
- Não verificado: aceitação pelo governo; reteste da JR em homologação depois de publicar e de a VistoCash enviar `aliquota_iss`.
