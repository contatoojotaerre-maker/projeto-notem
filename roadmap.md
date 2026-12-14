## E1235 / NT 009 releases — pedido de 01/12 00:13 UTC
- [x] Data de produção nt009r1 alterada 01/12→07/12 00:00 Brasília (auditada, 00:11:43 UTC)
- [x] Medir viabilidade da validação XSD no Worker: viável no workerd com libxml2-wasm 0.7.2 adaptado; build de publicação não verificado
- [x] Perfis nt009r2 (indDest na raiz) e nt009r4 (Simples); homologação já, produção 07/12
- [x] Leitura de chave tolerante ao release 3 (TS + SQL); recheck do portal até 07/12 para nova NT009/XSD
- [x] Conversão, trava XSD antes do envio e testes (1009 passando); build de publicação validado no runtime local dos Workers
- [ ] Publicar — aguarda aprovação do dono
- [x] Trava: DPS inválida = não enviada (sem número quando possível); validador indisponível = envia e alerta na Saúde/e-mail com contagem; testes das duas situações
- [ ] Após publicar: avisar para refazer emissão de teste da JR (novo id_externo e chave)

## Prioridade: plano B municipal — aprovado 30/11 18:01 UTC
- [x] Homologação: apenas 404 com corpo vazio vira aviso sem bloquear prontidão; produção e demais pendências preservadas
- [x] Plano B: 967 testes, documentação/prévia OK; publicado 30/11 18:05:16 UTC, orientação confirmada ao vivo
- [x] C3 preparada: SQL auditado exclusivo, ensaio de auditoria/idempotência com rollback, 2749 verificações; 976 testes e relatório
- [x] C3 ativada 30/11 19:43:22 UTC; quatro linhas e auditoria conferidas
- [x] Diagnóstico Sefin arquivado como especificação; não executar no transmissor
- [x] Etapa A publicada: plataforma confirma 30/11/2026 14:46:55 UTC; documentação pública contém PIS/COFINS

## Pedido de 30/11 23:24 UTC — publicação do texto e orientação de segurança
- [x] Parágrafo publicado e confirmado integralmente no domínio docs: HTTP 200, 30/11 23:25:37 UTC; 37 testes passaram
- [x] C1 guardada como proposta futura; não implementar até confirmação dos certificados das filiais
- [x] C2 segue suspensa até o primeiro teste real do VistoCash e nova instrução
- [x] Explicada ativação manual em Authentication → Sign In / Providers → Email, Pro+; usuários atuais mantêm acesso; nada aplicado

## Pedido de 30/11 23:18 UTC — somente investigação/documentos
- [x] C1: relatório entregue com base normativa e bloqueios coordenados; aceitação real não verificada, nenhuma flexibilização aplicada
- [x] Parágrafo de homologação preparado para aprovação, sem alterar o guia publicado
- [x] Segurança concluída 30/11 23:27:43 UTC: 2 alertas novos, 0 críticos, 6 informativos conhecidos; relatório com ressalvas de convites e nomes, nenhuma correção aplicada
- [ ] Segurança: investigação dirigida dos dois alertas — aguarda solicitação/aprovação do proprietário; não corrigir automaticamente

## Integração VistoCash — aprovada 26/11; C2 suspensa em 30/11
- [x] Investigação somente leitura: 404 municipal JR São João do Sul (26/11 01:48:07 UTC), endpoint oficial correto, corpo vazio, causa não comprovada; status/ID interno informados e orientação futura guardada, sem consulta externa
- [x] Plano aprovado com ajustes; uma etapa por vez, relatório e aprovação antes de cada publicação
- [x] A: PIS/COFINS opcional 99/0 por empresa, retrato fiscal, documentação/regimes; destacar reenvio em todo PUT
- [x] A: VistoCash permanece sem PIS/COFINS (1 configuração fiscal, 0 pares preenchidos); 945 testes, XSD e OpenAPI OK; relatório, sem publicar
- [x] A: teste transacional corrigido passou em 30/11; publicada 14:46:55 UTC, documentação pública confirmada. Fluxo autenticado real não verificado
- [x] C3: VistoCash PDF 60/min, geral chave/org 600/min, rajada 100/10s, concorrência PDF 2 preparados/testados; ativação aguarda aprovação
- [x] B: 503 TRANSMISSAO_INDISPONIVEL no certificado, mensagens sem nome da plataforma, timeouts só certificado/convênio, 404 produção; 987 testes
- [x] B publicada 30/11 19:50:04 UTC; docs públicas confirmadas
- [x] B: documento separado completo para o dono aplicar no transmissor (arquivos, mudanças, testes); não alterar transmissor/
- [ ] C2 suspensa por decisão do dono: VistoCash já compartilha PDFs por 30 dias; aguardar primeiro teste real e nova instrução
- [x] C1: investigação e proposta entregues em 30/11; nenhuma flexibilização aplicada

