# Nova verificação de segurança — 30/11/2026

Escopo solicitado: banco, dependências de produção e análise aprofundada do código. Nenhuma correção, dispensa de achado ou mudança de configuração aplicada.

## Banco — concluído

Horário: **23:18:29 UTC**, ferramenta `run_security_scan`.

Resultado: **6 informativos, 0 alertas de nível warning/error nesta análise**. São os seis já conhecidos:

1. Proteção contra senhas presentes em vazamentos não ativada.
2. Leitura por usuários autenticados do catálogo `service_codes`.
3. Leitura por usuários autenticados do catálogo `nbs_codes`.
4. Leitura por usuários autenticados do catálogo `ibscbs_operation_indicators`.
5. Leitura por usuários autenticados do catálogo `countries`.
6. Leitura por usuários autenticados do catálogo `municipalities`.

Os cinco catálogos são dados oficiais de referência; o scanner não aponta exposição de notas ou certificados nesses seis itens. O informativo sobre senhas permanece ativo, sem mudança nesta tarefa.

## Dependências — concluído

`dependency_scan`: **nenhuma vulnerabilidade conhecida nas 60 dependências de produção** analisadas em `bun.lock`. A ferramenta não inclui dependências de desenvolvimento; isso não significa ausência de vulnerabilidades desconhecidas.

## Código — análise aprofundada iniciada

`run_deep_security_scan` iniciado sobre a versão salva antes das mudanças documentais desta tarefa. Identificador: `security_scan/security-scan-24f0f935-7f21-4010-b7cf-276026256fea-3dc0138015024beac7936a34e2b1f954e7a49007-c2f5e03c`.

**Resultado final ainda não verificado.** A plataforma notificará a conclusão; o relatório final será complementado então. Não declarar a aplicação inteiramente livre de problemas com base apenas no exame de banco/dependências.

## Atualização de 23:24 UTC e orientação solicitada

- Nova verificação básica antes da publicação do parágrafo: **30/11/2026 23:24:33 UTC**, os mesmos **6 informativos e nenhum warning/error**.
- A tarefa aprofundada foi consultada e permanecia em execução; o resultado aprofundado salvo de 16/11 estava desatualizado e não é o resultado desta análise.
- Nenhuma configuração de segurança foi ativada ou alterada.

### Como ativar a proteção contra senhas vazadas — somente orientação

1. Abra o projeto no painel do Supabase.
2. Entre em **Authentication → Sign In / Providers → Email**.
3. Ative **Leaked password protection** (proteção contra senhas vazadas) e salve.
4. A documentação oficial informa disponibilidade no **plano Pro ou superior**; disponibilidade/plano deste projeto não verificados nesta tarefa.
5. Não altere cadastro público, exigências de caracteres, reautenticação ou outros controles junto com essa opção.

Ela consulta a base de senhas conhecidas do Have I Been Pwned para recusar senhas novas ou alteradas que já apareceram em vazamentos.

### Impacto nos usuários atuais

- A ativação não obriga a trocar a senha, não encerra sessões por si só e não impede o login com a senha atual.
- Ao criar, definir, recuperar ou trocar a senha, a nova senha poderá ser recusada se estiver na base de vazamentos.
- A documentação também descreve um aviso de senha fraca (`WeakPasswordError`) durante o login, sem impedir o acesso dos usuários atuais; não foi exercitado um login real com a opção ativada nesta tarefa.
- O painel já tem a mensagem em português para a recusa: “Esta senha apareceu em vazamentos de dados. Escolha outra.” (`src/lib/auth-messages.ts`).
- Não muda certificados, notas, chaves da API ou login pelo Google; não houve alteração funcional nesta solicitação.

Fonte oficial consultada em 30/11/2026: https://supabase.com/docs/guides/auth/password-security (o link “Auth settings” aponta para o provedor Email).