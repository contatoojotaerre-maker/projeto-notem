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