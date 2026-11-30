# Etapa A — PIS/COFINS opcional por empresa

Relatório de 30/11/2026. **Não publicado.** Próximas etapas não iniciadas: C3 → B → C2 → C1.

## Implementado

- Configuração fiscal opcional `pis_cofins`, exclusivamente `{"cst":"99","tipo_retencao":"0"}` (strings).
- Ausência/null omite `tribFed`; outra combinação, campos parciais, valores numéricos ou campos extras são recusados com 422 `REGRA_DE_NEGOCIO`, campo `pis_cofins`, mensagem “combinação de PIS/COFINS ainda não suportada”.
- Grupo exatamente entre `tribMun` e `totTrib`, sem base, alíquotas ou valores:

```xml
<tribFed><piscofins><CST>99</CST><tpRetPisCofins>0</tpRetPisCofins></piscofins></tribFed>
```

- Configuração guardada em `fiscal_snapshot` e `dps_input`; mudança posterior da empresa não altera a DPS já criada. Conversão entre os leiautes antigos/NT009r1 preserva grupo e número.
- **Todo PUT substitui a configuração: SEMPRE reenviar `pis_cofins` para mantê-lo. Omitir ou enviar null remove.** Aviso destacado no guia fiscal, emissão e OpenAPI.
- Painel: opção avançada inicialmente desligada, somente escolhas 99/0. Não configuramos empresas da VistoCash pelo painel.
- Referência pública explica `dentro_do_simples → 1`, `iss_fora_do_simples → 2`, `tudo_fora_do_simples → 3`, ME/EPP → `opSimpNac 3`, nenhum → `regEspTrib 0`.

## Banco

Migração de estrutura já aplicada (não é publicação do aplicativo): `supabase/migrations/20261126011701_a14d6366-d237-4214-8aa8-ce79e92d2598.sql`.

`company_fiscal_settings` ganhou `pis_cofins_cst` e `pis_cofins_withholding_type`, nulos por padrão, sem preenchimento automático. CHECK permite ambos nulos ou exclusivamente 99/0; grants e regras existentes de organização preservados. A definição do CHECK foi confirmada por leitura em 30/11.

Leitura de 30/11: VistoCash possui **1 configuração fiscal e 0 pares PIS/COFINS preenchidos**. Nenhuma organização fictícia `Teste PIS COFINS%` ficou no banco.

## Verificado

- **945 testes em 62 arquivos passaram**, em 30/11/2026, 14:31 UTC.
- Entre eles, 31 testes de PIS/COFINS e 3 de fluxo PUT/GET/retrato com banco simulado; recusa pré-numeração, ausência/null, remoção, reenvio e preservação do retrato.
- XML 99/0 validado contra os XSD oficial antigo e NT009r1; arquivos oficiais intactos.
- OpenAPI 3.1 e exemplos das 40 operações válidos; teste de busca sem JSON/marcação passou.
- Aviso/ seção PIS/COFINS e link de Emissão conferidos em Chromium desktop 1280×855 e mobile 390×844, sem rolagem horizontal da página.
- Último sinal automático da prévia: build OK. Nenhuma alteração em `transmissor/`.

## Não verificado e limitações

- Fluxo real autenticado no painel e PUT com chave real não verificados: a ferramenta de sessão recusou este backend gerenciado externamente. Não foi criado usuário de teste.
- Não houve emissão real, transmissão, novo envio de certificado nem teste de aceitação governamental da combinação.
- Teste transacional `src/test/pis-cofins.database.sql` preparado para padrão nulo, 99/0, 14 recusas e 16 afirmações de papéis/isolamento. A primeira tentativa falhou com `42601: syntax error at end of input`; correção de sintaxe feita no arquivo, mas a nova chamada foi cancelada antes da execução. **Essas afirmações de banco não estão verificadas.** Não contar como migração aplicada nem como teste aprovado.
- Avisos antigos do banco não corrigidos nesta etapa.

## Arquivos principais

- `src/lib/pis-cofins.ts`, `fiscal.ts`, `api-contract.ts`, `dps.ts`, `api-invoices.server.ts`.
- `src/components/notem/fiscal-tabs.tsx`.
- `src/test/pis-cofins.test.ts`, `pis-cofins-flow.test.ts`, `pis-cofins.database.sql`, `isolation-matrix.database.sql`.
- `docs/api/guias/configuracao-fiscal.md`, `guias/emissao.md`, `historico.md`, `openapi.yaml`.

## Investigação adicional somente leitura — município JR São João do Sul

Empresa `75fd076c-52fb-4b75-b6b5-c79679335703`, IBGE 4216404. Consulta de homologação em **26/11/2026 01:48:07.040394 UTC**, HTTP **404**, **39 ms**, corpo vazio, sem erro de conexão registrado.

- Transmissor: `POST /v1/municipios/convenio`.
- Governo: `GET https://adn.producaorestrita.nfse.gov.br/parametrizacao/4216404/convenio`.
- O endpoint corresponde a `docs/referencias/swaggers/parametros-municipais.json`: base `/parametrizacao`, operação GET `/{codigoMunicipio}/convenio`, resposta 404 documentada apenas como “Not Found”. Não é o antigo `/parametros_municipais`.
- A resposta não prova ausência de convênio, nem explica se é indisponibilidade cadastral naquele ambiente ou outro motivo. Não há evidência de caminho montado incorretamente; comportamento real do serviço no horário não foi reconstituído.
- ID interno de `municipality_agreement_queries`: `f9f01cad-4073-4a4b-854e-e1ba888a2b10`. Amostra `government_calls` id 5, 01:48:07.045894 UTC, outcome `respondeu` (resposta <500 indica disponibilidade HTTP, não sucesso da consulta).
- Não há coluna de request ID externo na consulta; o adaptador do transmissor não retorna esse cabeçalho. Status HTTP externo do POST ao transmissor não foi persistido nesse registro; o 404 guardado refere-se ao GET do governo. Não inventar ou confundir IDs.
- A tela e o item municipal exibem status genérico porque a mensagem amigável exige corpo que declare explicitamente convênio inativo; aqui o corpo está vazio.
- Sugestão não aplicada: “Não foi possível localizar os parâmetros de convênio deste município em homologação (HTTP 404). A resposta não informa o motivo.”
- Orientação futura guardada: informar UTC, status externo e request ID quando disponível; distinguir ID interno/externo e declarar ausências. Persistência automática adicional precisará de alteração aprovada; não foi implementada nesta auditoria somente leitura.

Nenhuma nova consulta ao governo/transmissor foi feita nesta investigação. Nenhum código de município, mensagem, permissão ou dado fiscal foi alterado por ela.