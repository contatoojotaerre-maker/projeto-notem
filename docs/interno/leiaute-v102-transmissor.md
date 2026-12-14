# Versão 1.02 do leiaute — o que o transmissor precisa (v6)

A notem já envia um campo novo **`versao_leiaute`** (`"1.01"` ou `"1.02"`) em todas as chamadas abaixo. O transmissor v5 ignora esse campo, então nada muda até a v6 entrar no ar. A notem só deixa ligar a 1.02 (homologação, produção ou ADN /v2) quando a rota de saúde (`GET /`) responder `versao` 6 ou superior.

| Rota | Quando `versao_leiaute = "1.02"` |
| --- | --- |
| `/v1/nfse/emitir` | produção: `https://sefin.nfse.gov.br/v2`; homologação: o mesmo endereço de hoje (`https://sefin.producaorestrita.nfse.gov.br/API/SefinNacional`), porque a produção restrita tem um endereço só |
| `/v1/dps/consultar`, `/v1/nfse/consultar` | igual à emissão |
| `/v1/nfse/evento`, `/v1/nfse/evento/consultar` | igual à emissão |
| `/v1/adn/dfe`, `/v1/adn/eventos` | produção: endereço do ADN /v2 **configurável no transmissor** (caminho exato a confirmar nos anexos oficiais); homologação: endereço atual |
| `/v1/certificados/preparar`, `/v1/municipios/convenio` | a notem não envia o campo; seguem iguais |

Regras:
- campo ausente → `"1.01"` (comportamento atual); por isso a notem e o transmissor podem ser publicados em qualquer ordem;
- valor diferente de `"1.01"`/`"1.02"` → 400 `REQUISICAO_INVALIDA`, nunca uma escolha silenciosa;
- o XML chega pronto, com `versao` certa na DPS e no `pedRegEvento`; a assinatura não muda;
- de preferência, devolver `versao_leiaute` usada na resposta (a notem ainda não exige);
- `GET /` passa a responder `versao` "6".

De onde vem a versão em cada chamada (lado da notem):
- emissão: a versão da DPS que está sendo enviada (data configurada para o ambiente);
- consultas e eventos de uma nota: a versão em que **aquela nota** foi emitida (lida da DPS guardada), nunca a data atual. Assim, uma nota 1.02 continua consultável e cancelável depois de voltar para 1.01;
- ADN: a versão do cursor (um cursor de NSU por versão para cada CNPJ/ambiente).
