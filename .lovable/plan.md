# Alíquota do ISS para ME/EPP fora do Simples (E0640)

## Contexto confirmado
- A nota da JR (série 900, nº 2, homologação) foi recusada com E0640: `opSimpNac=3`, `regApTribSN=3`, ISS não retido, sem `pAliq`, município 4216404 sem convênio confirmado (404 em homologação).
- Hoje a montagem da DPS só envia `pAliq` num caso: ME/EPP, regime 1 e ISS retido (E0621), usando o campo já existente `simples_iss_withholding_percent`. Nenhum outro caso envia alíquota.

## Primeiro passo: confirmar as regras antes de codificar
1. Ler na NT/anexo de regras de validação o texto oficial do E0640 e verificar se existe uma regra inversa (recusa quando `pAliq` é informada para um município ativo). Isso define se "enviar só quando exigido" é obrigatório ou só uma preferência.
2. Ver qual campo da resposta do convênio (produção, 200) indica que o município está "Ativo", para decidir com base no dado do governo e não por suposição.
3. Confirmar a faixa oficial de `pAliq` (hoje usamos 1,80–9,99 no E0621).
O resultado desta etapa vem num relatório antes da implementação. Se algo contrariar o plano, paro e aviso.

## Regra proposta
Envia `pAliq` somente quando todas estas condições valem:
- `opSimpNac = 3` (ME/EPP);
- `regApTribSN` = 2 ou 3 (ISS fora do Simples);
- ISS não retido (`tpRetISSQN = 1`);
- município de incidência não confirmado como ativo no ambiente da nota:
  - homologação: convênio com 404 vazio ou consulta sem confirmação → trata como não ativo;
  - produção: resposta do governo indicando não ativo, ou ausência de confirmação.
Nos demais casos a DPS continua sem `pAliq`, como hoje. O caso E0621 (regime 1 + retenção) fica como está.

## Mudanças
1. Novo campo opcional por empresa `aliquota_iss` (texto decimal com 2 casas, ex. "5.00"), na configuração fiscal da API e do painel. É aceito só para ME/EPP com regime 2 ou 3; fora disso, 422 com campo nomeado. Validação na faixa oficial, no esquema compartilhado e em trigger/CHECK do banco.
2. Emissão: se a regra exigir e não houver alíquota, recusa 422 `REGRA_DE_NEGOCIO`, campo `configuracao_fiscal.aliquota_iss`, mensagem "Informe a alíquota do ISS do município na configuração fiscal." Isso acontece antes da numeração, sem consumir número.
3. Prontidão: não vira pendência (o município pode ficar ativo depois). Opcionalmente, um aviso quando a regra já se aplica e o campo está vazio.
4. PUT da configuração fiscal substitui tudo: o parceiro deve sempre reenviar `aliquota_iss`, assim como `pis_cofins`. Omitir o campo apaga o valor. Isso vai em destaque na documentação pública e no OpenAPI, com exemplos.
5. Retrato fiscal (`fiscal_snapshot`) passa a guardar a alíquota usada.

## Testes
- E0640 com alíquota → DPS com `pAliq` na posição correta, válida no XSD de homologação (nt009r2) e no de produção (nt004/nt009r2).
- E0640 sem alíquota → 422 antes da numeração, nenhum número reservado.
- Município ativo/convênio confirmado → sem `pAliq`, mesmo com alíquota configurada.
- Regime 1 (dentro do Simples) sem retenção → sem `pAliq`; o E0621 existente continua igual.
- ISS retido com regime 2/3 → comportamento atual inalterado.
- Validação do campo: faixa, casas decimais, recusa fora de ME/EPP regime 2/3, e PUT sem o campo limpando o valor.
- OpenAPI e exemplos válidos.

## Fora do escopo
- Não altera `transmissor/`, o leiaute nem outras regras fiscais; não publica sem aprovação.
- Não configura a alíquota da JR: a VistoCash envia o valor pela API depois da publicação.

## Resposta ao item 6 (DPS base nº 1 × assinada nº 2)
Está correto e é intencional. Antes da numeração, a emissão monta a DPS com número provisório 1 e a guarda como "base": `Id` e `nDPS` com 1. Isso serve para validar a nota (regras e XSD) sem reservar número. No envio, o número reservado (aqui o 2) entra na DPS, que é assinada; a DPS assinada guardada é a que o governo recebeu. A base fica no caminho `dps-base/`, endereçado pelo SHA-256 do conteúdo. Duas notas só dividiriam o mesmo arquivo base se o XML fosse idêntico byte a byte, inclusive `dhEmi` com segundos, ou seja, na prática nunca entre notas diferentes. Se acontecer, o conteúdo é o mesmo, então não há troca de dados. A referência fica por nota em `fiscal_xml_files`.
Melhoria opcional (não incluída): rotular a base como "pré-numeração" nas telas/exportações para evitar confusão.
