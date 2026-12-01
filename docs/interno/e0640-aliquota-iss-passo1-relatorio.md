# E0640 — passo 1: regras oficiais (somente leitura)

Fonte: Anexo I v1.01 de 09/02/2026 (docs/referencias/anexos/anexo_i-sefin_adn-dps_nfse-snnfse-v1-01-20260209.xlsx), aba RN DPS_NFS-e, e o swagger de parâmetros municipais (docs/referencias/swaggers/parametros-municipais.json).

- E0640 (linha 513), obrigatório: opSimpNac=3 E regApTribSN=2 ou 3 E convênio do município de incidência não "Ativo" na data de competência. A retenção do ISS não é condição.
- E0635, regra inversa (rejeição): proíbe informar pAliq quando opSimpNac=3, regApTribSN=2/3 e convênio ativo na competência.
- E0595: pAliq não pode passar de 5%. O formato do leiaute é 1V2 (até 2 casas decimais). Não há mínimo oficial para regApTribSN 2/3; o mínimo de 1,8% vale só para E0621/E0628 (regime 1 com retenção).
- E0600: MEI nunca informa pAliq.
- Campo "Ativo": o anexo fala em "convênio ativo", mas nem ele nem o swagger dizem qual campo da resposta /{codigoMunicipio}/convenio representa isso. A resposta de produção traz aderenteAmbienteNacional, aderenteEmissorNacional, situacaoEmissaoPadraoContribuintesRFB e aderenteMAN (todos 1 na amostra gravada), sem descrição. Em homologação, São João do Sul responde 404 vazio.

Divergências com o plano: (1) a condição "ISS não retido" não existe na regra oficial; (2) a faixa oficial é >0 até 5,00; (3) a regra inversa E0635 torna obrigatório decidir o "ativo" com segurança; (4) não há campo oficial documentado para "Ativo".
Observação: o campo atual do E0621 aceita até 9,99%, acima do limite E0595 de 5%.
