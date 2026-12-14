# Versão 1.02 do leiaute — relatório (14/12/2026)

Situação: implementado na notem, **não publicado** e **desligado**. Nenhum arquivo de `transmissor/` foi alterado.

## Fontes oficiais
- Documentação Atual (Produção), atualizada em 10/12/2026: dois endpoints de produção em paralelo, 1.01 (NT004+NT007) e 1.02 (NT009). Não traz data para desligar a 1.01.
- Esquemas: `esquemas-xsd-v1.02-20261208.zip` (SHA-256 `1674752917cda3f7d7ba318c4550e2dd9a1c5af93009680f24f42616db4529e3`), guardado em `docs/referencias/esquemas/` e copiado sem alteração para `src/lib/xsd/schemas/nt009v102/`.

## O que muda
- Perfil novo `nt009v102`: mesma estrutura de DPS do release 2, com `versao="1.02"`. `emitRepres`, a nova ordem de `gDesconto` e o limite de 10 ajustes de imóveis ficam em grupos que a notem não envia; a validação XSD 1.02 cobre esses grupos.
- O cancelamento (`pedRegEvento`) usa a versão da nota.
- Configuração auditada (somente o administrador da plataforma), todas vazias = desligadas: `v102_sandbox_starts_at`, `v102_production_starts_at`, `adn_v102_production_from`. Para ligar, é preciso que o transmissor v6 esteja no ar. Para desligar (voltar para 1.01), não há essa exigência.
- ADN: um cursor de NSU e uma linha de NSU por versão (`api_version`). Documentos e eventos continuam únicos por chave, então a mesma nota vista nos dois endereços fica uma linha só. O pedido de sincronização de produção também abre a leitura 1.02 quando `adn_v102_production_from` já passou. O painel mostra o andamento do cursor 1.01. Erros do cursor 1.02 aparecem nos alertas do Início.
- Ida e volta: as notas existentes não mudam, e a numeração não depende da versão. Cada nota é consultada e cancelada na versão em que foi emitida.

## Testes (src/test/layout-v102.test.ts)
- pacote oficial e cópias idênticas;
- DPS 1.02 válida, e 1.01 e 1.02 cruzadas inválidas;
- nota real anonimizada de 14/12 (leitura ADN/recebidas, sinal de leiaute, DANFSe);
- cancelamento 1.02 válido no XSD e lido;
- troca de data por ambiente;
- ida e volta;
- trava do transmissor v6.

## Não verificado
- Envio real ao governo em 1.02 (depende do transmissor v6).
- Caminho e numeração de NSU do ADN /v2.
- Testes de banco do ADN em duas versões: pela regra do dono, só em banco isolado; não rodados.
