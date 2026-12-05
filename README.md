# Nanolux · SOMMAR — orçamentos, histórico e comissões

Site para montar propostas comerciais Nanolux em PDF (formato apresentação 16:9), guardar o histórico de orçamentos, faturar projetos e acompanhar comissões. Os dados ficam numa **planilha Google** através de um pequeno servidor em **Google Apps Script**.

## Páginas

- **HUB SOMMAR** (primeira tela depois do login, com a identidade do site sommar.eco.br): blocos para a Plataforma de orçamentos, Marketing e materiais, Atividades e solicitações, Treinamento comercial, Treinamento técnico e Fornecedores validados (em breve). Clicar no nome (no HUB ou no rodapé do menu) abre **Trocar minha senha**.
- **Menu lateral por setor**: o botão **Início · HUB SOMMAR** no topo e os setores Comercial, Faturamento e comissões, Tabelas e treinamento, Marketing, Demandas e gestão, Diretoria e Links. Cada setor recolhe e abre (e o navegador lembra); o setor da página aberta sempre fica aberto. Há os botões “Abrir todos” e “Recolher todos”.
- **Marketing e materiais**: a biblioteca (Diretoria → Materiais) organizada em **seções com subdivisões**: Apresentações e cases, Materiais técnicos (Residencial, Concessionária, Prédio, Comercial), Modelos de venda, **Vídeos**, **Para postar** (feed, stories, legendas) e **Documentos do faturamento** (garantia, cuidados, contrato). Aceita PDF, imagens, vídeos, áudio, documentos e ZIP (até ~25 MB) e **links** (YouTube, Google Drive) para vídeos grandes. Filtro por seção; vendedores e representantes clicam para baixar (ou abrir o link). Subdivisões vazias aparecem como “em breve”.
- **Notas fiscais**: no Histórico, a aba **Faturados** mostra os projetos faturados e a nota de cada um. O vendedor clica em **Solicitar NF** (prazo: até o último dia do mês do faturamento). Quem emite (Diretoria ou quem tiver o acesso “Emitir notas fiscais”) vê a fila na página **Notas fiscais**, com os dados do cliente, o botão para o emissor de NFS-e (gov.br) e o campo para anexar o PDF e o número da nota; depois, o vendedor baixa o PDF. O gestor vê avisos enquanto houver notas pendentes; o vendedor recebe aviso a partir da véspera do prazo, com o botão **Cobrar gestor no WhatsApp** (link do grupo em Diretoria → Links). Os PDFs ficam na pasta “Nanolux · Notas fiscais” do Google Drive.
- **Clientes**: cadastro com telefone, e-mail, CPF/CNPJ, contato e endereço; quantos orçamentos cada cliente recebeu, quais foram faturados, valor e área. Ao salvar um orçamento, o cliente é ligado (ou cadastrado) sozinho pelo nome + telefone. A Diretoria pode importar os clientes que só existem no histórico.

