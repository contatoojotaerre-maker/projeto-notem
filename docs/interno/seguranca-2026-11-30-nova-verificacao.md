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

## Código — análise aprofundada concluída

`run_deep_security_scan` iniciado sobre a versão salva antes das mudanças documentais desta tarefa. Identificador: `security_scan/security-scan-24f0f935-7f21-4010-b7cf-276026256fea-3dc0138015024beac7936a34e2b1f954e7a49007-c2f5e03c`.

**Concluída em 30/11/2026 às 23:27:43 UTC**, resultado obtido pela tarefa acima após a notificação de término. Resultado aprofundado: **2 alertas (`warn`), 0 críticos (`error`)**; os scanners de conectores não registraram achados. O resultado retornou `up_to_date: false`: analisou a versão salva anterior às alterações documentais de C1/homologação, não um novo exame da publicação mais recente. As mudanças posteriores foram documentais; não alteraram os dois pontos de código apontados.

### Alerta 1 — leitura de convites com e-mail não verificado

- Scanner: `agent_security_v2`; identificador `lov_finding_1d0f30fb4aa1ac6c`; nível **warn**.
- Evidência: política `invitations_read` da tabela `public.invitations`, em `supabase/migrations/20261101184843_88d614d2-7bde-4721-938a-ea22260413f8.sql:28`. Compara o e-mail do convite com o e-mail no token de um usuário autenticado, sem exigir confirmação da caixa postal nessa política.
- Risco indicado: se alguém conseguir uma sessão autenticada com endereço não confirmado, poderá ler dados dos convites correspondentes (organização/papel proposto) antes de provar que controla o endereço.
- Ressalvas da conferência somente leitura: a aceitação de convite e a função de listagem `pending_invitations` já exigem `email_confirmed_at is not null`, inclusive na revisão de 15/11; o cadastro público está desligado por regra do projeto. O achado não demonstra que seja possível aceitar convite ou assumir papel sem confirmação. A regra de leitura direta, porém, não tem a mesma condição de verificação.
- **Não verificado:** obtenção real de sessão com e-mail não confirmado, leitura direta no banco publicado e exposição real de nomes de organizações. Nenhum usuário de teste criado e nenhum convite aceito.
- Próximo passo proposto, sem aplicar: conferir configuração de autenticação e política vigente no banco, reproduzir com isolamento em teste e alinhar a leitura direta à prova de e-mail caso confirmado.

### Alerta 2 — consulta privilegiada de nomes por IDs enviados pelo cliente

- Scanner: `agent_security_v2`; identificador `lov_finding_7508c60af6706a1f`; nível **warn**.
- Evidência: `src/lib/notem.functions.ts:151–158`, função `getActorNames`. Confere acesso à organização, mas lê perfis por até 20 IDs recebidos do cliente usando o cliente privilegiado antes de limitar a relação de cada pessoa com a organização.
- O scanner descreve exposição de nomes de quaisquer usuários de outras organizações. **Essa descrição precisa de ressalva:** o retorno atual mascara pessoas que não são membros da organização nem administradores da plataforma como “Pessoa que não está mais na organização”; portanto, a consulta ampla no servidor não prova, sozinha, que qualquer nome seja devolvido ao cliente.
- O retorno permite nomes de administradores da plataforma para IDs informados, mesmo sem relação comprovada com os registros da organização. Isso merece verificar se o solicitante consegue descobrir/consultar administradores fora do contexto dos responsáveis pelos seus registros.
- **Não verificado:** exploração real, consulta com IDs de outra organização e exposição efetiva pela aplicação publicada. A inspeção desta etapa foi somente de código, não um teste autenticado.
- Próximo passo proposto, sem aplicar: testar a resposta para membro, pessoa de outra organização e administrador sem vínculo com o registro; limitar os IDs aos responsáveis de registros autorizados antes da leitura privilegiada, se necessário.

### Resumo final e limites

- **Análise aprofundada:** 2 alertas novos, nenhum crítico identificado.
- **Verificação básica mais recente (23:24:33 UTC):** 6 informativos conhecidos, nenhum warning/error nessa verificação básica.
- **Dependências de produção:** nenhuma vulnerabilidade conhecida nas 60 analisadas; dependências de desenvolvimento não incluídas.
- Não há evidência, nesses resultados, de vazamento de certificados/XML/notas; isso não é garantia de ausência de falhas em áreas não reproduzidas.
- Ambos os novos alertas permanecem registrados, sem dispensa ou marcação como corrigidos. Nenhuma mudança funcional, migração, configuração de autenticação ou publicação adicional aplicada.
- Recomenda-se investigação dirigida antes de decidir correções; cada alteração deve ter plano e aprovação do proprietário.

## Atualização de 23:24 UTC e orientação solicitada

- Nova verificação básica antes da publicação do parágrafo: **30/11/2026 23:24:33 UTC**, os mesmos **6 informativos e nenhum warning/error**.
- Na consulta das 23:24 UTC, a tarefa aprofundada ainda estava em execução; o resultado antigo de 16/11 não foi usado como resultado atual. O novo resultado concluído está detalhado acima.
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