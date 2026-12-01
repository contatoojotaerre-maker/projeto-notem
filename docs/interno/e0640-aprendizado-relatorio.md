# E0640/E0635 — aprendizado por município e ambiente (01/12/2026)

Decisão do dono. Não publicado.

- Decisão inicial: convênio do ambiente (`aderenteAmbienteNacional` 1 = ativo; 0/404 = não ativo; falha = último válido; nunca = não ativo).
- Aprendizado: recusa E0640 grava "exige alíquota", E0635 grava "não exige", em `municipal_iss_rate_learnings` (município do prestador + ambiente, código, id da nota, data). Prevalece sobre o convênio na emissão e no aviso da situação. Tabela só do servidor; linhas imutáveis; limpar = preencher `cleared_at`/`cleared_by`.
- Sem reenvio automático; mensagens: "O governo exige/não aceita a alíquota do ISS para este município; a configuração foi ajustada — emita novamente."
- Regra com ou sem retenção; `aliquota_iss` 0 < x ≤ 5,00; MEI nunca envia.
- ISS retido no Simples: limite 9,99 → 5,00 (formulário, API, banco). Consulta prévia: nenhuma empresa com valor acima de 5; nenhum dado alterado.
- Limitação: município = do prestador (mesma da consulta de convênio).