- **Início**: resumo (total de orçamentos, últimos 30 dias, este mês, última semana, % de conversão, tempo médio de conversão), alertas de orçamentos perto de vencer, comissão a receber no próximo mês e atalhos.
- **Proposta comercial**: tipo de orçamento, cliente, telefone (no PDF aparece "Nome | telefone"), projeto, local, categoria do projeto, link do Asana, itens, desconto e o PDF.
  - **Cliente**: ao digitar, aparecem os clientes já cadastrados (nome ou telefone); se não existir, a última opção é “Cliente novo (adicionar)” — o Enter já cadastra na plataforma de clientes.
  - **Sair sem salvar?**: ao sair da proposta com alterações não salvas (outra página, HUB ou Sair), o sistema pergunta: Continuar editando, Salvar e sair ou Apenas sair.
  - **Orçamento com mais de 60 dias**: ao criar uma nova versão, é gerado um novo código (V01), porque passa a ser um novo fluxo; o antigo continua no histórico.
  - **Tipo de orçamento** (cartões no topo do formulário): *Projeto para cliente final* (preço por m²), *Kit / produto para aplicador certificado* (venda do Nanolux físico) e *Estoque aprovisionado*. Cada tipo tem os seus produtos, textos padrão, rótulos no PDF e regras de comissão. Cada pessoa só vê os tipos liberados para ela.
  - **Calculadora de m² e comissão**: simulação das formas de pagamento, taxas, custos fixos, comissão e o mínimo sem autorização. Se ficar abaixo, aparece o aviso de que precisa de autorização.
    - Cliente final: m² efetivo = (valor total − custos fixos como o VT01 − desconto − taxas da forma de pagamento) ÷ área total. O mínimo é a Ref. m² do produto ou, no perfil com tabela de faixas (representantes), o valor da faixa de área × categoria do projeto.
    - Kit: o que a SOMMAR recebe (valor final − taxas) precisa ficar acima da soma dos preços mínimos dos produtos. Se tiver Nanolux sem o **kit inicial de aplicação**, aparece o aviso de que ele é obrigatório na primeira compra.
    - **Estoque aprovisionado**: projeto por m² dividido em duas partes, **produto Nanolux (pago antecipadamente, regras de importação)** e **aplicação e taxas**. O PDF leva a etiqueta grande ESTOQUE APROVISIONADO, separa os itens nas duas partes com subtotal e mostra o produto antecipado no resumo. O produto não é custo fixo; o m² efetivo é o total (produto + aplicação) ÷ área, e o mínimo e o m² base ficam X% menores (Tabelas → Tipos). O botão “calcular pela área” chega aos litros pelo rendimento.
    - **Deslocamento**: no perfil com a regra ligada (representantes), projetos abaixo de 120 m² consideram R$ 600 de deslocamento; o que não for cobrado no item “Deslocamento da equipe” sai do m² efetivo e da base da comissão.
    - **Comissão do representante** (modelo “mínimo + excedente”): 8% sobre o valor mínimo (m² mínimo efetivo × área) + a % da zona sobre o que passar do mínimo: Ruim (até +10%) 20%, Ok · não ideal (+10% a +20%) 30%, Ótima · ideal (acima de +20%) 40%. Abaixo do mínimo (subsídio), 8% sobre o valor efetivo. A calculadora mostra a zona e quanto falta para a próxima.
    - **Condições prontas**: À vista 60/40, PIX à vista, Cartão (pago no ato da marcação) e Produto antecipado + aplicação 60/40 preenchem o texto do PDF e a simulação de uma vez.
    - Comissão: vale a regra do perfil (ou da pessoa) que combina com o tipo e com o desconto concedido; a % incide sobre a base líquida (valor total − custos fixos − desconto − taxas) ou sobre o valor final, conforme a regra. A calculadora mostra a regra aplicada.
    - A simulação começa com a forma escrita em "Pagamento (resumo)" do PDF (ex.: "Cartão em até 3 vezes" → Cartão 3x). Se o PDF fala em cartão e a simulação não tem cartão, aparece um aviso com o botão para corrigir.
  - Duas barras simulam ao vivo, sem mexer no orçamento até você aplicar: uma para o **valor do m²**, outra para o **desconto**. Os botões aplicam o valor escolhido, o **m² mínimo** ou o **desconto máximo** sem autorização.
  - Ao digitar um cliente que já existe (mesmo nome ou telefone), o site pergunta se é um **projeto novo** ou a **atualização** do orçamento antigo. O topo mostra um resumo dos orçamentos anteriores desse cliente.
  - **Salvar** guarda o orçamento como *Rascunho* (amarelo). Baixar o PDF também salva no histórico e muda para *PDF baixado* (verde). Os salvamentos entram numa fila, então clicar em Salvar e Baixar PDF ao mesmo tempo não cria orçamento repetido.
  - **PDF completo**: escolha a capa e marque os materiais cadastrados pela Diretoria. **Baixar PDF completo** junta capa → materiais → orçamento num arquivo só; **Baixar só o orçamento** gera apenas as páginas do orçamento.
  - A **Versão** digitada em "Mais opções" é a que aparece no histórico, na barra de status e no faturamento.
  - Num orçamento já salvo, trocar a **versão** ou o **número** e salvar cria um registro novo (uma nova versão do mesmo cliente). O registro anterior continua no histórico do jeito que estava.
  - **Nova versão** (na barra da proposta) cria a próxima versão a partir do que está na tela, inclusive o que você já editou, sem gravar nada por cima da versão aberta.
  - **Duplicar** cria um orçamento novo, com outro número e V01, a partir do aberto. Funciona também com orçamentos faturados.
