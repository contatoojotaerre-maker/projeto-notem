---
titulo: Ambientes
ordem: 3
atualizado: 2026-11-30
descricao: Homologação e produção, o que é separado por ambiente e o que é compartilhado.
---

# Ambientes

| Ambiente | Chave | Notas |
|---|---|---|
| `homologacao` | `ntm_homolog_...` | testes, sem validade fiscal |
| `producao` | `ntm_prod_...` | validade fiscal |

O ambiente vem da chave usada na chamada; não há parâmetro para escolhê-lo.

## O que muda por ambiente
**Empresas, configuração fiscal, certificado e serviços são compartilhados entre os ambientes**: são os mesmos dados com a chave de homologação ou de produção. O que muda por ambiente são as **notas**, a **numeração** e a **verificação do município**.

> [!ATENCAO]
> **Cadastro compartilhado entre ambientes.** Empresa, configuração fiscal, serviços, tomadores e certificado são **os mesmos** em homologação e produção (as notas são separadas). Uma alteração feita com a chave de homologação vale também para a produção. Por isso, toda alteração desses cadastros feita com chave de homologação fica registrada e aparece como aviso no painel da organização ("Serviço alterado pela chave de homologação da integração X") até um proprietário ou administrador marcar como lido. Recomendação: em testes, use uma empresa de testes ou evite alterar o cadastro com a chave de homologação.

## Homologação
- Notas de homologação não têm validade fiscal; o PDF mostra **NFS-e SEM VALIDADE JURÍDICA**.
- Os limites de uso são contados separadamente por ambiente. Veja [Limites de uso](limites.md).

Em homologação, a consulta dos parâmetros de convênio de um município pode retornar HTTP 404 sem conteúdo. Essa resposta não informa o motivo e não significa que o município esteja sem convênio: apenas nesse caso, a consulta gera um aviso e não bloqueia a prontidão para emitir. As demais pendências cadastrais e fiscais continuam bloqueando. O governo valida as regras do município no envio da nota e pode rejeitá-la; o aviso não garante a autorização. Em produção, o município precisa estar verificado antes da emissão.