## Novo visual do painel (neon/vidro) — aprovado 17/11
- [x] Cores e efeitos presos ao painel (docs intacta, com teste)
- [x] Menu lateral, topo, títulos, abas, botões, campos, diálogos, tabelas, selos
- [x] Início: cartões com ícones, rosca sem sobreposição, barras por hora (uma chamada, 24 consultas em paralelo, cache 60 s), "Situação agora"
- [x] Telas de entrada
- [x] Testes de contraste, rosca, horas e documentação intacta
- [x] Prints com dados fictícios (página temporária) — apagada; os 3 endereços dela dão 404
- [x] Relatório
- [x] Publicado e conferido (17/11 20:48 Brasília)
- [ ] (futuro) Histórico de "Empresas por status" — etapa própria, nada agora

# Roadmap — Correções e reorganização do painel

## Parte 1 (publicada)
- [x] 1 Telas de erro pt-BR dentro do painel (não encontrada / sem acesso / falha)
- [x] 2 Login volta ao destino (safeInternalPath ao gravar E ao ler; apagar após uso)
- [x] 3 Botão de menu 768–900 px
- [x] 4 Detalhe da nota e Tomadores legíveis
- [x] 5 Datas em Brasília em todas as telas
- [x] 6 Códigos fixos ?aba= (empresa e integração) + conversão dos nomes antigos
- [x] 7 Filtros no endereço (Notas, Empresas, Requisições)
- [x] 8 Atalhos do Início (erros 24h + ambiente; webhooks do ambiente)
- [x] 9 Restos (busca do topo, "autorizadas", coluna Empresas)
- [x] 10 Sem códigos internos (nomes, origem, município, CNPJ, regime)
- [x] 11 PDF em um clique; PDF+XML juntos
- [x] 12 Pequenos ajustes
- [x] Testes da Parte 1 + relatório

## Parte 2 (aprovada)
- [x] Menu de 6 itens, marca → Início, /dashboard direto com uma organização, Administração sem telas "em breve"
- [x] Notas › Recebidas (lista, filtros, CSV/ZIP, prova de posse) e detalhe próprio /notas/recebidas/{id} (id inválido → não encontrada, com teste)
- [x] Empresa: caminho clicável, CNPJ, Resumo com o que falta, aviso de cadastro compartilhado, aba antiga Recebidas → Recebidas filtrada
- [x] Integração: abas novas, só o ambiente do topo, confirmações com o ambiente, Chamadas
- [x] Organização (Dados/Equipe), troca de organização → Início se a seção não é permitida
- [x] Minha conta: nome 2–80, troca de senha (senha atual conferida, mínimo 8, encerra outras sessões e mantém a atual), Definir senha para Google
- [x] Regra única de ambiente, glossário, 50 por página, títulos, redirecionamentos, docs
- [x] Testes, matriz de isolamento, OpenAPI, relatório

## Ajuste de senha antes de publicar a Parte 2
- [x] Regra única (10+, maiúscula, minúscula, número, especial) nas três telas, lista ao vivo, botão só com tudo cumprido
- [x] Recusas do serviço de login em português (fraca, vazamento etc.)
- [x] Testes
- [x] Publicar e confirmar (16/11 21:38 Brasília)
- [ ] (etapa própria) 14 avisos antigos do banco

## Menu lateral recolhível
- [x] Grupos Notas e Organização recolhíveis (seta, abre sozinho, lembrado, flutuante no recolhido, celular, teclado)
- [x] Testes
- [x] Publicar (16/11 21:50 Brasília)