- **Histórico de orçamentos**: resumo no topo, busca por nome, telefone, cidade ou número e filtros de data, status, validade e vendedor. As versões do mesmo cliente ficam no mesmo bloco de cor.
  - A coluna do cliente fica fixa. O nome abre o cliente no Asana, e a tag **Asana ON/OFF** mostra se o link está vinculado (clique para vincular ou trocar).
  - As tags de validade são *Válido* (azul) e *Vencido*. Criar uma versão nova não invalida as anteriores: todas continuam valendo até a própria validade.
  - A tabela mostra o desconto (nome e valor), o valor do m², o m² efetivo, o valor total, a simulação e o link do Asana.
  - **Nova versão** cria a próxima versão (V02, V03…) a partir da linha escolhida; as outras continuam valendo. **Duplicar** cria um orçamento novo a partir da linha. Quando uma versão é faturada, as outras do mesmo cliente não podem mais ser faturadas.
  - **Excluir orçamento** (✕ na linha ou na barra da proposta): tira o orçamento do histórico. O motivo é obrigatório, escolhido entre as opções da Diretoria ou "Outro". Orçamentos faturados só podem ser excluídos depois de excluir o faturamento.
  - A tag **possível duplicado** marca registros com o mesmo número e versão; o filtro de situação tem a opção "Possíveis duplicados".
  - **Dados do documento** (ao faturar, ou depois em Ver faturamento → Editar dados do documento): nome, telefone (obrigatório), CPF/CNPJ e e-mail (opcionais), endereço completo da aplicação (obrigatório), projeto e contato. Vêm do cadastro do cliente e podem ser editados; a opção “Completar o cadastro do cliente” preenche o que estiver em branco lá. **Dividir entre 2 pessoas**: cada pagamento ganha o campo “Pago por” e cada pessoa recebe o seu documento (FAT-…-A e FAT-…-B) com a parte dela; na página Notas fiscais aparece uma nota para cada.
  - **PDF de faturamento** (na janela do faturamento ou no botão PDF da aba Faturados): A4 no formato de uma nota — canhoto de recebimento, emitente (logo e dados da SOMMAR), tomador (dados do documento; campos vazios saem como “-”; vendas da Diretoria saem como “Aprovação Direção SOMMAR”), discriminação dos itens (no estoque aprovisionado, produto antecipado e aplicação separados), totais, condições de pagamento e informações complementares (orçamento, ajustes, observações, situação da nota fiscal). Os PDFs da seção “Documentos do faturamento” já vêm marcados como anexos; dá para marcar outros da biblioteca e anexar PDFs do computador. Os anexos saem em A4. O documento avisa que não substitui a NFS-e.
  - **Faturar** pede as formas de pagamento (obrigatórias, cada uma com valor e data), recalcula a comissão, comemora a venda com uma animação diferente a cada vez e gera o texto para copiar no Grupo de Pagamentos do WhatsApp.
  - **Ajustes no faturamento:** área a mais e desconto a mais, com observação interna obrigatória. O orçamento é atualizado junto, inclusive as formas de pagamento reais.
  - **Alterar faturamento** exige um motivo e guarda o histórico (antes e depois). O orçamento também é atualizado.
  - **Excluir faturamento** exige um motivo. O orçamento volta para PDF baixado ou Rascunho e pode ser faturado de novo; a exclusão fica registrada na planilha.
