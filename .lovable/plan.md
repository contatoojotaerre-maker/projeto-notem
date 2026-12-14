# Migração para o leiaute 1.02 (NT 009), homologação primeiro

## Objetivo
Enviar DPS e eventos com `versao="1.02"` pelo endereço `/v2` do governo quando o perfil novo estiver ativo, mantendo a 1.01 funcionando lado a lado. A escolha fica por ambiente, com data agendada pela mesma configuração de administrador já usada hoje. Produção fica na 1.01 até o seu ok, com meta de troca antes de 01/01/2027 (IBS/CBS). É possível voltar de 1.02 para 1.01 a qualquer momento.

## Ordem das etapas
1. Esquemas oficiais: guardar o pacote `esquemas-xsd-v1.02-20261208.zip` intacto em `docs/referencias/esquemas/` e as cópias usadas pelo validador em um novo perfil de esquemas. Teste compara byte a byte com o ZIP e confere o SHA-256 publicado.
2. Perfil novo `nt009v102`, com as diferenças em relação ao release 2:
   - `versao="1.02"` na DPS e no pedido de evento (hoje fixo em 1.01 nos dois montadores);
   - grupo `emitRepres` (lido na NFS-e e no evento; a notem não envia representação hoje);
   - `xTpDesconto` antes de `vDesconto` em `gDesconto`;
   - no máximo 10 ajustes de imóveis (a notem não monta esse grupo; fica só a validação);
   - chave de acesso com série + código alfanumérico (já aceita hoje).
3. Trava XSD: a 1.02 validada contra os esquemas de 08/12. A regra atual continua: DPS inválida é recusada antes da numeração; validador fora do ar envia e alerta na Saúde.
4. Troca por ambiente com data agendada: novo início "leiaute 1.02" por ambiente na configuração auditada de administrador. Até essa data, cada ambiente usa o perfil atual (homologação no release 2, produção no nt004).
   - Homologação: proponho ativar logo após a publicação. As fontes não oficiais indicam que o ambiente de testes do governo já recusa 1.01.
   - Produção: continua na 1.01 até você aprovar e escolher a data.
5. Ida e volta sem perda:
   - cada nota e cada evento passam a guardar a versão/endereço em que foram enviados;
   - consulta, reconciliação, cancelamento e substituição de uma nota usam o endereço da versão em que ela foi emitida, não o da data atual;
   - numeração (série/número) continua única e independente da versão; nada é renumerado;
   - DPS base guardada em outra versão é convertida com o mesmo número no envio, como hoje;
   - voltar para 1.01 = mudar a data pela mesma tela; as notas 1.02 já emitidas continuam legíveis, consultáveis e canceláveis pelo `/v2`.
   - Ponto a confirmar com o governo/transmissor: se uma nota 1.02 aceita evento enviado ao endereço 1.01. O plano assume que não e sempre usa o endereço de origem.
6. Sincronização ADN: ler os dois endereços (antigo e `/v2`) enquanto ambos existirem, com um cursor de NSU separado por endereço (CNPJ + ambiente + versão). Sem duplicar notas: a regra atual "um documento por chave de acesso e um evento por chave/código/sequência" já impede repetição; a mesma nota vista nos dois endereços cai na mesma linha. Os alertas de leiaute continuam detectando pela estrutura.
7. Documentação pública e interna: guia de emissão (versões em convivência), regras em `src/lib/AGENTS.md`, memória do leiaute.

## Para o transmissor (você implementa; nada será alterado em transmissor/)
Em cada chamada abaixo, a notem passa a enviar um campo novo `versao_leiaute` com valor `"1.01"` ou `"1.02"`:

| Rota do transmissor | Endereço do governo com `"1.02"` |
| --- | --- |
| `/v1/nfse/emitir` | produção `https://sefin.nfse.gov.br/v2`; homologação: o endereço atual de produção restrita (confirmar se existe `/v2` lá) |
| `/v1/dps/consultar`, `/v1/nfse/consultar` | Sefin `/v2` |
| `/v1/nfse/evento`, `/v1/nfse/evento/consultar` | Sefin `/v2` |
| `/v1/adn/dfe`, `/v1/adn/eventos` | ADN `https://adn.nfse.gov.br/v2/contribuintes` (confirmar caminho exato e equivalente em homologação) |
| `/v1/municipios/convenio` | segue igual (parâmetros municipais comuns aos dois) |

Regras para o transmissor:
- sem o campo, comportamento atual (1.01), para que a notem e o transmissor possam ser publicados em qualquer ordem;
- valor desconhecido → erro 400, nunca escolha silenciosa;
- a assinatura não muda; o XML chega pronto com a versão certa;
- resposta devolve `versao_leiaute` usada, para a notem conferir e registrar;
- nova versão do serviço visível na rota de saúde (hoje versão 5), para a notem só ativar a 1.02 depois de ver a versão nova.

## Testes
- Esquemas 1.02: cópias idênticas ao ZIP oficial; DPS 1.02 válida passa; 1.01 recusada pelo esquema 1.02 e 1.02 recusada pelo esquema 1.01.
- Nota real de 14/12 anonimizada (você me envia o XML; mascaro CNPJ/CPF/nomes, mantendo a estrutura): leitura ADN, notas recebidas e DANFSe.
- Cancelamento 1.02: montagem, validação XSD do evento e leitura do evento devolvido.
- Troca de data: antes/depois da data por ambiente; homologação muda e produção não.
- Ida e volta: emitir em 1.01 → trocar para 1.02 → emitir → voltar para 1.01 → emitir. Conferir numeração contínua sem repetição, cada nota consultada e cancelada pelo seu endereço de origem e leitura de todas as notas.
- ADN: a mesma nota nos dois endereços gera uma linha só; cursores independentes.
- Testes que gravam dados rodam em banco isolado, nunca na JR.

## Detalhes técnicos
- Novo campo na nota e no evento: versão do leiaute usada no envio (migração com revogação/concessão de permissões, como de praxe). As notas existentes ficam marcadas como 1.01.
- `chooseDpsLayout` passa a considerar o novo início por ambiente; `callTransmissor` recebe a versão e repassa `versao_leiaute`.
- Ativação da 1.02 bloqueada enquanto a saúde do transmissor não mostrar a versão nova.

## Fora do escopo
- Release 4 (Simples IBS/CBS): continua desligada, sem esquema oficial.
- Nenhuma alteração em `transmissor/` e nenhuma publicação sem sua aprovação.

## Pendências para você
- XML real da nota de 14/12.
- Confirmar no governo/transmissor os endereços `/v2` de homologação e do ADN.