## Documentação pública (docs.notemfiscal.com.br) — aprovada 17/11
- [x] Domínio: docs ↔ app por endereço; painel no docs → app.; /api e funções internas no docs → não encontrada; app./docs → docs; raiz/www/.lovable.app → 301 app.; prévia em /docs
- [x] app.: só noindex (X-Robots-Tag + robots.txt bloqueando); docs: robots.txt, sitemap.xml, cabeçalhos próprios; painel/API com cabeçalhos iguais
- [x] docs sem sessão do painel nem chamada ao banco
- [x] docs/api reorganizado em um arquivo por página (mover, não duplicar) + tabela trecho antigo → novo
- [x] Páginas novas (primeiros passos, guias, webhooks, referência)
- [x] openapi.yaml: tags 11 grupos, descrições, exemplos fictícios nas 40 operações, validados pelo esquema
- [x] Termos internos nas mensagens corrigidos na fonte (E0714, E0855, varredura), historico.md, snapshot, teste
- [x] Site: layout, busca local, abas cURL/JS, copiar, avisos, tema do aparelho + troca guardada, anterior/próxima, não encontrada, llms.txt
- [x] Link "?" do painel → DOCS_URL
- [x] Testes: interno ausente, termos proibidos, 40 operações, links, limites, domínios, dados reais ausentes, sem perda/duplicação
- [x] Prints claro/escuro, computador/celular; relatório
- [ ] (após aprovação) publicar; você conecta o domínio e desmarca o principal; eu provo redirecionamentos (.lovable.app)

## Revisão de texto da documentação (17/11, antes de publicar)
- [x] 40 operações: subtítulo de uma linha + descrição em frases completas, sem códigos soltos, E0xxx com significado
- [x] Guias: emissão, cancelamento, substituição, ciclo de vida, configuração fiscal, idempotência — sem jargão interno
- [x] Busca: resumo só texto (sem código/JSON/Markdown)
- [x] Blocos de código: linhas longas quebram (sem corte) nas duas colunas e no celular
- [x] Relatório antes/depois (5 operações + trecho de Emissão); não publicar

## Saúde do sistema + avisos por e-mail (pedido 17/11)
- [x] Plano aprovado (17/11, com ajustes)
- [x] Publicar antes só o visual novo e confirmar no ar (17/11 20:48 Brasília)
- [x] Gravação das chamadas ao governo depois da resposta, falha descartada com registro interno; teste de falha durante emissão
- [x] GET /api/public/saude/ping (200 ok < 15 min / 503 verificacao_atrasada; sem detalhes, sem log de API, no-store, noindex) + passo a passo do Monitoring (200, 5 min, 2 falhas)
- [x] Avisos começam desligados
- [x] Tela Administração › Saúde do sistema (8 blocos, topo, Verificar agora)
- [x] Registro das chamadas reais ao governo; tabelas só do servidor com limpeza de 30 dias
- [x] Rota OIDC separada a cada 5 min + comando do Cloud Scheduler
- [x] Avisos por e-mail (Resend, destinatários, teste, estados, lembrete 6 h, Resolvido)
- [x] Vigia externo (passo a passo) e conferência da tabela notem_rls_probe_
- [x] Testes, matriz de isolamento, prints, relatório; não publicar
- [ ] Chave do Resend (RESEND_API_KEY) — aguardando o dono cadastrar
- [ ] Criar tarefa do Scheduler e uptime check — o dono cria no Google Cloud após publicar
- [x] Publicado (17/11 21:13 Brasília)
# Roadmap
- [ ] E0640: implementado e testado; aguarda aprovação para publicar

## Versão 1.02 do leiaute — pedido de 14/12 19:01 UTC
- [x] XSD 1.02 oficial em docs/referencias e no código; perfil nt009v102; DPS e cancelamento 1.02
- [x] Datas por ambiente (homologação, produção, ADN /v2) com trava "transmissor v6"; volta para 1.01 sem perder notas
- [x] ADN com cursor por versão, sem duplicar notas; especificação do transmissor em docs/interno/leiaute-v102-transmissor.md
- [x] Testes: XSD 1.02, nota real anonimizada, cancelamento 1.02, troca de data, ida e volta
- [ ] Publicar — aguarda aprovação do dono
- [ ] Ligar 1.02 em homologação — aguarda transmissor v6 na Saúde
- [ ] Ligar 1.02 em produção — aguarda ok do dono (antes de 01/01/2027)