- **Simulações taxa**: quanto cada forma de pagamento custa e aprovação pelo gestor.
  - O valor pode ser digitado ou puxado de um **orçamento do cliente** (cliente, área total, valor, desconto e cômodos).
  - Tabela com todas as formas (PIX, Cartão 1x a 12x, Boleto, Transferência, Dinheiro): taxa, parcela do cliente, total, quanto a SOMMAR recebe e **quanto perde**. As taxas vêm da tabela vigente do Painel da Diretoria.
  - Chave **SOMMAR absorve / Repassar ao cliente**: na segunda, o preço sobe para a SOMMAR receber o valor cheio.
  - **Simulações A e B** lado a lado, cada uma dividida em partes (por % ou R$) com uma forma de pagamento por parte, e a diferença de perda entre elas.
  - Cabeçalho com os dados do cliente, **Baixar PDF** e **Imprimir** para mandar ao gestor.
  - **Enviar para aprovação**: o vendedor escolhe o gestor (usuários da Diretoria). O gestor vê a demanda com o orçamento original ao lado, ajusta as formas de pagamento, coloca desconto e aprova ou recusa com um comentário. O menu mostra um aviso para o gestor (pendentes) e para o vendedor (respondidas e ainda não vistas).
- **Tabelas e comissões**: a Diretoria edita; vendedores e representantes veem só o que vale para eles.
  - Tipos de orçamento (nome, descrição, rótulo do prazo e textos padrão de kit e estoque).
  - Tabela de preços por tipo: preço padrão, Ref. m² (cliente final) e preço mínimo por unidade (kit e estoque).
  - **Abas**: uma aba por perfil (Vendedor(a) SOMMAR, Representante comercial) e a aba **Geral** (tipos, tabela de preços geral, taxas e custos fixos). Na aba do perfil: **Preços deste perfil** (preço inicial com que o item entra no orçamento — ex.: vendedor começa o m² em 440 —, mínimo próprio e **o que a pessoa lê** no lugar do valor, como “Valor em definição pela Diretoria” no pacote de 20 L e na capacitação), com o resumo “o orçamento começa com”. Em branco = vale a aba Geral.
  - Por perfil: **m² base e, ao lado, m² mínimo efetivo autorizado por faixa de área** e categoria de projeto, e o **modelo de comissão**: regras por tipo e desconto ou **% sobre o mínimo + % sobre o excedente por zona** (com o deslocamento de projetos pequenos e o **bônus do trimestre** por m² faturados × zona média). Há um simulador e a prévia “O que a pessoa lê”.
  - Produtos com **função** no cálculo: produto antecipado (estoque), deslocamento, repasse sem comissão, kit inicial obrigatório e Nanolux que exige o kit; rendimento em m² por unidade.
  - Vendedores e representantes leem, na mesma página, as explicações com os números da tabela deles: como a comissão é calculada (base justa, zonas e exemplo), deslocamento, projetos abaixo do mínimo, parcerias (a divisão sai da comissão de quem vendeu), bônus do trimestre, estoque aprovisionado, venda para aplicador certificado (treinamento online + presencial, pacote de 20 L, capacitação de R$ 28.000 com 2 L, kit inicial obrigatório) e condições de pagamento.
  - **% que a pessoa vê**: a mesma do cálculo ou convertida para outra base (ex.: 4% do valor final aparece como ~5% da base líquida). O valor em R$ é sempre o real; a Diretoria sempre vê a % do cálculo.
  - Taxas das formas de pagamento e % padrão de comissão por vigência, cartão parcelado, custo fixo e validade padrão.
  - Os valores de kit, estoque, faixas e regras dos representantes começam como **exemplo** (aviso amarelo) até a Diretoria salvar a página.
- **Como montar seu orçamento**: passo a passo para vendedores e representantes.
- **Comissões**: o vendedor vê só os dele; a Diretoria vê todos e um resumo por vendedor.
  - **Bônus do trimestre** (perfis com bônus): m² faturados no trimestre, zona média, valor da faixa atual e quanto falta para a próxima; projetos com subsídio ficam fora da soma. A Diretoria vê uma linha por pessoa.
  - Gráfico das comissões por mês de faturamento.
  - Formas de pagamento mais usadas.
  - Média do m² real, área média e tempo médio do orçamento ao 1º pagamento.
  - Previsão de recebimento: a comissão é calculada pelas datas inseridas em cada pagamento e paga no mês seguinte ao recebimento, proporcional ao que foi recebido em cada mês.
