# C1 — Certificado da matriz para filiais

Data: 30/11/2026 UTC. Escopo: investigação por leitura de código, migrações e referências; nenhuma alteração de código funcional, dados, regras ou transmissor; nenhum certificado enviado e nenhuma nota emitida.

## Conclusão

**Existe base normativa específica da NFS-e nacional para assinatura com certificado de qualquer estabelecimento do mesmo contribuinte. Hoje a notem exige o CNPJ completo da própria empresa no cadastro do certificado, na prontidão e na prova de posse. Portanto, o certificado da matriz não pode ser usado normalmente no cadastro de uma filial sem uma mudança coordenada.**

A Resolução CGNFS-e nº 3, de 30/08/2023, art. 2º, § 1º, I, estabelece que a assinatura deverá pertencer ao CNPJ de “qualquer um dos estabelecimentos do contribuinte, quando da emissão em nome próprio”. Essa é evidência normativa favorável, não prova de um teste de emissão com matriz/filial na implementação atual do governo.

Fonte oficial: https://www.gov.br/nfse/pt-br/biblioteca/portarias-e-resolucoes-cgnfs-e/resolucaocgnfsen330082023.pdf . Trecho recuperado pela busca pública; o download direto do PDF nesta investigação não foi concluído. Não foi usada regra de NF-e estadual como prova para NFS-e.

O Anexo VI oficial local `docs/referencias/rtc/anexovi-leiautesrn_rtc_ibscbs-v1-04-01-nt009.xlsx`, aba `RN DPS_NFS-e`, linha 827 (regra 824, E0718), exige assinatura com certificado do emitente da DPS. Esse texto não detalha a comparação dos oito primeiros caracteres; deve ser interpretado juntamente com a resolução, sem assumir que a comparação efetiva do governo já foi testada. A aba `RN_RECEPCAO_DPS` também exige validade, cadeia ICP-Brasil e extensão CNPJ/CPF no certificado de transmissão.

**Não verificado:** aceitação real de mTLS, emissão, consulta, cancelamento e distribuição ADN de uma filial com certificado da matriz, nos dois ambientes. O código local do transmissor foi lido, mas não é prova de que a revisão publicada no Cloud Run seja idêntica. Não houve chamadas ao governo nesta investigação.

## Situação atual, por camada

| Camada | Evidência | Resultado atual |
|---|---|---|
| Upload no painel | `src/lib/certificates.functions.ts`, `uploadCertificate`: envia `cnpj_esperado` da empresa para `/v1/certificados/preparar` | Não seleciona automaticamente certificado de outra empresa |
| Upload na API | `src/lib/api-companies.server.ts`, envio via `POST /empresas/{id}/certificado` | Mesmo caminho de preparação e mesma exigência |
| Preparação no transmissor | `transmissor/main.py:284–285` | Recusa quando CNPJ extraído difere do CNPJ esperado, antes de criar o envelope |
| Banco | `guard_certificate_company_cnpj`, em `supabase/migrations/20261103015026_16a80d39-8206-41a0-bc80-ab9862649037.sql:108–115` | Trigger exige CNPJ completo igual ao cadastro da empresa |
| Prontidão | `src/lib/fiscal.ts:64`, `validReadinessCertificate`; consumida por `computeReadiness` e pela verificação municipal da API | Exige CNPJ completo igual, certificado ativo e vigente |
| Emissão | `src/lib/api-invoices.server.ts`, `issueInvoice` | Mantém CNPJ da filial no prestador/identificador DPS e aplica prontidão antes da reserva |
| Cancelamento/análise | `src/lib/fiscal-events.server.ts:151–155` | Já compara os oito primeiros caracteres normalizados; isso sozinho não libera o upload/prontidão |
| Envelope | `transmissor/main.py:286–290` | Vinculado a organização e empresa por AES-GCM/AAD; não pode simplesmente copiar o envelope da matriz para a filial |
| ADN | `src/lib/adn-sync.server.ts`, `cnpj_consulta`; `transmissor/main.py:560–581` | Passa CNPJ da empresa em `cnpjConsulta`; o governo ainda decide autorização; o código local não comprova uma validação de mesma raiz nesse endpoint |
| Prova de posse | `org_proven_cnpj`, versão em `supabase/migrations/20261115214116_45d82ce6-1261-4639-a18f-f9013bca2f02.sql:34–38` | Exige CNPJ completo da empresa e do certificado iguais; afeta notas externas, recebidas, sincronização e listas |

