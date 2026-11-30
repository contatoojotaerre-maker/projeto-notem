# C3 — limites exclusivos da VistoCash

## Estado: preparada e testada, NÃO ativada
A alteração é exclusivamente de dados no banco: o serviço já consulta esses limites a cada requisição. Aplicar os valores faria a mudança entrar em vigor imediatamente, sem depender de publicação do código. Por isso, o SQL de ativação está pronto e testado, mas **aguarda a aprovação do proprietário após este relatório**. Nenhum limite permanente foi alterado neste trabalho.

Organização confirmada por consulta: **VistoCash**, `24d11bd3-9f9c-451c-8fb4-4e9a67aa9c05`, endereço `vistocash-tczydv`, tipo `partner`. Existe uma chave ativa; nenhuma chave foi lida ou usada.

## Valores antigos → novos
| Regra | Atual (padrão) | Novo exclusivo da VistoCash |
|---|---:|---:|
| PDF por chave/ambiente | 20/min | **60/min** |
| Geral por chave/ambiente | 120/min | **600/min** |
| Geral por organização/ambiente | 240/min | **600/min** |
| Rajada por chave/ambiente | 30/10 s | **100/10 s** |
| PDF simultâneo por chave/ambiente | 2 | **2**, sem mudança |

Homologação e produção terão os mesmos valores, mas contadores independentes. O limite geral da organização é compartilhado pelas suas chaves; não significa 600 por chave mais 600 adicionais da organização. Emissão, eventos, XML, listagens, certificados e consulta municipal continuam com seus limites específicos anteriores. Os padrões das demais organizações não mudam.

Aumentar o teto não garante velocidade ou capacidade de gerar 60 PDFs/min: a concorrência de dois continua podendo produzir recusa 429.

## Implementação pronta
- `docs/interno/c3-vistocash-limits.sql`: alteração atômica de apenas quatro linhas em `api_rate_limit_overrides`; confere ID/endereço imutável, bloqueia a linha da organização, preserva outros ajustes e registra valores anteriores/novos em `admin_audit_events`.
- A trilha registra origem `c3_approved_activation`, os dois ambientes e concorrência 2. Não atribui a execução a uma identidade de usuário que não foi autenticada. Repetir a ativação sem mudança de valor não gera auditoria duplicada.
- Não altera schema, grants, RLS, código da política, contadores existentes ou leases de concorrência.
- `src/test/vistocash-limits.test.ts`: nove testes novos; valores concretos por regra, escopos por ambiente, padrões preservados e respostas 429/Retry-After com identidade fictícia e banco simulado.
- `src/test/vistocash-limits.database.sql`: teste transacional no banco com dados temporários e rollback de todos os ajustes, contadores e slots.
- Sem alteração da tabela pública de limites padrão: a documentação já explica ajustes exclusivos por organização; os valores específicos ficam neste relatório interno, não nos padrões públicos.

## Evidências
- Teste transacional executado com sucesso, sem erro: **2749 verificações dos limites de contagem** (nos dois ambientes, incluindo primeira requisição acima de cada teto), Retry-After válido, preservação de overrides não relacionados e concorrência 2 com liberação de slot. O script emite NOTICE `VISTOCASH_LIMITS_DATABASE_OK`; a ferramenta retornou `[]` sem erro e não exibiu o NOTICE.
- Ensaio adicional do SQL de ativação, com rollback: quatro valores corretos, auditoria anterior/posterior registrada uma única vez ao executar duas vezes; aprovado sem erro. Teste preservado em `src/test/vistocash-activation.database.sql` (pré-ativação).
- Regressão final: **976 testes em 64 arquivos passaram**, incluindo OpenAPI e exemplos (18:13:48–18:14:14 UTC); prévia build OK.
- Após o teste de contagem, leitura confirmou: `overrides_total=0`, `vistocash_overrides=0`, `temporary_counters=0`, `temporary_slots=0`. Nenhum ajuste temporário ficou ativo.
- Testes focados de C3 e política: **30/30 passaram** em 30/11/2026 às 18:12:53 UTC.
- Banco simulado: ultrapassar limite devolve **429 LIMITE_EXCEDIDO**, `Retry-After: 17` e `X-Request-Id`; terceiro PDF simultâneo devolve **429**, `Retry-After: 5`, sem executar o gerador.

## Não verificado
- Carga real com a chave VistoCash, geração de PDFs sob carga, latência e capacidade sustentada: **não verificadas**. Não usamos a chave e não emitimos nota ou enviamos certificado.
- Valores novos ainda não ativos. Auditoria da ativação e leitura dos overrides definitivos serão confirmadas após sua aprovação.

## Próximo passo após aprovação
Aplicar o SQL auditado, conferir as quatro linhas e o registro da auditoria no banco. Não é necessário publicar código para ativar esses valores. B restante, C2 e C1 não foram antecipadas; `transmissor/` permanece intocado.

## Publicações já confirmadas
- Etapa A (PIS/COFINS): **30/11/2026 14:46:55 UTC**.
- Plano B municipal: **30/11/2026 18:05:16 UTC**, orientação exata confirmada no domínio público da documentação.