- **Painel da Diretoria** (blocos recolhíveis; cada um lembra se ficou aberto):
  - **Usuários e acessos**: nome, tipo de acesso (Vendedor(a), Representante comercial ou Diretoria), login, senha, CPF (conferido), e-mail, perfil comercial, páginas que pode acessar, tipos de orçamento liberados e comissão pelas regras do perfil ou **regras próprias** da pessoa.
  - **Textos padrão da proposta** (apresentação, observações, pagamento, prazo, execução, turnos, informações da pág. 2) e os exemplos dos campos vazios.
  - **Motivos de exclusão de orçamento** (um por linha).
  - Links do Asana e do WhatsApp.
  - **Dados da empresa** (razão social, CNPJ, telefone, e-mail, site e endereço) que aparecem como emitente no PDF de faturamento.
  - **Condições de pagamento prontas** (nome do botão, resumo e detalhe no PDF, tipos em que aparecem).
  - **Materiais (biblioteca)**: seções e subdivisões (nome, “sugerido para” uma categoria de projeto e o botão Enviar em cada uma), envio de arquivos de vários tipos, links e capas (até ~25 MB cada), com descrição opcional. Só os PDFs entram no PDF completo da proposta e no PDF de faturamento. No PDF completo, todas as páginas saem no tamanho do orçamento (páginas A4, retrato ou giradas são reduzidas e centralizadas, sem cortar). Os arquivos ficam na pasta "Nanolux · Materiais em PDF" do Google Drive. Dá para renomear, mudar a ordem, desativar, ver e remover.
  - **CRM: fases, status e passos**: status do lead e passos (checklist) de cada fase, horário comercial, dias de trabalho, tipos de atividade, dias para "parado" e se os passos aparecem na ficha e na extensão. Só a Diretoria edita (fica na linha `crm` da aba Config).
  - **Melhorias e dúvidas (botão 💡)**: o que a equipe enviou pelo 💡 do site e da extensão, com a página onde a pessoa estava e a situação (Nova, Vista, Feita).
  - **Solicitações Sistema SOMMAR**: correções e ideias enviadas pelo menu lateral (para todos os usuários), com prioridade. Ao concluir, dá para escrever uma resposta para quem pediu; a pessoa vê a resposta em "Minhas solicitações" e recebe um alerta.
- **Atividades e BSC** (bloco "Atividades e solicitações" no HUB):
  - Qualquer pessoa pede uma atividade a um gestor (vendedores e representantes pedem à Diretoria): título, descrição, link, anexo, prazo, prioridade e perspectiva do **Balanced Scorecard** (Financeiro, Vendas, Atração, Entrega, Liderança).
  - Quem recebe inicia, devolve (com motivo) ou conclui. Entregas podem ser texto, link ou arquivo, visíveis para quem pediu ou só internas. Anexos ficam na pasta "Nanolux · Anexos de atividades" do Google Drive.
  - Comentários com **@menções**: a pessoa mencionada recebe um alerta e vê a atividade na aba "Onde fui mencionado".
  - Abas Para mim, Que pedi, Onde fui mencionado e (Diretoria) Todas da equipe; placas por perspectiva BSC com abertas e concluídas no mês; filtros em aberto, atrasadas, concluídas.
- **Barra de alertas** (fixa no topo, depois do login): contadores **Gestão** (roxo: atividades, menções, solicitações) e **Comercial** (laranja: notas fiscais, simulações, prazos) e um sino com som quando chega algo novo. Confere novidades a cada 90 s enquanto a página está aberta. O som só toca depois do primeiro clique na página (regra dos navegadores).