Tabelas relacionadas: `companies`, `company_certificates`, `company_certificate_material`, `certificate_audit_events`, `invoices`, `invoice_fiscal_events`, `nfse_documents`, `adn_sync_cursors`. Nenhum material privado foi lido.

## Proposta futura — não aplicada

1. Aceitar certificado de estabelecimento com **mesma raiz de CNPJ** da empresa destinatária (oito primeiros caracteres normalizados, com validação do CNPJ completo, incluindo formato alfanumérico). Nunca aceitar raízes distintas ou apenas nomes semelhantes. Não estender a procuradores/contadores ou CPF nesta mudança.
2. Manter cadastro, município, configuração fiscal, série, número, prestador da DPS e autor dos eventos no CNPJ completo da **filial**. O CNPJ do certificado continua sendo o real da matriz nos metadados; nunca substituí-lo artificialmente pelo da filial.
3. Como opção de menor impacto, enviar o mesmo A1 separadamente para cada filial autorizada na organização. Cada envio cria envelope próprio, ligado àquela empresa; sem busca automática ou compartilhamento de envelopes entre organizações. Rotação/remoção continuam individuais — avisar que substituir na matriz não substitui automaticamente nas filiais.
4. Alterar de forma coordenada: preparação externa do transmissor (especificação para o dono), trigger de banco, regra compartilhada de prontidão, mensagens de divergência, painel/API e contrato. Alterar só o transmissor não basta.
5. Para a prova de posse, continuar exigindo **empresa do CNPJ completo consultado na organização e certificado explicitamente vinculado àquela empresa**, passando a aceitar a mesma raiz apenas na correspondência desse vínculo. Não tornar todas as notas de qualquer filial da raiz visíveis automaticamente. Conferir RLS, SQL de listas/contagens/exportações e cursores ADN em conjunto.
6. Preservar autorizações atuais, certificado vigente/ICP-Brasil, auditoria, isolamento por organização/ambiente e envelope vinculado à empresa. Nenhuma ampliação de papéis ou acesso apenas por conhecer um CNPJ.

## Critérios para eventual execução

- Testes puros e transacionais: CNPJ igual aceito; mesma raiz com estabelecimento diferente aceito; raiz diferente recusada; CNPJ inválido recusado; numérico e alfanumérico; validade vencida/futura e certificado ausente continuam bloqueando.
- Testes de isolamento A/B: nenhum envelope/material fora da organização; nenhuma nota externa/recebida de filial não explicitamente cadastrada e vinculada; listas, contagens e exportações equivalentes.
- Testes de substituição de certificado e rollback: original preservado quando preparação/gravação falha; metadados refletem o CNPJ real; envelope de outra empresa não é reutilizável.
- Testes fiscais: DPS e eventos preservam CNPJ da filial; recusa ocorre antes da numeração quando certificado é incompatível.
- Validação real autorizada: primeiro consulta inofensiva com matriz/filial; depois, somente com autorização específica, emissão em homologação e consulta/ADN/evento. Produção não se considera comprovada por sucesso em homologação.

**Recomendação:** há fundamento para planejar suporte à mesma raiz, mas não declarar o fluxo operacional comprovado nem flexibilizar agora. O dono deve aprovar o escopo e a especificação externa antes de executar.

## C2

Suspensa conforme decisão do dono: VistoCash já possui compartilhamento próprio de PDF por 30 dias; aguardar o primeiro teste real. Nenhum link público foi criado.