- **CRM SOMMAR** (bloco no HUB e menu Comercial): funil por fase (as fases do CRM da equipe no Asana, mais Lead Futuro e Parcerias) com o **status do lead** de cada fase.
  - Quadro: placas de no funil, em negociação, **atrasados** (próxima atividade vencida, em vermelho), **parados** (sem nada agendado e sem contato há 7+ dias) e conversa pouco personalizada; clicar numa placa filtra. Cada cartão mostra estrelas de prioridade (clique para mudar), último contato, próxima atividade e um botão para abrir a conversa no WhatsApp.
  - Ficha do cliente em abas: **Resumo** (fase, status, comentário com @ para marcar alguém, pedidos de orçamento, aprovação e nota fiscal que viram atividade no BSC, orçamentos), **Conversa** (as mensagens trocadas no WhatsApp, salvas pela extensão, com busca), **Atividades** (próxima atividade com tipo e data rápida, registrar ligação), **Linha do tempo** (qualquer item vira atividade no BSC), **Anexos** (PDFs e fotos, ver e baixar dentro do HUB; ficam na pasta "SOMMAR · Anexos do CRM" do Drive), **Métricas** (touches, mensagens, personalização, ligações, tempo médio entre atividades, dias no funil, qualidade do atendimento) e **Análise da gestão** (diagnóstico automático e nota de 1 a 5 da Diretoria).
  - Quem é marcado com @ recebe alerta na barra e passa a ver o cliente no CRM. Cada vendedor vê os próprios clientes; a Diretoria vê todos. Links diretos: `#/crm?cliente=ID`, `#/crm?ver=atrasados`.
  - **Filtros** (Mais filtros): data de entrada, última atualização, valor mínimo e máximo, origem e leads sem resposta. **Calendário**: mês com as atividades de cada dia e, ao lado, a lista do dia em ordem (para sequência de ligações), com WhatsApp, ligar, ✓ feita e "→ Hoje"; hoje inclui as atrasadas. No quadro, atividade atrasada tem "→ Jogar para hoje".
  - **Tempo até a primeira resposta** dos leads (do cadastro até a primeira mensagem enviada ou ligação), no total e em horário comercial: aparece na placa ("Sem resposta há…"), na ficha e em Metas.
- **Botão 💡** no canto de baixo à direita de todas as páginas: manda melhoria ou dúvida já com a página onde a pessoa está.
- **Metas e indicadores** (só Diretoria e quem tiver o módulo "Metas e indicadores da equipe" liberado no cadastro): atividades, ligações, clientes falados, mensagens, % de mensagens automáticas e faturamento de cada pessoa contra a meta (hoje, semana, mês). Metas padrão vêm do painel SOMMAR Inteligência Comercial (40 atividades e 15 ligações por dia, 10 análises por semana, R$ 50.000 por mês) e a Diretoria ajusta, inclusive por pessoa.
- **Extensão do WhatsApp** (pasta [`extensao-whatsapp`](extensao-whatsapp)): painel ao lado do WhatsApp Web, com o mesmo login do HUB. Mostra o cliente da conversa aberta (última conversa, fase, status, valor e cômodos do orçamento), cadastra cliente novo com nome e telefone, muda fase e status, manda comentário para o CRM e abre ou cria orçamento no site. **Assinatura**: o nome de quem escreve vai no começo de cada mensagem; as 2 últimas usadas ficam numa barra acima da caixa de mensagem, com ✕ para tirar. Painel em qualquer lado da tela (direita, esquerda, cima ou baixo). Barra de cima com o dia da pessoa contra a meta (clientes falados, atividades, ligações, semana, faturamento do mês, % de mensagens automáticas em verde/amarelo/vermelho) e os clientes agendados para hoje. Quando a conversa não mostra o número, a extensão lê o telefone no perfil do contato. Ao cadastrar, escreve o link do CRM nas notas do contato (ou copia o link, se não achar o campo). Até 5 estrelas para a qualidade do lead, faixa do funil, próxima atividade com tipo e data, registrar ligação e marcar alguém com @. **Touch**: cada dia em que conversamos com o cliente é 1 touch e cada ligação registrada é mais 1 (aparece no painel, no quadro e na ficha do CRM). **Histórico** (💬): as mensagens da conversa aberta ficam salvas no CRM e abrem numa coluna ao lado da conversa do WhatsApp. **MÍDIAS**: mensagens rápidas, fotos, vídeos e PDFs da equipe (Diretoria) e de cada pessoa; Inserir põe o texto na caixa, Enviar anexa o arquivo na conversa (ficam na pasta "SOMMAR · Mídias do WhatsApp" do Drive). **Calculadora**: cômodos com largura × altura × peças, produto, m², desconto e pagamento, com o m² efetivo contra o mínimo; "Criar orçamento no sistema" abre a proposta já com o cliente, o telefone e os cômodos. **Cliente repetido**: ao cadastrar, avisa se o telefone ou um nome parecido já é de outro vendedor e avisa a Diretoria. Botão ↻ atualiza orçamentos, agenda e mídias. Conversa de contato salvo só com nome: acha o cliente pelo nome; se não achar, lê o perfil do contato ou deixa procurar o cliente e ligar a conversa a ele uma vez. Clicar na faixa do funil (ou mudar fase, status ou motivo) salva na hora e entra na linha do tempo. No histórico: ↻ Atualizar e Selecionar mensagens para anexar o trecho no CRM. Anexos do cliente: baixar e enviar fotos/PDFs. Orçamentos: Editar (calculadora com os cômodos do orçamento, salva como nova versão), Abrir e PDF. 💡 Sugestões de melhoria (aba Sugestoes). Diagnóstico em ⚙ Ajustes mostra o que a extensão lê da página. **💾 Salvar conversa** (no histórico): rola a conversa para trás, salva tudo o que está aberto e, depois, ↻ salva só o que veio depois da última vez (também salva sozinho a cada 20 s). **Agenda (📅)**: segundo painel, do outro lado da tela, com as atividades de hoje ou da semana, filtro por tipo e só atrasadas, e no topo se o planejado de hoje está pouco ou muito perto da meta de clientes por dia; cada item abre a conversa, conclui (✓) ou joga para hoje. Só a Diretoria exclui atividades e registros da linha do tempo. Avisa "conversa pouco personalizada" quando, nos últimos 14 dias, 60% ou mais das mensagens são respostas rápidas ou textos repetidos.

## Instalação (uma vez)

1. Crie uma planilha Google, por exemplo **Nanolux · Orçamentos**.
2. Na planilha, abra **Extensões → Apps Script**, apague o conteúdo e cole **todo** o arquivo [`backend/Codigo.js`](backend/Codigo.js). Salve.
3. Vá em **Implantar → Nova implantação**, escolha o tipo **App da Web** e configure:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**

   Autorize o acesso quando o Google pedir.
4. Copie a URL do App da Web (termina em `/exec`) e coloque em [`config.js`](config.js), no campo `apiUrl`.
5. Abra o site. No primeiro acesso você cria o usuário da **Diretoria**. Depois, cadastre os vendedores no Painel da Diretoria.

As abas `Usuarios`, `Orcamentos`, `Faturamentos`, `Config`, `Materiais`, `Correcoes`, `Simulacoes`, `Negocios`, `CrmEventos`, `Toques`, `Mensagens`, `Midias` e `Sugestoes` são criadas sozinhas na planilha. A coluna `json` guarda os dados completos: não edite à mão.
Ao alterar `backend/Codigo.js` depois, faça **Implantar → Gerenciar implantações → editar → Nova versão** para a URL continuar a mesma. Se o Google pedir uma nova autorização (por exemplo, acesso ao Drive para os materiais em PDF), aceite.


**Modo demonstração:** abra o site com `?demo=1` no fim do endereço. Ele usa o mesmo código do servidor, mas com uma planilha simulada salva só no navegador.

**Extensão do WhatsApp (em cada computador que usa o WhatsApp SOMMAR):**
1. Baixe o repositório (botão **Code → Download ZIP** no GitHub) e descompacte.
2. No Chrome, abra `chrome://extensions`, ligue o **Modo do desenvolvedor** (canto superior direito) e clique em **Carregar sem compactação**. Escolha a pasta `extensao-whatsapp`.
3. Abra o WhatsApp Web e entre no painel SOMMAR com o seu login do HUB. Na engrenagem dá para trocar o endereço do servidor e do site.

Quando a extensão mudar, baixe de novo, substitua a pasta e clique em ↻ (recarregar) no cartão da extensão em `chrome://extensions`. As partes que leem a página do WhatsApp ficam só em `extensao-whatsapp/whatsapp.js`: se o WhatsApp mudar o site e o painel parar de achar a conversa, é ali que se ajusta.

## Segurança

O login é feito por login, nome ou e-mail + senha (o PIN antigo continua valendo como senha); ponto, espaço e hífen não importam (catarinamaia = catarina.maia), desde que só uma pessoa combine. Cada pessoa troca a própria senha em **Trocar minha senha**. **Esqueceu a senha da Diretoria?** No editor do Apps Script, escolha a função `redefinirSenhaDiretoria` e clique em Executar: o Registro de execução mostra o login e uma senha temporária; ao entrar, o sistema pede uma senha nova. A senha é guardada com hash e sal, e a sessão usa um token assinado com validade de 30 dias. Depois de 5 tentativas erradas, o login fica bloqueado por 10 minutos. O servidor confere quem é cada usuário: vendedores e representantes só recebem os próprios orçamentos e faturamentos, o servidor recusa tipos de orçamento não liberados para a pessoa, e só a Diretoria altera configurações e usuários.

## Ideias para depois


## Arquivos

- `index.html`, `css/`, `js/`: o site (`proposta.js` monta o PDF; `historico.js`, `simulacoes.js`, `comissoes.js`, `tabelas.js` (Tabelas e comissões e o guia) e `diretoria.js` são as outras páginas; `festa.js` é a comemoração de venda)
- `materiais.js` (biblioteca e página Marketing e materiais) e `faturamento-pdf.js` (PDF de faturamento A4)
- `backend/Codigo.js`: o servidor do Apps Script, que também traz os cálculos de comissão e m² usados pelo site
- `crm.js`: a página CRM SOMMAR
- `extensao-whatsapp/`: a extensão do Chrome para o WhatsApp Web
- `dev/gas-mock.js`: simulação da planilha para o modo demonstração
- `assets.js`: logos, QR Code e fonte embutidos
- `lib/`: [jsPDF](https://github.com/parallax/jsPDF) 4.2.1 (MIT) e [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1 (MIT), usada para juntar os PDFs

A fonte é a Liberation Sans (SIL Open Font License 1.1), com as mesmas medidas da Arial.


## Threads, notificações e menu (v0.16)
- **Threads** (menu Demandas e gestão; antes "Atividades e BSC"): abas **Atividades e BSC**, **Mensagens** e, para a Diretoria, **Avisos automáticos**.
- **Mensagem da Diretoria** (botão ✉ acima da 💡, ou ✉ Mensagem na ficha do cliente): para uma ou mais pessoas (ou todos), com título, texto, imagem, link e cliente do CRM. Chega como **notificação** (sino + notificação do Mac) ou como **atividade** do BSC. Ligada a um cliente, entra na linha do tempo dele e a pessoa passa a seguir o negócio. Aba `Recados` na planilha; imagens na pasta "Nanolux · Anexos de atividades" do Drive.
- **Aviso automático**: abre como janela no HUB/CRM, na extensão ou nos dois, uma vez por pessoa (some no "Entendi"); pode ter data final e ser desligado.
- **Notificações do Mac**: o site usa a Notification API do navegador (o navegador pede permissão no primeiro clique; dá para ativar no sino). A extensão usa `chrome.notifications` (permissão `notifications`).
- **Pedido de acesso**: a Diretoria escolhe **Compartilhar** (continua do dono, quem pediu vê e mexe) ou **Transferir** (quem pediu vira responsável).
- **Comissão dividida**: na ficha do cliente, a Diretoria liga a divisão com um vendedor (padrão 50/50). Os faturamentos feitos depois disso guardam a divisão; cada pessoa vê a sua parte em Comissões.
- **Organizar menu** (✎ ao lado de "Recolher todos", só Diretoria): muda a ordem, os setores e os nomes dos setores para todos (Config `menu`).
- O Asana saiu: sem botão no menu, sem "Atualizar Asana" e sem a importação. Os dados que já vieram do Asana continuam nas fichas.
