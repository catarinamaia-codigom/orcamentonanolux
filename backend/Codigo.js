/**
 * Gerador de orçamento Nanolux · SOMMAR — servidor (Google Apps Script)
 *
 * COMO INSTALAR (uma vez):
 *  1. Crie uma planilha Google (ex.: "Nanolux · Orçamentos").
 *  2. Na planilha: Extensões → Apps Script. Apague o conteúdo e cole ESTE ARQUIVO INTEIRO. Salve.
 *  3. Implantar → Nova implantação → tipo "App da Web".
 *       Executar como: Eu  ·  Quem pode acessar: Qualquer pessoa
 *     Autorize o acesso quando o Google pedir.
 *  4. Copie a URL do App da Web (termina em /exec) e coloque em config.js no GitHub.
 *  5. Abra o site: no primeiro acesso você cria o usuário Diretor(a).
 *
 * As abas da planilha (Usuarios, Orcamentos, Faturamentos, Config, Materiais, Correcoes, Simulacoes) são criadas sozinhas.
 * A última coluna de cada aba ("json") guarda os dados completos — não edite à mão.
 * Ao alterar este código depois: Implantar → Gerenciar implantações → editar → Nova versão.
 */

/* ===================== CÁLCULOS (compartilhados com o site) ===================== */
var NX_CALC = (function () {
  var FORMAS = ['PIX', 'Cartão 1x', 'Cartão 2x', 'Cartão 3x', 'Cartão 4x', 'Cartão 5x', 'Cartão 6x', 'Cartão 7x', 'Cartão 8x', 'Cartão 9x', 'Cartão 10x', 'Cartão 11x', 'Cartão 12x', 'Boleto', 'Transferência', 'Dinheiro'];
  var CONFIG_PADRAO = {
    comissaoPct: 5,
    modoParcelado: 'integral', // 'integral' = comissão inteira no mês seguinte ao 1º pagamento; 'parcelas' = dividida pelos meses das parcelas
    taxas: { 'PIX': 0, 'Cartão 1x': 3.15, 'Cartão 2x': 4.6, 'Cartão 3x': 5.3, 'Cartão 4x': 6, 'Cartão 5x': 6.7, 'Cartão 6x': 7.4, 'Cartão 7x': 8.1, 'Cartão 8x': 8.8, 'Cartão 9x': 9.5, 'Cartão 10x': 10.2, 'Cartão 11x': 10.9, 'Cartão 12x': 11.6, 'Boleto': 0, 'Transferência': 0, 'Dinheiro': 0 },
    custoFixo: 0,
    descontarForaArea: true,
    validadePadrao: 10,
    motivosExclusao: ['Proposta repetida', 'Cliente desistiu', 'Erro de preenchimento', 'Orçamento de teste'],
    textos: {
      intro: 'NANOLUX: Resina líquida transparente de bloqueio solar para vidros | Aplicação Manual | Orçamento para bloqueio de até 99% de proteção UV e até 80% de proteção IR. Garanta 10 anos de eficiência mínima de 80%. O contrato de serviço geral deve ser consultado em www.sommar.eco.br/contratonanolux. Projetos corporativos ou com cláusulas excepcionais exigem contratos dedicados. Orçamentos com áreas enviadas pelo cliente serão atualizados com base na medição oficial no dia da instalação. Acréscimo de R$ 850,00 para aplicação noturna (até 3 dias de serviço) - Limpeza pesada pós-obra: cobrado adicional de R$ 32/m². Orçamento realizado em conformidade com a Tabela de Representação Fixa da SOMMAR.',
      obs: 'As medidas são as enviadas pelo cliente. O orçamento é passível de alteração após a medição no dia do projeto. Tolerância de 3%: Diferenças na área de até 3% (para mais ou para menos) não geram reajuste. Acima de 3%: Diferenças superiores a 3% serão ajustadas com estorno (área menor) ou cobrança de complementação (área maior).',
      pagResumo: 'Cartão em até 3 vezes sem juros',
      pagDetalhe: 'Pagamento em até 3 parcelas no cartão, sujeito à aprovação e à taxa cadastrada.',
      prazo: '1 dia',
      execucao: 'Equipe exclusivamente SOMMAR',
      turnos: ['Manhã', 'Tarde'],
      infos: ['A medição final será conferida antes da execução.', 'Garantia de 10 anos conforme as condições do contrato Nanolux.'],
      exProjeto: 'Ex.: Fachada stand',
      exLocal: 'Cidade/UF',
      exArea: 'Ex.: Fachada',
      exDesconto: 'Ex.: Desconto à vista'
    },
    asanaUrl: 'https://app.asana.com/',
    nfseUrl: 'https://www.nfse.gov.br/EmissorNacional',
    whatsappNF: '',
    whatsapp: '558130403895',
    produtos: {
      nanolux: { rotulo: 'Aplicação completa da resina Nanolux', nome: 'Aplicação completa da resina Nanolux', desc: 'Tratamento e esterilização do vidro, isolamento da área e das esquadrias, aplicação do revestimento térmico Nanolux e garantia conforme condições contratuais.', unidade: 'm²', valor: 395, ref: 320, contaArea: true, tipos: ['final'] },
      protocolo: { rotulo: 'Protocolo técnico - VT01', nome: 'Protocolo técnico - VT01', desc: 'Preparação, limpeza técnica, esterilização da superfície, proteção das esquadrias e organização da área de aplicação.', unidade: 'protocolo', valor: 480, ref: 0, contaArea: false, tipos: ['final', 'estoque'] },
      noturna: { rotulo: 'Adicional - aplicação noturna', nome: 'Adicional - aplicação noturna', desc: 'Acréscimo para aplicação em horário noturno (até 3 dias de serviço).', unidade: 'adicional', valor: 850, ref: 0, contaArea: false, tipos: ['final', 'estoque'] },
      limpeza: { rotulo: 'Limpeza pesada pós-obra', nome: 'Limpeza pesada pós-obra', desc: 'Limpeza pesada pós-obra das superfícies antes da aplicação.', unidade: 'm²', valor: 32, ref: 0, contaArea: false, tipos: ['final', 'estoque'] },
      outro: { rotulo: 'Outro (personalizado)', nome: '', desc: '', unidade: 'un', valor: 0, ref: 0, contaArea: false, tipos: ['final', 'kit', 'estoque'] }
    },
    /* valores de exemplo: a Diretoria ajusta na página Tabelas e comissões */
    produtosExemplo: {
      'nanolux-1l': { rotulo: 'Resina Nanolux · garrafa 1 L', nome: 'Resina Nanolux · garrafa 1 L', desc: 'Resina líquida transparente de bloqueio solar para vidros. Rendimento conforme ficha técnica.', unidade: 'garrafa', valor: 1900, minimo: 1700, ref: 0, contaArea: false, tipos: ['kit'], exigeKit: true, versao: 2 },
      'kit-aplicador': { rotulo: 'Kit inicial de aplicação', nome: 'Kit inicial de aplicação Nanolux', desc: 'Kit mínimo de aplicação, obrigatório na primeira compra de Nanolux: ferramentas, acessórios, primer e cleaner para começar.', unidade: 'kit', valor: 3500, minimo: 3150, ref: 0, contaArea: false, tipos: ['kit'], kitInicial: true, versao: 2 },
      'primer': { rotulo: 'Primer Nanolux', nome: 'Primer Nanolux', desc: 'Preparação da superfície antes da aplicação.', unidade: 'frasco', valor: 290, minimo: 250, ref: 0, contaArea: false, tipos: ['kit'], versao: 2 },
      'cleaner': { rotulo: 'Cleaner Nanolux', nome: 'Cleaner Nanolux', desc: 'Limpeza técnica do vidro.', unidade: 'frasco', valor: 160, minimo: 140, ref: 0, contaArea: false, tipos: ['kit'], versao: 2 },
      'frete': { rotulo: 'Frete', nome: 'Frete', desc: 'Envio até o endereço do comprador.', unidade: 'envio', valor: 0, minimo: 0, ref: 0, contaArea: false, tipos: ['kit'], repasse: true, versao: 2 },
      'pacote-20l': { rotulo: 'Pacote aplicador · 20 L + treinamentos', nome: 'Pacote aplicador certificado · 20 L de Nanolux', desc: '20 litros de Nanolux, 5 treinamentos online (vendas, técnico e aplicação) e treinamento presencial de 3 dias usando o estoque comprado.', unidade: 'pacote', valor: 38000, minimo: 34000, ref: 0, contaArea: false, tipos: ['kit'], exigeKit: true, versao: 3 },
      'licenca-treinamento': { rotulo: 'Treinamento e licenciamento (sem estoque)', nome: 'Treinamento e licenciamento SOMMAR', desc: 'Capacitação sem compra de estoque próprio: treinamentos online e presencial, com 2 L de Nanolux para o treinamento; a sobra dá para começar obras de até cerca de 80 m².', unidade: 'pacote', valor: 28000, minimo: 28000, ref: 0, contaArea: false, tipos: ['kit'], versao: 3 },
      'aplicacao-estoque': { rotulo: 'Aplicação Nanolux · estoque aprovisionado', nome: 'Aplicação da resina Nanolux (serviço)', desc: 'Tratamento e esterilização do vidro, isolamento da área e das esquadrias e aplicação do Nanolux do seu estoque aprovisionado, com garantia conforme as condições contratuais.', unidade: 'm²', valor: 170, ref: 0, contaArea: true, tipos: ['estoque'], versao: 3 },
      'nanolux-estoque': { rotulo: 'Resina Nanolux · estoque aprovisionado (litro)', nome: 'Resina Nanolux · estoque aprovisionado', desc: 'Nanolux comprado para o seu projeto no ciclo de importação da SOMMAR. Pagamento antecipado, conforme as regras do processo de importação.', unidade: 'L', valor: 7200, minimo: 0, ref: 0, contaArea: false, tipos: ['estoque'], parte: 'produto', rendimento: 40, versao: 3 },
      'deslocamento': { rotulo: 'Deslocamento da equipe', nome: 'Deslocamento da equipe SOMMAR', desc: 'Deslocamento da equipe técnica até o local do projeto.', unidade: 'deslocamento', valor: 600, minimo: 0, ref: 0, contaArea: false, tipos: ['final', 'estoque'], deslocamento: true, repasse: true, versao: 3 }
    },
    tabelasExemplo: true,
    tipos: {
      final: { nome: 'Projeto para cliente final', curto: 'Cliente final', usaArea: true, rotuloPrazo: 'Prazo estimado para conclusão do projeto', rotuloPrazoCurto: 'Prazo de conclusão',
        desc: 'Aplicação completa do Nanolux no imóvel do cliente final, com preço por m². O m² efetivo precisa ficar acima do mínimo da sua tabela.', textos: {} },
      kit: { nome: 'Kit / produto para aplicador certificado', curto: 'Kit / aplicador', usaArea: false, rotuloPrazo: 'Prazo de entrega', rotuloPrazoCurto: 'Prazo de entrega',
        desc: 'Venda do Nanolux físico só para aplicador certificado pela SOMMAR (empresas selecionadas). Na primeira compra, o kit inicial de aplicação é obrigatório. Preço por unidade; cada produto tem um preço mínimo.',
        textos: { intro: 'NANOLUX · Venda para aplicador certificado. Resina líquida transparente de bloqueio solar para vidros. A venda é exclusiva para empresas aplicadoras certificadas pela SOMMAR. A aplicação é de responsabilidade do aplicador, seguindo o treinamento e a ficha técnica Nanolux. Na primeira compra de Nanolux, o kit inicial de aplicação é obrigatório; reposições podem ser compradas com a SOMMAR ou com fornecedores validados. Valores por unidade, sujeitos à disponibilidade de estoque.',
          prazo: 'Até 10 dias úteis após o pagamento', execucao: 'Aplicação pelo aplicador certificado', obs: 'Produto entregue lacrado. Conferir a quantidade no recebimento. A garantia da aplicação segue as condições do aplicador certificado.' } },
      estoque: { nome: 'Estoque aprovisionado', curto: 'Estoque aprovisionado', usaArea: true, reducaoMinimo: 10, rotuloPrazo: 'Prazo estimado para conclusão do projeto', rotuloPrazoCurto: 'Prazo de conclusão',
        desc: 'Projeto por m² em que o Nanolux é comprado para o cliente no ciclo de importação da SOMMAR. O orçamento separa a compra do produto (paga antecipadamente) da aplicação e das taxas, e por isso pode sair mais barato que a aplicação completa.',
        textos: { intro: 'NANOLUX · ESTOQUE APROVISIONADO. Neste modelo, a SOMMAR compra o Nanolux do seu projeto junto com as reposições de estoque programadas ao longo do ano. Comprar já sabendo que o estoque é seu reduz o custo de capital parado e permite um preço menor. O orçamento tem duas partes: (1) a compra do produto Nanolux, paga antecipadamente, conforme as regras do processo de importação; (2) o serviço de aplicação e as taxas, que podem ser pagos em outras condições. O prazo do projeto considera a chegada do estoque.',
          pagResumo: 'Produto antecipado + aplicação 60/40', pagDetalhe: 'Produto Nanolux: 100% antecipado na confirmação do pedido (regras de importação). Aplicação e taxas: 60% no agendamento e 40% na conclusão.',
          prazo: 'Após a chegada do estoque', execucao: 'Equipe exclusivamente SOMMAR' } }
    },
    categorias: [{ id: 'residencial', nome: 'Residencial' }, { id: 'comercial', nome: 'Comercial / corporativo' }, { id: 'condominio', nome: 'Condomínio' }],
    perfis: {
      vendedor: { nome: 'Vendedor(a) SOMMAR', tipos: ['final', 'kit', 'estoque'], modulos: ['proposta', 'historico', 'clientes', 'simulacoes', 'comissoes', 'tabelas', 'guia', 'materiais'],
        usarFaixas: false, faixas: [], baseExibida: 'calculo', modelo: 'regras',
        excedente: { pctMinimo: 8, zonas: [{ id: 'ruim', nome: 'Ruim', de: 0, pct: 20 }, { id: 'ok', nome: 'Ok · não ideal', de: 10, pct: 30 }, { id: 'otima', nome: 'Ótima · ideal', de: 20, pct: 40 }] },
        deslocamento: { ativo: false, ateM2: 120, custo: 600 }, bonus: { ativo: false, faixas: [] },
        /* preços próprios do perfil (vazio = Tabela de preços geral): valor = preço inicial no orçamento (m² base), minimo = mínimo efetivo (m²) ou por unidade,
           texto = o que a pessoa lê no lugar do valor (tabela e explicações) */
        precos: { 'pacote-20l': { texto: 'Valor em definição pela Diretoria' }, 'licenca-treinamento': { texto: 'Valor em definição pela Diretoria' } },
        regras: [{ tipo: '*', descDe: 0, descAte: '', pct: '', base: 'liquida' }] },
      representante: { nome: 'Representante comercial', tipos: ['final', 'kit', 'estoque'], modulos: ['proposta', 'historico', 'clientes', 'comissoes', 'tabelas', 'guia', 'materiais'],
        usarFaixas: true, baseExibida: 'calculo',
        /* comissão = % fixa sobre o valor mínimo + % sobre o que passar do mínimo, pela zona do m² efetivo (de = % acima do mínimo) */
        modelo: 'excedente',
        excedente: { pctMinimo: 8, zonas: [{ id: 'ruim', nome: 'Ruim', de: 0, pct: 20 }, { id: 'ok', nome: 'Ok · não ideal', de: 10, pct: 30 }, { id: 'otima', nome: 'Ótima · ideal', de: 20, pct: 40 }] },
        /* projetos abaixo de ateM2: o custo do deslocamento da SOMMAR sai do m² efetivo quando não é cobrado no orçamento */
        deslocamento: { ativo: true, ateM2: 120, custo: 600 },
        precos: { 'pacote-20l': { texto: 'Valor em definição pela Diretoria' }, 'licenca-treinamento': { texto: 'Valor em definição pela Diretoria' } },
        /* bônus do trimestre: m² faturados no trimestre (sem projetos subsidiados) × zona média */
        bonus: { ativo: true, faixas: [{ m2: 300, otima: 4000, ok: 2000, ruim: 800 }, { m2: 600, otima: 9000, ok: 4500, ruim: 1800 }, { m2: 1000, otima: 16000, ok: 8000, ruim: 3000 }] },
        /* por faixa de área: base = m² sugerido para ofertar; valores = m² mínimo efetivo autorizado */
        faixas: [{ ate: 20, base: { residencial: 450, comercial: 430, condominio: 430 }, valores: { residencial: 420, comercial: 400, condominio: 400 } },
                 { ate: 50, base: { residencial: 420, comercial: 400, condominio: 390 }, valores: { residencial: 380, comercial: 360, condominio: 350 } },
                 { ate: 100, base: { residencial: 395, comercial: 375, condominio: 365 }, valores: { residencial: 350, comercial: 330, condominio: 320 } },
                 { ate: 300, base: { residencial: 370, comercial: 350, condominio: 340 }, valores: { residencial: 320, comercial: 300, condominio: 290 } },
                 { ate: '', base: { residencial: 350, comercial: 330, condominio: 320 }, valores: { residencial: 300, comercial: 280, condominio: 270 } }],
        regras: [{ tipo: 'final', descDe: 0, descAte: 5, pct: 10, base: 'liquida' }, { tipo: 'final', descDe: 5, descAte: 10, pct: 8, base: 'liquida' }, { tipo: 'final', descDe: 10, descAte: '', pct: 6, base: 'liquida' },
                 { tipo: 'kit', descDe: 0, descAte: '', pct: 5, base: 'final' }, { tipo: 'estoque', descDe: 0, descAte: '', pct: 4, base: 'final' }] }
    },
    /* condições de pagamento prontas (a proposta preenche o texto do PDF e a simulação) */
    condicoes: [
      { id: 'vista6040', nome: 'À vista 60/40', resumo: 'À vista: 60% + 40%', detalhe: '60% na aprovação da proposta e 40% na conclusão do serviço, por PIX ou transferência.', formas: [{ forma: 'PIX', pct: 60 }, { forma: 'PIX', pct: 40 }], tipos: ['final', 'kit'] },
      { id: 'pix', nome: 'PIX à vista', resumo: 'PIX à vista', detalhe: '100% na aprovação da proposta.', formas: [{ forma: 'PIX', pct: 100 }], tipos: ['final', 'kit', 'estoque'] },
      { id: 'cartao3', nome: 'Cartão em até 3x', resumo: 'Cartão em até 3x sem juros', detalhe: 'O pagamento no cartão é feito antes, no ato da marcação do serviço, sujeito à aprovação.', formas: [{ forma: 'Cartão 3x', pct: 100 }], tipos: ['final', 'kit'] },
      { id: 'estoque6040', nome: 'Produto antecipado + aplicação 60/40', resumo: 'Produto antecipado + aplicação 60/40', detalhe: 'Produto Nanolux: 100% antecipado na confirmação do pedido (regras de importação). Aplicação e taxas: 60% no agendamento e 40% na conclusão.', formas: [{ forma: 'PIX', pct: 100 }], tipos: ['estoque'] }
    ],
    /* biblioteca de materiais: seções (técnicos, vídeos, para postar…) com subdivisões (espaços).
       categoria/tipo do espaço = sugerido na proposta para essa categoria de projeto ou tipo de orçamento */
    materiaisSecoes: [
      { id: 'apresentacao', nome: 'Apresentações e cases' },
      { id: 'tecnico', nome: 'Materiais técnicos' },
      { id: 'comercial', nome: 'Modelos de venda' },
      { id: 'videos', nome: 'Vídeos' },
      { id: 'posts', nome: 'Para postar (redes sociais)' },
      { id: 'faturamento', nome: 'Documentos do faturamento' }
    ],
    materiaisEspacos: [
      { id: 'institucional', nome: 'Apresentação institucional SOMMAR', secao: 'apresentacao' },
      { id: 'tec-residencial', nome: 'Material técnico · Residencial', categoria: 'residencial', secao: 'tecnico' },
      { id: 'tec-concessionaria', nome: 'Material técnico · Concessionária', secao: 'tecnico' },
      { id: 'tec-predio', nome: 'Material técnico · Prédio / condomínio', categoria: 'condominio', secao: 'tecnico' },
      { id: 'tec-comercial', nome: 'Material técnico · Comercial / corporativo', categoria: 'comercial', secao: 'tecnico' },
      { id: 'estoque', nome: 'Estoque aprovisionado', tipo: 'estoque', secao: 'comercial' },
      { id: 'aplicador', nome: 'Aplicador certificado e licenciamento', tipo: 'kit', secao: 'comercial' },
      { id: 'cases', nome: 'Cases e depoimentos', secao: 'apresentacao' },
      { id: 'vid-institucional', nome: 'Vídeos institucionais', secao: 'videos' },
      { id: 'vid-aplicacao', nome: 'Aplicação e antes / depois', secao: 'videos' },
      { id: 'vid-depoimentos', nome: 'Depoimentos de clientes', secao: 'videos' },
      { id: 'post-feed', nome: 'Feed e carrossel', secao: 'posts' },
      { id: 'post-stories', nome: 'Stories e reels', secao: 'posts' },
      { id: 'post-textos', nome: 'Legendas e textos prontos', secao: 'posts' },
      { id: 'fat-garantia', nome: 'Termo de garantia', secao: 'faturamento' },
      { id: 'fat-cuidados', nome: 'Manual de cuidados após a aplicação', secao: 'faturamento' },
      { id: 'fat-contrato', nome: 'Contrato e condições gerais', secao: 'faturamento' }
    ],
    /* dados da empresa no PDF de faturamento */
    empresa: { razao: 'SOMMAR Soluções Sustentáveis LTDA.', cnpj: '28.222.310/0001-70', telefone: '(81) 3040-3895', email: 'contato@sommar.eco.br', site: 'www.sommar.eco.br', endereco: '' },
    modulos: { proposta: 'Proposta comercial', historico: 'Histórico de orçamentos', clientes: 'Clientes', simulacoes: 'Simulações taxa', comissoes: 'Comissões', tabelas: 'Tabelas e comissões', guia: 'Como montar seu orçamento', materiais: 'Marketing e materiais', notas: 'Emitir notas fiscais', metas: 'Metas e indicadores da equipe' }
  };
  var TIPOS = ['final', 'kit', 'estoque'];
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).trim().replace(/[^\d,.\-]/g, '');
    if (!s) return 0;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s); return isFinite(n) ? n : 0;
  }
  function r2(v) { return Math.round((v + 1e-9) * 100) / 100; }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function f2s(v) { return (Math.round((num(v) + 1e-9) * 100) / 100).toFixed(2).replace('.', ','); }
  /* Tabelas de taxas da máquina com vigência: cada uma vale a partir de "desde" até a véspera da próxima */
  function normTabelas(cfg) {
    var pctPadrao = cfg.comissaoPct != null ? num(cfg.comissaoPct) : CONFIG_PADRAO.comissaoPct;
    var base = (cfg.tabelasTaxas && cfg.tabelasTaxas.length) ? cfg.tabelasTaxas : [{ desde: '2000-01-01', taxas: cfg.taxas || {} }], porData = {};
    base.forEach(function (t) {
      var tx = JSON.parse(JSON.stringify(CONFIG_PADRAO.taxas)), k;
      for (k in (t.taxas || {})) tx[k] = num(t.taxas[k]);
      var desde = /^\d{4}-\d{2}-\d{2}$/.test(t.desde || '') ? t.desde : '2000-01-01';
      porData[desde] = { desde: desde, taxas: tx, comissaoPct: t.comissaoPct != null && t.comissaoPct !== '' ? num(t.comissaoPct) : pctPadrao };
    });
    return Object.keys(porData).sort().map(function (k) { return porData[k]; });
  }
  function tabelaEm(cfg, data) {
    var tabs = cfg.tabelasTaxas && cfg.tabelasTaxas.length ? cfg.tabelasTaxas : normTabelas(cfg), d = /^\d{4}-\d{2}-\d{2}/.test(data || '') ? String(data).slice(0, 10) : hojeISO(), t = tabs[0];
    tabs.forEach(function (x) { if (x.desde <= d) t = x; });
    return t;
  }
  function mesclar(cfg) {
    var c = JSON.parse(JSON.stringify(CONFIG_PADRAO)), k;
    cfg = cfg || {};
    for (k in cfg) if (['taxas', 'produtos', 'textos', 'tabelasTaxas', 'tipos', 'perfis', 'modulos', 'produtosExemplo'].indexOf(k) < 0) c[k] = cfg[k];
    for (k in (cfg.textos || {})) if (cfg.textos[k] != null) c.textos[k] = cfg.textos[k];
    var PE = CONFIG_PADRAO.produtosExemplo, ver = num(cfg.versaoTabelas);
    if (cfg.produtos) {
      c.produtos = JSON.parse(JSON.stringify(cfg.produtos));
      /* configuração de uma versão anterior: os produtos de exemplo novos entram uma vez */
      for (k in PE) if (!c.produtos[k] && ver < (PE[k].versao || 2)) c.produtos[k] = JSON.parse(JSON.stringify(PE[k]));
      if (ver < 3) {
        /* versão 3: estoque aprovisionado virou projeto por m² (produto + aplicação); produtos de kit ficam só no kit */
        ['nanolux-1l', 'kit-aplicador', 'primer', 'cleaner', 'frete'].forEach(function (id) {
          var p = c.produtos[id], e = PE[id]; if (!p || !e) return;
          p.tipos = e.tipos.slice(); ['exigeKit', 'kitInicial', 'repasse'].forEach(function (f) { if (e[f] && p[f] == null) p[f] = e[f]; });
        });
        if (c.produtos.armazenagem && !num(c.produtos.armazenagem.valor)) delete c.produtos.armazenagem;
        ['protocolo', 'noturna', 'limpeza'].forEach(function (id) { var p = c.produtos[id]; if (p && p.tipos && p.tipos.length === 1 && p.tipos[0] === 'final') p.tipos = ['final', 'estoque']; });
      }
    } else for (k in PE) c.produtos[k] = JSON.parse(JSON.stringify(PE[k]));
    for (k in c.produtos) if (!c.produtos[k].tipos || !c.produtos[k].tipos.length) c.produtos[k].tipos = k === 'outro' ? TIPOS.slice() : ['final'];
    for (k in (cfg.tipos || {})) if (c.tipos[k] && !(k === 'estoque' && ver < 3)) {
      var tt = cfg.tipos[k], tk;
      for (tk in tt) if (tk !== 'textos' && tt[tk] != null) c.tipos[k][tk] = tt[tk];
      for (tk in (tt.textos || {})) c.tipos[k].textos[tk] = tt.textos[tk];
    }
    if (cfg.perfis) for (k in cfg.perfis) {
      var pd = JSON.parse(JSON.stringify(CONFIG_PADRAO.perfis[k] || CONFIG_PADRAO.perfis.vendedor)), pk;
      for (pk in cfg.perfis[k]) if (pk !== 'modulos' || !CONFIG_PADRAO.perfis[k]) pd[pk] = cfg.perfis[k][pk];
      c.perfis[k] = pd;
    }
    if (!(cfg.categorias && cfg.categorias.length)) c.categorias = JSON.parse(JSON.stringify(CONFIG_PADRAO.categorias));
    /* versão 4: espaços de materiais ganham seções (técnicos, vídeos, para postar, faturamento) */
    if (ver < 4 && cfg.materiaisEspacos) {
      var EP = CONFIG_PADRAO.materiaisEspacos, idsE = c.materiaisEspacos.map(function (x) { return x.id; });
      c.materiaisEspacos.forEach(function (x) { if (!x.secao) { var d = EP.filter(function (e) { return e.id === x.id; })[0]; x.secao = d ? d.secao : 'apresentacao'; } });
      EP.forEach(function (e) { if (idsE.indexOf(e.id) < 0 && ['videos', 'posts', 'faturamento'].indexOf(e.secao) >= 0) c.materiaisEspacos.push(JSON.parse(JSON.stringify(e))); });
    }
    if (!(c.materiaisSecoes && c.materiaisSecoes.length)) c.materiaisSecoes = JSON.parse(JSON.stringify(CONFIG_PADRAO.materiaisSecoes));
    c.empresa = (function () { var e = JSON.parse(JSON.stringify(CONFIG_PADRAO.empresa)), k2; for (k2 in (cfg.empresa || {})) if (cfg.empresa[k2] != null) e[k2] = cfg.empresa[k2]; return e; })();
    c.versaoTabelas = 4;
    try { Object.defineProperty(c, '_mx', { value: true, enumerable: false }); } catch (e) {}
    c.tabelasTaxas = normTabelas(cfg);
    var atual = tabelaEm(c, hojeISO());
    c.taxas = atual.taxas; c.comissaoPct = atual.comissaoPct;
    return c;
  }
  function taxa(cfg, forma, data) { return num(tabelaEm(cfg, data).taxas[forma]) / 100; }
  function pctComissao(cfg, data) { return num(tabelaEm(cfg, data).comissaoPct); }
  function parcelas(forma) { var m = /(\d+)x/.exec(forma || ''); return m ? +m[1] : 1; }
  function eCartao(forma) { return /^Cart/.test(forma || ''); }
  function refItem(cfg, it) {
    var p = (cfg.produtos || {})[it.preset];
    if (p && num(p.ref) > 0) return num(p.ref);
    var n = (cfg.produtos || {}).nanolux; return n ? num(n.ref) : 0;
  }
  function tipoDe(d) { var t = (d && d.tipo) || 'final'; return TIPOS.indexOf(t) >= 0 ? t : 'final'; }
  function tiposDoProduto(p, k) { return p && p.tipos && p.tipos.length ? p.tipos : (k === 'outro' ? TIPOS.slice() : ['final']); }
  /* perfil comercial de uma pessoa (vendedor, representante…): tabelas de m² e regras de comissão */
  function perfilDe(cfg, u) {
    var id = (u && u.perfil) || (u && u.papel === 'representante' ? 'representante' : 'vendedor');
    var p = (cfg.perfis || {})[id] || (cfg.perfis || {}).vendedor || CONFIG_PADRAO.perfis.vendedor, out = { id: (cfg.perfis || {})[id] ? id : 'vendedor' }, k;
    for (k in p) out[k] = p[k];
    return out;
  }
  function tiposPermitidos(cfg, u) {
    if (u && u.papel === 'diretor') return TIPOS.slice();
    var l = (u && u.tipos && u.tipos.length) ? u.tipos : perfilDe(cfg, u).tipos;
    return (l || ['final']).filter(function (t) { return TIPOS.indexOf(t) >= 0; });
  }
  function modulosPermitidos(cfg, u) {
    var todos = Object.keys(CONFIG_PADRAO.modulos);
    if (u && u.papel === 'diretor') return todos;
  /* emitir notas fiscais só para quem a Diretoria liberou */
    var l = (u && u.modulos && u.modulos.length) ? u.modulos : perfilDe(cfg, u).modulos;
    return (l || todos).filter(function (m) { return todos.indexOf(m) >= 0 && ((m !== 'notas' && m !== 'metas') || (u && u.modulos && u.modulos.indexOf(m) >= 0)); });
  }
  /* produtos com os preços próprios do perfil (vazio = Tabela de preços geral) */
  function temPrecosProprios(perfil) { var pr = (perfil && perfil.precos) || {}, k; for (k in pr) if (pr[k] && (num(pr[k].valor) > 0 || num(pr[k].minimo) > 0)) return true; return false; }
  function produtosDoPerfil(cfg, perfil) {
    var ps = (cfg && cfg.produtos) || {}, pr = (perfil && perfil.precos) || {}, out = {}, k;
    for (k in ps) {
      var o = ps[k], x = pr[k];
      if (x && (num(x.valor) > 0 || num(x.minimo) > 0)) {
        o = JSON.parse(JSON.stringify(o));
        if (num(x.valor) > 0) o.valor = num(x.valor);
        if (num(x.minimo) > 0) { if (o.contaArea) o.ref = num(x.minimo); else o.minimo = num(x.minimo); }
      }
      out[k] = o;
    }
    return out;
  }
  function cfgDoPerfil(cfg, perfil) {
    if (!temPrecosProprios(perfil)) return cfg;
    var c = {}, k; for (k in cfg) c[k] = cfg[k];
    c.produtos = produtosDoPerfil(cfg, perfil);
    try { Object.defineProperty(c, '_mx', { value: true, enumerable: false }); } catch (e) {}
    return c;
  }
  /* o que a pessoa lê no lugar do valor de um produto (vazio = o valor) */
  function textoPreco(perfil, k) { var x = ((perfil && perfil.precos) || {})[k]; return x && String(x.texto || '').trim() ? String(x.texto).trim() : ''; }
  /* faixa de m² mínimo pela área: a primeira faixa cujo "até" cobre a área (vazio = sem limite) */
  function faixaM2(perfil, area) {
    var fs = (perfil.faixas || []).slice().sort(function (a, b) { var x = a.ate === '' || a.ate == null ? Infinity : num(a.ate), y = b.ate === '' || b.ate == null ? Infinity : num(b.ate); return x - y; });
    var de = 0;
    for (var i = 0; i < fs.length; i++) {
      var ate = fs[i].ate === '' || fs[i].ate == null ? Infinity : num(fs[i].ate);
      if (area <= ate + 1e-9) return { de: de, ate: ate === Infinity ? '' : ate, valores: fs[i].valores || {}, base: fs[i].base || {} };
      de = ate;
    }
    return fs.length ? { de: de, ate: '', valores: fs[fs.length - 1].valores || {}, base: fs[fs.length - 1].base || {} } : null;
  }
  /* regra de comissão: a primeira da lista que casa com o tipo e com o desconto concedido (de < desconto ≤ até) */
  function regraComissao(regras, tipo, descPct) {
    var l = regras || [];
    for (var i = 0; i < l.length; i++) {
      var r = l[i], tOk = !r.tipo || r.tipo === '*' || r.tipo === tipo, de = num(r.descDe), ate = r.descAte === '' || r.descAte == null ? Infinity : num(r.descAte);
      if (tOk && (de <= 0 ? descPct >= 0 : descPct > de + 1e-9) && descPct <= ate + 1e-9) { var o = JSON.parse(JSON.stringify(r)); o.indice = i; return o; }
    }
    return { tipo: '*', descDe: 0, descAte: '', pct: '', base: 'liquida', indice: -1 };
  }
  /* zona do m² efetivo: a última cuja "de" (% acima do mínimo) foi alcançada */
  function zonaDe(ex, acima) {
    var zs = ((ex && ex.zonas) || []).slice().sort(function (a, b) { return num(a.de) - num(b.de); }), z = zs[0] || null;
    zs.forEach(function (x) { if (acima >= num(x.de) - 1e-9) z = x; });
    return z ? { id: z.id, nome: z.nome, de: num(z.de), pct: num(z.pct) } : null;
  }
  /* bônus do trimestre. projetos = [{area, base, minimoValor, sub}] (só faturados com área); subsidiados não contam */
  function bonusTrimestre(perfil, projetos) {
    var b = (perfil && perfil.bonus) || {}, ex = (perfil && perfil.excedente) || CONFIG_PADRAO.perfis.representante.excedente;
    var cont = (projetos || []).filter(function (p) { return !p.sub && num(p.area) > 0 && num(p.minimoValor) > 0; });
    var m2 = r2(cont.reduce(function (s, p) { return s + num(p.area); }, 0)), sb = cont.reduce(function (s, p) { return s + num(p.base); }, 0), sm = cont.reduce(function (s, p) { return s + num(p.minimoValor); }, 0);
    var acima = sm > 0 ? r2((sb / sm - 1) * 100) : 0, z = cont.length ? zonaDe(ex, acima) : null;
    var fs = (b.faixas || []).slice().sort(function (x, y) { return num(x.m2) - num(y.m2); }), f = null;
    fs.forEach(function (x) { if (m2 >= num(x.m2) - 1e-9) f = x; });
    var prox = fs.filter(function (x) { return num(x.m2) > m2 + 1e-9; })[0] || null;
    return { ativo: !!b.ativo, m2: m2, acima: acima, zona: z, faixa: f, proxima: prox, faltaM2: prox ? r2(num(prox.m2) - m2) : 0, valor: f && z ? num(f[z.id]) : 0,
             contados: cont.length, excluidos: (projetos || []).length - cont.length, faixas: fs };
  }
  function trimestre(iso) { var s = String(iso || ''); if (!/^\d{4}-\d{2}/.test(s)) return ''; return s.slice(0, 4) + '-T' + (Math.floor((+s.slice(5, 7) - 1) / 3) + 1); }
  function regrasDe(cfg, u) { return u && u.comissaoPropria && u.comissaoRegras && u.comissaoRegras.length ? u.comissaoRegras : perfilDe(cfg, u).regras; }
  /* Totais do orçamento: total, área, itens fora da área, desconto e valor final */
  function totais(d, cfg) {
    cfg = cfg || CONFIG_PADRAO;
    var total = 0, area = 0, foraArea = 0, refPond = 0, valorM2Pond = 0, produto = 0, repasse = 0, desloc = 0;
    (d.itens || []).forEach(function (it) {
      var q = num(it.qtd), v = num(it.valor), s = r2(q * v), p = (cfg.produtos || {})[it.preset] || {};
      total += s;
      if (it.contaArea) { area += q; refPond += refItem(cfg, it) * q; valorM2Pond += v * q; }
      else {
        foraArea += s;
        /* produto do estoque aprovisionado: receita da SOMMAR (não é custo fixo) */
        if (p.parte === 'produto' || it.parte === 'produto') produto += s;
        if (p.repasse) repasse += s;
        if (p.deslocamento) desloc += s;
      }
    });
    total = r2(total);
    var dv = num(d.descValor), desc = 0;
    if (dv > 0) desc = d.descTipo === 'pct' ? r2(total * Math.min(dv, 100) / 100) : Math.min(dv, total);
    desc = r2(desc);
    var nomeDesc = (d.descNome || '').trim() || 'Desconto';
    if (desc > 0 && d.descTipo === 'pct') nomeDesc += ' (' + String(dv).replace('.', ',') + '%)';
    return { total: total, area: r2(area), foraArea: r2(foraArea), produto: r2(produto), repasse: r2(repasse), deslocCobrado: r2(desloc), servico: r2(total - produto), desc: desc, nomeDesc: desc > 0 ? nomeDesc : '', final: r2(total - desc),
             ref: area > 0 ? r2(refPond / area) : 0, valorM2: area > 0 ? r2(valorM2Pond / area) : 0 };
  }
  /* Análise financeira: taxas da máquina, líquido, comissão e m² efetivo.
     pagamentos = [{forma, valor, data}] (faturamento). Sem pagamentos, usa d.simulacao = [{forma, pct}]. */
  function analise(d, cfg, pagamentos, vend) {
    cfg = cfg && cfg._mx ? cfg : mesclar(cfg);
    var perfil = perfilDe(cfg, vend);
    cfg = cfgDoPerfil(cfg, perfil);
    var t = totais(d, cfg), pays, tipo = tipoDe(d), tdef = cfg.tipos[tipo] || cfg.tipos.final, usaArea = tdef.usaArea !== false;
    /* estoque antigo (antes da versão 3, por unidade, sem item de área) continua sem área */
    if (usaArea && tipo === 'estoque' && !(d.itens || []).some(function (it) { return it.contaArea; })) usaArea = false;
    var red = usaArea ? num(tdef.reducaoMinimo) : 0;
    if (pagamentos && pagamentos.length) pays = pagamentos.map(function (p) { return { forma: p.forma, valor: r2(num(p.valor)), data: p.data || '' }; });
    else {
      var sim = (d.simulacao || []).filter(function (p) { return p && p.forma; });
      if (!sim.length) sim = [{ forma: 'PIX', pct: 100 }];
      pays = sim.map(function (p) { return { forma: p.forma, pct: num(p.pct), valor: r2(t.final * num(p.pct) / 100) }; });
    }
    var somaPag = 0, taxas = 0;
    pays.forEach(function (p) { var tx = taxa(cfg, p.forma, p.data || d.emissao); p.taxa = r2(p.valor * tx); p.taxaPct = tx * 100; somaPag += p.valor; taxas += p.taxa; });
    somaPag = r2(somaPag); taxas = r2(taxas);
    var liquido = r2(t.final - taxas);
    /* deslocamento da SOMMAR em projeto pequeno: o que não foi cobrado no orçamento sai do m² efetivo e da base da comissão */
    var dsl = perfil.deslocamento || {}, deslocFalta = 0, deslocInfo = null, ateD = dsl.ateM2 === '' || dsl.ateM2 == null ? Infinity : num(dsl.ateM2);
    if (usaArea && t.area > 0 && dsl.ativo && num(dsl.custo) > 0 && t.area < ateD - 1e-9) {
      var cobD = cfg.descontarForaArea !== false ? t.deslocCobrado : 0;
      deslocFalta = r2(Math.max(0, num(dsl.custo) - cobD));
      deslocInfo = { custo: num(dsl.custo), cobrado: t.deslocCobrado, falta: deslocFalta, ateM2: dsl.ateM2 };
    }
    /* custos fixos (VT01, itens fora da área, custo fixo por projeto e deslocamento) só existem em projeto por m²;
       o produto do estoque aprovisionado não é custo */
    var fixos = usaArea ? r2((cfg.descontarForaArea !== false ? t.foraArea - t.produto : 0) + num(cfg.custoFixo) + deslocFalta) : 0;
    var m2ef = usaArea && t.area > 0 ? r2((t.final - fixos - taxas) / t.area) : 0;
    /* referência do m²: faixa de área da tabela do perfil (representante) ou a Ref. m² do produto */
    var refM2 = usaArea ? t.ref : 0, refOrigem = 'produto', faixa = null, cat = d.categoria || ((cfg.categorias || [])[0] || {}).id || '';
    /* m² base = preço padrão do produto por m² (ou o m² base da faixa) */
    var itArea = (d.itens || []).filter(function (it) { return it.contaArea; })[0], pArea = itArea && (cfg.produtos || {})[itArea.preset], baseM2 = usaArea ? num(((red > 0 ? null : pArea) || (cfg.produtos || {}).nanolux || {}).valor) : 0;
    if (red > 0) refM2 = num(((cfg.produtos || {}).nanolux || {}).ref) || refM2;
    if (usaArea && t.area > 0 && perfil.usarFaixas && (perfil.faixas || []).length) {
      var fx = faixaM2(perfil, t.area), v = fx ? num(fx.valores[cat]) : 0, vb = fx ? num((fx.base || {})[cat]) : 0;
      if (v > 0) { refM2 = v; refOrigem = 'faixa'; faixa = { de: fx.de, ate: fx.ate, categoria: cat, valor: v, base: vb }; }
      if (vb > 0) baseM2 = vb;
    }
    /* estoque aprovisionado: m² mínimo e base menores (tudo incluído: produto + aplicação) */
    if (red > 0) { refM2 = r2(refM2 * (1 - red / 100)); baseM2 = r2(baseM2 * (1 - red / 100)); if (faixa) { faixa.valor = refM2; faixa.base = baseM2; faixa.reducao = red; } }
    /* sem área (kit, estoque): soma dos preços mínimos de cada item */
    var minimoPedido = 0;
    if (!usaArea) (d.itens || []).forEach(function (it) { var p = (cfg.produtos || {})[it.preset]; if (p && num(p.minimo) > 0) minimoPedido += num(it.qtd) * num(p.minimo); });
    minimoPedido = r2(minimoPedido);
    var recebe = r2(t.final - taxas);
    /* comissão: regra do perfil (ou da pessoa) pelo tipo e pelo desconto. Base líquida = valor − custos fixos − taxas (desconto já fora);
       base "valor final" = o que o cliente paga. % vazio = % da tabela de vigência da data de cada pagamento */
    var descPct = t.total > 0 ? r2(t.desc / t.total * 100) : 0, regra = regraComissao(regrasDe(cfg, vend), tipo, descPct), sobreFinal = regra.base === 'final';
    var baseLiq = r2(t.final - fixos - taxas), base = sobreFinal ? t.final : baseLiq, comissao = 0, ref = somaPag > 0 ? somaPag : t.final;
    /* modelo "excedente" (representante): % fixa sobre o valor mínimo + % da zona sobre o que passou do mínimo.
       Abaixo do mínimo (subsídio da SOMMAR): só a % fixa, sobre o valor efetivo. Regras próprias da pessoa têm prioridade. */
    var exc = null, propria = vend && vend.comissaoPropria && vend.comissaoRegras && vend.comissaoRegras.length;
    if (perfil.modelo === 'excedente' && !propria) {
      var ex = perfil.excedente || CONFIG_PADRAO.perfis.representante.excedente, minVal = usaArea ? r2(refM2 * t.area) : minimoPedido, repNA = usaArea ? 0 : t.repasse, baseC = r2(baseLiq - repNA);
      if (minVal > 0) {
        var sub = baseC < minVal - 0.004, acima = r2((baseC / minVal - 1) * 100), z = sub ? null : zonaDe(ex, acima), pMin = num(ex.pctMinimo);
        var parteMin = sub ? r2(Math.max(0, baseC) * pMin / 100) : r2(minVal * pMin / 100), parteExc = sub || !z ? 0 : r2((baseC - minVal) * z.pct / 100);
        exc = { minimoValor: minVal, base: baseC, acima: acima, sub: sub, zona: z, pctMinimo: pMin, parteMinimo: parteMin, parteExcedente: parteExc, excedente: sub ? 0 : r2(baseC - minVal), repasse: repNA, total: r2(parteMin + parteExc) };
        base = baseC; sobreFinal = false; regra = { modelo: 'excedente', indice: -2, tipo: tipo, pct: '', base: 'liquida' };
      }
    }
    var somaW = 0;
    pays.forEach(function (p) {
      p.comissaoPct = regra.pct === '' || regra.pct == null ? pctComissao(cfg, p.data || d.emissao) : num(regra.pct);
      p.fixo = ref > 0 ? r2(fixos * p.valor / ref) : 0;
      p.baseLiquida = r2(p.valor - p.taxa - p.fixo);
      p.base = sobreFinal ? p.valor : p.baseLiquida;
      if (exc) { p.base = r2(p.baseLiquida - (ref > 0 ? exc.repasse * p.valor / ref : 0)); somaW += Math.max(0, p.base); return; }
      p.comissao = r2(Math.max(0, p.base) * p.comissaoPct / 100); comissao += p.comissao;
    });
    if (exc) {
      var acum = 0, ult = -1;
      pays.forEach(function (p, i) { if (Math.max(0, p.base) > 0) ult = i; });
      pays.forEach(function (p, i) {
        p.comissaoPct = somaW > 0 ? r2(exc.total / somaW * 100) : 0;
        p.comissao = i === ult ? r2(exc.total - acum) : (somaW > 0 ? r2(exc.total * Math.max(0, p.base) / somaW) : 0);
        acum = r2(acum + p.comissao);
      });
      comissao = exc.total;
    }
    comissao = r2(comissao);
    var pcts = pays.map(function (p) { return p.comissaoPct; }).filter(function (v, i, l) { return l.indexOf(v) === i; });
    var pct = exc ? (base > 0 ? r2(comissao / base * 100) : 0) : pcts.length === 1 ? pcts[0] : (base > 0 ? r2(comissao / base * 100) : 0);
    /* % mostrado à pessoa: o mesmo R$ expresso sobre a base escolhida no perfil */
    var be = perfil.baseExibida || 'calculo', baseEx = be === 'final' ? t.final : be === 'liquida' ? baseLiq : base;
    var pctEx = be === 'calculo' || (be === 'final' && sobreFinal) || (be === 'liquida' && !sobreFinal) ? pct : (baseEx > 0 ? r2(comissao / baseEx * 100) : 0);
    return {
      tipo: tipo, usaArea: usaArea, perfil: perfil.id, categoria: cat,
      total: t.total, area: t.area, foraArea: t.foraArea, desc: t.desc, descPct: descPct, nomeDesc: t.nomeDesc, final: t.final, ref: refM2, baseM2: baseM2, refProduto: t.ref, refOrigem: refOrigem, faixa: faixa, valorM2: t.valorM2,
      pagamentos: pays, somaPag: somaPag, taxas: taxas, liquido: liquido, recebe: recebe, fixos: fixos, baseComissao: base, baseLiquida: baseLiq, m2ef: m2ef, minimoPedido: minimoPedido,
      modelo: exc ? 'excedente' : 'regras', exc: exc, deslocamento: deslocInfo, produto: t.produto, servico: t.servico, reducaoMinimo: red,
      regra: regra, baseCalculo: sobreFinal ? 'final' : 'liquida', comissaoPct: pct, comissao: comissao, baseExibida: be, baseExibidaValor: baseEx, comissaoPctExibido: pctEx,
      precisaAutorizacao: usaArea ? (t.area > 0 && refM2 > 0 && m2ef < refM2 - 0.004) : (minimoPedido > 0 && recebe < minimoPedido - 0.004)
    };
  }
  /* Ajustes feitos no faturamento: área a mais (novo item) e desconto a mais (somado ao desconto do orçamento) */
  function temAjustes(aj) { return !!aj && (num(aj.areaQtd) > 0 || num(aj.descExtra) > 0); }
  function aplicarAjustes(d, aj, cfg) {
    d = JSON.parse(JSON.stringify(d || {})); aj = aj || {};
    var area = num(aj.areaQtd), extra = num(aj.descExtra);
    if (area > 0) {
      var base = (d.itens || []).filter(function (it) { return it.contaArea; })[0], p = (cfg && cfg.produtos && cfg.produtos.nanolux) || {};
      var preco = num(aj.areaValor) > 0 ? num(aj.areaValor) : (base ? num(base.valor) : num(p.valor));
      d.itens = (d.itens || []).concat([{ id: 'aj' + Math.random().toString(36).slice(2, 8), preset: base ? base.preset : 'nanolux', nome: base ? base.nome : (p.nome || 'Aplicação completa da resina Nanolux'),
        area: String(aj.areaRef || '').trim() || 'Área adicional (faturamento)', desc: base ? base.desc : (p.desc || ''), qtd: f2s(area), unidade: base ? base.unidade : 'm²', valor: f2s(preco), contaArea: true, ajuste: true }]);
    }
    if (extra > 0) {
      var t = totais(d, cfg);
      d.descTipo = 'valor'; d.descValor = f2s(Math.min(t.total, t.desc + extra));
      if (!String(d.descNome || '').trim()) d.descNome = 'Desconto';
    }
    return d;
  }
  /* "Cartão em até 3 vezes sem juros" → "Cartão 3x"; "PIX à vista" → "PIX" */
  function formaDoTexto(txt) {
    var t = String(txt || '').toLowerCase();
    if (/cart/.test(t)) { var m = /(\d{1,2})\s*(x|vezes|parcela)/.exec(t), n = m ? Math.min(12, Math.max(1, +m[1])) : 1; return 'Cartão ' + n + 'x'; }
    if (/pix|vista|transfer|dinheiro|boleto/.test(t)) return /boleto/.test(t) ? 'Boleto' : /transfer/.test(t) ? 'Transferência' : /dinheiro/.test(t) ? 'Dinheiro' : 'PIX';
    return '';
  }
  function ym(iso) { return String(iso || '').slice(0, 7); }
  function somaMes(ymStr, n) {
    var y = +ymStr.slice(0, 4), m = +ymStr.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + (m < 9 ? '0' : '') + (m + 1);
  }
  /* Agenda da comissão: cada pagamento gera comissão paga no mês seguinte ao recebimento.
     Cartão parcelado: inteira (mês seguinte à 1ª parcela) ou dividida pelas parcelas, conforme a Diretoria. */
  function agenda(pagamentos, cfg) {
    cfg = mesclar(cfg);
    var out = [];
    (pagamentos || []).forEach(function (p) {
      if (!p.data) return;
      var c = p.comissao != null ? num(p.comissao) : r2((num(p.valor) - num(p.valor) * taxa(cfg, p.forma, p.data)) * pctComissao(cfg, p.data) / 100);
      var n = (eCartao(p.forma) && cfg.modoParcelado === 'parcelas') ? parcelas(p.forma) : 1;
      var base = ym(p.data), parte = r2(c / n), acum = 0;
      for (var k = 0; k < n; k++) {
        var v = k === n - 1 ? r2(c - acum) : parte; acum = r2(acum + v);
        out.push({ mesRecebimento: somaMes(base, k), mesComissao: somaMes(base, k + 1), valor: v, forma: p.forma });
      }
    });
    return out;
  }
  /* Simulação de taxas: quanto cada parte custa. modo 'absorve' = cliente paga o valor e a taxa sai do que a SOMMAR recebe;
     'repassa' = o preço sobe para a SOMMAR receber o valor cheio. partes = [{forma, valor}] */
  function custoForma(cfg, forma, valor, modo, data) {
    var t = taxa(cfg, forma, data), n = eCartao(forma) ? parcelas(forma) : 1, v = r2(num(valor)), cliente, perda, recebe;
    if (modo === 'repassa' && t < 1) { cliente = r2(v / (1 - t)); perda = r2(cliente - v); recebe = v; }
    else { cliente = v; perda = r2(v * t); recebe = r2(v - perda); }
    return { forma: forma, valor: v, taxaPct: r2(t * 100), n: n, cliente: cliente, parcela: r2(cliente / n), perda: perda, recebe: recebe };
  }
  function simularPartes(cfg, partes, modo, data) {
    var itens = (partes || []).filter(function (p) { return p && p.forma && num(p.valor) > 0; }).map(function (p) { return custoForma(cfg, p.forma, p.valor, modo, data); });
    var soma = function (k) { return r2(itens.reduce(function (s, x) { return s + x[k]; }, 0)); };
    return { partes: itens, valor: soma('valor'), cliente: soma('cliente'), perda: soma('perda'), recebe: soma('recebe') };
  }
  return { FORMAS: FORMAS, TIPOS: TIPOS, CONFIG_PADRAO: CONFIG_PADRAO, tipoDe: tipoDe, tiposDoProduto: tiposDoProduto, perfilDe: perfilDe, produtosDoPerfil: produtosDoPerfil, cfgDoPerfil: cfgDoPerfil, textoPreco: textoPreco, tiposPermitidos: tiposPermitidos, modulosPermitidos: modulosPermitidos,
    faixaM2: faixaM2, regraComissao: regraComissao, zonaDe: zonaDe, bonusTrimestre: bonusTrimestre, trimestre: trimestre, regrasDe: regrasDe, custoForma: custoForma, simularPartes: simularPartes, num: num, r2: r2, f2s: f2s, hojeISO: hojeISO, mesclar: mesclar, tabelaEm: tabelaEm, taxa: taxa, pctComissao: pctComissao, totais: totais, analise: analise, agenda: agenda, temAjustes: temAjustes, aplicarAjustes: aplicarAjustes, formaDoTexto: formaDoTexto, ym: ym, somaMes: somaMes, parcelas: parcelas, eCartao: eCartao };
})();

/* ===================== SERVIDOR ===================== */
var NX_ABAS = {
  Usuarios: ['id', 'nome', 'papel', 'ativo', 'criadoEm', 'json'], /* não mude as colunas: o json fica sempre na última */
  Orcamentos: ['id', 'grupo', 'versao', 'numero', 'vendedor', 'cliente', 'telefone', 'local', 'status', 'emissao', 'validade', 'total', 'desconto', 'valorFinal', 'area', 'm2Efetivo', 'atualizadoEm', 'json'],
  Faturamentos: ['id', 'orcamento', 'numero', 'vendedor', 'cliente', 'telefone', 'valorFinal', 'comissao', 'primeiroPagamento', 'faturadoEm', 'json'],
  Config: ['chave', 'json'],
  Materiais: ['id', 'nome', 'tipo', 'ativo', 'tamanho', 'arquivo', 'criadoEm', 'json'],
  Correcoes: ['id', 'em', 'por', 'pagina', 'status', 'texto', 'json'],
  Simulacoes: ['id', 'criadoEm', 'vendedor', 'gestor', 'status', 'cliente', 'numero', 'valor', 'respondidoEm', 'json'],
  Clientes: ['id', 'nome', 'telefone', 'documento', 'cidade', 'vendedor', 'criadoEm', 'json'],
  Atividades: ['id', 'criadoEm', 'bsc', 'titulo', 'status', 'responsavel', 'solicitante', 'prazo', 'json'],
  /* CRM SOMMAR */
  Negocios: ['id', 'clienteId', 'telefone', 'responsavel', 'fase', 'status', 'proximoPassoEm', 'atualizadoEm', 'json'],
  CrmEventos: ['id', 'em', 'tipo', 'clienteId', 'negocioId', 'por', 'texto', 'json'],
  Toques: ['id', 'dia', 'clienteId', 'telefone', 'usuario', 'mensagens', 'atualizacoes', 'atualizadoEm', 'json'],
  Mensagens: ['id', 'clienteId', 'telefone', 'em', 'de', 'texto', 'json'],
  Midias: ['id', 'escopo', 'donoId', 'tipo', 'titulo', 'atualizadoEm', 'json'],
  Sugestoes: ['id', 'em', 'por', 'status', 'texto', 'json'],
  Condominios: ['id', 'nome', 'endereco', 'cidade', 'atualizadoEm', 'json'],
  Sessoes: ['id', 'usuarioId', 'dia', 'inicio', 'fim', 'json'],
  Ausencias: ['id', 'usuarioId', 'dia', 'em', 'json'],
  LeadsForm: ['id', 'em', 'telefone', 'nome', 'clienteId', 'acao', 'json']
};

function doGet() {
  return ContentService.createTextOutput('Servidor do Gerador de orçamento Nanolux ativo.');
}
function doPost(e) {
  var res;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    res = nxRotear(req);
  } catch (err) {
    res = { ok: false, erro: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

/* ações que só leem dados (liberadas no "ver como" da Diretoria); as de "visto" são ignoradas nesse modo */
var NX_LEITURA = ['condominios', 'condBaixarFoto', 'carregar', 'novidades', 'crmBuscar', 'crmCarregar', 'crmToques', 'crmMeuDia', 'crmProcurar', 'crmConversa', 'crmMidias', 'crmMetas', 'crmCalcConfig', 'crmCalcular', 'crmBaixarAnexo', 'crmBaixarMidia', 'baixarMaterial', 'baixarAnexo', 'baixarNF', 'crmAssinaturas', 'crmExplicacoes'];
var NX_SO_VISTO = ['crmLido', 'crmMencaoVista', 'atividadeVista', 'correcaoVista', 'simulacaoVista'];
function nxRotear(req) {
  var a = req.acao;
  if (a === 'status') return { ok: true, temUsuarios: nxLer('Usuarios').length > 0 };
  if (a === 'primeiroAcesso') return nxPrimeiroAcesso(req);
  if (a === 'login') return nxLogin(req);
  var u = nxAutenticar(req.token);
  if (a === 'sessaoPulso') return nxComTrava(function () { return nxSessaoPulso(u, req); });
  if (a === 'sessaoReconectar') return nxComTrava(function () { return nxSessaoReconectar(u, req); });
  if (a === 'sessaoEncerrar') return nxComTrava(function () { return nxSessaoEncerrar(u, req); });
  if (a === 'sessaoResposta') return nxComTrava(function () { return nxSessaoResposta(u, req); });
  if (!req.verComo) nxSessaoPortao(u);
  if (req.verComo) {
    if (u.papel !== 'diretor') throw new Error('Só a Diretoria pode ver o sistema como outra pessoa.');
    var alvo = nxLer('Usuarios').filter(function (x) { return x.id === req.verComo && x.ativo; })[0];
    if (!alvo) throw new Error('Usuário para "ver como" não encontrado.');
    if (NX_SO_VISTO.indexOf(a) >= 0) return { ok: true, verComo: true };
    if (NX_LEITURA.indexOf(a) < 0) throw new Error('Você está vendo o sistema como ' + alvo.nome + ' (só leitura). Para alterar, clique em "Voltar a ser eu" na barra de cima.');
    var real = u; u = alvo; u._verComoPor = real.nome;
  }
  if (a === 'trocarSenha') return nxComTrava(function () { return nxTrocarSenha(u, req); });
  if (a === 'docFaturamento') return nxComTrava(function () { return nxDocFaturamento(u, req); });
  if (a === 'carregar') return nxCarregar(u);
  if (a === 'salvarOrcamento') return nxComTrava(function () { return nxSalvarOrcamento(u, req); });
  if (a === 'faturar') return nxComTrava(function () { return nxFaturar(u, req); });
  if (a === 'vincularAsana') return nxComTrava(function () { return nxVincularAsana(u, req); });
  if (a === 'alterarFaturamento') return nxComTrava(function () { return nxAlterarFaturamento(u, req); });
  if (a === 'excluirFaturamento') return nxComTrava(function () { return nxExcluirFaturamento(u, req); });
  if (a === 'excluirOrcamento') return nxComTrava(function () { return nxExcluirOrcamento(u, req); });
  if (a === 'registrarCorrecao') return nxComTrava(function () { return nxRegistrarCorrecao(u, req); });
  if (a === 'atualizarCorrecao') { nxExigirDiretor(u); return nxComTrava(function () { return nxAtualizarCorrecao(u, req); }); }
  if (a === 'enviarSimulacao') return nxComTrava(function () { return nxEnviarSimulacao(u, req); });
  if (a === 'responderSimulacao') { nxExigirDiretor(u); return nxComTrava(function () { return nxResponderSimulacao(u, req); }); }
  if (a === 'simulacaoVista') return nxComTrava(function () { return nxSimulacaoVista(u, req); });
  if (a === 'baixarMaterial') return nxBaixarMaterial(req);
  if (a === 'enviarMaterial') { nxExigirDiretor(u); return nxComTrava(function () { return nxEnviarMaterial(u, req); }); }
  if (a === 'salvarMaterial') { nxExigirDiretor(u); return nxComTrava(function () { return nxSalvarMaterial(req); }); }
  if (a === 'solicitarNF') return nxComTrava(function () { return nxSolicitarNF(u, req); });
  if (a === 'registrarNF') return nxComTrava(function () { return nxRegistrarNF(u, req); });
  if (a === 'baixarNF') return nxBaixarNF(u, req);
  if (a === 'novidades') return nxNovidades(u);
  if (a === 'salvarAtividade') return nxComTrava(function () { return nxSalvarAtividade(u, req); });
  if (a === 'acaoAtividade') return nxComTrava(function () { return nxAcaoAtividade(u, req); });
  if (a === 'entregaAtividade') return nxComTrava(function () { return nxEntregaAtividade(u, req); });
  if (a === 'comentarAtividade') return nxComTrava(function () { return nxComentarAtividade(u, req); });
  if (a === 'atividadeVista') return nxComTrava(function () { return nxAtividadeVista(u, req); });
  if (a === 'baixarAnexo') return nxBaixarAnexo(u, req);
  if (a === 'correcaoVista') return nxComTrava(function () { return nxCorrecaoVista(u, req); });
  if (a === 'salvarCliente') return nxComTrava(function () { return nxSalvarCliente(u, req); });
  if (a === 'crmBuscar') return nxCrmBuscar(u, req);
  if (a === 'crmCarregar') return nxCrmCarregar(u);
  if (a === 'crmCadastrar') return nxComTrava(function () { return nxCrmCadastrar(u, req); });
  if (a === 'crmMudar') return nxComTrava(function () { return nxCrmMudar(u, req); });
  if (a === 'crmComentar') return nxComTrava(function () { return nxCrmComentar(u, req); });
  if (a === 'crmLido') return nxComTrava(function () { return nxCrmLido(u, req); });
  if (a === 'crmDescricao') return nxComTrava(function () { return nxCrmDescricao(u, req); });
  if (a === 'crmSalvarContato') return nxComTrava(function () { return nxCrmSalvarContato(u, req); });
  if (a === 'condominios') return nxCondominios(u, req);
  if (a === 'salvarCondominio') return nxComTrava(function () { return nxSalvarCondominio(u, req); });
  if (a === 'condFoto') return nxComTrava(function () { return nxCondFoto(u, req); });
  if (a === 'condBaixarFoto') return nxCondBaixarFoto(u, req);
  if (a === 'condApagarFoto') return nxComTrava(function () { return nxCondApagarFoto(u, req); });
  if (a === 'apagarCondominio') return nxComTrava(function () { return nxApagarCondominio(u, req); });
  if (a === 'crmToques') return nxComTrava(function () { return nxCrmToques(u, req); });
  if (a === 'crmAssinaturas') return nxComTrava(function () { return nxCrmAssinaturas(u, req); });
  if (a === 'crmLigacao') return nxComTrava(function () { return nxCrmLigacao(u, req); });
  if (a === 'crmAnexar') return nxComTrava(function () { return nxCrmAnexar(u, req); });
  if (a === 'crmBaixarAnexo') return nxCrmBaixarAnexo(u, req);
  if (a === 'crmAnalise') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmAnalise(u, req); }); }
  if (a === 'crmParaBsc') return nxComTrava(function () { return nxCrmParaBsc(u, req); });
  if (a === 'crmMencaoVista') return nxComTrava(function () { return nxCrmMencaoVista(u, req); });
  if (a === 'crmMeuDia') return nxCrmMeuDia(u, req);
  if (a === 'crmProcurar') return nxCrmProcurar(u, req);
  if (a === 'crmCfgEditar') return nxCrmCfgEditar(u);
  if (a === 'crmSalvarCfg') return nxComTrava(function () { return nxCrmSalvarCfg(u, req); });
  if (a === 'crmSalvarKpi') return nxComTrava(function () { return nxCrmSalvarKpi(u, req); });
  if (a === 'crmSugestao') return nxComTrava(function () { return nxCrmSugestao(u, req); });
  if (a === 'crmSugestoes') return nxCrmSugestoes(u, req);
  if (a === 'crmExcluirEvento') return nxComTrava(function () { return nxCrmExcluirEvento(u, req); });
  if (a === 'crmMensagens') return nxComTrava(function () { return nxCrmMensagens(u, req); });
  if (a === 'crmImportarConversa') return nxComTrava(function () { return nxCrmImportarConversa(u, req); });
  if (a === 'crmConversa') return nxCrmConversa(u, req);
  if (a === 'crmKpi') return nxComTrava(function () { return nxCrmKpi(u, req); });
  if (a === 'crmPedirAcesso') return nxComTrava(function () { return nxCrmPedirAcesso(u, req); });
  if (a === 'crmLiberarAcesso') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmLiberarAcesso(u, req); }); }
  if (a === 'crmObsMsg') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmObsMsg(u, req); }); }
  if (a === 'crmMidias') return nxCrmMidias(u);
  if (a === 'crmSalvarMidia') return nxComTrava(function () { return nxCrmSalvarMidia(u, req); });
  if (a === 'crmApagarMidia') return nxComTrava(function () { return nxCrmApagarMidia(u, req); });
  if (a === 'crmBaixarMidia') return nxCrmBaixarMidia(u, req);
  if (a === 'crmCalcConfig') return nxCrmCalcConfig(u);
  if (a === 'crmCalcular') return nxCrmCalcular(u, req);
  if (a === 'crmMetas') return nxCrmMetas(u, req);
  if (a === 'crmExplicacoes') return nxCrmExplicacoes();
  if (a === 'crmSalvarExplicacao') return nxComTrava(function () { return nxCrmSalvarExplicacao(u, req); });
  if (a === 'crmSalvarMetas') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmSalvarMetas(u, req); }); }
  if (a === 'crmLigarOrcamentos') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmLigarOrcamentos(u, req); }); }
  if (a === 'crmLeadsAtualizar') return nxComTrava(function () { return nxLeadsImportar(u, req); });
  if (a === 'crmLeadsConfig') { nxExigirDiretor(u); return nxComTrava(function () { return nxLeadsSalvarCfg(u, req); }); }
  if (a === 'crmLeadsGatilho') { nxExigirDiretor(u); return nxLeadsInstalarGatilho(); }
  if (a === 'crmImportarAsana') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmImportarAsana(u, req); }); }
  if (a === 'crmCriarNegocios') { nxExigirDiretor(u); return nxComTrava(function () { return nxCrmCriarNegocios(u); }); }
  if (a === 'supaStatus') { nxExigirDiretor(u); return nxSupaStatus(); }
  if (a === 'supaSalvarChave') { nxExigirDiretor(u); return nxSupaSalvarChave(req); }
  if (a === 'supaCopiar') { nxExigirDiretor(u); return nxComTrava(function () { return nxSupaCopiar(u); }); }
  if (a === 'importarClientes') { nxExigirDiretor(u); return nxComTrava(function () { return nxImportarClientes(u); }); }
  if (a === 'salvarConfig') { nxExigirDiretor(u); return nxComTrava(function () { return nxSalvarConfig(req.config); }); }
  if (a === 'salvarUsuario') { nxExigirDiretor(u); return nxComTrava(function () { return nxSalvarUsuario(req.usuario); }); }
  throw new Error('Ação desconhecida: ' + a);
}

/* ---------- planilha ---------- */
function nxAba(nome) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.appendRow(NX_ABAS[nome]);
    sh.setFrozenRows(1);
  }
  return sh;
}
function nxLer(nome) {
  var sh = nxAba(nome), vals = sh.getDataRange().getValues(), col = NX_ABAS[nome].length - 1, out = [];
  for (var i = 1; i < vals.length; i++) {
    var j = vals[i][col];
    if (!j) continue;
    try { var o = JSON.parse(j); o._linha = i + 1; out.push(o); } catch (err) {}
  }
  return out;
}
function nxLinha(nome, o) {
  var h = NX_ABAS[nome], limpo = {}, k;
  for (k in o) if (k !== '_linha') limpo[k] = o[k];
  return h.map(function (c) { return c === 'json' ? JSON.stringify(limpo) : (o[c] == null ? '' : o[c]); });
}
function nxGravar(nome, o) {
  var sh = nxAba(nome), linha = nxLinha(nome, o);
  if (o._linha) sh.getRange(o._linha, 1, 1, linha.length).setValues([linha]);
  else { sh.appendRow(linha); o._linha = sh.getLastRow(); }
  return o;
}
function nxComTrava(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------- segurança ---------- */
function nxSegredo() {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty('NX_SEGREDO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('NX_SEGREDO', s); }
  return s;
}
function nxB64(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function nxHashPin(id, pin) {
  return nxB64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, nxSegredo() + '|' + id + '|' + String(pin)));
}
function nxToken(u) {
  var corpo = nxB64(JSON.stringify({ u: u.id, e: Date.now() + 30 * 24 * 3600 * 1000, d: nxCrmDia() }));
  return corpo + '.' + nxB64(Utilities.computeHmacSha256Signature(corpo, nxSegredo()));
}
function nxAutenticar(token) {
  var p = String(token || '').split('.');
  if (p.length !== 2 || nxB64(Utilities.computeHmacSha256Signature(p[0], nxSegredo())) !== p[1]) throw new Error('SESSAO: faça login novamente.');
  var dados = JSON.parse(nxDecodificar(p[0]));
  if (dados.e < Date.now()) throw new Error('SESSAO: sua sessão expirou, faça login novamente.');
  var u = nxLer('Usuarios').filter(function (x) { return x.id === dados.u; })[0];
  if (!u || !u.ativo) throw new Error('SESSAO: usuário inativo.');
  /* vendedor: o primeiro acesso de cada dia pede a senha (o token só vale no dia em que foi criado) */
  if (nxMonitorado(u) && dados.d !== nxCrmDia()) throw new Error('SESSAO: bom dia! Digite sua senha para iniciar a sessão de hoje.');
  return u;
}
function nxDecodificar(s) {
  while (s.length % 4) s += '=';
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString();
}
function nxPublico(u) {
  return { id: u.id, nome: u.nome, papel: u.papel, ativo: u.ativo, login: u.login || '', email: u.email || '', cpf: u.cpf || '', perfil: u.perfil || '',
           modulos: u.modulos || [], tipos: u.tipos || [], comissaoPropria: !!u.comissaoPropria, comissaoRegras: u.comissaoRegras || [], senhaTemporaria: !!u.senhaTemporaria };
}
function nxUsuario(id, lista) { return (lista || nxLer('Usuarios')).filter(function (x) { return x.id === id; })[0] || null; }
/* login: letras minúsculas, números, ponto, hífen e sublinhado */
function nxLoginDe(s) { return nxNormNome(s).replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '').replace(/\.{2,}/g, '.').replace(/^\.|\.$/g, '').slice(0, 30); }
function nxCpfValido(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (var t = 9; t < 11; t++) { var s = 0; for (var i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (((s * 10) % 11) % 10 !== +c[t]) return false; }
  return true;
}
function nxExigirDiretor(u) { if (u.papel !== 'diretor') throw new Error('Apenas a Diretoria pode fazer isso.'); }
function nxNormNome(s) { return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

function nxPrimeiroAcesso(req) {
  return nxComTrava(function () {
    if (nxLer('Usuarios').length) throw new Error('O primeiro acesso já foi feito. Entre com seu login e senha.');
    var senha = req.senha != null ? req.senha : req.pin;
    nxValidarPin(senha);
    if (!String(req.nome || '').trim()) throw new Error('Informe o nome.');
    var u = { id: Utilities.getUuid(), nome: String(req.nome).trim(), papel: 'diretor', ativo: true, criadoEm: new Date().toISOString() };
    u.login = nxLoginDe(u.nome); u.pinHash = nxHashPin(u.id, senha);
    nxGravar('Usuarios', u);
    return nxLogin(req);
  });
}
function nxValidarPin(senha) { var s = String(senha || ''); if (s.length < 4 || s.length > 64) throw new Error('A senha deve ter de 4 a 64 caracteres.'); }
function nxLogin(req) {
  var quem = String(req.login != null ? req.login : req.nome || '').trim(), senha = req.senha != null ? req.senha : req.pin;
  var cache = CacheService.getScriptCache(), chave = 'tent_' + nxNormNome(quem).slice(0, 80), tent = +(cache.get(chave) || 0);
  if (tent >= 5) throw new Error('Muitas tentativas. Aguarde 10 minutos.');
  var n = nxNormNome(quem), us = nxLer('Usuarios').filter(function (x) { return x.ativo; });
  var u = us.filter(function (x) { return (x.login && x.login === n) || nxNormNome(x.nome) === n || (x.email && nxNormNome(x.email) === n); })[0];
  /* tolerante: "catarinamaia" encontra "catarina.maia" (ignora ponto, espaço, hífen), desde que só uma pessoa combine */
  if (!u) { var cn = nxCompacto(n), cs = us.filter(function (x) { return cn && (nxCompacto(x.login) === cn || nxCompacto(x.nome) === cn); }); if (cs.length === 1) u = cs[0]; }
  if (!u || u.pinHash !== nxHashPin(u.id, senha)) {
    cache.put(chave, String(tent + 1), 600);
    throw new Error('Login ou senha incorretos.');
  }
  cache.remove(chave);
  var r = { ok: true, token: nxToken(u), usuario: nxPublico(u) };
  if (nxMonitorado(u)) r.sessao = nxComTrava(function () { var x = nxSessaoIniciar(u, req.origem, 'login'), o = nxSessaoResumo(u, x.ses); o.nova = x.nova; return o; });
  return r;
}

function nxCompacto(s) { return nxNormNome(s).replace(/[^a-z0-9]/g, ''); }
/* a própria pessoa troca a senha (precisa da senha atual) */
function nxTrocarSenha(u, req) {
  var eu = nxUsuario(u.id);
  if (!eu || eu.pinHash !== nxHashPin(eu.id, req.atual)) throw new Error('A senha atual não confere.');
  nxValidarPin(req.nova);
  eu.pinHash = nxHashPin(eu.id, req.nova); eu.senhaTemporaria = false; eu.senhaTrocadaEm = new Date().toISOString();
  nxGravar('Usuarios', eu);
  return { ok: true, usuario: nxPublico(eu) };
}
/* RECUPERAR O ACESSO DA DIRETORIA — rode esta função no editor do Apps Script
   (selecione "redefinirSenhaDiretoria" ao lado de "Depurar" e clique em Executar).
   Ela cria uma senha temporária para a Diretoria (a primeira cadastrada, ou o login informado)
   e mostra no Registro de execução. Só quem edita este projeto consegue rodar. Depois de entrar,
   troque a senha no HUB (menu lateral → seu nome → Trocar minha senha). */
function redefinirSenhaDiretoria(login) {
  return nxComTrava(function () {
    var ds = nxLer('Usuarios').filter(function (x) { return x.papel === 'diretor'; }).sort(function (a, b) { return String(a.criadoEm || '').localeCompare(String(b.criadoEm || '')); });
    if (typeof login === 'string' && login) { var c = nxCompacto(login); ds = ds.filter(function (x) { return nxCompacto(x.login) === c || nxCompacto(x.nome) === c; }); }
    var u = ds[0]; if (!u) throw new Error('Nenhum usuário da Diretoria encontrado.');
    var abc = 'abcdefghjkmnpqrstuvwxyz23456789', bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now()), t = '';
    for (var i = 0; i < 10; i++) t += abc.charAt((bytes[i] + 256) % abc.length);
    u.pinHash = nxHashPin(u.id, t); u.ativo = true; u.senhaTemporaria = true; if (!u.login) u.login = nxLoginDe(u.nome);
    nxGravar('Usuarios', u);
    CacheService.getScriptCache().removeAll(['tent_' + nxNormNome(u.login), 'tent_' + nxNormNome(u.nome), 'tent_' + nxCompacto(u.login)]);
    Logger.log('Login: ' + u.login + '   (ou o nome: ' + u.nome + ')');
    Logger.log('Senha temporária: ' + t);
    Logger.log('Entre no HUB SOMMAR e troque em: menu lateral → seu nome → Trocar minha senha.');
    return u.login;
  });
}

/* ---------- dados ---------- */
function nxConfig() {
  var c = nxLer('Config').filter(function (x) { return x.chave === 'config'; })[0];
  return NX_CALC.mesclar(c ? c.valor : {});
}
function nxCarregar(u) {
  var dir = u.papel === 'diretor';
  var orcs = nxLer('Orcamentos').filter(function (o) { return !o.excluido && (dir || o.vendedorId === u.id); });
  var fats = nxLer('Faturamentos').filter(function (f) { return !f.excluido && (dir || f.vendedorId === u.id); });
  var usuarios = dir ? nxLer('Usuarios').map(nxPublico) : [nxPublico(u)];
  var materiais = nxLer('Materiais').filter(function (m) { return !m.removido && (dir || m.ativo !== false); }).sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });
  if (dir) nxCrmMigrarSugestoes();
  var correcoes = nxLer('Correcoes').filter(function (c) { return dir || c.porId === u.id; });
  var simulacoes = nxLer('Simulacoes').filter(function (x) { return !x.removida && (dir || x.vendedorId === u.id); });
  var gestores = nxLer('Usuarios').filter(function (x) { return x.ativo && x.papel === 'diretor'; }).map(function (x) { return { id: x.id, nome: x.nome }; });
  var meus = {}; orcs.forEach(function (o) { if (o.dados && o.dados.clienteId) meus[o.dados.clienteId] = true; });
  var clientes = nxLer('Clientes').filter(function (c) { return !c.excluido && (dir || c.vendedorId === u.id || meus[c.id]); });
  var notas = !dir && nxPodeNotas(u) ? nxLer('Faturamentos').filter(function (f) { return !f.excluido && f.nf; }).map(function (f) { return nxNotaResumo(f); }) : [];
  return { ok: true, usuario: nxPublico(u), config: nxConfig(), orcamentos: orcs, faturamentos: fats, usuarios: usuarios, materiais: materiais, correcoes: correcoes,
           simulacoes: simulacoes, gestores: gestores, clientes: clientes, notas: notas, atividades: nxAtividadesDe(u), equipe: nxEquipe(), agora: new Date().toISOString() };
}
function nxResumo(o, cfg, vend) {
  var d = o.dados || {}, a = NX_CALC.analise(d, cfg, null, vend || nxUsuario(o.vendedorId));
  o.tipo = a.tipo; o.categoria = d.categoria || '';
  o.numero = d.numero; o.cliente = d.cliente || ''; o.telefone = d.telefone || ''; o.local = d.local || ''; o.projeto = d.projeto || '';
  o.emissao = d.emissao || ''; o.validadeDias = NX_CALC.num(d.validadeDias);
  var em = String(d.emissao || '').split('-');
  if (em.length === 3) { var v = new Date(+em[0], +em[1] - 1, +em[2] + o.validadeDias); o.validade = v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2); }
  o.total = a.total; o.desconto = a.desc; o.nomeDesconto = a.nomeDesc; o.valorFinal = a.final; o.area = a.area; o.valorM2 = a.valorM2;
  o.m2Efetivo = a.m2ef; o.ref = a.ref; o.comissaoSimulada = a.comissao; o.precisaAutorizacao = a.precisaAutorizacao; o.asanaUrl = d.asanaUrl || '';
  o.simulacao = (d.simulacao || []).filter(function (p) { return p && p.forma; });
  return o;
}
function nxSalvarOrcamento(u, req) {
  var cfg = nxConfig(), d = req.dados || {}, todos = nxLer('Orcamentos'), agora = new Date().toISOString(), o;
  var dono = function (x) { return u.papel === 'diretor' || x.vendedorId === u.id; };
  if (req.id) {
    o = todos.filter(function (x) { return x.id === req.id; })[0];
    if (!o || !dono(o)) throw new Error('Orçamento não encontrado.');
    if (o.status === 'faturado') throw new Error('Este orçamento já foi faturado e não pode mais ser alterado. Use "Duplicar" para criar outro a partir dele.');
  } else {
    o = { id: Utilities.getUuid(), criadoEm: agora, vendedorId: u.id, vendedor: u.nome, versao: 1 };
    if (req.atualizaDe) {
      var ant = todos.filter(function (x) { return x.id === req.atualizaDe; })[0];
      if (!ant || !dono(ant)) throw new Error('Orçamento anterior não encontrado.');
      if (ant.status === 'faturado') throw new Error('Esse orçamento já foi faturado.');
      var grupo = todos.filter(function (x) { return x.grupo === ant.grupo; });
      o.grupo = ant.grupo; o.vendedorId = ant.vendedorId; o.vendedor = ant.vendedor;
      o.versao = Math.max.apply(null, grupo.map(function (x) { return x.versao || 1; })) + 1;
      o.anteriorId = ant.id; /* as versões anteriores continuam valendo */
    } else o.grupo = o.id;
  }
  var vend = o.vendedorId === u.id ? u : nxUsuario(o.vendedorId);
  if (u.papel !== 'diretor' && NX_CALC.tiposPermitidos(cfg, u).indexOf(NX_CALC.tipoDe(d)) < 0) throw new Error('Você não tem acesso a este tipo de orçamento. Fale com a Diretoria.');
  var cli = nxClienteDoOrcamento(u, d, vend);
  o.dados = d; o.atualizadoEm = agora;
  if (req.pdf) { o.status = 'pdf'; o.pdfEm = agora; } else o.status = 'rascunho';
  nxResumo(o, cfg, vend);
  o.clienteId = d.clienteId || '';
  nxGravar('Orcamentos', o);
  return { ok: true, orcamento: o, cliente: cli };
}
/* dados do documento de faturamento (editáveis ao faturar): 1 ou 2 tomadores, endereço completo da aplicação e projeto.
   Telefone e nome obrigatórios; CPF/CNPJ e e-mail opcionais (no PDF aparece "-" quando vazio). */
function nxDocFat(doc) {
  if (!doc || !doc.tomadores || !doc.tomadores.length) return null;
  var lim = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n || 200); };
  var ts = doc.tomadores.slice(0, 2).map(function (t, i) {
    var x = { nome: lim(t.nome), documento: nxDig(t.documento).slice(0, 14), telefone: lim(t.telefone, 40), email: lim(t.email, 120) }, q = 'da pessoa ' + (i + 1);
    if (!x.nome) throw new Error('Informe o nome ' + q + ' no documento de faturamento.');
    if (nxDig(x.telefone).length < 8) throw new Error('Informe o telefone ' + q + ' no documento de faturamento (obrigatório).');
    if (x.documento && x.documento.length !== 11 && x.documento.length !== 14) throw new Error('CPF/CNPJ ' + q + ' incompleto (ou deixe em branco).');
    if (x.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)) throw new Error('E-mail ' + q + ' inválido (ou deixe em branco).');
    return x;
  });
  var d = { tomadores: ts, dividido: ts.length === 2, endereco: lim(doc.endereco, 400), projeto: lim(doc.projeto), contato: lim(doc.contato) };
  if (!d.endereco) throw new Error('Informe o endereço completo da aplicação.');
  return d;
}
/* quem paga cada pagamento quando o faturamento é dividido entre 2 pessoas */
function nxPagadores(doc, pags, aPags) {
  aPags.forEach(function (p, i) { if (doc && doc.dividido) p.tomador = (pags[i] && +pags[i].tomador === 1) ? 1 : 0; else delete p.tomador; });
  if (doc && doc.dividido && (!aPags.some(function (p) { return p.tomador === 0; }) || !aPags.some(function (p) { return p.tomador === 1; })))
    throw new Error('Faturamento dividido: escolha quais pagamentos são da pessoa 1 e quais são da pessoa 2 (cada uma precisa de pelo menos um).');
}
function nxDocFaturamento(u, req) {
  var fats = nxLer('Faturamentos'), f = fats.filter(function (x) { return x.id === req.id; })[0];
  if (!f || (u.papel !== 'diretor' && f.vendedorId !== u.id)) throw new Error('Faturamento não encontrado.');
  var doc = nxDocFat(req.doc); if (!doc) throw new Error('Informe os dados do documento.');
  var pags = (f.pagamentos || []).map(function (p, i) { return { tomador: (req.pagadores || [])[i] }; });
  nxPagadores(doc, pags, f.pagamentos || []);
  f.doc = doc; f.docEditadoEm = new Date().toISOString(); f.docEditadoPor = u.nome;
  nxGravar('Faturamentos', f);
  return { ok: true, faturamento: f };
}
function nxFaturar(u, req) {
  var cfg = nxConfig(), todos = nxLer('Orcamentos'), o = todos.filter(function (x) { return x.id === req.id; })[0];
  if (!o || (u.papel !== 'diretor' && o.vendedorId !== u.id)) throw new Error('Orçamento não encontrado.');
  if (o.status === 'faturado') throw new Error('Este orçamento já foi faturado.');
  if (todos.some(function (x) { return x.grupo === o.grupo && x.id !== o.id && x.status === 'faturado' && !x.excluido; })) throw new Error('Outra versão deste orçamento já foi faturada.');
  var pags = nxPagamentosValidos(req.pagamentos), aj = nxAjustes(req.ajustes, u), agora = new Date().toISOString(), doc = nxDocFat(req.doc);
  var dados = aj ? NX_CALC.aplicarAjustes(o.dados, aj, cfg) : o.dados, vend = nxUsuario(o.vendedorId);
  var a = NX_CALC.analise(dados, cfg, pags, vend);
  if (Math.abs(a.somaPag - a.final) > 0.009) throw new Error('A soma dos pagamentos (' + a.somaPag.toFixed(2) + ') precisa ser igual ao valor final (' + a.final.toFixed(2) + ').');
  nxPagadores(doc, pags, a.pagamentos);
  var datas = a.pagamentos.map(function (p) { return p.data; }).sort();
  var f = {
    id: Utilities.getUuid(), orcamentoId: o.id, grupo: o.grupo, orcamento: o.id, numero: o.numero, versao: o.versao, vendedorId: o.vendedorId, vendedor: o.vendedor,
    cliente: o.cliente, telefone: o.telefone, local: o.local, projeto: o.projeto, orcCriadoEm: (todos.filter(function (x) { return x.grupo === o.grupo; }).map(function (x) { return x.criadoEm; }).sort()[0] || o.criadoEm),
    total: a.total, desconto: a.desc, nomeDesconto: a.nomeDesc, valorFinal: a.final, area: a.area, valorM2: a.valorM2, m2Efetivo: a.m2ef, ref: a.ref,
    taxas: a.taxas, liquido: a.liquido, fixos: a.fixos, baseComissao: a.baseComissao, comissaoPct: a.comissaoPct, comissao: a.comissao, pagamentos: a.pagamentos,
    tipo: a.tipo, regra: a.regra, baseCalculo: a.baseCalculo, baseExibida: a.baseExibida, comissaoPctExibido: a.comissaoPctExibido, perfil: a.perfil,
    modelo: a.modelo, exc: a.exc, deslocamento: a.deslocamento, produto: a.produto,
    agenda: NX_CALC.agenda(a.pagamentos, cfg), modoParcelado: cfg.modoParcelado, primeiroPagamento: datas[0], faturadoEm: agora, faturadoPor: u.nome, obs: String(req.obs || ''),
    ajustes: aj ? [aj] : [], doc: doc, vendedorPapel: vend ? vend.papel : ''
  };
  nxGravar('Faturamentos', f);
  nxAtualizarOrcDoFaturamento(o, dados, a, aj, cfg, u, 'Faturado');
  o.status = 'faturado'; o.faturamentoId = f.id; o.faturadoEm = agora;
  nxGravar('Orcamentos', o);
  try { nxCondAtividadeFaturado(u, o); } catch (eC) {}
  return { ok: true, faturamento: f, orcamento: o };
}
function nxSalvarConfig(cfg) {
  cfg = cfg || {};
  for (var k in (cfg.perfis || {})) if (cfg.perfis[k]) cfg.perfis[k].regras = nxRegrasValidas(cfg.perfis[k].regras);
  var linha = nxLer('Config').filter(function (x) { return x.chave === 'config'; })[0] || { chave: 'config' };
  linha.valor = NX_CALC.mesclar(cfg); linha.atualizadoEm = new Date().toISOString();
  nxGravar('Config', linha);
  return { ok: true, config: linha.valor };
}
function nxSalvarUsuario(dados) {
  var todos = nxLer('Usuarios'), cfg = nxConfig(), u;
  var nome = String(dados.nome || '').trim();
  if (!nome) throw new Error('Informe o nome.');
  var igual = todos.filter(function (x) { return nxNormNome(x.nome) === nxNormNome(nome) && x.id !== dados.id; })[0];
  if (igual) throw new Error('Já existe um usuário com esse nome.');
  if (dados.id) { u = todos.filter(function (x) { return x.id === dados.id; })[0]; if (!u) throw new Error('Usuário não encontrado.'); }
  else { if (!dados.senha && !dados.pin) throw new Error('Defina uma senha para o novo acesso.'); u = { id: Utilities.getUuid(), criadoEm: new Date().toISOString() }; }
  /* login único (gerado do nome se vier vazio) */
  var login = nxLoginDe(dados.login || u.login || nome);
  if (login.length < 3) throw new Error('O login precisa ter pelo menos 3 letras ou números.');
  if (todos.some(function (x) { return x.id !== u.id && (x.login || nxLoginDe(x.nome)) === login; })) throw new Error('Já existe alguém com o login "' + login + '".');
  var email = String(dados.email || '').trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('E-mail inválido.');
  var cpf = String(dados.cpf || '').replace(/\D/g, '');
  if (cpf && !nxCpfValido(cpf)) throw new Error('CPF inválido.');
  if (cpf && todos.some(function (x) { return x.id !== u.id && x.cpf === cpf; })) throw new Error('Já existe alguém com esse CPF.');
  u.nome = nome; u.login = login; u.email = email; u.cpf = cpf;
  u.papel = ['diretor', 'vendedor', 'representante'].indexOf(dados.papel) >= 0 ? dados.papel : 'vendedor';
  u.perfil = dados.perfil && cfg.perfis[dados.perfil] ? dados.perfil : (u.papel === 'representante' ? 'representante' : 'vendedor');
  u.ativo = dados.ativo !== false;
  var mods = Object.keys(NX_CALC.CONFIG_PADRAO.modulos);
  u.modulos = (dados.modulos || []).filter(function (m) { return mods.indexOf(m) >= 0; });
  u.tipos = (dados.tipos || []).filter(function (t) { return NX_CALC.TIPOS.indexOf(t) >= 0; });
  u.comissaoPropria = !!dados.comissaoPropria;
  u.comissaoRegras = nxRegrasValidas(dados.comissaoRegras);
  if (u.comissaoPropria && !u.comissaoRegras.length) throw new Error('Inclua pelo menos uma regra de comissão própria, ou use as regras do perfil.');
  var senha = dados.senha != null && dados.senha !== '' ? dados.senha : dados.pin;
  if (senha) { nxValidarPin(senha); u.pinHash = nxHashPin(u.id, senha); }
  var diretores = todos.filter(function (x) { return x.id !== u.id && x.papel === 'diretor' && x.ativo; });
  if (!diretores.length && (u.papel !== 'diretor' || !u.ativo)) throw new Error('É preciso manter pelo menos um(a) diretor(a) ativo(a).');
  nxGravar('Usuarios', u);
  return { ok: true, usuario: nxPublico(u) };
}
function nxRegrasValidas(regras) {
  return (regras || []).filter(function (r) { return r && (r.pct === '' || r.pct == null || isFinite(NX_CALC.num(r.pct))); }).slice(0, 40).map(function (r) {
    return { tipo: NX_CALC.TIPOS.indexOf(r.tipo) >= 0 ? r.tipo : '*', descDe: NX_CALC.num(r.descDe), descAte: r.descAte === '' || r.descAte == null ? '' : NX_CALC.num(r.descAte),
             pct: r.pct === '' || r.pct == null ? '' : NX_CALC.num(r.pct), base: r.base === 'final' ? 'final' : 'liquida' };
  });
}

/* ---------- notas fiscais ---------- */
function nxPodeNotas(u) { return u.papel === 'diretor' || (u.modulos || []).indexOf('notas') >= 0; }
/* prazo da nota: até o último dia do mês do faturamento */
function nxFimDoMes(iso) { var p = String(iso || '').slice(0, 10).split('-'); if (p.length < 2) return ''; var d = new Date(+p[0], +p[1], 0); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function nxDataLocal(iso) { var d = iso ? new Date(iso) : new Date(); return Utilities.formatDate(d, 'America/Recife', 'yyyy-MM-dd'); }
/* o que quem emite a nota precisa ver (sem comissão) */
function nxNotaResumo(f) {
  var o = nxLer('Orcamentos').filter(function (x) { return x.id === f.orcamentoId; })[0], c = o && o.dados && o.dados.clienteId ? nxLer('Clientes').filter(function (x) { return x.id === o.dados.clienteId; })[0] : null;
  return { id: f.id, orcamentoId: f.orcamentoId, numero: f.numero, versao: f.versao, cliente: f.cliente, telefone: f.telefone, local: f.local, vendedor: f.vendedor, vendedorId: f.vendedorId,
           valorFinal: f.valorFinal, faturadoEm: f.faturadoEm, primeiroPagamento: f.primeiroPagamento, pagamentos: (f.pagamentos || []).map(function (p) { var x = { forma: p.forma, valor: p.valor, data: p.data }; if (p.tomador != null) x.tomador = p.tomador; return x; }),
           doc: f.doc || null, nf: f.nf, clienteCad: c ? { nome: c.nome, documento: c.documento, email: c.email, endereco: c.endereco, bairro: c.bairro, cidade: c.cidade, uf: c.uf, cep: c.cep, telefone: c.telefone } : null };
}
function nxFatDe(u, id, paraEmitir) {
  var f = nxLer('Faturamentos').filter(function (x) { return x.id === id && !x.excluido; })[0];
  if (!f || !(u.papel === 'diretor' || f.vendedorId === u.id || (paraEmitir && nxPodeNotas(u)))) throw new Error('Faturamento não encontrado.');
  return f;
}
function nxSolicitarNF(u, req) {
  var f = nxFatDe(u, req.id, true), agora = new Date().toISOString();
  if (req.cancelar) {
    if (!f.nf || f.nf.status === 'emitida') throw new Error('Não há solicitação de nota para cancelar.');
    f.nfHistorico = (f.nfHistorico || []).concat([{ em: agora, por: u.nome, acao: 'cancelada', nf: f.nf }]); delete f.nf;
  } else {
    if (f.nf) throw new Error(f.nf.status === 'emitida' ? 'A nota fiscal já foi emitida.' : 'A nota fiscal já foi solicitada.');
    f.nf = { status: 'solicitada', solicitadaEm: agora, solicitadaPor: u.nome, solicitadaPorId: u.id, prazo: nxFimDoMes(nxDataLocal(f.faturadoEm)), obs: String(req.obs || '').trim().slice(0, 1000) };
  }
  nxGravar('Faturamentos', f);
  return { ok: true, faturamento: nxPodeNotas(u) || f.vendedorId === u.id ? f : nxNotaResumo(f), nota: nxNotaResumo(f) };
}
function nxPastaNotas() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NX_PASTA_NOTAS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder('Nanolux · Notas fiscais');
  p.setProperty('NX_PASTA_NOTAS', pasta.getId());
  return pasta;
}
function nxRegistrarNF(u, req) {
  if (!nxPodeNotas(u)) throw new Error('Você não tem acesso para emitir notas fiscais.');
  var f = nxFatDe(u, req.id, true), agora = new Date().toISOString(), numero = String(req.numero || '').trim();
  if (!numero) throw new Error('Informe o número da nota fiscal.');
  var nf = f.nf || { status: 'solicitada', solicitadaEm: agora, solicitadaPor: u.nome, solicitadaPorId: u.id, prazo: nxFimDoMes(nxDataLocal(f.faturadoEm)) };
  if (req.base64) {
    var bytes = Utilities.base64Decode(req.base64);
    if (bytes.length < 5 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') throw new Error('O arquivo da nota precisa ser um PDF.');
    var nomeArq = ('NF ' + numero.replace(/^nf[\s.º°nº-]*/i, '') + ' - ' + (f.cliente || '') + ' - ' + (f.numero || '')).replace(/[\\\/:*?"<>|]+/g, '-').slice(0, 120) + '.pdf';
    if (nf.arquivoId) { try { DriveApp.getFileById(nf.arquivoId).setTrashed(true); } catch (e) {} }
    var arq = nxPastaNotas().createFile(Utilities.newBlob(bytes, 'application/pdf', nomeArq));
    nf.arquivoId = arq.getId(); nf.nomeArquivo = nomeArq; nf.tamanho = bytes.length;
  } else if (!nf.arquivoId) throw new Error('Anexe o PDF da nota fiscal.');
  nf.status = 'emitida'; nf.numero = numero; nf.emitidaEm = agora; nf.emitidaPor = u.nome; nf.emitidaPorId = u.id;
  if (req.obsEmissao != null) nf.obsEmissao = String(req.obsEmissao).trim().slice(0, 1000);
  f.nf = nf; nxGravar('Faturamentos', f);
  return { ok: true, faturamento: u.papel === 'diretor' || f.vendedorId === u.id ? f : null, nota: nxNotaResumo(f) };
}
function nxBaixarNF(u, req) {
  var f = nxFatDe(u, req.id, true);
  if (!f.nf || !f.nf.arquivoId) throw new Error('A nota fiscal ainda não foi anexada.');
  var arq = DriveApp.getFileById(f.nf.arquivoId);
  return { ok: true, nome: f.nf.nomeArquivo || 'Nota fiscal.pdf', base64: Utilities.base64Encode(arq.getBlob().getBytes()) };
}

/* ---------- clientes ---------- */
function nxDig(s) { return String(s || '').replace(/\D/g, ''); }
function nxMesmoCliente(c, nome, tel) {
  if (nxNormNome(c.nome) !== nxNormNome(nome)) return false;
  var a = nxDig(c.telefone), b = nxDig(tel);
  return !a || !b || a.slice(-8) === b.slice(-8);
}
function nxClienteLimpo(c, dados) {
  ['nome', 'telefone', 'email', 'documento', 'endereco', 'bairro', 'cidade', 'uf', 'cep', 'contato', 'obs'].forEach(function (k) { if (dados[k] != null) c[k] = String(dados[k]).trim().slice(0, k === 'obs' ? 2000 : 200); });
  c.uf = String(c.uf || '').toUpperCase().slice(0, 2);
  c.documento = nxDig(c.documento) ? nxDig(c.documento) : '';
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) throw new Error('E-mail do cliente inválido.');
  return c;
}
function nxSalvarCliente(u, req) {
  var d = req.cliente || {}, todos = nxLer('Clientes'), c, agora = new Date().toISOString();
  if (!String(d.nome || '').trim()) throw new Error('Informe o nome do cliente.');
  if (d.id) {
    c = todos.filter(function (x) { return x.id === d.id && !x.excluido; })[0];
    if (!c) throw new Error('Cliente não encontrado.');
    var temOrc = nxLer('Orcamentos').some(function (o) { return o.vendedorId === u.id && o.dados && o.dados.clienteId === c.id; });
    if (u.papel !== 'diretor' && c.vendedorId !== u.id && !temOrc) throw new Error('Cliente não encontrado.');
    if (req.excluir) {
      nxExigirDiretor(u);
      if (nxLer('Orcamentos').some(function (o) { return !o.excluido && o.dados && o.dados.clienteId === c.id; })) throw new Error('Este cliente tem orçamentos e não pode ser excluído.');
      c.excluido = true; c.excluidoEm = agora; nxGravar('Clientes', c); return { ok: true, cliente: c };
    }
  } else {
    var igual = todos.filter(function (x) { return !x.excluido && nxMesmoCliente(x, d.nome, d.telefone) && (u.papel === 'diretor' || x.vendedorId === u.id); })[0];
    if (igual && !req.forcarNovo) return { ok: true, cliente: igual, existente: true };
    c = { id: Utilities.getUuid(), criadoEm: agora, vendedorId: u.id, vendedor: u.nome };
  }
  nxClienteLimpo(c, d); c.atualizadoEm = agora;
  nxGravar('Clientes', c);
  return { ok: true, cliente: c };
}
/* acha o cliente do CRM de um orçamento que ainda não tem cliente ligado.
   1º pela tarefa do Asana (link do orçamento = tarefa importada), 2º pelo telefone
   (se houver mais de um cliente com o mesmo telefone, o de nome igual). Só nome não basta. */
function nxGidAsana(url) { var m = String(url || '').match(/\/task\/(\d+)/) || String(url || '').match(/\/(\d{10,})(?:\/f)?\/?$/); return m ? m[1] : ''; }
function nxCrmClienteDoOrc(o, clientes, negs) {
  var d = o.dados || {}, vivos = clientes.filter(function (x) { return !x.excluido; });
  var gid = nxGidAsana(o.asanaUrl || d.asanaUrl);
  if (gid) {
    var c = vivos.filter(function (x) { return x.asanaGid === gid || (x.asanaGids || []).indexOf(gid) >= 0; })[0];
    if (!c) { var n = negs.filter(function (x) { return !x.excluido && x.asana && x.asana.gid === gid; })[0]; if (n) c = vivos.filter(function (x) { return x.id === n.clienteId; })[0]; }
    if (c) return { cliente: c, via: 'asana' };
  }
  var tel = d.telefone || o.telefone, nome = d.cliente || o.cliente;
  var mt = vivos.filter(function (x) { return nxMesmoTelefone(x.telefone, tel); });
  if (mt.length > 1) mt = mt.filter(function (x) { return nxNormNome(x.nome) === nxNormNome(nome); }).concat(mt);
  if (mt.length) return { cliente: mt[0], via: 'telefone' };
  return null;
}
/* Diretoria: liga aos clientes do CRM (e aos negócios vindos do Asana) os orçamentos feitos antes do CRM.
   Com simular, só mostra o que faria. Rodar de novo não muda o que já está ligado. */
function nxCrmLigarOrcamentos(u, req) {
  var clientes = nxLer('Clientes'), negs = nxLer('Negocios'), orcs = nxLer('Orcamentos').filter(function (o) { return !o.excluido; });
  var vivo = {}; clientes.forEach(function (c) { if (!c.excluido) vivo[c.id] = c; });
  var itens = [], semPar = [], grupos = {};
  orcs.forEach(function (o) {
    var d = o.dados || {}; if (d.clienteId && vivo[d.clienteId]) return;
    var r = nxCrmClienteDoOrc(o, clientes, negs), g = o.grupo || o.id;
    if (!r) { if (!grupos['x' + g]) { grupos['x' + g] = 1; semPar.push({ numero: o.numero, cliente: String(d.cliente || o.cliente || '').trim(), telefone: d.telefone || o.telefone || '', vendedor: o.vendedor || '' }); } return; }
    var neg = nxCrmNegocioDe(r.cliente.id, negs);
    if (!grupos[g]) { grupos[g] = 1; itens.push({ numero: o.numero, orcamento: String(d.cliente || o.cliente || '').trim(), telefone: d.telefone || o.telefone || '', vendedor: o.vendedor || '', valor: o.valorFinal || 0,
      cliente: r.cliente.nome, clienteId: r.cliente.id, via: r.via, fase: neg ? neg.fase : '', responsavel: neg ? neg.responsavel : (r.cliente.vendedor || ''), nomeDiferente: nxNormNome(r.cliente.nome) !== nxNormNome(d.cliente || o.cliente) }); }
    if (!req.simular) { d.clienteId = r.cliente.id; o.dados = d; o.clienteId = r.cliente.id; nxGravar('Orcamentos', o); }
  });
  return { ok: true, simular: !!req.simular, itens: itens, semPar: semPar };
}
/* orçamento salvo sem cliente ligado: liga ao cliente do CRM (tarefa do Asana ou telefone), a um cliente igual (nome + telefone) ou cadastra */
function nxClienteDoOrcamento(u, d, vend) {
  var nome = String(d.cliente || '').trim(); if (!nome) return null;
  var todos = nxLer('Clientes'), donoId = (vend && vend.id) || u.id;
  if (d.clienteId) { var c0 = todos.filter(function (x) { return x.id === d.clienteId && !x.excluido; })[0]; if (c0) return null; }
  var gid = nxGidAsana(d.asanaUrl), c = gid ? (nxCrmClienteDoOrc({ dados: d }, todos, nxLer('Negocios')) || {}).cliente : null;
  if (!c) c = todos.filter(function (x) { return !x.excluido && nxMesmoCliente(x, nome, d.telefone) && (u.papel === 'diretor' || x.vendedorId === donoId); })[0];
  if (!c) c = todos.filter(function (x) { return !x.excluido && nxMesmoTelefone(x.telefone, d.telefone) && (u.papel === 'diretor' || x.vendedorId === donoId); })[0];
  if (!c) {
    var loc = String(d.local || '').split('/');
    c = { id: Utilities.getUuid(), criadoEm: new Date().toISOString(), vendedorId: donoId, vendedor: (vend && vend.nome) || u.nome, nome: nome, telefone: String(d.telefone || '').trim(), cidade: (loc[0] || '').trim(), uf: (loc[1] || '').trim().toUpperCase().slice(0, 2), origem: 'orcamento' };
    nxGravar('Clientes', c);
  }
  d.clienteId = c.id;
  return c;
}
/* cria os clientes a partir do histórico (um por nome + telefone) */
function nxImportarClientes(u) {
  var todos = nxLer('Clientes').filter(function (x) { return !x.excluido; }), novos = [], orcs = nxLer('Orcamentos').filter(function (o) { return !o.excluido; });
  orcs.sort(function (a, b) { return String(a.criadoEm).localeCompare(String(b.criadoEm)); }).forEach(function (o) {
    var d = o.dados || {}, nome = String(d.cliente || '').trim(); if (!nome) return;
    var c = todos.concat(novos).filter(function (x) { return nxMesmoCliente(x, nome, d.telefone); })[0];
    if (!c) {
      var loc = String(d.local || '').split('/');
      c = { id: Utilities.getUuid(), criadoEm: o.criadoEm || new Date().toISOString(), vendedorId: o.vendedorId, vendedor: o.vendedor, nome: nome, telefone: String(d.telefone || '').trim(), cidade: (loc[0] || '').trim(), uf: (loc[1] || '').trim().toUpperCase().slice(0, 2), origem: 'historico' };
      nxGravar('Clientes', c); novos.push(c);
    } else if (!c.telefone && d.telefone) { c.telefone = String(d.telefone).trim(); nxGravar('Clientes', c); }
  });
  return { ok: true, criados: novos.length, clientes: nxLer('Clientes').filter(function (x) { return !x.excluido; }) };
}

function nxVincularAsana(u, req) {
  var url = String(req.url || '').trim();
  if (url && !/^https?:\/\/\S+$/i.test(url)) throw new Error('O link precisa começar com https://');
  var todos = nxLer('Orcamentos'), o = todos.filter(function (x) { return x.id === req.id; })[0];
  if (!o || (u.papel !== 'diretor' && o.vendedorId !== u.id)) throw new Error('Orçamento não encontrado.');
  var alterados = [];
  todos.forEach(function (x) {
    if (x.grupo !== o.grupo) return;
    x.asanaUrl = url; x.dados = x.dados || {}; x.dados.asanaUrl = url;
    nxGravar('Orcamentos', x); alterados.push(x);
  });
  return { ok: true, orcamentos: alterados };
}
function nxPagamentosValidos(pagamentos) {
  var pags = (pagamentos || []).filter(function (p) { return p && p.forma && NX_CALC.num(p.valor) > 0; });
  if (!pags.length) throw new Error('Informe pelo menos uma forma de pagamento.');
  pags.forEach(function (p) { if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data || '')) throw new Error('Informe a data de cada pagamento.'); });
  return pags;
}
function nxAlterarFaturamento(u, req) {
  var motivo = String(req.motivo || '').trim();
  if (motivo.length < 5) throw new Error('Escreva o motivo da alteração.');
  var cfg = nxConfig(), fats = nxLer('Faturamentos'), f = fats.filter(function (x) { return x.id === req.id; })[0];
  if (!f || (u.papel !== 'diretor' && f.vendedorId !== u.id)) throw new Error('Faturamento não encontrado.');
  var o = nxLer('Orcamentos').filter(function (x) { return x.id === f.orcamentoId; })[0];
  if (!o) throw new Error('Orçamento do faturamento não encontrado.');
  var pags = nxPagamentosValidos(req.pagamentos), aj = nxAjustes(req.ajustes, u), doc = req.doc ? nxDocFat(req.doc) : (f.doc || null);
  var dados = aj ? NX_CALC.aplicarAjustes(o.dados, aj, cfg) : o.dados, a = NX_CALC.analise(dados, cfg, pags, nxUsuario(o.vendedorId));
  if (Math.abs(a.somaPag - a.final) > 0.009) throw new Error('A soma dos pagamentos (' + a.somaPag.toFixed(2) + ') precisa ser igual ao valor final (' + a.final.toFixed(2) + ').');
  nxPagadores(doc, pags, a.pagamentos); f.doc = doc;
  var antes = { pagamentos: f.pagamentos, taxas: f.taxas, liquido: f.liquido, baseComissao: f.baseComissao, comissao: f.comissao, comissaoPct: f.comissaoPct, m2Efetivo: f.m2Efetivo, obs: f.obs, valorFinal: f.valorFinal, area: f.area, desconto: f.desconto };
  var datas = a.pagamentos.map(function (p) { return p.data; }).sort();
  f.total = a.total; f.desconto = a.desc; f.nomeDesconto = a.nomeDesc; f.valorFinal = a.final; f.area = a.area; f.valorM2 = a.valorM2; f.ref = a.ref;
  f.pagamentos = a.pagamentos; f.taxas = a.taxas; f.liquido = a.liquido; f.fixos = a.fixos; f.baseComissao = a.baseComissao; f.comissaoPct = a.comissaoPct; f.comissao = a.comissao; f.m2Efetivo = a.m2ef; f.ref = a.ref; f.modelo = a.modelo; f.exc = a.exc; f.deslocamento = a.deslocamento;
  f.tipo = a.tipo; f.regra = a.regra; f.baseCalculo = a.baseCalculo; f.baseExibida = a.baseExibida; f.comissaoPctExibido = a.comissaoPctExibido; f.perfil = a.perfil;
  if (aj) { f.ajustes = f.ajustes || []; f.ajustes.push(aj); }
  f.agenda = NX_CALC.agenda(a.pagamentos, cfg); f.modoParcelado = cfg.modoParcelado; f.primeiroPagamento = datas[0];
  if (req.obs != null) f.obs = String(req.obs);
  f.historico = f.historico || [];
  f.historico.push({ em: new Date().toISOString(), por: u.nome, porId: u.id, motivo: motivo, antes: antes, ajuste: aj || null,
    depois: { pagamentos: f.pagamentos, taxas: f.taxas, liquido: f.liquido, baseComissao: f.baseComissao, comissao: f.comissao, comissaoPct: f.comissaoPct, m2Efetivo: f.m2Efetivo, obs: f.obs, valorFinal: f.valorFinal, area: f.area, desconto: f.desconto } });
  f.alteradoEm = new Date().toISOString();
  nxGravar('Faturamentos', f);
  nxAtualizarOrcDoFaturamento(o, dados, a, aj, cfg, u, 'Faturamento alterado: ' + motivo);
  nxGravar('Orcamentos', o);
  return { ok: true, faturamento: f, orcamento: o };
}

/* valida os ajustes do faturamento; exige observação interna quando houver área ou desconto a mais */
function nxAjustes(aj, u) {
  if (!NX_CALC.temAjustes(aj)) return null;
  var obs = String(aj.obsInterna || '').trim();
  if (obs.length < 5) throw new Error('Escreva a observação interna explicando a área ou o desconto a mais (o orçamento não foi alterado antes).');
  if (NX_CALC.num(aj.areaQtd) < 0 || NX_CALC.num(aj.descExtra) < 0) throw new Error('Os ajustes não podem ser negativos.');
  return { em: new Date().toISOString(), por: u.nome, areaQtd: NX_CALC.num(aj.areaQtd), areaValor: NX_CALC.num(aj.areaValor), areaRef: String(aj.areaRef || '').trim(), descExtra: NX_CALC.num(aj.descExtra), obsInterna: obs };
}
/* leva para o orçamento o que mudou no faturamento: itens/desconto ajustados e as formas de pagamento reais */
function nxAtualizarOrcDoFaturamento(o, dados, a, aj, cfg, u, nota) {
  var d = JSON.parse(JSON.stringify(dados || {}));
  if (a.final > 0) d.simulacao = a.pagamentos.map(function (p) { return { forma: p.forma, pct: String(Math.round(p.valor / a.final * 10000) / 100).replace('.', ',') }; });
  o.dados = d; nxResumo(o, cfg); o.atualizadoEm = new Date().toISOString();
  o.historicoFaturamento = o.historicoFaturamento || [];
  o.historicoFaturamento.push({ em: o.atualizadoEm, por: u.nome, nota: nota, ajuste: aj || null, valorFinal: a.final });
}
function nxExcluirFaturamento(u, req) {
  var motivo = String(req.motivo || '').trim();
  if (motivo.length < 5) throw new Error('Escreva o motivo da exclusão.');
  var f = nxLer('Faturamentos').filter(function (x) { return x.id === req.id; })[0];
  if (!f || f.excluido || (u.papel !== 'diretor' && f.vendedorId !== u.id)) throw new Error('Faturamento não encontrado.');
  var agora = new Date().toISOString();
  f.excluido = true; f.excluidoEm = agora; f.excluidoPor = u.nome; f.motivoExclusao = motivo;
  nxGravar('Faturamentos', f);
  var o = nxLer('Orcamentos').filter(function (x) { return x.id === f.orcamentoId; })[0];
  if (o && o.faturamentoId === f.id) {
    o.status = o.pdfEm ? 'pdf' : 'rascunho'; o.faturamentoId = ''; o.faturadoEm = ''; o.atualizadoEm = agora;
    o.historicoFaturamento = o.historicoFaturamento || [];
    o.historicoFaturamento.push({ em: agora, por: u.nome, nota: 'Faturamento excluído: ' + motivo, valorFinal: f.valorFinal });
    nxGravar('Orcamentos', o);
  }
  return { ok: true, faturamentoId: f.id, orcamento: o || null };
}

/* ---------- excluir orçamento (ex.: propostas repetidas) ---------- */
function nxExcluirOrcamento(u, req) {
  var todos = nxLer('Orcamentos'), o = todos.filter(function (x) { return x.id === req.id && !x.excluido; })[0];
  if (!o || (u.papel !== 'diretor' && o.vendedorId !== u.id)) throw new Error('Orçamento não encontrado.');
  if (o.status === 'faturado') throw new Error('Este orçamento está faturado. Exclua o faturamento primeiro.');
  var agora = new Date().toISOString(), alterados = [];
  o.excluido = true; o.excluidoEm = agora; o.excluidoPor = u.nome; o.motivoExclusao = String(req.motivo || '').trim();
  nxGravar('Orcamentos', o); alterados.push(o);
  /* se ele tinha substituído versões anteriores, a anterior volta a valer */
  todos.forEach(function (x) { if (!x.excluido && x.substituidoPor === o.id) { x.substituidoPor = ''; x.substituidoEm = ''; nxGravar('Orcamentos', x); alterados.push(x); } });
  return { ok: true, orcamentos: alterados };
}
/* ---------- correções informadas pelos usuários ---------- */
function nxRegistrarCorrecao(u, req) {
  var texto = String(req.texto || '').trim();
  if (texto.length < 5) throw new Error('Descreva a correção.');
  var c = { id: Utilities.getUuid(), em: new Date().toISOString(), por: u.nome, porId: u.id, pagina: String(req.pagina || ''), status: 'aberta', texto: texto.slice(0, 4000), prioridade: req.prioridade === 'alta' ? 'alta' : 'normal' };
  nxGravar('Correcoes', c);
  return { ok: true, correcao: c };
}
function nxAtualizarCorrecao(u, req) {
  var c = nxLer('Correcoes').filter(function (x) { return x.id === req.id; })[0];
  if (!c) throw new Error('Correção não encontrada.');
  c.status = req.status === 'resolvida' ? 'resolvida' : 'aberta';
  if (req.resposta != null) { c.resposta = String(req.resposta).trim().slice(0, 4000); c.respondidaEm = c.resposta ? new Date().toISOString() : ''; c.respondidaPor = c.resposta ? u.nome : ''; c.vistoEm = ''; }
  c.resolvidoEm = c.status === 'resolvida' ? new Date().toISOString() : ''; c.resolvidoPor = c.status === 'resolvida' ? u.nome : '';
  nxGravar('Correcoes', c);
  return { ok: true, correcao: c };
}
function nxCorrecaoVista(u, req) {
  var c = nxLer('Correcoes').filter(function (x) { return x.id === req.id && x.porId === u.id; })[0];
  if (!c) throw new Error('Solicitação não encontrada.');
  c.vistoEm = new Date().toISOString(); nxGravar('Correcoes', c);
  return { ok: true, correcao: c };
}
/* ---------- atividades (BSC) ---------- */
var NX_BSC = ['financeiro', 'vendas', 'atracao', 'entrega', 'lideranca'];
function nxEquipe() { return nxLer('Usuarios').filter(function (x) { return x.ativo; }).map(function (x) { return { id: x.id, nome: x.nome, papel: x.papel }; }); }
function nxParticipa(a, u) { return a.solicitanteId === u.id || a.responsavelId === u.id || (a.mencionados || []).indexOf(u.id) >= 0; }
/* quem pediu (e não é responsável nem da Diretoria) não vê as entregas marcadas como internas */
function nxAtividadeVisivel(a, u) {
  if (u.papel === 'diretor' || a.responsavelId === u.id) return a;
  var c = JSON.parse(JSON.stringify(a)); delete c._linha;
  c.entregas = (c.entregas || []).filter(function (e) { return e.visivel !== false; });
  return c;
}
function nxAtividadesDe(u) {
  return nxLer('Atividades').filter(function (a) { return !a.excluida && (u.papel === 'diretor' || nxParticipa(a, u)); }).map(function (a) { return nxAtividadeVisivel(a, u); });
}
function nxAtividade(u, id) {
  var a = nxLer('Atividades').filter(function (x) { return x.id === id && !x.excluida; })[0];
  if (!a || !(u.papel === 'diretor' || nxParticipa(a, u))) throw new Error('Atividade não encontrada.');
  return a;
}
function nxMexeu(a, u, acao, extra) {
  var agora = new Date().toISOString();
  a.atualizadoEm = agora; a.ultimaPor = u.nome; a.ultimaPorId = u.id; a.ultimaAcao = acao;
  a.vistoPor = a.vistoPor || {}; a.vistoPor[u.id] = agora;
  a.historico = (a.historico || []).concat([{ em: agora, por: u.nome, porId: u.id, acao: acao, extra: extra || '' }]).slice(-80);
}
function nxSalvarAtividade(u, req) {
  var d = req.atividade || {}, todos = nxLer('Usuarios'), a, novo = !d.id;
  var titulo = nxTexto(d.titulo, 160); if (titulo.length < 3) throw new Error('Dê um título para a atividade.');
  if (NX_BSC.indexOf(d.bsc) < 0) throw new Error('Escolha a perspectiva do BSC (Financeiro, Vendas, Atração, Entrega ou Liderança).');
  var resp = todos.filter(function (x) { return x.id === d.responsavelId && x.ativo; })[0];
  if (!resp) throw new Error('Escolha o responsável.');
  if (u.papel !== 'diretor' && resp.papel !== 'diretor') throw new Error('Atividades só podem ser pedidas para um gestor.');
  if (d.prazo && !/^\d{4}-\d{2}-\d{2}$/.test(d.prazo)) throw new Error('Prazo inválido.');
  if (novo) a = { id: Utilities.getUuid(), criadoEm: new Date().toISOString(), solicitanteId: u.id, solicitante: u.nome, status: 'aberta', entregas: [], comentarios: [], mencionados: [] };
  else { a = nxAtividade(u, d.id); if (u.papel !== 'diretor' && a.solicitanteId !== u.id) throw new Error('Só quem pediu (ou a Diretoria) altera a atividade.'); }
  var mudouResp = a.responsavelId && a.responsavelId !== resp.id;
  a.titulo = titulo; a.descricao = nxTexto(d.descricao, 6000); a.bsc = d.bsc; a.prioridade = ['baixa', 'normal', 'alta', 'urgente'].indexOf(d.prioridade) >= 0 ? d.prioridade : 'normal';
  a.prazo = d.prazo || ''; a.responsavelId = resp.id; a.responsavel = resp.nome;
  nxMexeu(a, u, novo ? 'criou' : 'editou', mudouResp ? 'responsável: ' + resp.nome : '');
  nxGravar('Atividades', a);
  return { ok: true, atividade: nxAtividadeVisivel(a, u) };
}
function nxAcaoAtividade(u, req) {
  var a = nxAtividade(u, req.id), acao = req.passo, dir = u.papel === 'diretor', resp = a.responsavelId === u.id, sol = a.solicitanteId === u.id, texto = nxTexto(req.texto, 4000);
  if (acao === 'iniciar') { if (!(resp || dir)) throw new Error('Só o responsável inicia a atividade.'); a.status = 'andamento'; }
  else if (acao === 'devolver') { if (!(resp || dir)) throw new Error('Só o responsável devolve a atividade.'); a.status = 'devolvida'; a.devolvidaEm = new Date().toISOString(); }
  else if (acao === 'concluir') { if (!(resp || dir || (sol && a.status === 'devolvida'))) throw new Error('Você não pode concluir esta atividade.'); a.status = 'concluida'; a.concluidaEm = new Date().toISOString(); a.concluidaPor = u.nome; }
  else if (acao === 'reabrir') { if (!(sol || resp || dir)) throw new Error('Você não pode reabrir esta atividade.'); a.status = 'andamento'; a.concluidaEm = ''; }
  else if (acao === 'excluir') { if (!dir) throw new Error('Só os gestores (Diretoria) excluem atividades.'); a.excluida = true; }
  else throw new Error('Ação desconhecida.');
  if (texto) a.comentarios = (a.comentarios || []).concat([{ id: Utilities.getUuid(), em: new Date().toISOString(), por: u.nome, porId: u.id, texto: texto, acao: acao, mencoes: [] }]);
  nxMexeu(a, u, acao, texto);
  nxGravar('Atividades', a);
  return { ok: true, atividade: nxAtividadeVisivel(a, u) };
}
function nxPastaAtividades() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NX_PASTA_ATIVIDADES');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder('Nanolux · Anexos de atividades');
  p.setProperty('NX_PASTA_ATIVIDADES', pasta.getId());
  return pasta;
}
function nxEntregaAtividade(u, req) {
  var a = nxAtividade(u, req.id);
  if (!(a.responsavelId === u.id || u.papel === 'diretor')) throw new Error('Só o responsável registra o que foi feito.');
  var texto = nxTexto(req.texto, 6000), link = nxTexto(req.link, 1000), e = { id: Utilities.getUuid(), em: new Date().toISOString(), por: u.nome, porId: u.id, texto: texto, link: link, visivel: req.visivel !== false };
  if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error('O link precisa começar com https://');
  if (req.base64) {
    var bytes = Utilities.base64Decode(req.base64); if (bytes.length > 20 * 1048576) throw new Error('O anexo passa de 20 MB.');
    var nome = nxTexto(req.nomeArquivo, 120).replace(/[\\\/:*?"<>|]+/g, '-') || 'anexo';
    var arq = nxPastaAtividades().createFile(Utilities.newBlob(bytes, nxTexto(req.tipoArquivo, 100) || 'application/octet-stream', nome));
    e.arquivo = { id: arq.getId(), nome: nome, tamanho: bytes.length };
  }
  if (!texto && !link && !e.arquivo) throw new Error('Escreva algo, coloque um link ou anexe um arquivo.');
  a.entregas = (a.entregas || []).concat([e]);
  if (a.status === 'aberta') a.status = 'andamento';
  nxMexeu(a, u, 'entrega', e.visivel ? '' : 'interna');
  nxGravar('Atividades', a);
  return { ok: true, atividade: nxAtividadeVisivel(a, u) };
}
function nxComentarAtividade(u, req) {
  var a = nxAtividade(u, req.id), texto = nxTexto(req.texto, 4000);
  if (!texto) throw new Error('Escreva o comentário.');
  var ativos = nxLer('Usuarios').filter(function (x) { return x.ativo; }).map(function (x) { return x.id; });
  var mencoes = (req.mencoes || []).filter(function (id, i, l) { return ativos.indexOf(id) >= 0 && l.indexOf(id) === i; });
  a.comentarios = (a.comentarios || []).concat([{ id: Utilities.getUuid(), em: new Date().toISOString(), por: u.nome, porId: u.id, texto: texto, mencoes: mencoes }]);
  a.mencionados = (a.mencionados || []).concat(mencoes.filter(function (id) { return (a.mencionados || []).indexOf(id) < 0; }));
  a.mencoesPendentes = a.mencoesPendentes || {};
  mencoes.forEach(function (id) { if (id !== u.id) a.mencoesPendentes[id] = new Date().toISOString(); });
  nxMexeu(a, u, 'comentou');
  nxGravar('Atividades', a);
  return { ok: true, atividade: nxAtividadeVisivel(a, u) };
}
function nxAtividadeVista(u, req) {
  var a = nxAtividade(u, req.id);
  a.vistoPor = a.vistoPor || {}; a.vistoPor[u.id] = new Date().toISOString();
  if (a.mencoesPendentes) delete a.mencoesPendentes[u.id];
  nxGravar('Atividades', a);
  return { ok: true, atividade: nxAtividadeVisivel(a, u) };
}
function nxBaixarAnexo(u, req) {
  var a = nxAtividadeVisivel(nxAtividade(u, req.id), u), e = (a.entregas || []).filter(function (x) { return x.id === req.entregaId; })[0];
  if (!e || !e.arquivo) throw new Error('Anexo não encontrado.');
  var arq = DriveApp.getFileById(e.arquivo.id);
  return { ok: true, nome: e.arquivo.nome, tipo: arq.getMimeType ? arq.getMimeType() : '', base64: Utilities.base64Encode(arq.getBlob().getBytes()) };
}
/* consulta leve para a barra de alertas (a cada minuto) */
function nxNovidades(u) {
  var dir = u.papel === 'diretor';
  if (dir) nxCrmMigrarSugestoes();
  var correcoes = nxLer('Correcoes').filter(function (c) { return dir || c.porId === u.id; });
  var fats = nxLer('Faturamentos').filter(function (f) { return !f.excluido && (dir || f.vendedorId === u.id); }).map(function (f) { return { id: f.id, nf: f.nf || null }; });
  var notas = !dir && nxPodeNotas(u) ? nxLer('Faturamentos').filter(function (f) { return !f.excluido && f.nf; }).map(function (f) { return nxNotaResumo(f); }) : [];
  var sims = nxLer('Simulacoes').filter(function (x) { return !x.removida && (dir || x.vendedorId === u.id); });
  return { ok: true, atividades: nxAtividadesDe(u), correcoes: correcoes, nfs: fats, notas: notas, simulacoes: sims, crm: nxCrmNovidades(u), agora: new Date().toISOString() };
}
/* ---------- simulações de taxa enviadas ao gestor ---------- */
function nxTexto(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 200); }
function nxPartesValidas(partes) {
  return (partes || []).filter(function (p) { return p && NX_CALC.FORMAS.indexOf(p.forma) >= 0 && NX_CALC.num(p.valor) > 0; })
    .slice(0, 12).map(function (p) { return { forma: p.forma, valor: NX_CALC.r2(NX_CALC.num(p.valor)) }; });
}
function nxEnviarSimulacao(u, req) {
  var cfg = nxConfig(), d = req.simulacao || {}, agora = new Date().toISOString(), hoje = agora.slice(0, 10);
  var valor = NX_CALC.r2(NX_CALC.num(d.valor));
  if (!(valor > 0)) throw new Error('Informe o valor a simular.');
  var g = nxLer('Usuarios').filter(function (x) { return x.id === d.gestorId && x.ativo && x.papel === 'diretor'; })[0];
  if (!g) throw new Error('Escolha o gestor que vai aprovar.');
  var modo = d.modo === 'repassa' ? 'repassa' : 'absorve';
  var sims = (d.sims || []).slice(0, 2).map(function (x, i) {
    var r = NX_CALC.simularPartes(cfg, nxPartesValidas(x.partes), modo, hoje);
    return { letra: i === 0 ? 'A' : 'B', partes: r.partes, valor: r.valor, cliente: r.cliente, perda: r.perda, recebe: r.recebe };
  }).filter(function (x) { return x.partes.length && Math.abs(x.valor - valor) < 0.02; });
  if (!sims.length) throw new Error('Distribua o valor todo em pelo menos uma simulação.');
  var origem = d.origem || {}, orc = null;
  if (origem.orcamentoId) {
    orc = nxLer('Orcamentos').filter(function (x) { return x.id === origem.orcamentoId && !x.excluido; })[0];
    if (!orc || (u.papel !== 'diretor' && orc.vendedorId !== u.id)) throw new Error('Orçamento não encontrado.');
  }
  var comodos = orc ? ((orc.dados || {}).itens || []).map(function (it) {
    return { nome: nxTexto(it.area || it.nome, 120), item: nxTexto(it.nome, 120), qtd: NX_CALC.num(it.qtd), unidade: nxTexto(it.unidade, 20), sub: NX_CALC.r2(NX_CALC.num(it.qtd) * NX_CALC.num(it.valor)), contaArea: !!it.contaArea };
  }) : [];
  var s = {
    id: Utilities.getUuid(), criadoEm: agora, vendedorId: u.id, vendedor: u.nome, gestorId: g.id, gestor: g.nome, status: 'pendente',
    valor: valor, modo: modo, obs: nxTexto(d.obs, 2000), sims: sims,
    orcamentoId: orc ? orc.id : '', numero: orc ? orc.numero : '', versao: orc ? (nxTexto((orc.dados || {}).versao, 20) || ('V' + (orc.versao || 1))) : '',
    cliente: orc ? orc.cliente : nxTexto(d.cliente, 120), telefone: orc ? orc.telefone : nxTexto(d.telefone, 40), projeto: orc ? orc.projeto : nxTexto(d.projeto, 200),
    local: orc ? orc.local : '', area: orc ? orc.area : NX_CALC.num(d.area), totalOrcamento: orc ? orc.total : 0, descontoOrcamento: orc ? orc.desconto : 0,
    valorOrcamento: orc ? orc.valorFinal : 0, comodos: comodos, tabelaDesde: NX_CALC.tabelaEm(cfg, hoje).desde
  };
  nxGravar('Simulacoes', s);
  return { ok: true, simulacao: s };
}
function nxResponderSimulacao(u, req) {
  var s = nxLer('Simulacoes').filter(function (x) { return x.id === req.id && !x.removida; })[0];
  if (!s) throw new Error('Simulação não encontrada.');
  var r = req.resposta || {}, aprovar = r.decisao !== 'recusada', comentario = nxTexto(r.comentario, 4000), cfg = nxConfig(), hoje = new Date().toISOString().slice(0, 10);
  var resp = { em: new Date().toISOString(), por: u.nome, porId: u.id, decisao: aprovar ? 'aprovada' : 'recusada', comentario: comentario };
  if (aprovar) {
    var desconto = NX_CALC.r2(Math.max(0, Math.min(s.valor, NX_CALC.num(r.desconto))));
    var final = NX_CALC.r2(s.valor - desconto), sim = NX_CALC.simularPartes(cfg, nxPartesValidas(r.partes), s.modo, hoje);
    if (!sim.partes.length) throw new Error('Informe a forma de pagamento aprovada.');
    if (Math.abs(sim.valor - final) > 0.02) throw new Error('As partes do pagamento aprovado (' + sim.valor.toFixed(2) + ') precisam somar o valor com desconto (' + final.toFixed(2) + ').');
    resp.base = r.base === 'B' ? 'B' : 'A'; resp.descontoTipo = r.descontoTipo === 'pct' ? 'pct' : 'valor'; resp.descontoValor = NX_CALC.num(r.descontoValor);
    resp.desconto = desconto; resp.valorAprovado = final; resp.partes = sim.partes; resp.cliente = sim.cliente; resp.perda = sim.perda; resp.recebe = sim.recebe;
  } else if (comentario.length < 3) throw new Error('Escreva no comentário por que a simulação foi recusada.');
  s.status = resp.decisao; s.resposta = resp; s.respondidoEm = resp.em; s.vistoEm = '';
  s.historico = s.historico || []; s.historico.push(resp);
  nxGravar('Simulacoes', s);
  return { ok: true, simulacao: s };
}
function nxSimulacaoVista(u, req) {
  var s = nxLer('Simulacoes').filter(function (x) { return x.id === req.id; })[0];
  if (!s || s.vendedorId !== u.id) throw new Error('Simulação não encontrada.');
  if (!s.vistoEm) { s.vistoEm = new Date().toISOString(); nxGravar('Simulacoes', s); }
  return { ok: true, simulacao: s };
}
/* ---------- biblioteca de PDFs (capas e materiais), guardados no Google Drive ---------- */
function nxPastaMateriais() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NX_PASTA_MATERIAIS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder('Nanolux · Materiais em PDF');
  p.setProperty('NX_PASTA_MATERIAIS', pasta.getId());
  return pasta;
}
/* tipos de arquivo aceitos na biblioteca (a capa precisa ser PDF) */
var NX_MIMES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', svg: 'image/svg+xml',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/x-m4v', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4',
  zip: 'application/zip', rar: 'application/vnd.rar', txt: 'text/plain', csv: 'text/csv', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ai: 'application/postscript', eps: 'application/postscript', psd: 'image/vnd.adobe.photoshop', cdr: 'application/octet-stream' };
function nxFormatoDe(ext) { var m = NX_MIMES[ext] || ''; return ext === 'pdf' ? 'pdf' : /^image\//.test(m) ? 'imagem' : /^video\//.test(m) ? 'video' : /^audio\//.test(m) ? 'audio' : 'arquivo'; }
function nxEnviarMaterial(u, req) {
  var nome = String(req.nome || '').trim() || 'Material', tipo = req.tipo === 'capa' ? 'capa' : 'material';
  var lista = nxLer('Materiais').filter(function (m) { return !m.removido; });
  var m = { id: Utilities.getUuid(), nome: nome, tipo: tipo, espaco: tipo === 'capa' ? '' : String(req.espaco || '').slice(0, 40), desc: String(req.desc || '').slice(0, 300), ativo: true,
            ordem: lista.length ? Math.max.apply(null, lista.map(function (x) { return x.ordem || 0; })) + 1 : 1, criadoEm: new Date().toISOString(), por: u.nome };
  /* link (vídeo no YouTube, pasta ou arquivo grande no Google Drive…) */
  if (req.url) {
    if (tipo === 'capa') throw new Error('A capa precisa ser um arquivo PDF.');
    var url = String(req.url).trim(); if (!/^https:\/\/\S+$/i.test(url)) throw new Error('Cole um link completo, começando com https://');
    m.formato = 'link'; m.url = url.slice(0, 600); m.tamanho = 0; m.arquivo = '';
    nxGravar('Materiais', m);
    return { ok: true, material: m };
  }
  if (!req.base64) throw new Error('Arquivo vazio.');
  var ext = String(req.ext || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'pdf';
  if (!NX_MIMES[ext]) throw new Error('Tipo de arquivo não aceito (.' + ext + ').');
  if (tipo === 'capa' && ext !== 'pdf') throw new Error('A capa precisa ser um PDF.');
  var bytes = Utilities.base64Decode(req.base64);
  if (ext === 'pdf' && (bytes.length < 5 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF')) throw new Error('O arquivo precisa ser um PDF.');
  var arq = nxPastaMateriais().createFile(Utilities.newBlob(bytes, NX_MIMES[ext], nome.replace(/[\\\/:*?"<>|]+/g, '-') + '.' + ext));
  m.formato = nxFormatoDe(ext); m.ext = ext; m.mime = NX_MIMES[ext]; m.tamanho = bytes.length; m.arquivo = arq.getId(); m.paginas = ext === 'pdf' ? (NX_CALC.num(req.paginas) || 0) : 0;
  nxGravar('Materiais', m);
  return { ok: true, material: m };
}
function nxSalvarMaterial(req) {
  var todos = nxLer('Materiais'), m = todos.filter(function (x) { return x.id === req.id; })[0];
  if (!m) throw new Error('Material não encontrado.');
  if (req.remover) {
    m.removido = true; m.ativo = false;
    if (m.arquivo) try { DriveApp.getFileById(m.arquivo).setTrashed(true); } catch (e) {}
  } else {
    if (req.nome != null) m.nome = String(req.nome).trim() || m.nome;
    if (req.tipo) m.tipo = req.tipo === 'capa' ? 'capa' : 'material';
    if (req.ativo != null) m.ativo = !!req.ativo;
    if (req.espaco != null) m.espaco = String(req.espaco).slice(0, 40);
    if (req.ordem != null) m.ordem = NX_CALC.num(req.ordem);
    if (req.desc != null) m.desc = String(req.desc).slice(0, 300);
    if (req.url != null && m.formato === 'link') { var url = String(req.url).trim(); if (!/^https:\/\/\S+$/i.test(url)) throw new Error('Cole um link completo, começando com https://'); m.url = url.slice(0, 600); }
  }
  nxGravar('Materiais', m);
  return { ok: true, material: m };
}
function nxBaixarMaterial(req) {
  var m = nxLer('Materiais').filter(function (x) { return x.id === req.id && !x.removido; })[0];
  if (!m) throw new Error('Material não encontrado.');
  if (m.formato === 'link') return { ok: true, id: m.id, nome: m.nome, url: m.url };
  var bytes = DriveApp.getFileById(m.arquivo).getBlob().getBytes();
  return { ok: true, id: m.id, nome: m.nome, ext: m.ext || 'pdf', mime: m.mime || 'application/pdf', base64: Utilities.base64Encode(bytes) };
}

/* ===================== CRM SOMMAR (página CRM + extensão do WhatsApp) =====================
   Fases = as do [Nathalie] CRM no Asana; o status do lead é mais específico, dentro da fase.
   Negocios: o card do funil (um ativo por cliente). CrmEventos: linha do tempo (fase, status,
   comentário, cadastro). Toques: 1 por cliente, por pessoa, por dia (mensagem enviada,
   resposta rápida ou atualização no CRM). */
var NX_CRM_PADRAO = {
  fases: ['Leads Formulário', 'LEAD INBOUND', 'Em qualificação', 'Aguardando Medida', 'Negociação', 'Agenda Aplicação', 'Fechado com sucesso', 'Fechado sem sucesso', 'Lead Futuro [FRIO]', 'Parcerias'],
  faseInicial: 'LEAD INBOUND',
  status: {
    'Leads Formulário': ['Novo lead', 'Mandar primeira mensagem'],
    'LEAD INBOUND': ['Mandar primeira mensagem', 'Primeira mensagem enviada', 'Aguardando resposta'],
    'Em qualificação': ['Conectar por ligação', 'Conectar por WhatsApp', 'Contatado', 'Entender a necessidade'],
    'Aguardando Medida': ['Pedir medida', 'Ofertar medição', 'Medição agendada', 'Calcular área'],
    'Negociação': ['Elaborar orçamento', 'Orçamento enviado', 'Negociar projeto por WhatsApp', 'Negociar projeto por ligação', 'Aguardando decisão do cliente', 'Solicitar aprovação'],
    'Agenda Aplicação': ['Agendar aplicação', 'Aplicação agendada', 'Aguardando aplicação'],
    'Fechado com sucesso': ['Pós-venda', 'Concluído'],
    'Fechado sem sucesso': ['Perdido'],
    'Lead Futuro [FRIO]': ['Retomar no futuro', 'Cliente em viagem'],
    'Parcerias': ['Parceria ativa']
  },
  origens: ['Direto no WhatsApp', 'Inbound SOMMAR', 'Formulário Meta', 'Formulário Site', 'Indicação direta SOMMAR', 'Campanha indicação', 'Indicado ao Representante', 'Prospecção ativa Representante', 'Lead antigo', 'Reaquecer'],
  motivosPerda: ['Valor do projeto', 'Outra solução adquirida', 'Queria escurecer', 'Contato errado', 'Carro', 'Nunca respondeu', 'Forma de pagamento', 'Falta de touchpoints', 'Outros'],
  motivosFuturo: ['Precisa de preço', 'Viajando', 'Ghosting', 'Outro'],
  /* alerta "conversa pouco personalizada": nos últimos N dias, com pelo menos M mensagens,
     a fração de respostas rápidas + textos repetidos passa do limite */
  alertaDias: 14, alertaMinMensagens: 4, alertaLimite: 0.6,
  /* cor do cartão: verde = cliente falou até 7 dias; amarelo = mais de 10 dias sem retorno; vermelho = mais de 15 dias sem contato nosso e nada agendado */
  cores: { verde: 7, amarelo: 10, vermelho: 15 },
  /* fases em que o cliente ainda está "andando": nelas contam atraso e cliente parado */
  fasesFechadas: ['Fechado com sucesso', 'Fechado sem sucesso', 'Lead Futuro [FRIO]', 'Parcerias'],
  diasParado: 7,
  /* aviso de fim de expediente: clientes mexidos hoje sem próxima atividade (CRM e extensão) */
  avisoFimExpediente: '17:30',
  /* 🔥 Cadastrou novamente: dias com a frase inteira; depois fica só 🔥 + número de cadastros */
  quenteDias: 15,
  /* proporção mensagens da SOMMAR ÷ mensagens do cliente: verde até 'verde', vermelho a partir de 'vermelho' */
  proporcao: { verde: 1.5, vermelho: 3 },
  /* qualidade do atendimento: pesos de cada parte e o tempo de resposta ao cliente (minutos em horário comercial) */
  qualidade: { pers: 30, regular: 20, nota: 20, resposta: 30, respIdealMin: 5, respRuimMin: 20 },
  /* horário comercial: usado no tempo até a primeira resposta do lead (0 = domingo … 6 = sábado) */
  horario: { inicio: '08:00', fim: '18:00', dias: [1, 2, 3, 4, 5] },
  /* checklist de passos por fase na ficha e na extensão (a Diretoria liga e edita em Diretoria → CRM) */
  mostrarPassos: false,
  /* tipos de próxima atividade (as tags) */
  tiposAtividade: ['Ligação', 'WhatsApp', 'Medição / visita', 'Enviar orçamento', 'Follow-up', 'Reunião', 'Aplicação', 'Pós-venda'],
  /* próximos passos mais usados em cada fase: aparecem como checklist */
  passos: {
    'Leads Formulário': ['Mandar primeira mensagem', 'Confirmar nome e cidade', 'Perguntar o que quer proteger'],
    'LEAD INBOUND': ['Mandar primeira mensagem', 'Enviar apresentação SOMMAR', 'Perguntar o tipo de imóvel', 'Ligar se não responder em 24 h'],
    'Em qualificação': ['Entender a necessidade (calor, privacidade, UV)', 'Pedir fotos dos vidros', 'Perguntar cidade e bairro', 'Perguntar prazo para decidir', 'Ligar para conectar'],
    'Aguardando Medida': ['Pedir medidas dos vidros', 'Ofertar medição técnica', 'Agendar medição', 'Calcular a área'],
    'Negociação': ['Montar orçamento', 'Enviar orçamento', 'Explicar a proposta por ligação', 'Enviar depoimentos e portfólio', 'Follow-up em 48 h', 'Simular forma de pagamento', 'Pedir aprovação de condição especial'],
    'Agenda Aplicação': ['Confirmar data da aplicação', 'Confirmar endereço', 'Receber sinal ou pagamento', 'Solicitar nota fiscal', 'Confirmar equipe'],
    'Fechado com sucesso': ['Pedir avaliação', 'Pedir indicação', 'Pós-venda em 30 dias'],
    'Fechado sem sucesso': ['Registrar o motivo', 'Agendar retomada'],
    'Lead Futuro [FRIO]': ['Agendar data de retomada', 'Enviar conteúdo de valor'],
    'Parcerias': ['Alinhar condições', 'Enviar material de parceiro']
  }
};
/* análise estratégica (KPI) do vendedor: os campos que existiam no CRM do Asana. multi = escolhe vários */
var NX_CRM_KPI = [
  { k: 'Perfil do Cliente', o: ['Pragmático puro', 'Expressivo puro', 'Analítico e integrador', 'Expressivo e Pragmático', 'Expressivo e Analítico', 'Expressivo e Integrador', 'Pragmático e Analítico'] },
  { k: 'Necessidade do Cliente', multi: true, o: ['RESIDÊNCIA', 'EMPRESA', 'CONDOMÍNIO', 'Calor', 'Proteção UV', 'Desbotamento', 'Privacidade', 'Transparência', 'Melhorar conforto cliente', 'Usar mais varanda'] },
  { k: 'Motivação Pessoal', multi: true, o: ['Conforto físico', 'Bem-estar', 'Proteção do patrimônio', 'Economia Financeira', 'Estética', 'Status / Imagem'] },
  { k: 'Principal Benefício que gostou', o: ['Conforto térmico', 'Proteção UV', 'Visibilidade'] },
  { k: 'Estratégias Utilizadas', multi: true, o: ['Atendimento consultivo | Escuta ativa', 'Rapport consciente', 'Simpatia', 'Video com sensor', 'Video aplicação', 'Video técnico', 'Case semelhante', 'Prova social', 'Garantia', 'Estudos | Relatórios Técnicos', 'CTAs com explicação', 'CTAs diretos', 'CONECTIVOS (L)', 'Exclusividade', 'Imposição de limite', 'Outro'] },
  { k: 'Objeções Identificadas', multi: true, o: ['Forma de pagamento ou fluxo financeiro', 'Quer melhor condição | Valor', 'Película é bem mais barata / Não imaginava que custava isso.', 'Comparação com película ou outra solução', 'Dúvida sobre resultado térmico', 'Dúvida sobre transparência, estética ou acabamento', 'Dúvida sobre garantia, durabilidade ou manutenção', 'Garantia', 'Falta de confiança no NanoLux', 'Falta de confiança na empresa ou na execução', 'Decisão compartilhada ou dependência de terceiro', 'Momento inadequado (reforma, imóvel alugado, viagem, orçamento anual encerrado...)', 'Baixa prioridade ou ausência de urgência', 'Precisa de tempo ou insegurança ainda não verbalizada', 'Prazo ou agenda de aplicação', 'Ajustar escopo ou área do projeto'] },
  { k: 'Concorrente citado', o: ['Nenhum', 'Nanocerâmica', 'Película', 'Outro'] },
  { k: 'Marcos concluídos da Jornada NanoLux', multi: true, o: ['Revisei o que o cliente já informou', 'Identifiquei a necessidade principal', 'Aprofundei o impacto do problema na vida ou no negócio', 'Identifiquei a consequência de não resolver', 'Confirmei ambiente, uso e tipo de vidro', 'Recebi fotos e medidas suficientes para análise', 'Validei fotos, medidas e condições do vidro', 'Conectei o NanoLux à necessidade real', 'Traduzi características técnicas em benefícios', 'Identifiquei o benefício mais valorizado pelo cliente', 'Entendi quais alternativas o cliente está avaliando', 'Apresentei um caso semelhante ao cenário do cliente', 'Enviei prova adequada ao caso', 'Alinhei expectativas técnicas', 'Apresentei o orçamento com uma mensagem contextualizada a esse cliente', 'Identifiquei o critério de decisão', 'Mapeei decisor, influenciadores e prazo', 'Confirmei quem autoriza o avanço', 'Identifiquei a principal dúvida ou insegurança', 'Validei a objeção real', 'Avaliei forma de pagamento ou condição necessária', 'Vinculei concessão a uma contrapartida', 'Confirmei o entendimento da solução', 'Defini próximo passo com data e responsável'] },
  { k: 'O que falta para avançar', multi: true, o: ['Entender melhor a necessidade', 'Aprofundar consequência do problema', 'Receber fotos', 'Receber medidas', 'Confirmar tipo de vidro', 'Alinhar expectativa térmica', 'Alinhar expectativa estética', 'Apresentar case semelhante', 'Enviar prova técnica', 'Enviar vídeo específico', 'Explicar garantia', 'Revisar escopo', 'Revisar orçamento', 'Realizar ligação', 'Definir forma de pagamento', 'Consultar outro decisor', 'Obter autorização', 'Comparar com outra solução', 'Definir data de aplicação', 'Cliente retornar', 'Sommar retornar'] },
  { k: 'Estado da decisão do cliente', o: ['Está avaliando o orçamento', 'Venda concluída', 'Fechou com outra solução'] },
  { k: 'Recebeu vídeo técnico?', o: ['Sim', 'Não'] },
  { k: 'Recebeu case semelhante?', o: ['Sim', 'Não'] },
  { k: 'Respondeu último contato', o: ['Sim', 'Não'] },
  { k: 'Melhor canal de comunicação', o: ['Whatsapp', 'Ligação normal'] },
  { k: 'Melhor horário para contato', o: ['Início Manhã (seg a sex)', 'Fim Manhã (seg a sex)', 'Início Tarde (seg a sex)', 'Início da noite (seg a sex)'] }
];
/* nome antigo no Asana → nome aqui */
var NX_CRM_KPI_ALIAS = { '[!!!!] O que falta para avança??': 'O que falta para avançar' };
function nxCrmCfgPublica(cfg) {
  return { kpi: cfg.kpi || NX_CRM_KPI, fases: cfg.fases, faseInicial: cfg.faseInicial, status: cfg.status, origens: cfg.origens, motivosPerda: cfg.motivosPerda, motivosFuturo: cfg.motivosFuturo,
           fasesFechadas: cfg.fasesFechadas, diasParado: cfg.diasParado, cores: cfg.cores, tiposAtividade: cfg.tiposAtividade, passos: cfg.passos, mostrarPassos: !!cfg.mostrarPassos, horario: cfg.horario,
           avisoFimExpediente: cfg.avisoFimExpediente, quenteDias: cfg.quenteDias, proporcao: cfg.proporcao, qualidade: cfg.qualidade, equipe: nxCrmEquipe() };
}
function nxCrmCfg() {
  var c = nxConfig().crm || {}, out = JSON.parse(JSON.stringify(NX_CRM_PADRAO)), k;
  for (k in c) if (c[k] != null) out[k] = c[k];
  /* o que a Diretoria editou em Diretoria → CRM (linha 'crm' da aba Config) */
  var linha = nxLer('Config').filter(function (x) { return x.chave === 'crm'; })[0], v = (linha && linha.valor) || {};
  ['status', 'passos', 'mostrarPassos', 'horario', 'tiposAtividade', 'diasParado', 'kpi', 'cores', 'avisoFimExpediente', 'quenteDias', 'proporcao', 'qualidade'].forEach(function (k2) { if (v[k2] != null) out[k2] = v[k2]; });
  return out;
}

/* telefone: só dígitos, com 55 na frente. A chave junta DDD + 8 últimos dígitos, então
   81 99869-5050, 5581998695050 e 558198695050 (sem o 9) são o mesmo número. */
function nxTelNorm(s) {
  var d = nxDig(s).replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d;
}
function nxTelChave(s) {
  var d = nxTelNorm(s);
  if (/^55\d{10,11}$/.test(d)) return d.slice(2, 4) + d.slice(-8);
  return d.slice(-8);
}
function nxMesmoTelefone(a, b) {
  var x = nxTelChave(a), y = nxTelChave(b);
  if (!x || !y || x.length < 8 || y.length < 8) return false;
  return x.length === y.length ? x === y : x.slice(-8) === y.slice(-8);
}
function nxCrmDia(d) { return Utilities.formatDate(d || new Date(), 'America/Recife', 'yyyy-MM-dd'); }

function nxCrmVe(u, c, negs, orcs) {
  if (u.papel === 'diretor' || c.vendedorId === u.id) return true;
  if ((negs || nxLer('Negocios')).some(function (n) { return n.clienteId === c.id && (n.responsavelId === u.id || (n.seguidores || []).indexOf(u.id) >= 0); })) return true;
  return (orcs || nxLer('Orcamentos')).some(function (o) { return !o.excluido && o.vendedorId === u.id && o.dados && o.dados.clienteId === c.id; });
}
function nxCrmNegocioDe(clienteId, negs) {
  var l = (negs || nxLer('Negocios')).filter(function (n) { return n.clienteId === clienteId && !n.excluido; });
  l.sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });
  return l[0] || null;
}
function nxCrmEvento(u, tipo, cli, neg, dados) {
  var e = { id: Utilities.getUuid(), em: new Date().toISOString(), tipo: tipo, negocioId: neg ? neg.id : '', clienteId: cli ? cli.id : '', porId: u.id, por: u.nome };
  for (var k in (dados || {})) e[k] = dados[k];
  nxGravar('CrmEventos', e);
  return e;
}
function nxCrmOrcResumo(o) {
  var d = o.dados || {};
  return { id: o.id, numero: o.numero || d.numero || '', versao: d.versao || ('V' + ('0' + (o.versao || 1)).slice(-2)), status: o.status, valorFinal: o.valorFinal, area: o.area, m2Efetivo: o.m2Efetivo,
           atualizadoEm: o.atualizadoEm, validade: o.validade, vendedor: o.vendedor,
           comodos: (d.itens || []).filter(function (it) { return String(it.area || '').trim(); }).map(function (it) { return { nome: String(it.area).trim(), qtd: NX_CALC.num(it.qtd), unidade: it.unidade || '' }; }),
           itens: (d.itens || []).slice(0, 40).map(function (it) { return { nome: it.nome || '', area: it.area || '', qtd: NX_CALC.num(it.qtd), unidade: it.unidade || '', valor: NX_CALC.num(it.valor), contaArea: !!it.contaArea }; }),
           calc: nxCrmCalcDoOrc(d) };
}
/* o orçamento no formato da calculadora da extensão (para mexer rápido e salvar nova versão) */
function nxCrmCalcDoOrc(d) {
  var area = (d.itens || []).filter(function (it) { return it.contaArea; });
  if (!area.length) return null;
  return { produto: area[0].preset || 'nanolux', valorM2: NX_CALC.num(area[0].valor), desconto: NX_CALC.num(d.descValor), descTipo: d.descTipo === 'pct' ? 'pct' : 'valor', forma: ((d.simulacao || [])[0] || {}).forma || 'PIX',
           comodos: area.map(function (it) { return { nome: String(it.area || it.nome || '').trim(), m2: NX_CALC.num(it.qtd) }; }) };
}
/* toques e alerta de conversa pouco personalizada de um cliente */
/* base de touches que veio do Asana (campo "TOUCH número"): vale como ponto de partida.
   Depois dela só contam os touches do CRM (dias de conversa + ligações) registrados depois do corte. */
var NX_CRM_TOUCH_CORTE = '2026-12-03T19:03:00Z';
function nxCrmTouchBase(neg) {
  if (!neg) return null;
  if (neg.touchBase && neg.touchBase.em) return neg.touchBase;
  var cf = (neg.asana && neg.asana.campos) || {}, k = Object.keys(cf).filter(function (x) { return /touch/i.test(x); })[0];
  if (!k) return null;
  var v = parseInt(String(cf[k]).replace(/[^\d]/g, ''), 10);
  return isNaN(v) ? null : { n: v, em: NX_CRM_TOUCH_CORTE, campo: k };
}
/* o toque do dia entra na conta depois da base? (no dia do corte, só o que foi registrado depois dele) */
function nxCrmDepoisDaBase(t, base) {
  if (!base) return true;
  var dia = nxCrmDia(new Date(base.em));
  return t.dia > dia || (t.dia === dia && String(t.atualizadoEm || '') > String(base.em));
}
function nxCrmToquesResumo(cfg, clienteId, telefone, toques, neg) {
  var lim = nxCrmDia(new Date(Date.now() - (cfg.alertaDias || 14) * 86400000));
  var meus = (toques || nxLer('Toques')).filter(function (t) { return (clienteId && t.clienteId === clienteId) || (!t.clienteId && telefone && nxMesmoTelefone(t.telefone, telefone)); });
  meus.sort(function (a, b) { return String(b.dia).localeCompare(String(a.dia)); });
  var rec = meus.filter(function (t) { return t.dia >= lim; });
  var msgs = rec.reduce(function (s, t) { return s + (t.mensagens || 0); }, 0), pouco = rec.reduce(function (s, t) { return s + (t.rapidas || 0) + (t.repetidas || 0); }, 0);
  var ultimo = meus[0] || null, base = nxCrmTouchBase(neg), nos = '';
  /* touch = atividade de contato: mensagem enviada ou ligação tentada (atendida ou não). Conta no máximo 1 por dia. */
  var diasT = {}, diasLig = {}, diasMes = {}, diasFase = {}, ligT = 0;
  var mesIni = nxCrmDia().slice(0, 8) + '01', faseIni = neg && (neg.faseDesde || neg.criadoEm) ? nxCrmDia(new Date(neg.faseDesde || neg.criadoEm)) : '';
  meus.forEach(function (t) {
    if (!nxCrmFalou(t)) return;
    if (t.dia > nos) nos = t.dia;
    if (t.dia >= mesIni) diasMes[t.dia] = true;
    if (faseIni && t.dia >= faseIni) diasFase[t.dia] = true;
    diasT[t.dia] = true; if (t.ligacoes > 0) { diasLig[t.dia] = true; ligT += t.ligacoes; }
  });
  var tc = nxCrmTouchConta(meus, base, neg && neg.criadoEm), nDias = Object.keys(diasT).length;
  return { touches: tc.touches, touchesBase: tc.baseUsada, touchesBaseAsana: base ? base.n : 0, touchesBaseEm: base ? base.em : '', touchesDias: nDias, touchesLista: tc.lista, touchesComLigacao: Object.keys(diasLig).length, touchesLigacoes: ligT,
           touchesMes: Object.keys(diasMes).length, touchesFase: faseIni ? Object.keys(diasFase).length : null, faseDesde: faseIni,
           total: meus.length, ultimoDia: ultimo ? ultimo.dia : '', ultimoNosDia: nos, ultimoPor: ultimo ? ultimo.usuario : '', ultimaConversaEm: ultimo ? (ultimo.ultimaMensagemEm || ultimo.atualizadoEm) : '',
           diasRecentes: rec.length, mensagensRecentes: msgs,
           poucoPersonalizada: msgs >= (cfg.alertaMinMensagens || 4) && pouco / msgs >= (cfg.alertaLimite || 0.6) };
}
/* TOUCH (regra de Catarina, 04/12/2026): 1 por dia com o cliente, não importa quantas mensagens nem quantas vezes a conversa é aberta.
   Dia de touch = dia com mensagem nossa enviada ou ligação tentada. A base do Asana (campo TOUCH) cobre os dias até a importação:
   ela não soma em cima dos dias que o CRM já registrou nesse período e não passa do número de dias desde que o lead foi criado. */
function nxCrmTouchConta(meus, base, criadoEm) {
  var dias = {};
  (meus || []).forEach(function (t) {
    if (!nxCrmFalou(t) || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.dia || ''))) return;
    var d = dias[t.dia] = dias[t.dia] || { dia: t.dia, por: [], ligacao: false, mensagem: false, historico: false };
    if (t.usuario && d.por.indexOf(t.usuario) < 0) d.por.push(t.usuario);
    if (t.ligacoes > 0) d.ligacao = true;
    if (t.mensagens > 0) d.mensagem = true;
    if (t.conversa && !(t.mensagens > 0)) d.historico = true;
  });
  var ks = Object.keys(dias).sort(), lista = ks.map(function (k) { return dias[k]; });
  if (!base || !(base.n > 0)) return { touches: ks.length, baseUsada: 0, lista: lista };
  var bd = nxCrmDia(new Date(base.em)), cd = criadoEm ? nxCrmDia(new Date(criadoEm)) : '';
  var cap = cd && cd <= bd ? nxCrmDiasEntre(cd, bd) + 1 : base.n, usada = Math.max(0, Math.min(base.n, cap));
  var ate = ks.filter(function (k) { return k <= bd; }).length;
  return { touches: Math.max(usada, ate) + (ks.length - ate), baseUsada: usada, lista: lista };
}
/* o dia conta como touch quando houve mensagem nossa enviada ou ligação tentada */
function nxCrmFalou(t) { return t.mensagens > 0 || !!t.conversa || t.ligacoes > 0; }
/* registra (ou soma) o toque do dia para o cliente e a pessoa */
function nxCrmToque(u, cli, telefone, add, toques) {
  var dia = nxCrmDia(), todos = toques || nxLer('Toques');
  var t = todos.filter(function (x) { return x.dia === dia && x.usuarioId === u.id && ((cli && x.clienteId === cli.id) || (!x.clienteId && telefone && nxMesmoTelefone(x.telefone, telefone))); })[0];
  if (!t) { t = { id: Utilities.getUuid(), dia: dia, usuarioId: u.id, usuario: u.nome, clienteId: cli ? cli.id : '', telefone: nxTelNorm(telefone || (cli && cli.telefone)), mensagens: 0, rapidas: 0, repetidas: 0, atualizacoes: 0, ids: [], hashes: [] }; todos.push(t); }
  if (cli && !t.clienteId) t.clienteId = cli.id;
  add = add || {};
  t.atualizacoes += add.atualizacoes || 0;
  t.ligacoes = (t.ligacoes || 0) + (add.ligacoes || 0);
  (add.msgs || []).forEach(function (m) {
    var id = String(m.id || '').slice(0, 120);
    if (id && t.ids.indexOf(id) >= 0) return;
    if (id) { t.ids.push(id); if (t.ids.length > 300) t.ids.shift(); }
    t.mensagens++;
    if (m.rapida) t.rapidas++;
    var h = String(m.hash || '').slice(0, 16);
    if (h && !m.rapida && add.hashesRecentes && add.hashesRecentes[h]) t.repetidas++;
    if (h) { t.hashes.push(h); if (t.hashes.length > 200) t.hashes.shift(); if (add.hashesRecentes) add.hashesRecentes[h] = true; }
    if (m.em && (!t.ultimaMensagemEm || m.em > t.ultimaMensagemEm)) t.ultimaMensagemEm = String(m.em).slice(0, 30);
  });
  t.atualizadoEm = new Date().toISOString();
  nxGravar('Toques', t);
  if (cli && (add.msgs || []).length) {
    var prim = (add.msgs || []).map(function (m) { return String(m.em || ''); }).filter(Boolean).sort()[0] || t.atualizadoEm;
    nxCrmPrimeiraResposta(u, cli, prim, 'mensagem');
  }
  return t;
}
function nxCrmHashesRecentes(u, cfg, toques) {
  var lim = nxCrmDia(new Date(Date.now() - (cfg.alertaDias || 14) * 86400000)), out = {};
  toques.forEach(function (t) { if (t.usuarioId === u.id && t.dia >= lim) (t.hashes || []).forEach(function (h) { out[h] = true; }); });
  return out;
}

/* último dia em que o CLIENTE falou e em que NÓS falamos, por cliente (e por telefone, para mensagens salvas antes do cadastro).
   Nós = mensagem nossa, ligação registrada ou touch lançado no Asana. Cliente = mensagem dele salva pela extensão. */
function nxCrmMsgsLeves() {
  var sh = nxAba('Mensagens'), n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 2, n, 4).getValues().map(function (r) {
    var em = r[2] instanceof Date ? Utilities.formatDate(r[2], 'America/Recife', "yyyy-MM-dd'T'HH:mm") : String(r[2] || '');
    return { clienteId: String(r[0] || ''), telefone: String(r[1] || ''), em: em, de: String(r[3] || '') };
  });
}
function nxCrmIndiceContatos(evs, msgs) {
  var ix = { cli: {}, tel: {} };
  var por = function (o, campo, dia) { if (dia && (!o[campo] || dia > o[campo])) o[campo] = dia; };
  (msgs || []).forEach(function (m) {
    var dia = /^\d{4}-\d{2}-\d{2}/.test(m.em) ? m.em.slice(0, 10) : ''; if (!dia) return;
    var campo = m.de === 'cliente' ? 'cliente' : 'nos';
    if (m.clienteId) por(ix.cli[m.clienteId] = ix.cli[m.clienteId] || {}, campo, dia);
    var k = nxTelChave(m.telefone).slice(-8); if (k.length === 8) por(ix.tel[k] = ix.tel[k] || {}, campo, dia);
  });
  (evs || []).forEach(function (e) {
    if (e.excluido || !e.clienteId || !e.em) return;
    var touchAsana = e.tipo === 'historico' && e.origem === 'asana' && /^touch/i.test(String(e.texto || ''));
    if (e.tipo === 'ligacao' || touchAsana) { var d = new Date(e.em); if (!isNaN(d)) por(ix.cli[e.clienteId] = ix.cli[e.clienteId] || {}, 'nos', nxCrmDia(d)); }
  });
  return ix;
}
function nxCrmUltimosContatos(ix, cid, tel, toq) {
  var a = (ix && ix.cli[cid]) || {}, k = nxTelChave(tel).slice(-8), b = (ix && k.length === 8 && ix.tel[k]) || {};
  var mx = function (l) { return l.filter(Boolean).sort().pop() || ''; };
  return { cliente: mx([a.cliente, b.cliente]), nos: mx([a.nos, b.nos, toq && toq.ultimoNosDia]) };
}
/* atrasado: a próxima atividade (ou a data de retomada) já passou.
   sem retorno: dias desde a última vez que o CLIENTE falou.
   parado: dias desde a última vez que NÓS falamos com o cliente (sem nenhum contato, conta desde a entrada do lead).
   cor do cartão: vermelho = mais de 15 dias sem contato nosso e nada agendado para frente;
   amarelo = mais de 10 dias sem retorno do cliente; verde = o cliente falou nos últimos 7 dias. */
function nxCrmSituacao(cfg, neg, toq, ult) {
  var hoje = nxCrmDia(), aberta = !!(neg && neg.fase && (cfg.fasesFechadas || []).indexOf(neg.fase) < 0);
  var prox = neg ? (neg.proximoPassoEm || (neg.fase === 'Lead Futuro [FRIO]' ? neg.retornoEm : '') || '') : '';
  ult = ult || { cliente: '', nos: (toq && toq.ultimoNosDia) || '' };
  var desde = function (d) { return d ? Math.max(0, nxCrmDiasEntre(d, hoje)) : null; };
  var entrada = neg ? String(neg.leadEm || neg.criadoEm || '').slice(0, 10) : '';
  var diasRet = desde(ult.cliente), diasNos = desde(ult.nos || entrada);
  var futuro = !!(prox && prox >= hoje);
  var atrasado = !!(prox && prox < hoje && (aberta || neg.fase === 'Lead Futuro [FRIO]'));
  var parado = !!(aberta && !atrasado && !futuro && (diasNos == null || diasNos >= (cfg.diasParado || 7)));
  var L = cfg.cores || {}, cor = '';
  if (aberta) {
    if (!futuro && diasNos != null && diasNos > (L.vermelho || 15)) cor = 'vermelho';
    else if (diasRet != null && diasRet > (L.amarelo || 10)) cor = 'amarelo';
    else if (diasRet != null && diasRet <= (L.verde || 7)) cor = 'verde';
  }
  return { atrasado: atrasado, parado: parado, proximaEm: prox, futuro: futuro,
           ultimoContato: ult.nos, diasSemContato: diasNos, semContatoRegistrado: !ult.nos,
           ultimoCliente: ult.cliente, diasSemRetorno: diasRet, cor: cor };
}
function nxCrmDiasEntre(a, b) { return Math.round((new Date(String(b).slice(0, 10) + 'T12:00:00Z') - new Date(String(a).slice(0, 10) + 'T12:00:00Z')) / 86400000); }
/* mensagens (com texto) de um cliente: lê só as colunas necessárias da aba Mensagens */
function nxCrmMsgsTexto(c) {
  var sh = nxAba('Mensagens'), n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 2, n, 5).getValues().map(function (r) {
    var em = r[2] instanceof Date ? Utilities.formatDate(r[2], 'America/Recife', "yyyy-MM-dd'T'HH:mm") : String(r[2] || '').slice(0, 16);
    return { clienteId: String(r[0] || ''), telefone: String(r[1] || ''), em: em, de: String(r[3] || ''), texto: String(r[4] || '') };
  }).filter(function (m) { return m.clienteId === c.id || (!m.clienteId && nxMesmoTelefone(m.telefone, c.telefone)); })
    .sort(function (a, b) { return a.em.localeCompare(b.em); });
}
/* palavras que não dizem nada sobre o cliente (para o rapport) */
var NX_STOP = ('para pela pelo pelos pelas com sem uma umas uns que como mais mas muito muita isso essa esse esta este aqui ali onde quando quanto qual quais tudo todo toda todos todas ' +
  'voce voces vocês tambem também ainda entao então porque pois sobre entre depois antes agora hoje amanha amanhã ontem bom boa dia tarde noite obrigado obrigada obg favor ' +
  'tenho tem temos estou esta está estao estão sera será seria pode posso podemos fazer feito faz vou vai vamos quero queria gostaria seu sua seus suas meu minha nosso nossa ' +
  'certo okay beleza perfeito otimo ótimo show entendi claro sim nao não olá ola oi tudo bem pra pro tá ta aí ai lá la era foi ser ter dos das nos nas num numa sommar').split(' ');
var NX_STOP_SET = {}; NX_STOP.forEach(function (w) { NX_STOP_SET[nxNormNome(w)] = true; });
function nxCrmPalavras(t) {
  return nxNormNome(String(t || '').replace(/\*[^*\n]{1,60}\|[^*\n]{0,20}\*/g, ' ')).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/)
    .filter(function (w) { return w.length >= 4 && !NX_STOP_SET[w] && !/^\d+$/.test(w); });
}
/* banco de rapport: o que o cliente contou (tipo de problema e local da aplicação), achado por palavras */
var NX_RAPPORT = {
  problema: [['calor', /calor|quente|esquent|abafad|temperatura/], ['desbotamento', /desbot|manch|queima|estrag|desgast/], ['privacidade', /privacid|vizinh|ver de fora|enxerg/],
             ['claridade / ofuscamento', /claridad|ofusc|reflex|brilho|luminos|clarao/], ['UV / pele', /\buv\b|ultravioleta|pele|raio/], ['conta de luz / ar', /conta de luz|energia|ar condicionado|\bar\b/]],
  local: [['sala', /\bsala/], ['quarto', /quarto/], ['varanda', /varanda|sacada/], ['cortina de vidro', /cortina de vidro|cortina/], ['janela', /janela/], ['porta', /\bporta/],
          ['fachada', /fachada/], ['escritório / loja', /escritor|loja|empresa|consultor|clinica|clínica/], ['cobertura / claraboia', /cobertura|claraboia|teto/], ['carro', /\bcarro|veicul/], ['cozinha', /cozinha/]]
};
var NX_DIALOGO = /\b(entao|então|porque|pois|como voce|como você|que voce|que você|sobre o|sobre a|inclusive|alem disso|além disso|no seu caso|pra voce|pra você|para voce|para você|ja que|já que|entendi|faz sentido|me conta|me fala|voce comentou|você comentou|como falei|conforme|por isso|nesse caso|no caso)\b|\?/i;
/* tempo de resposta ao cliente (minutos em horário comercial): do 1º recado do cliente até a nossa mensagem seguinte */
function nxCrmTemposResposta(msgs, h) {
  var out = [], esperando = '';
  msgs.forEach(function (m) {
    if (m.de === 'cliente') { if (!esperando) esperando = m.em; return; }
    if (m.de === 'eu' && esperando) { out.push(nxCrmMinutosUteis(new Date(esperando), new Date(m.em), h)); esperando = ''; }
  });
  return out;
}
/* números do cliente para a aba Métricas (regras revisadas por Catarina em 04/12/2026) */
function nxCrmMetricas(cfg, c, neg, evs, toques, msgsTx) {
  var meus = toques.filter(function (t) { return t.clienteId === c.id || (!t.clienteId && nxMesmoTelefone(t.telefone, c.telefone)); });
  var dias = {}, msgs = 0, rap = 0, rep = 0;
  meus.forEach(function (t) { if (nxCrmFalou(t)) dias[t.dia] = true; msgs += t.mensagens || 0; rap += t.rapidas || 0; rep += t.repetidas || 0; });
  var diasToque = Object.keys(dias).length;
  var ds = Object.keys(dias).sort(), medio = ds.length >= 2 ? Math.round(nxCrmDiasEntre(ds[0], ds[ds.length - 1]) / (ds.length - 1) * 10) / 10 : null;
  var lig = evs.filter(function (e) { return e.tipo === 'ligacao'; }), ana = evs.filter(function (e) { return e.tipo === 'analise' && e.nota; });
  var faseDesde = (neg && neg.faseDesde) || (neg && neg.criadoEm) || c.criadoEm || '';
  var nota = ana.length ? Math.round(ana.reduce(function (s, e) { return s + (+e.nota || 0); }, 0) / ana.length * 10) / 10 : null;
  /* conversa: proporção, rapport e personalização (só texto, sem IA) */
  msgsTx = msgsTx || [];
  var nos = msgsTx.filter(function (m) { return m.de === 'eu'; }), deles = msgsTx.filter(function (m) { return m.de === 'cliente'; });
  var vocab = {}, contagem = {}, usaram = 0, depoisCliente = 0, pessoais = 0, textosNos = 0, vistos = {};
  msgsTx.forEach(function (m) {
    var ws = nxCrmPalavras(m.texto);
    if (m.de === 'cliente') { ws.forEach(function (w) { vocab[w] = true; contagem[w] = (contagem[w] || 0) + 1; }); return; }
    if (m.de !== 'eu' || !String(m.texto || '').trim()) return;
    textosNos++;
    var reusa = Object.keys(vocab).length && ws.some(function (w) { return vocab[w]; });
    if (Object.keys(vocab).length) { depoisCliente++; if (reusa) usaram++; }
    var chave = nxNormNome(m.texto).replace(/[^a-z0-9]/g, '').slice(0, 80), repetida = chave.length > 20 && vistos[chave]; vistos[chave] = true;
    if (!repetida && String(m.texto).trim().split(/\s+/).length >= 3 && (reusa || NX_DIALOGO.test(nxNormNome(m.texto)))) pessoais++;
  });
  var txtCli = deles.map(function (m) { return nxNormNome(m.texto); }).join(' \n ');
  var banco = { problema: NX_RAPPORT.problema.filter(function (x) { return x[1].test(txtCli); }).map(function (x) { return x[0]; }),
                local: NX_RAPPORT.local.filter(function (x) { return x[1].test(txtCli); }).map(function (x) { return x[0]; }),
                palavras: Object.keys(contagem).sort(function (a, b) { return contagem[b] - contagem[a]; }).slice(0, 10) };
  var rapport = depoisCliente ? Math.round(100 * usaram / depoisCliente) : null;
  var pers = textosNos ? Math.round(100 * pessoais / textosNos) : (msgs ? Math.round(100 * (1 - (rap + rep) / msgs)) : null);
  var proporcao = deles.length ? Math.round(nos.length / deles.length * 10) / 10 : (nos.length ? null : null);
  var PR = cfg.proporcao || { verde: 1.5, vermelho: 3 };
  var propCor = proporcao == null ? (nos.length >= 3 ? 'red' : '') : proporcao <= PR.verde ? 'ok' : proporcao >= PR.vermelho ? 'red' : 'amber';
  var Q = cfg.qualidade || NX_CRM_PADRAO.qualidade, tempos = nxCrmTemposResposta(msgsTx, cfg.horario);
  var medR = function (l) { if (!l.length) return null; var s = l.slice().sort(function (a, b) { return a - b; }), k = Math.floor(s.length / 2); return s.length % 2 ? s[k] : Math.round((s[k - 1] + s[k]) / 2); };
  var respMed = medR(tempos);
  /* qualidade do atendimento (0 a 100): partes com peso editável pela Diretoria. O que ainda não tem dado fica de fora. */
  var partes = [];
  if (pers != null) partes.push({ k: 'pers', nome: 'Personalização', nota: pers, peso: Q.pers });
  if (medio != null) partes.push({ k: 'regular', nome: 'Regularidade dos contatos', nota: Math.max(0, Math.min(100, Math.round(100 - (medio - 3) * (100 / 7)))), peso: Q.regular });
  if (nota != null) partes.push({ k: 'nota', nome: 'Nota da gestão', nota: Math.round(nota * 20), peso: Q.nota });
  if (respMed != null) partes.push({ k: 'resposta', nome: 'Tempo de resposta ao cliente', nota: respMed <= Q.respIdealMin ? 100 : respMed >= Q.respRuimMin ? 0 : Math.round(100 * (Q.respRuimMin - respMed) / (Q.respRuimMin - Q.respIdealMin)), peso: Q.resposta });
  partes = partes.filter(function (p) { return p.peso > 0; });
  var peso = partes.reduce(function (s, p) { return s + p.peso; }, 0), qual = peso ? Math.round(partes.reduce(function (s, p) { return s + p.nota * p.peso; }, 0) / peso) : null;
  partes.forEach(function (p) { p.perde = peso ? Math.round((100 - p.nota) * p.peso / peso) : 0; });
  var pesa = partes.slice().sort(function (a, b) { return b.perde - a.perde; })[0];
  var hoje = nxCrmDia();
  var tb = nxCrmTouchBase(neg), faseIni = neg && (neg.faseDesde || neg.criadoEm) ? nxCrmDia(new Date(neg.faseDesde || neg.criadoEm)) : '', dT = {}, dF = {}, ligTouch = 0;
  meus.forEach(function (t) {
    if (!nxCrmFalou(t)) return;
    if (faseIni && t.dia >= faseIni) dF[t.dia] = true;
    if (nxCrmDepoisDaBase(t, tb)) { dT[t.dia] = true; ligTouch += t.ligacoes || 0; }
  });
  /* atividades agendadas: feitas (inclui as que o sistema concluiu sozinho pela mensagem), não realizadas e as que passaram da data */
  var atvs = evs.filter(function (e) { return e.tipo === 'atividade'; });
  var feitas = atvs.filter(function (e) { return !e.naoRealizada; });
  var atrasadas = atvs.filter(function (e) { var a = e.atividade || {}; return a.em && nxCrmDia(new Date(e.em)) > a.em; }).length;
  if (neg && neg.proximoPassoEm && neg.proximoPassoEm < hoje && (cfg.fasesFechadas || []).indexOf(neg.fase) < 0) atrasadas++;
  var diasConversa = Object.keys(dT).length, tc = nxCrmTouchConta(meus, tb, neg && neg.criadoEm);
  return { touches: tc.touches, touchesBase: tc.baseUsada, touchesDias: diasConversa, touchesLigacoes: ligTouch, touchesFase: faseIni ? Object.keys(dF).length : null, toques: diasToque, mensagens: msgs, rapidas: rap, repetidas: rep, personalizacao: pers,
           mensagensNossas: nos.length, mensagensCliente: deles.length, proporcao: proporcao, proporcaoCor: propCor, proporcaoLimites: PR,
           rapport: rapport, rapportBase: depoisCliente, bancoRapport: banco, respostaMedianaMin: respMed, respostasMedidas: tempos.length, respostaLimites: { ideal: Q.respIdealMin, ruim: Q.respRuimMin },
           ligacoes: lig.length, ligacoesAtendidas: lig.filter(function (e) { return e.resultado === 'Atendeu'; }).length,
           comentarios: evs.filter(function (e) { return e.tipo === 'comentario'; }).length,
           atividadesFeitas: feitas.length, atividadesAuto: feitas.filter(function (e) { return e.auto; }).length, atividadesNaoRealizadas: atvs.length - feitas.length, atividadesAtrasadas: atrasadas,
           diasComAtividade: ds.length, tempoMedioDias: medio,
           diasNoFunil: (neg && neg.criadoEm) || c.criadoEm ? nxCrmDiasEntre((neg && neg.criadoEm) || c.criadoEm, hoje) : null,
           diasNaFase: faseDesde ? nxCrmDiasEntre(faseDesde, hoje) : null,
           notaGestao: nota, analises: ana.length, qualidade: qual, qualidadePartes: partes, qualidadePesa: pesa && pesa.perde > 0 ? pesa.nome : '',
           qualidadeTexto: qual == null ? 'sem dados ainda' : qual >= 75 ? 'Boa' : qual >= 50 ? 'Regular' : 'Precisa melhorar' };
}
function nxCrmEquipe() { return nxLer('Usuarios').filter(function (x) { return x.ativo; }).map(function (x) { return { id: x.id, nome: x.nome, papel: x.papel }; }); }

/* painel do cliente: procura pelo telefone (ou pelo id) */
function nxCrmBuscar(u, req) {
  var cfg = nxCrmCfg(), clientes = nxLer('Clientes').filter(function (c) { return !c.excluido; }), negs = nxLer('Negocios'), orcsTodos = nxLer('Orcamentos');
  var c = null;
  if (req.clienteId) c = clientes.filter(function (x) { return x.id === req.clienteId; })[0] || null;
  else if (nxDig(req.telefone).length < 8 && req.nome && req.porNome) {
    /* conversa sem número visível: acha pelo nome salvo no WhatsApp (só se houver um único cliente meu com esse nome) */
    var nn = nxNormNome(req.nome), mesmos = clientes.filter(function (x) { return nn && nxNormNome(x.nome) === nn && nxCrmVe(u, x, negs, orcsTodos); });
    if (mesmos.length === 1) c = mesmos[0];
  }
  else if (nxDig(req.telefone).length >= 8) {
    var achados = clientes.filter(function (x) { return nxMesmoTelefone(x.telefone, req.telefone) || (x.telefones || []).some(function (t) { return nxMesmoTelefone(t, req.telefone); }); });
    c = achados.filter(function (x) { return nxCrmVe(u, x, negs, orcsTodos); })[0] || achados[0] || null;
  }
  var base = { ok: true, config: nxCrmCfgPublica(cfg), usuario: nxPublico(u), assinaturas: (nxUsuario(u.id) || {}).assinaturas || [] };
  if (!c) { base.cliente = null; base.toques = nxCrmToquesResumo(cfg, '', req.telefone); base.parecidos = nxCrmParecidos(u, clientes, negs, req.nome, req.telefone); return base; }
  if (!nxCrmVe(u, c, negs, orcsTodos)) {
    var n0 = nxCrmNegocioDe(c.id, negs);
    base.cliente = { id: c.id, nome: c.nome, outroResponsavel: (n0 && n0.responsavel) || c.vendedor || 'outra pessoa' };
    base.restrito = true;
    base.pedidoAcesso = nxCrmPedidoPendente(u, c.id) ? 'pendente' : '';
    return base;
  }
  var neg = nxCrmNegocioDe(c.id, negs);
  var orcs = orcsTodos.filter(function (o) { return !o.excluido && o.dados && (o.dados.clienteId === c.id || (!o.dados.clienteId && nxMesmoTelefone(o.telefone || o.dados.telefone, c.telefone) && nxNormNome(o.cliente || o.dados.cliente) === nxNormNome(c.nome))); })
    .sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); }).map(nxCrmOrcResumo);
  var todosEvs = nxLer('CrmEventos').filter(function (e) { return e.clienteId === c.id && !e.excluido; }).sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); });
  var evs = todosEvs.slice(0, req.eventos || 30), toques = nxLer('Toques');
  if (neg && !neg.kpi) { var kpi0 = nxCrmKpiDe(neg); if (kpi0) { neg = JSON.parse(JSON.stringify(neg)); neg.kpi = kpi0; } }
  base.cliente = c; base.negocio = neg; base.orcamentos = orcs; base.eventos = evs; base.toques = nxCrmToquesResumo(cfg, c.id, c.telefone, toques, neg);
  var msgsCli = []; try { msgsCli = nxCrmMsgsLeves().filter(function (m) { return m.clienteId === c.id || nxMesmoTelefone(m.telefone, c.telefone); }); } catch (eM) {}
  base.situacao = nxCrmSituacao(cfg, neg, base.toques, nxCrmUltimosContatos(nxCrmIndiceContatos(todosEvs, msgsCli), c.id, c.telefone, base.toques));
  base.resposta = nxCrmRespostaInfo(cfg, neg, c);
  var msgsTx = []; try { msgsTx = nxCrmMsgsTexto(c); } catch (eT) {}
  base.metricas = nxCrmMetricas(cfg, c, neg, todosEvs, toques, msgsTx);
  var fCli = { toque: function (t) { return t.clienteId === c.id || (!t.clienteId && nxMesmoTelefone(t.telefone, c.telefone)); },
               orc: function (o) { return (o.dados && o.dados.clienteId === c.id) || (!(o.dados && o.dados.clienteId) && nxMesmoTelefone(o.telefone || (o.dados && o.dados.telefone), c.telefone)); }, ev: function () { return true; } };
  base.toques.atividades = nxCrmAtividadesDe(fCli, '0000-00-00', toques, todosEvs, orcsTodos);
  base.toques.atividadesHoje = nxCrmAtividadesDe(fCli, nxCrmDia(), toques, todosEvs, orcsTodos);
  base.anexos = todosEvs.filter(function (e) { return e.tipo === 'anexo'; });
  base.comentarios = todosEvs.filter(function (e) { return e.tipo === 'comentario' && e.origem !== 'asana'; }).slice(0, 40);
  base.gestao = { obs: todosEvs.filter(function (e) { return e.tipo === 'obsMsg'; }).length, analises: todosEvs.filter(function (e) { return e.tipo === 'analise'; }).length,
                  ultimaObs: (todosEvs.filter(function (e) { return e.tipo === 'obsMsg'; })[0] || {}).em || '', ultimaAnalise: (todosEvs.filter(function (e) { return e.tipo === 'analise'; })[0] || {}).em || '' };
  if (c.condominioId) { var cd = nxLer('Condominios').filter(function (x) { return x.id === c.condominioId && !x.removido; })[0]; base.condominio = cd ? { id: cd.id, nome: cd.nome, endereco: cd.endereco || '', bairro: cd.bairro || '', finais: (cd.finais || []).map(function (f) { return f.final; }) } : null; }
  base.analises = todosEvs.filter(function (e) { return e.tipo === 'analise'; });
  base.atividades = todosEvs.filter(function (e) { return e.tipo === 'ligacao' || e.tipo === 'atividade' || e.tipo === 'bsc'; }).slice(0, 40);
  base.mencoesPendentes = todosEvs.filter(function (e) { return (e.mencoes || []).indexOf(u.id) >= 0 && !(e.vistoPor || {})[u.id]; }).map(function (e) { return e.id; });
  base.equipe = nxCrmEquipe();
  base.vigente = orcs.filter(function (o) { return o.status === 'faturado'; })[0] || orcs[0] || null;
  return base;
}

/* possíveis duplicados: mesmo nome (sem acento, primeiro + último nome) ou mesmos 8 últimos dígitos */
function nxCrmParecidos(u, clientes, negs, nome, telefone) {
  var n = nxNormNome(nome || ''), partes = n.split(' ').filter(Boolean), chave = partes.length >= 2 ? partes[0] + ' ' + partes[partes.length - 1] : '';
  var fim8 = nxDig(telefone).slice(-8);
  return clientes.filter(function (c) {
    var cn = nxNormNome(c.nome || ''), cp = cn.split(' ').filter(Boolean);
    var mesmoNome = chave && cp.length >= 2 && cp[0] + ' ' + cp[cp.length - 1] === chave;
    var mesmoFim = fim8.length === 8 && nxDig(c.telefone).slice(-8) === fim8;
    return mesmoNome || mesmoFim;
  }).slice(0, 5).map(function (c) {
    var ng = nxCrmNegocioDe(c.id, negs), dono = (ng && ng.responsavelId) || c.vendedorId;
    return { id: c.id, nome: c.nome, telefone: nxCrmVe(u, c, negs, null) ? c.telefone : String(c.telefone || '').replace(/\d(?=\d{4})/g, '•'), responsavel: (ng && ng.responsavel) || c.vendedor || '', meu: dono === u.id, fase: ng ? ng.fase : '' };
  });
}

/* cadastro rápido pela extensão: nome + telefone (o telefone é a chave) */
function nxCrmCadastrar(u, req) {
  var d = req.cliente || {}, nome = String(d.nome || '').trim(), tel = nxTelNorm(d.telefone);
  if (!nome) throw new Error('Informe o nome do cliente.');
  if (tel.length < 10) throw new Error('Informe o telefone com DDD.');
  var cfg = nxCrmCfg(), clientes = nxLer('Clientes').filter(function (c) { return !c.excluido; });
  var igual = clientes.filter(function (x) { return nxMesmoTelefone(x.telefone, tel); })[0];
  if (igual) {
    if (!nxCrmVe(u, igual, null, null)) {
      /* avisa a Diretoria: alguém tentou cadastrar um cliente que já é de outro vendedor */
      nxCrmEvento(u, 'duplicidade', igual, nxCrmNegocioDe(igual.id, null), { texto: u.nome + ' tentou cadastrar este telefone, que já é de ' + (igual.vendedor || 'outra pessoa') + '.', mencoes: nxCrmEquipe().filter(function (x) { return x.papel === 'diretor' && x.id !== u.id; }).map(function (x) { return x.id; }), vistoPor: {} });
      throw new Error('Este telefone já é de um cliente de ' + (igual.vendedor || 'outra pessoa') + '. A Diretoria foi avisada. Não atenda sem combinar com ela.');
    }
    return nxCrmBuscar(u, { clienteId: igual.id });
  }
  var par = nxCrmParecidos(u, clientes, null, nome, tel).filter(function (x) { return !x.meu; });
  if (par.length && !req.confirmarParecido) {
    var e = new Error('Já existe cliente com nome parecido de outro vendedor: ' + par.map(function (x) { return x.nome + ' (' + (x.responsavel || '—') + ')'; }).join(', ') + '. Confira antes de cadastrar.');
    throw e;
  }
  var agora = new Date().toISOString();
  var c = { id: Utilities.getUuid(), criadoEm: agora, atualizadoEm: agora, vendedorId: u.id, vendedor: u.nome, nome: nome.slice(0, 200), telefone: tel,
            origem: cfg.origens.indexOf(d.origem) >= 0 ? d.origem : 'Direto no WhatsApp', criadoPor: 'extensao' };
  nxGravar('Clientes', c);
  var neg = { id: Utilities.getUuid(), clienteId: c.id, telefone: tel, responsavelId: u.id, responsavel: u.nome, fase: cfg.faseInicial, status: (cfg.status[cfg.faseInicial] || [''])[0], criadoEm: agora, atualizadoEm: agora };
  nxGravar('Negocios', neg);
  nxCrmEvento(u, 'cadastro', c, neg, { texto: 'Cliente cadastrado pela ' + (req.origemTela === 'site' ? 'página CRM' : 'extensão do WhatsApp'), fase: neg.fase, status: neg.status });
  if (par.length) nxCrmEvento(u, 'duplicidade', c, neg, { texto: 'Cadastrado mesmo com nome parecido de outro vendedor: ' + par.map(function (x) { return x.nome + ' (' + (x.responsavel || '—') + ')'; }).join(', '), mencoes: nxCrmEquipe().filter(function (x) { return x.papel === 'diretor' && x.id !== u.id; }).map(function (x) { return x.id; }), vistoPor: {} });
  nxCrmToque(u, c, tel, { atualizacoes: 1 });
  return nxCrmBuscar(u, { clienteId: c.id });
}

/* muda fase, status, próximo passo ou motivo; cria o negócio se o cliente ainda não tiver */
function nxCrmMudar(u, req) {
  var cfg = nxCrmCfg(), c = nxLer('Clientes').filter(function (x) { return x.id === req.clienteId && !x.excluido; })[0];
  if (!c || !nxCrmVe(u, c, null, null)) throw new Error('Cliente não encontrado.');
  var negs = nxLer('Negocios'), neg = nxCrmNegocioDe(c.id, negs), agora = new Date().toISOString();
  if (!neg) { neg = { id: Utilities.getUuid(), clienteId: c.id, telefone: nxTelNorm(c.telefone), responsavelId: c.vendedorId || u.id, responsavel: c.vendedor || u.nome, fase: '', status: '', criadoEm: agora }; }
  var antes = { fase: neg.fase, status: neg.status }, mud = [];
  if (req.fase != null && req.fase !== neg.fase) {
    if (cfg.fases.indexOf(req.fase) < 0) throw new Error('Fase desconhecida: ' + req.fase);
    if (req.fase === 'Fechado sem sucesso' && !String(req.motivo || '').trim()) throw new Error('Informe o motivo da perda.');
    if (req.fase === 'Lead Futuro [FRIO]' && !String(req.motivo || '').trim()) throw new Error('Informe o motivo de deixar para o futuro.');
    neg.fase = req.fase; neg.faseDesde = agora; mud.push('fase');
    if (req.status == null) neg.status = (cfg.status[req.fase] || [''])[0];
    if (req.fase === 'Fechado sem sucesso') neg.motivoPerda = String(req.motivo).slice(0, 300);
    if (req.fase === 'Lead Futuro [FRIO]') { neg.motivoFuturo = String(req.motivo).slice(0, 300); if (req.retornoEm) neg.retornoEm = String(req.retornoEm).slice(0, 10); }
  }
  if (req.status != null && req.status !== neg.status) { neg.status = String(req.status).slice(0, 120); mud.push('status'); }
  var feita = null, fezU = u;
  if ((req.concluirProxima || req.naoRealizada) && neg.proximoPasso) {
    feita = { titulo: neg.proximoPasso, tipo: neg.proximoTipo || '', em: neg.proximoPassoEm || '', responsavelId: neg.proximoResponsavelId || neg.responsavelId || '', agendadaPor: neg.proximoPor || '', agendadaPorId: neg.proximoPorId || '' };
    /* quem fez: a pessoa pode escolher (por padrão, quem está marcando) */
    var fz = req.feitaPorId && req.feitaPorId !== u.id ? nxUsuario(req.feitaPorId) : null;
    if (fz) { fezU = { id: fz.id, nome: fz.nome, papel: fz.papel }; feita.feitaPorId = fz.id; feita.feitaPor = fz.nome; }
    if (req.naoRealizada) { feita.naoRealizada = true; feita.motivo = nxTexto(req.motivo, 300); }
    nxCrmLimparProxima(neg); mud.push('concluiu');
  }
  if (req.previsaoFechamento != null) {
    var pf = String(req.previsaoFechamento || '').slice(0, 10);
    if (pf && !/^\d{4}-\d{2}-\d{2}$/.test(pf)) throw new Error('Data de previsão de fechamento inválida.');
    if (pf !== (neg.previsaoFechamento || '')) { neg.previsaoFechamento = pf; mud.push('previsao'); }
  }
  if (req.proximoPasso != null) {
    var px = String(req.proximoPasso).slice(0, 300), pxe = String(req.proximoPassoEm || '').slice(0, 10), pxt = String(req.proximoTipo || '').slice(0, 60);
    if (pxe && !/^\d{4}-\d{2}-\d{2}$/.test(pxe)) throw new Error('Data da próxima atividade inválida.');
    var pr0 = req.proximoResponsavelId ? nxUsuario(req.proximoResponsavelId) : null, prId = pr0 ? pr0.id : (neg.proximoPasso && neg.proximoResponsavelId ? neg.proximoResponsavelId : neg.responsavelId) || '';
    if (px !== (neg.proximoPasso || '') || pxe !== (neg.proximoPassoEm || '') || pxt !== (neg.proximoTipo || '') || prId !== (neg.proximoResponsavelId || neg.responsavelId || '')) {
      if (px !== (neg.proximoPasso || '') || pxt !== (neg.proximoTipo || '')) neg.proximoDesde = px ? agora : '';
      neg.proximoPasso = px; neg.proximoPassoEm = pxe; neg.proximoTipo = pxt;
      /* quem agendou fica registrado; o responsável pela atividade é, por padrão, o dono do cliente */
      neg.proximoPorId = u.id; neg.proximoPor = u.nome;
      neg.proximoResponsavelId = prId; neg.proximoResponsavel = pr0 ? pr0.nome : (prId === neg.responsavelId ? neg.responsavel || '' : neg.proximoResponsavel || '');
      if (!px) nxCrmLimparProxima(neg);
      mud.push('proximo');
    }
  }
  else if (req.proximoPassoEm) {
    /* só muda a data (ex.: "jogar para hoje") mantendo a atividade */
    var nd = String(req.proximoPassoEm).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nd)) throw new Error('Data da próxima atividade inválida.');
    if (nd !== neg.proximoPassoEm) { neg.proximoPassoEm = nd; mud.push('proximo'); }
  }
  if (req.prioridade != null) { var pr = Math.max(0, Math.min(5, Math.round(+req.prioridade || 0))); if (pr !== (neg.prioridade || 0)) { neg.prioridade = pr; mud.push('prioridade'); } }
  if (req.passo && req.passo.item) {
    var fp = neg.fase || '', it = String(req.passo.item).slice(0, 160);
    neg.passos = neg.passos || {}; neg.passos[fp] = neg.passos[fp] || {};
    if (req.passo.feito) neg.passos[fp][it] = { em: agora, por: u.nome }; else delete neg.passos[fp][it];
    mud.push('passo');
  }
  if (req.responsavelId && u.papel === 'diretor') { var r = nxUsuario(req.responsavelId); if (r) { neg.responsavelId = r.id; neg.responsavel = r.nome; mud.push('responsavel'); } }
  if (!mud.length) return nxCrmBuscar(u, { clienteId: c.id });
  neg.atualizadoEm = agora;
  nxGravar('Negocios', neg);
  var txt = [];
  if (mud.indexOf('fase') >= 0) txt.push('Fase: ' + (antes.fase || 'sem fase') + ' → ' + neg.fase + (req.motivo ? ' (motivo: ' + req.motivo + ')' : ''));
  if (mud.indexOf('status') >= 0 || (mud.indexOf('fase') >= 0 && neg.status !== antes.status)) txt.push('Status: ' + (antes.status || '—') + ' → ' + (neg.status || '—'));
  if (mud.indexOf('proximo') >= 0) txt.push('Próxima atividade: ' + (neg.proximoTipo ? neg.proximoTipo + ' · ' : '') + (neg.proximoPasso || '—') + (neg.proximoPassoEm ? ' em ' + neg.proximoPassoEm.split('-').reverse().join('/') : '') + (neg.proximoPasso && neg.proximoResponsavel ? ' · responsável: ' + neg.proximoResponsavel : '') + (neg.proximoPasso ? ' · agendada por ' + u.nome : ''));
  if (mud.indexOf('previsao') >= 0) txt.push('Previsão de fechamento: ' + (neg.previsaoFechamento ? neg.previsaoFechamento.split('-').reverse().join('/') : 'sem data'));
  if (mud.indexOf('responsavel') >= 0) txt.push('Responsável: ' + neg.responsavel);
  if (mud.indexOf('prioridade') >= 0) txt.push('Qualidade do lead: ' + (neg.prioridade ? new Array(neg.prioridade + 1).join('★') + ' (' + neg.prioridade + '/5)' : 'sem estrela'));
  if (mud.indexOf('passo') >= 0) txt.push((req.passo.feito ? 'Feito: ' : 'Desmarcado: ') + req.passo.item);
  var origem = req.origemTela || 'extensao';
  if (feita) nxCrmEvento(u, 'atividade', c, neg, { texto: (feita.naoRealizada ? 'Não realizada · ' : '') + (feita.tipo ? feita.tipo + ': ' : '') + feita.titulo + (feita.motivo ? ' (' + feita.motivo + ')' : '') + (feita.feitaPor ? ' · feita por ' + feita.feitaPor : ''), atividade: feita, naoRealizada: !!feita.naoRealizada, origem: origem });
  if (txt.length) nxCrmEvento(u, mud.indexOf('fase') >= 0 ? 'fase' : 'status', c, neg, { texto: txt.join(' · '), de: antes.fase, para: neg.fase, statusDe: antes.status, statusPara: neg.status, origem: origem });
  /* atividade agendada do tipo Ligação marcada como feita também é touch */
  var ligFeita = feita && !feita.naoRealizada && /liga/i.test(feita.tipo + ' ' + feita.titulo) ? 1 : 0;
  nxCrmToque(u, c, c.telefone, { atualizacoes: 1, ligacoes: ligFeita && fezU.id === u.id ? 1 : 0 });
  if (ligFeita && fezU.id !== u.id) nxCrmToque(fezU, c, c.telefone, { ligacoes: 1 });
  return nxCrmBuscar(u, { clienteId: c.id });
}
function nxCrmLimparProxima(neg) {
  neg.proximoPasso = ''; neg.proximoPassoEm = ''; neg.proximoTipo = ''; neg.proximoDesde = '';
  neg.proximoPorId = ''; neg.proximoPor = ''; neg.proximoResponsavelId = ''; neg.proximoResponsavel = '';
}

function nxCrmComentar(u, req) {
  var c = nxLer('Clientes').filter(function (x) { return x.id === req.clienteId && !x.excluido; })[0];
  if (!c || !nxCrmVe(u, c, null, null)) throw new Error('Cliente não encontrado.');
  var txt = String(req.texto || '').trim();
  if (!txt) throw new Error('Escreva o comentário.');
  var negs = nxLer('Negocios'), neg = nxCrmNegocioDe(c.id, negs);
  var ativos = nxCrmEquipe().map(function (x) { return x.id; });
  var mencoes = (req.mencoes || []).filter(function (id, i, l) { return ativos.indexOf(id) >= 0 && l.indexOf(id) === i && id !== u.id; });
  /* quem foi marcado passa a acompanhar o cliente (vê no CRM dele) */
  if (mencoes.length && neg) { neg.seguidores = (neg.seguidores || []).concat(mencoes.filter(function (id) { return (neg.seguidores || []).indexOf(id) < 0 && id !== neg.responsavelId; })); nxGravar('Negocios', neg); }
  nxCrmEvento(u, 'comentario', c, neg, { mencoes: mencoes, vistoPor: {}, texto: txt.slice(0, 5000), mensagem: req.mensagem ? { id: String(req.mensagem.id || '').slice(0, 120), texto: String(req.mensagem.texto || '').slice(0, 2000), em: String(req.mensagem.em || '').slice(0, 30) } : null, origem: req.origemTela || 'extensao' });
  nxCrmToque(u, c, c.telefone, { atualizacoes: 1 });
  return nxCrmBuscar(u, { clienteId: c.id });
}

/* lote de mensagens enviadas pela extensão: [{telefone, id, hash, rapida, em}] */
function nxCrmToques(u, req) {
  var cfg = nxCrmCfg(), itens = (req.itens || []).slice(0, 500), toques = nxLer('Toques'), clientes = nxLer('Clientes').filter(function (c) { return !c.excluido; });
  var hashes = nxCrmHashesRecentes(u, cfg, toques), grupos = {};
  itens.forEach(function (m) { var k = nxTelChave(m.telefone); if (k.length < 8) return; (grupos[k] = grupos[k] || { telefone: m.telefone, msgs: [] }).msgs.push(m); });
  var n = 0;
  Object.keys(grupos).forEach(function (k) {
    var g = grupos[k], cli = clientes.filter(function (c) { return nxMesmoTelefone(c.telefone, g.telefone); })[0] || null;
    nxCrmToque(u, cli, g.telefone, { msgs: g.msgs, hashesRecentes: hashes }, toques); n++;
    if (cli) { var ult = g.msgs.map(function (m) { return String(m.em || ''); }).sort().pop(); try { nxCrmConcluirPorMensagem(u, cli, ult || new Date().toISOString()); } catch (eA) {} }
  });
  return { ok: true, clientes: n };
}

/* assinaturas da pessoa (as 2 últimas usadas aparecem na barra) */
function nxCrmAssinaturas(u, req) {
  var eu = nxUsuario(u.id);
  eu.assinaturas = (req.assinaturas || []).map(function (s) { return String(s || '').trim().slice(0, 60); }).filter(Boolean).slice(0, 5);
  nxGravar('Usuarios', eu);
  return { ok: true, assinaturas: eu.assinaturas };
}

/* página CRM: negócios visíveis com cliente, orçamento vigente e toques */
function nxCrmCarregar(u) {
  var cfg = nxCrmCfg(), dir = u.papel === 'diretor', clientes = nxLer('Clientes').filter(function (c) { return !c.excluido; }), negs = nxLer('Negocios').filter(function (n) { return !n.excluido; });
  var orcs = nxLer('Orcamentos').filter(function (o) { return !o.excluido; }), toques = nxLer('Toques'), porCli = {};
  clientes.forEach(function (c) { porCli[c.id] = c; });
  var vis = negs.filter(function (n) { var c = porCli[n.clienteId]; return c && (dir || n.responsavelId === u.id || nxCrmVe(u, c, negs, orcs)); });
  /* um card por cliente: o negócio mais recente */
  var mencoesAbertas = {}, evsFase = {}, todosEvs = nxLer('CrmEventos');
  todosEvs.forEach(function (e) {
    if ((e.mencoes || []).indexOf(u.id) >= 0 && !(e.vistoPor || {})[u.id]) mencoesAbertas[e.clienteId] = true;
    if (e.tipo === 'fase' && !e.excluido && e.para) (evsFase[e.clienteId] = evsFase[e.clienteId] || []).push(e);
  });
  var msgs = []; try { msgs = nxCrmMsgsLeves(); } catch (eM) {}
  var ixC = nxCrmIndiceContatos(todosEvs, msgs);
  var ult = {}; vis.forEach(function (n) { if (!ult[n.clienteId] || String(n.atualizadoEm) > String(ult[n.clienteId].atualizadoEm)) ult[n.clienteId] = n; });
  var cards = Object.keys(ult).map(function (cid) {
    var n = ult[cid], c = porCli[cid];
    var os = orcs.filter(function (o) { return o.dados && o.dados.clienteId === cid; }).sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });
    var vig = os.filter(function (o) { return o.status === 'faturado'; })[0] || os[0];
    var tq = nxCrmToquesResumo(cfg, cid, c.telefone, toques, n);
    var nn = {}; for (var k in n) if (k !== 'passos' && k !== '_linha' && k !== 'asana') nn[k] = n[k];
    if (n.asana) nn.asana = { orcamento: n.asana.orcamento, area: n.asana.area };
    return { negocio: nn, cliente: { id: c.id, nome: c.nome, telefone: c.telefone, origem: c.origem || '', vendedor: c.vendedor || '', criadoEm: c.criadoEm || '' }, resposta: nxCrmRespostaInfo(cfg, n, c), orcamento: vig ? nxCrmOrcResumo(vig) : null, toques: tq, situacao: nxCrmSituacao(cfg, n, tq, nxCrmUltimosContatos(ixC, cid, c.telefone, tq)), mencionado: !!mencoesAbertas[cid] };
  });
  return { ok: true, config: nxCrmCfgPublica(cfg), cards: cards, funil: nxCrmFunil(cfg, cards, evsFase), semNegocio: clientes.filter(function (c) { return !ult[c.id] && (dir || c.vendedorId === u.id); }).length };
}
/* indicadores do funil (boas práticas de vendas): conversão de uma fase para a seguinte, taxa de ganho,
   ticket médio, ciclo de venda, tempo parado na fase e pipeline ponderado pela chance histórica de fechar */
function nxCrmFunil(cfg, cards, evsFase) {
  var GANHO = 'Fechado com sucesso', PERDA = 'Fechado sem sucesso';
  var escada = cfg.fases.filter(function (f) { return f === GANHO || cfg.fasesFechadas.indexOf(f) < 0; });
  var idx = function (f) { var n = nxNormNome(f); for (var i = 0; i < escada.length; i++) if (nxNormNome(escada[i]) === n) return i; return -1; };
  var valor = function (c) { return (c.orcamento && +c.orcamento.valorFinal) || (c.negocio.asana && +c.negocio.asana.orcamento) || 0; };
  var chegou = escada.map(function () { return 0; }), ganhosDe = escada.map(function () { return 0; }), agora = Date.now();
  var porFase = {}, ganhos = [], perdidos = 0, ciclo = [];
  cfg.fases.forEach(function (f) { porFase[f] = { qtd: 0, valor: 0, comValor: 0, dias: [] }; });
  cards.forEach(function (c) {
    var n = c.negocio, f = n.fase, pf = porFase[f]; if (!pf) return;
    var v = valor(c); pf.qtd++; pf.valor += v; if (v) pf.comValor++;
    var desde = n.faseDesde || n.atualizadoEm; if (desde && f !== GANHO && f !== PERDA) pf.dias.push((agora - new Date(desde).getTime()) / 864e5);
    var mx = idx(f); (evsFase[c.cliente.id] || []).forEach(function (e) { mx = Math.max(mx, idx(e.para)); });
    if (f === PERDA) perdidos++;
    if (mx < 0) return;
    for (var i = 0; i <= mx; i++) { chegou[i]++; if (f === GANHO) ganhosDe[i]++; }
    if (f === GANHO) {
      ganhos.push(v);
      var ini = c.cliente.criadoEm || n.criadoEm, fim = n.faseDesde || n.atualizadoEm;
      if (ini && fim) { var d = (new Date(fim).getTime() - new Date(ini).getTime()) / 864e5; if (d >= 0) ciclo.push(d); }
    }
  });
  var med = function (l) { if (!l.length) return null; var s = l.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2); return Math.round((s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) * 10) / 10; };
  var conv = [], pond = 0, aberto = 0;
  escada.forEach(function (f, i) {
    /* pct = conversão imediata (desta fase para a seguinte); total = desta fase até Fechado com sucesso */
    if (i < escada.length - 1) conv.push({ de: f, para: escada[i + 1], chegaram: chegou[i], avancaram: chegou[i + 1], pct: chegou[i] ? Math.round(chegou[i + 1] / chegou[i] * 100) : null,
                                           ganharam: ganhosDe[i], total: chegou[i] ? Math.round(ganhosDe[i] / chegou[i] * 100) : null });
  });
  /* previsão ponderada pela data prevista de fechamento: esta semana, este mês e este trimestre */
  var pp = nxCrmPeriodos(), semFim = nxCrmDia(new Date(new Date(pp.semana + 'T12:00:00Z').getTime() + 6 * 86400000)), mesFim = pp.mes.slice(0, 8) + '31';
  var triIni = pp.hoje.slice(0, 5) + ('0' + (Math.floor((+pp.hoje.slice(5, 7) - 1) / 3) * 3 + 1)).slice(-2) + '-01', triFim = pp.hoje.slice(0, 5) + ('0' + (Math.floor((+pp.hoje.slice(5, 7) - 1) / 3) * 3 + 3)).slice(-2) + '-31';
  var prev = { semana: 0, mes: 0, trimestre: 0, atrasada: 0, semData: 0, semDataValor: 0, qtdSemana: 0, qtdMes: 0, qtdTrimestre: 0, periodos: { semana: [pp.semana, semFim], mes: [pp.mes, mesFim], trimestre: [triIni, triFim] } };
  cards.forEach(function (c) {
    var f = c.negocio.fase, i = idx(f); if (i < 0 || f === GANHO) return;
    var v = valor(c), ch = chegou[i] ? ganhosDe[i] / chegou[i] : 0, pf = c.negocio.previsaoFechamento || ''; aberto += v; pond += v * ch;
    if (!pf) { if (v) { prev.semData++; prev.semDataValor += v; } return; }
    if (pf < pp.hoje) prev.atrasada += v * ch;
    if (pf >= pp.semana && pf <= semFim) { prev.semana += v * ch; prev.qtdSemana++; }
    if (pf >= pp.mes && pf <= mesFim) { prev.mes += v * ch; prev.qtdMes++; }
    if (pf >= triIni && pf <= triFim) { prev.trimestre += v * ch; prev.qtdTrimestre++; }
  });
  ['semana', 'mes', 'trimestre', 'atrasada', 'semDataValor'].forEach(function (k) { prev[k] = Math.round(prev[k]); });
  var fases = {}; Object.keys(porFase).forEach(function (f) { var p = porFase[f], i = idx(f); fases[f] = { qtd: p.qtd, valor: Math.round(p.valor * 100) / 100, comValor: p.comValor, diasMediana: med(p.dias), chanceGanho: i >= 0 && f !== GANHO && chegou[i] ? Math.round(ganhosDe[i] / chegou[i] * 100) : null }; });
  var fechados = ganhos.length + perdidos;
  return { conversao: conv, fases: fases, ganhos: ganhos.length, perdidos: perdidos, taxaGanho: fechados ? Math.round(ganhos.length / fechados * 100) : null,
           ticketMedio: ganhos.filter(Number).length ? Math.round(ganhos.filter(Number).reduce(function (s, x) { return s + x; }, 0) / ganhos.filter(Number).length) : null,
           receitaGanha: Math.round(ganhos.reduce(function (s, x) { return s + x; }, 0)), cicloMediana: med(ciclo), pipelineAberto: Math.round(aberto), pipelinePonderado: Math.round(pond), previsao: prev,
           leadParaVenda: chegou[0] ? Math.round(ganhos.length / chegou[0] * 1000) / 10 : null };
}
/* Diretoria: cria o negócio (fase inicial) dos clientes que ainda não têm */
function nxCrmCriarNegocios(u) {
  var cfg = nxCrmCfg(), negs = nxLer('Negocios'), tem = {}, agora = new Date().toISOString(), n = 0;
  negs.forEach(function (x) { tem[x.clienteId] = true; });
  nxLer('Clientes').filter(function (c) { return !c.excluido && !tem[c.id]; }).forEach(function (c) {
    nxGravar('Negocios', { id: Utilities.getUuid(), clienteId: c.id, telefone: nxTelNorm(c.telefone), responsavelId: c.vendedorId, responsavel: c.vendedor, fase: cfg.faseInicial, status: (cfg.status[cfg.faseInicial] || [''])[0], criadoEm: agora, atualizadoEm: agora, origemCriacao: 'clientes-existentes' }); n++;
  });
  return { ok: true, criados: n };
}

/* ---------- CRM: ligações, anexos, análise da gestão, BSC, menções ---------- */
function nxCrmCliente(u, id) {
  var c = nxLer('Clientes').filter(function (x) { return x.id === id && !x.excluido; })[0];
  if (!c || !nxCrmVe(u, c, null, null)) throw new Error('Cliente não encontrado.');
  return c;
}
/* ligação feita: conta como toque e entra nas métricas */
function nxCrmLigacao(u, req) {
  var c = nxCrmCliente(u, req.clienteId), neg = nxCrmNegocioDe(c.id, null);
  var res = ['Atendeu', 'Não atendeu', 'Caixa postal', 'Pediu para ligar depois'].indexOf(req.resultado) >= 0 ? req.resultado : 'Atendeu';
  var min = Math.max(0, Math.min(600, Math.round(+req.minutos || 0)));
  nxCrmEvento(u, 'ligacao', c, neg, { touch: true, resultado: res, minutos: min, texto: res + (min ? ' · ' + min + ' min' : '') + (req.texto ? ' · ' + String(req.texto).trim().slice(0, 2000) : ''), origem: req.origemTela || 'extensao' });
  nxCrmToque(u, c, c.telefone, { atualizacoes: 1, ligacoes: 1 });
  nxCrmPrimeiraResposta(u, c, new Date().toISOString(), 'ligacao');
  return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
}
function nxPastaCrm() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NX_PASTA_CRM');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder('SOMMAR · Anexos do CRM');
  p.setProperty('NX_PASTA_CRM', pasta.getId());
  return pasta;
}
/* PDF, foto ou outro arquivo do cliente (até 20 MB), guardado no Drive da conta do HUB */
function nxCrmAnexar(u, req) {
  var c = nxCrmCliente(u, req.clienteId), neg = nxCrmNegocioDe(c.id, null);
  if (!req.base64) throw new Error('Escolha um arquivo.');
  var bytes = Utilities.base64Decode(req.base64); if (bytes.length > 20 * 1048576) throw new Error('O arquivo passa de 20 MB.');
  var nome = nxTexto(req.nomeArquivo, 120).replace(/[\\\/:*?"<>|]+/g, '-') || 'anexo', tipo = nxTexto(req.tipoArquivo, 100) || 'application/octet-stream';
  var arq = nxPastaCrm().createFile(Utilities.newBlob(bytes, tipo, c.nome.slice(0, 40) + ' - ' + nome));
  var cat = /^image\//.test(tipo) ? 'foto' : /pdf/.test(tipo) ? 'pdf' : 'arquivo';
  nxCrmEvento(u, 'anexo', c, neg, { arquivo: { id: arq.getId(), nome: nome, tipo: tipo, tamanho: bytes.length, categoria: cat }, texto: (cat === 'foto' ? 'Foto: ' : cat === 'pdf' ? 'PDF: ' : 'Arquivo: ') + nome + (req.texto ? ' · ' + nxTexto(req.texto, 500) : ''), origem: req.origemTela || 'site' });
  nxCrmToque(u, c, c.telefone, { atualizacoes: 1 });
  return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
}
function nxCrmBaixarAnexo(u, req) {
  var e = nxLer('CrmEventos').filter(function (x) { return x.id === req.eventoId && x.tipo === 'anexo'; })[0];
  if (!e) throw new Error('Anexo não encontrado.');
  nxCrmCliente(u, e.clienteId);
  var arq = DriveApp.getFileById(e.arquivo.id);
  return { ok: true, nome: e.arquivo.nome, tipo: e.arquivo.tipo, base64: Utilities.base64Encode(arq.getBlob().getBytes()) };
}
/* análise da gestão: nota de 1 a 5, o que foi bem, o que melhorar (o vendedor vê) */
function nxCrmAnalise(u, req) {
  var c = nxCrmCliente(u, req.clienteId), neg = nxCrmNegocioDe(c.id, null);
  var nota = Math.round(+req.nota || 0); if (nota < 1 || nota > 5) throw new Error('Dê uma nota de 1 a 5 para o atendimento.');
  var bem = nxTexto(req.bem, 2000), melhorar = nxTexto(req.melhorar, 2000);
  if (!bem && !melhorar) throw new Error('Escreva o que foi bem ou o que melhorar.');
  var mencoes = neg && neg.responsavelId && neg.responsavelId !== u.id ? [neg.responsavelId] : [];
  nxCrmEvento(u, 'analise', c, neg, { nota: nota, bem: bem, melhorar: melhorar, mencoes: mencoes, vistoPor: {}, texto: 'Análise da gestão · nota ' + nota + '/5' });
  return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
}
/* transforma um comentário, etapa ou pedido (orçamento, aprovação, nota fiscal) em atividade do BSC */
function nxCrmParaBsc(u, req) {
  var c = nxCrmCliente(u, req.clienteId), neg = nxCrmNegocioDe(c.id, null), d = req.atividade || {};
  d.descricao = nxTexto(d.descricao, 5500) + '\n\nCliente: ' + c.nome + (c.telefone ? ' · ' + c.telefone : '') + (neg && neg.fase ? ' · fase ' + neg.fase : '');
  var r = nxSalvarAtividade(u, { atividade: { titulo: d.titulo, descricao: d.descricao, bsc: d.bsc, responsavelId: d.responsavelId, prazo: d.prazo, prioridade: d.prioridade } });
  var a = nxLer('Atividades').filter(function (x) { return x.id === r.atividade.id; })[0];
  if (a) { a.crm = { clienteId: c.id, cliente: c.nome, eventoId: req.eventoId || '' }; nxGravar('Atividades', a); }
  nxCrmEvento(u, 'bsc', c, neg, { texto: 'Atividade no BSC para ' + r.atividade.responsavel + ': ' + r.atividade.titulo + (r.atividade.prazo ? ' (prazo ' + r.atividade.prazo.split('-').reverse().join('/') + ')' : ''), atividadeId: r.atividade.id, eventoOrigem: req.eventoId || '', tipoPedido: nxTexto(req.tipoPedido, 40) });
  nxCrmToque(u, c, c.telefone, { atualizacoes: 1 });
  var out = nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos }); out.atividade = r.atividade; return out;
}
function nxCrmMencaoVista(u, req) {
  var n = 0;
  nxLer('CrmEventos').forEach(function (e) {
    if (e.clienteId === req.clienteId && (e.mencoes || []).indexOf(u.id) >= 0 && !(e.vistoPor || {})[u.id]) { e.vistoPor = e.vistoPor || {}; e.vistoPor[u.id] = new Date().toISOString(); nxGravar('CrmEventos', e); n++; }
  });
  return { ok: true, vistas: n };
}
/* para a barra de alertas: onde fui marcado no CRM e quantos clientes meus estão atrasados */
function nxCrmNovidades(u) {
  try {
    var cfg = nxCrmCfg(), cli = {}, mencoes = [];
    var tels = {};
    nxLer('Clientes').forEach(function (c) { cli[c.id] = c.nome; tels[c.id] = c.telefone || ''; });
    nxLer('CrmEventos').forEach(function (e) {
      if ((e.mencoes || []).indexOf(u.id) >= 0 && !(e.vistoPor || {})[u.id]) mencoes.push({ id: e.id, clienteId: e.clienteId, cliente: cli[e.clienteId] || '', telefone: tels[e.clienteId] || '', por: e.por, tipo: e.tipo, texto: String(e.texto || '').slice(0, 160), em: e.em });
    });
    var toques = nxLer('Toques'), ult = {}, ixA = nxCrmIndiceContatos(nxLer('CrmEventos'), null);
    nxLer('Negocios').forEach(function (n) { if (!n.excluido && n.responsavelId === u.id && (!ult[n.clienteId] || String(n.atualizadoEm) > String(ult[n.clienteId].atualizadoEm))) ult[n.clienteId] = n; });
    var atrasados = 0, parados = 0;
    Object.keys(ult).forEach(function (cid) {
      var tqA = nxCrmToquesResumo(cfg, cid, ult[cid].telefone, toques, ult[cid]), s = nxCrmSituacao(cfg, ult[cid], tqA, nxCrmUltimosContatos(ixA, cid, ult[cid].telefone, tqA));
      if (s.atrasado) atrasados++; else if (s.parado) parados++;
    });
    return { mencoes: mencoes.slice(-30), atrasados: atrasados, parados: parados };
  } catch (e) { return { mencoes: [], atrasados: 0, parados: 0 }; }
}

/* ---------- metas e indicadores (as referências do painel SOMMAR Inteligência Comercial) ---------- */
var NX_METAS_PADRAO = {
  atividadesDia: 40,      /* REF_ATIVIDADES: mensagens enviadas + atualizações no CRM + ligações */
  ligacoesDia: 15,        /* REF_LIGACOES */
  clientesDia: 20,        /* clientes diferentes falados no dia */
  analisesSemana: 10,     /* REF_ANALISES */
  faturamentoMes: 50000,  /* meta de faturamento bruto por vendedor */
  automaticasLimite: 30,  /* % de mensagens rápidas ou repetidas a partir do qual fica vermelho */
  automaticasAtencao: 20,
  porPessoa: {}           /* { usuarioId: { atividadesDia, ligacoesDia, clientesDia, faturamentoMes } } */
};
function nxCrmMetasCfg() {
  var l = nxLer('Config').filter(function (x) { return x.chave === 'metas'; })[0], v = (l && l.valor) || {}, out = JSON.parse(JSON.stringify(NX_METAS_PADRAO));
  for (var k in v) if (v[k] != null) out[k] = v[k];
  return out;
}
/* metas com histórico: cada versão vale a partir de 'desde' (pode ser no passado) até a véspera da próxima */
var NX_METAS_CAMPOS = ['atividadesDia', 'ligacoesDia', 'clientesDia', 'analisesSemana', 'faturamentoMes', 'automaticasLimite', 'automaticasAtencao'];
function nxCrmMetaVersao(m, dia) {
  var h = (m.historico || []).filter(function (x) { return x.desde <= dia; }).sort(function (a, b) { return a.desde.localeCompare(b.desde); }).pop();
  return h || { desde: '', valores: m, porPessoa: m.porPessoa || {} };
}
function nxCrmMetaDe(m, uid, dia) {
  var ver = nxCrmMetaVersao(m, dia || nxCrmDia()), v = ver.valores || {}, p = (ver.porPessoa || {})[uid] || {}, o = {};
  ['atividadesDia', 'ligacoesDia', 'clientesDia', 'faturamentoMes', 'analisesSemana'].forEach(function (k) { o[k] = p[k] != null && p[k] !== '' ? +p[k] : (v[k] != null ? +v[k] : NX_METAS_PADRAO[k]); });
  o.desde = ver.desde;
  return o;
}
/* meta do período: soma da meta de cada dia útil (cada dia usa a versão que valia nele) */
function nxCrmMetaPeriodo(m, uid, ini, fim) {
  var o = { atividades: 0, ligacoes: 0, clientes: 0 };
  for (var t = new Date(ini + 'T12:00:00Z').getTime(), e = new Date(fim + 'T12:00:00Z').getTime(), k = 0; t <= e && k < 400; t += 86400000, k++) {
    var w = new Date(t).getUTCDay(); if (!w || w === 6) continue;
    var md = nxCrmMetaDe(m, uid, new Date(t).toISOString().slice(0, 10)); o.atividades += md.atividadesDia; o.ligacoes += md.ligacoesDia; o.clientes += md.clientesDia;
  }
  o.faturamentoMes = nxCrmMetaDe(m, uid, fim).faturamentoMes;
  return o;
}
function nxCrmPeriodos() {
  var hoje = nxCrmDia(), d = new Date(hoje + 'T12:00:00Z'), dow = (d.getUTCDay() + 6) % 7;
  var seg = new Date(d.getTime() - dow * 86400000).toISOString().slice(0, 10);
  return { hoje: hoje, semana: seg, mes: hoje.slice(0, 8) + '01' };
}
function nxCrmDiasUteis(ini, fim) { var n = 0; for (var t = new Date(ini + 'T12:00:00Z').getTime(), e = new Date(fim + 'T12:00:00Z').getTime(); t <= e; t += 86400000) { var w = new Date(t).getUTCDay(); if (w && w !== 6) n++; } return n; }
/* números de uma pessoa desde a data ini (inclusive) */
/* ATIVIDADE (regra de Catarina, revisada em 04/12/2026): por cliente e por dia conta 1 se mandamos mensagem (não importa quantas),
   1 se houve ligação registrada (ou ligação agendada marcada como feita), 1 se foi feito orçamento (refazer o orçamento no mesmo dia não conta de novo)
   e 1 por atividade agendada feita que não é conversa (medição, visita, aplicação, reunião…). Atividade de mensagem marcada como feita não conta
   de novo, porque a mensagem já conta. Mudar fase, status, comentar ou agendar não conta. */
var NX_ATV_CONVERSA = /whats|mensag|liga|follow|orçamento|orcamento/i;
function nxCrmAtividadesDe(filtro, ini, toques, evs, orcs) {
  var a = {};
  toques.forEach(function (t) {
    if (!filtro.toque(t) || t.dia < ini) return;
    var k = (t.clienteId || nxTelChave(t.telefone)) + '|' + t.dia;
    if (t.mensagens > 0 || t.conversa) a[k + '|mensagem'] = 1;
    if (t.ligacoes > 0) a[k + '|ligacao'] = 1;
  });
  (orcs || []).forEach(function (o) {
    if (o.excluido || !filtro.orc(o)) return; var d = o.criadoEm ? nxCrmDia(new Date(o.criadoEm)) : ''; if (!d || d < ini) return;
    a[((o.dados && o.dados.clienteId) || nxTelChave(o.telefone || (o.dados && o.dados.telefone))) + '|' + d + '|orcamento'] = 1;
  });
  evs.forEach(function (e) {
    if (e.tipo !== 'atividade' || e.excluido || e.naoRealizada || e.auto || !filtro.ev(e)) return;
    var at = e.atividade || {}; if (NX_ATV_CONVERSA.test((at.tipo || '') + ' ' + (at.titulo || ''))) return;
    var d = nxCrmDia(new Date(e.em)); if (d < ini) return;
    a[e.clienteId + '|' + d + '|atv|' + nxNormNome(at.tipo || at.titulo || '')] = 1;
  });
  return Object.keys(a).length;
}
/* quem fez a atividade: quem a pessoa escolheu como responsável ao marcar "feita", senão quem clicou */
function nxCrmFezId(e) { return (e.atividade && e.atividade.feitaPorId) || e.porId; }
/* ligação feita: registrada no botão, ou atividade agendada de Ligação marcada como feita (não as "não realizadas") */
function nxCrmEhLigacao(e) { return e.tipo === 'ligacao' || (e.tipo === 'atividade' && !e.naoRealizada && !e.auto && /liga/i.test(((e.atividade || {}).tipo || '') + ' ' + ((e.atividade || {}).titulo || ''))); }
function nxCrmNumeros(uid, ini, toques, evs, fats, orcs) {
  var cli = {}, msgs = 0, auto = 0, atual = 0;
  orcs = orcs || nxLer('Orcamentos');
  /* clientes = clientes diferentes com quem a pessoa conversou (mensagem enviada ou ligação); só atualizar o CRM não conta */
  toques.forEach(function (t) { if (t.usuarioId !== uid || t.dia < ini) return; if (nxCrmFalou(t)) cli[t.clienteId || nxTelChave(t.telefone)] = true; msgs += t.mensagens || 0; auto += (t.rapidas || 0) + (t.repetidas || 0); atual += t.atualizacoes || 0; });
  var atividades = nxCrmAtividadesDe({ toque: function (t) { return t.usuarioId === uid; }, orc: function (o) { return o.vendedorId === uid; }, ev: function (e) { return nxCrmFezId(e) === uid; } }, ini, toques, evs, orcs);
  var lig = evs.filter(function (e) { return !e.excluido && nxCrmFezId(e) === uid && nxCrmEhLigacao(e) && nxCrmDia(new Date(e.em)) >= ini; }).length;
  var ana = evs.filter(function (e) { return e.porId === uid && e.tipo === 'analise' && nxCrmDia(new Date(e.em)) >= ini; }).length;
  var fat = 0; fats.forEach(function (f) { if (!f.excluido && f.vendedorId === uid && String(f.faturadoEm || f.criadoEm || '').slice(0, 10) >= ini) fat += +f.valorFinal || 0; });
  return { clientes: Object.keys(cli).length, mensagens: msgs, automaticas: auto, automaticasPct: msgs ? Math.round(100 * auto / msgs) : null, atualizacoes: atual,
           atividades: atividades, ligacoes: lig, analises: ana, faturamento: Math.round(fat * 100) / 100 };
}
/* barra de cima da extensão: meu dia, minha semana, meu mês e quem está agendado para hoje */
function nxCrmMeuDia(u, req) {
  var cfg = nxCrmCfg(), m = nxCrmMetasCfg(), p = nxCrmPeriodos(), meta = nxCrmMetaDe(m, u.id, p.hoje);
  var toques = nxLer('Toques'), evs = nxLer('CrmEventos'), fats = nxLer('Faturamentos'), ixD = nxCrmIndiceContatos(evs, null);
  var orcsD = nxLer('Orcamentos');
  var dSem = nxCrmDiasUteis(p.semana, p.hoje), mesFim = new Date(Date.UTC(+p.mes.slice(0, 4), +p.mes.slice(5, 7), 0)).toISOString().slice(0, 10);
  var dMes = nxCrmDiasUteis(p.mes, mesFim);
  var clientes = {}; nxLer('Clientes').forEach(function (c) { if (!c.excluido) clientes[c.id] = c; });
  var ult = {};
  nxLer('Negocios').forEach(function (n) { if (!n.excluido && (!ult[n.clienteId] || String(n.atualizadoEm) > String(ult[n.clienteId].atualizadoEm))) ult[n.clienteId] = n; });
  /* a agenda é de quem é responsável pela atividade (por padrão, o dono do cliente) */
  Object.keys(ult).forEach(function (k) { var n = ult[k]; if (!((n.proximoResponsavelId || n.responsavelId) === u.id || n.responsavelId === u.id || (u.papel === 'diretor' && req && req.todos))) delete ult[k]; });
  var mexidosHoje = {}; toques.forEach(function (t) { if (t.dia === p.hoje && t.usuarioId === u.id && t.clienteId) mexidosHoje[t.clienteId] = true; });
  var agenda = [], atrasados = 0, semAgendaHoje = [];
  Object.keys(ult).forEach(function (cid) {
    var n = ult[cid], c = clientes[cid]; if (!c) return;
    var meuAtv = (n.proximoResponsavelId || n.responsavelId) === u.id || (u.papel === 'diretor' && req && req.todos);
    var tqD = nxCrmToquesResumo(cfg, cid, c.telefone, toques, n), s = nxCrmSituacao(cfg, n, tqD, nxCrmUltimosContatos(ixD, cid, c.telefone, tqD));
    if (s.atrasado && meuAtv) atrasados++;
    /* cliente que eu mexi hoje e ficou sem próxima atividade (ou com ela vencida): entra no aviso de fim de expediente */
    if (mexidosHoje[cid] && (cfg.fasesFechadas || []).indexOf(n.fase) < 0 && (!n.proximoPassoEm || n.proximoPassoEm < p.hoje))
      semAgendaHoje.push({ clienteId: cid, nome: c.nome, telefone: c.telefone, fase: n.fase || '', status: n.status || '', atrasada: n.proximoPassoEm || '' });
    if (!meuAtv) return;
    var ateDia = req && req.periodo === 'semana' ? nxCrmDia(new Date(Date.now() + 6 * 86400000)) : p.hoje;
    if (n.proximoPassoEm && n.proximoPassoEm <= ateDia && (cfg.fasesFechadas || []).indexOf(n.fase) < 0)
      agenda.push({ clienteId: cid, nome: c.nome, telefone: c.telefone, tipo: n.proximoTipo || '', titulo: n.proximoPasso || '', em: n.proximoPassoEm, atrasado: n.proximoPassoEm < p.hoje, prioridade: n.prioridade || 0, fase: n.fase || '',
                   quente: !!(n.quente && n.proximoPasso === NX_LEADS.atividade), tags: n.tags || [], recadastros: n.recadastros || [], ultimoRecadastro: n.ultimoRecadastro || '',
                   agendadaPor: n.proximoPorId && n.proximoPorId !== u.id ? n.proximoPor || '' : '', responsavel: n.responsavel || '' });
  });
  /* lead que se cadastrou de novo ("Quentinho!") vai para o topo da fila */
  agenda.sort(function (a, b) { return (a.quente === b.quente ? 0 : a.quente ? -1 : 1) || (a.atrasado === b.atrasado ? 0 : a.atrasado ? -1 : 1) || (b.prioridade - a.prioridade) || String(a.em).localeCompare(String(b.em)); });
  var metaSem = nxCrmMetaPeriodo(m, u.id, p.semana, p.hoje);
  return { ok: true, alertas: req && req.periodo ? null : nxCrmNovidades(u), periodos: p, meta: meta, metaSemana: metaSem, limites: { automaticas: m.automaticasLimite, automaticasAtencao: m.automaticasAtencao },
           semAgendaHoje: semAgendaHoje, avisoFimExpediente: cfg.avisoFimExpediente || '', quenteDias: cfg.quenteDias,
           hoje: nxCrmNumeros(u.id, p.hoje, toques, evs, fats, orcsD), semana: nxCrmNumeros(u.id, p.semana, toques, evs, fats, orcsD), mes: nxCrmNumeros(u.id, p.mes, toques, evs, fats, orcsD),
           esperado: { semanaDias: dSem, mesDias: dMes, mesDiasPassados: nxCrmDiasUteis(p.mes, p.hoje) },
           agenda: agenda.slice(0, req && req.periodo === 'semana' ? 150 : 60), atrasados: atrasados,
           planejadasHoje: agenda.filter(function (a) { return a.em === p.hoje; }).length };
}
/* página Metas e indicadores: todas as pessoas (Diretoria ou quem tem o módulo) */
function nxCrmMetas(u, req) {
  var cfg = nxConfig();
  if (u.papel !== 'diretor' && NX_CALC.modulosPermitidos(cfg, u).indexOf('metas') < 0) throw new Error('Você não tem acesso às metas da equipe.');
  var m = nxCrmMetasCfg(), p = nxCrmPeriodos(), per = req && req.periodo, ini = per === 'semana' ? p.semana : per === 'mes' ? p.mes : per === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(req.inicio || '') ? req.inicio : p.hoje;
  var toques = nxLer('Toques'), evs = nxLer('CrmEventos'), fats = nxLer('Faturamentos'), orcsM = null;
  var negsR = nxLer('Negocios'), clisR = {}, cfgR = nxCrmCfg(); nxLer('Clientes').forEach(function (c) { clisR[c.id] = c; });
  var dias = Math.max(1, nxCrmDiasUteis(ini, p.hoje)), sessoes = nxLer('Sessoes');
  var ultN = {}; negsR.forEach(function (n) { if (!n.excluido && (!ultN[n.clienteId] || String(n.atualizadoEm) > String(ultN[n.clienteId].atualizadoEm))) ultN[n.clienteId] = n; });
  var negAbertos = Object.keys(ultN).map(function (k) { return ultN[k]; }).filter(function (n) { return n.fase && (cfgR.fasesFechadas || []).indexOf(n.fase) < 0 && clisR[n.clienteId] && !clisR[n.clienteId].excluido; });
  var pessoas = nxLer('Usuarios').filter(function (x) { return x.ativo; }).map(function (x) {
    var num = nxCrmNumeros(x.id, ini, toques, evs, fats, orcsM || (orcsM = nxLer('Orcamentos')));
    num.semAgenda = 0; num.agendadasPorOutros = 0;
    negAbertos.forEach(function (n) {
      if (n.responsavelId === x.id && !n.proximoPassoEm) num.semAgenda++;
      if ((n.proximoResponsavelId || n.responsavelId) === x.id && n.proximoPasso && n.proximoPorId && n.proximoPorId !== x.id && n.proximoPorId !== 'formulario') num.agendadasPorOutros++;
    });
    return { id: x.id, nome: x.nome, papel: x.papel, meta: nxCrmMetaDe(m, x.id, p.hoje), metaPeriodo: nxCrmMetaPeriodo(m, x.id, ini, p.hoje), numeros: num, resposta: nxCrmRespostasDe(x.id, ini, negsR, clisR, cfgR), monitorado: nxMonitorado(x), horas: nxBancoHoras(x.id, ini, sessoes, num) };
  });
  var dir = u.papel === 'diretor';
  var ausencias = nxLer('Ausencias').filter(function (a) { return a.dia >= ini && (dir || a.usuarioId === u.id); }).map(function (a) { return { id: a.id, usuario: a.usuario, usuarioId: a.usuarioId, dia: a.dia, em: a.em, desde: a.desde, minutos: a.minutos, resposta: a.resposta || null }; });
  ausencias.sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); });
  return { ok: true, metas: m, historico: m.historico || [], periodo: per || 'hoje', inicio: ini, hoje: p.hoje, diasUteis: dias, pessoas: pessoas, ausencias: ausencias, regraSessao: NX_SES, podeEditar: dir };
}
function nxCrmSalvarMetas(u, req) {
  var v = req.metas || {}, m = nxCrmMetasCfg(), num = function (x, padrao) { var n = +x; return isFinite(n) && n >= 0 ? n : padrao; }, hoje = nxCrmDia();
  var desde = /^\d{4}-\d{2}-\d{2}$/.test(req.desde || '') ? req.desde : hoje;
  /* a 1ª vez guarda as metas que valiam até agora como a versão inicial */
  if (!(m.historico || []).length) { var ini0 = {}; NX_METAS_CAMPOS.forEach(function (k) { ini0[k] = m[k]; }); m.historico = [{ desde: '2000-01-01', em: new Date().toISOString(), por: 'metas anteriores', valores: ini0, porPessoa: m.porPessoa || {} }]; }
  if (req.apagarDesde) {
    if (req.apagarDesde === '2000-01-01') throw new Error('A versão inicial não pode ser apagada.');
    m.historico = m.historico.filter(function (x) { return x.desde !== req.apagarDesde; });
  } else {
    var base = nxCrmMetaVersao(m, desde), val = {}, pp = {};
    NX_METAS_CAMPOS.forEach(function (k) { val[k] = v[k] != null && v[k] !== '' ? num(v[k], (base.valores || {})[k]) : (base.valores || {})[k]; });
    if (v.porPessoa) Object.keys(v.porPessoa).forEach(function (id) { var o = v.porPessoa[id] || {}, r = {}; ['atividadesDia', 'ligacoesDia', 'clientesDia', 'faturamentoMes'].forEach(function (k) { if (o[k] !== '' && o[k] != null) r[k] = num(o[k], null); }); if (Object.keys(r).length) pp[id] = r; });
    else pp = base.porPessoa || {};
    m.historico = m.historico.filter(function (x) { return x.desde !== desde; }).concat([{ desde: desde, em: new Date().toISOString(), por: u.nome, valores: val, porPessoa: pp }]);
  }
  m.historico.sort(function (a, b) { return a.desde.localeCompare(b.desde); });
  /* os campos de cima ficam com a versão que vale hoje (a extensão e o resto do sistema leem daqui) */
  var atual = nxCrmMetaVersao(m, hoje); NX_METAS_CAMPOS.forEach(function (k) { if ((atual.valores || {})[k] != null) m[k] = atual.valores[k]; }); m.porPessoa = atual.porPessoa || {};
  var linha = nxLer('Config').filter(function (x) { return x.chave === 'metas'; })[0] || { chave: 'metas' };
  linha.valor = m; linha.atualizadoEm = new Date().toISOString();
  nxGravar('Config', linha);
  return nxCrmMetas(u, { periodo: req.periodo, inicio: req.inicio });
}

/* ---------- histórico da conversa (mensagens lidas da tela do WhatsApp pela extensão) ---------- */
/* chave de conteúdo de uma mensagem: quem falou + minuto + começo do texto (sem a assinatura e sem *negrito*).
   Serve para não duplicar o que veio do .txt exportado do WhatsApp quando a extensão salva a mesma conversa. */
function nxCrmChaveMsg(m) {
  var t = String(m.texto || '').replace(/[*_~‎‏]/g, '').replace(/^[^\n|]{1,40}\|\s*sommar\s*:?\s*/i, '');
  t = nxNormNome(t).replace(/[^a-z0-9]/g, '').slice(0, 50);
  return (m.de === 'eu' ? 'eu' : 'cli') + '|' + String(m.em || '').slice(0, 16) + '|' + (t || 'midia:' + (m.tipo || ''));
}
/* grava mensagens de uma conversa (extensão ou importação). Pula id repetido e, entre origens diferentes, conteúdo repetido. */
function nxCrmGravarMensagens(u, cli, tel, itens, origem, porAutor) {
  var ja = {}, chaves = {}, corr = 0, ultEu = '';
  nxLer('Mensagens').forEach(function (m) {
    ja[m.id] = m;
    if ((cli && m.clienteId === cli.id) || nxMesmoTelefone(m.telefone, tel)) chaves[nxCrmChaveMsg(m)] = m.origem || 'extensao';
  });
  var n = 0, rep = 0, diasEu = {}, primEu = '';
  (itens || []).slice(0, 400).forEach(function (m) {
    var id = String(m.id || '').slice(0, 160); if (!id) { rep++; return; }
    if (ja[id]) {
      /* versões antigas da extensão podiam marcar nossa mensagem como do cliente: a extensão corrige ao salvar de novo */
      var ex = ja[id], deNovo = m.de === 'eu' ? 'eu' : 'cliente';
      if (ex !== true && origem === 'extensao' && ex.origem !== 'importacao' && ex.de !== deNovo) {
        ex.de = deNovo; nxGravar('Mensagens', ex); corr++;
        if (deNovo === 'eu' && /^\d{4}-\d{2}-\d{2}/.test(ex.em)) { var dc = ex.em.slice(0, 10); if (!diasEu[dc]) diasEu[dc] = ex.autor; if (ex.em > ultEu) ultEu = ex.em; }
      }
      rep++; return;
    }
    ja[id] = true;
    var o = { id: id, clienteId: cli ? cli.id : '', telefone: tel, em: String(m.em || '').slice(0, 30), de: m.de === 'eu' ? 'eu' : 'cliente',
      texto: String(m.texto || '').slice(0, 4000), autor: String(m.autor || '').slice(0, 80), tipo: String(m.tipo || 'texto').slice(0, 20), origem: origem, salvoPor: u.nome, salvoEm: new Date().toISOString() };
    var k = nxCrmChaveMsg(o);
    if (chaves[k] && chaves[k] !== origem) { rep++; return; }
    chaves[k] = chaves[k] || origem;
    nxGravar('Mensagens', o);
    n++;
    if (o.de === 'eu' && /^\d{4}-\d{2}-\d{2}/.test(o.em)) {
      var d = o.em.slice(0, 10); if (!diasEu[d]) diasEu[d] = o.autor;
      if (!primEu || o.em < primEu) primEu = o.em;
      if (o.em > ultEu) ultEu = o.em;
    }
  });
  /* a mensagem nossa mais antiga lida no histórico pode ser a primeira resposta ao lead */
  if (cli && primEu) { var pe = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(primEu); if (pe) nxCrmPrimeiraResposta(u, cli, new Date(+pe[1], +pe[2] - 1, +pe[3], +pe[4], +pe[5]).toISOString(), 'mensagem'); }
  /* dia em que conversamos (mensagem nossa) conta como touch, mesmo se lido depois no histórico */
  var dias = Object.keys(diasEu);
  if (dias.length) {
    var toques = nxLer('Toques');
    dias.forEach(function (dia) {
      var doDia = toques.filter(function (t) { return t.dia === dia && ((cli && t.clienteId === cli.id) || (!t.clienteId && nxMesmoTelefone(t.telefone, tel))); });
      if (doDia.some(function (t) { return t.mensagens > 0 || t.conversa; })) return;
      var quem = (porAutor && porAutor(diasEu[dia])) || u;
      var t = doDia.filter(function (x) { return x.usuarioId === quem.id; })[0] || { id: Utilities.getUuid(), dia: dia, usuarioId: quem.id, usuario: quem.nome, clienteId: cli ? cli.id : '', telefone: tel, mensagens: 0, rapidas: 0, repetidas: 0, atualizacoes: 0, ids: [], hashes: [] };
      t.conversa = true; t.atualizadoEm = new Date().toISOString(); if (origem === 'importacao') t.importado = true;
      nxGravar('Toques', t); toques.push(t);
    });
  }
  if (cli && ultEu && origem === 'extensao') nxCrmConcluirPorMensagem(u, cli, ultEu);
  return { novas: n, repetidas: rep, corrigidas: corr, primeira: primEu };
}
/* hora local "aaaa-mm-ddThh:mm" (as mensagens já vêm assim; datas ISO com Z são convertidas) */
function nxCrmHoraLocal(x) {
  x = String(x || ''); if (!x) return '';
  if (/Z$|[+-]\d\d:\d\d$/.test(x)) { var d = new Date(x); return isNaN(d) ? '' : Utilities.formatDate(d, 'America/Recife', "yyyy-MM-dd'T'HH:mm"); }
  return x.slice(0, 16);
}
/* mensagem nossa enviada conclui a próxima atividade que não é ligação, se ela é para hoje ou já passou
   e se a mensagem saiu depois que a atividade foi agendada */
function nxCrmConcluirPorMensagem(u, cli, emMsg) {
  if (!cli) return false;
  var neg = nxCrmNegocioDe(cli.id, null), em = nxCrmHoraLocal(emMsg);
  if (!neg || !neg.proximoPasso || !em || /liga/i.test(neg.proximoTipo || '')) return false;
  if (!neg.proximoPassoEm || neg.proximoPassoEm > em.slice(0, 10)) return false;
  if (neg.proximoDesde && em < nxCrmHoraLocal(neg.proximoDesde)) return false;
  var feita = { titulo: neg.proximoPasso, tipo: neg.proximoTipo || '', em: neg.proximoPassoEm, auto: 'mensagem', mensagemEm: em, responsavelId: neg.proximoResponsavelId || neg.responsavelId || '', agendadaPor: neg.proximoPor || '' };
  nxCrmLimparProxima(neg); neg.atualizadoEm = new Date().toISOString();
  nxGravar('Negocios', neg);
  nxCrmEvento(u, 'atividade', cli, neg, { texto: 'Feita (mensagem enviada às ' + em.slice(11, 16) + ') · ' + (feita.tipo ? feita.tipo + ': ' : '') + feita.titulo, atividade: feita, auto: true, origem: 'extensao' });
  return true;
}
function nxCrmMensagens(u, req) {
  var tel = nxTelNorm(req.telefone); if (nxDig(tel).length < 10) throw new Error('Telefone inválido.');
  var cli = nxLer('Clientes').filter(function (c) { return !c.excluido && nxMesmoTelefone(c.telefone, tel); })[0] || null;
  var r = nxCrmGravarMensagens(u, cli, tel, req.itens, 'extensao');
  return { ok: true, novas: r.novas };
}
/* histórico exportado do WhatsApp (.txt): o site já separou as mensagens; aqui grava no cliente.
   Depois a extensão continua salvando só o que é novo (o que já veio do .txt é reconhecido e não duplica). */
function nxCrmImportarConversa(u, req) {
  var c = nxCrmCliente(u, req.clienteId), tel = nxTelNorm(c.telefone);
  var itens = (req.itens || []).filter(function (m) { return /^imp_/.test(String(m.id || '')) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(m.em || '')); });
  if (!itens.length) throw new Error('Nenhuma mensagem válida no arquivo.');
  var us = nxLer('Usuarios').filter(function (x) { return x.ativo; }), neg = nxCrmNegocioDe(c.id, null);
  var resp = neg && us.filter(function (x) { return x.id === neg.responsavelId; })[0];
  var porAutor = function (autor) {
    var p = nxNormNome(String(autor || '').split(/[\s|]/)[0]);
    return (p && us.filter(function (x) { return nxNormNome(String(x.nome).split(' ')[0]) === p; })[0]) || resp || u;
  };
  var r = nxCrmGravarMensagens(u, c, tel, itens, 'importacao', porAutor);
  if (req.ultimoLote) {
    var ems = (req.periodo || {});
    nxCrmEvento(u, 'importacao', c, neg, { texto: 'Histórico do WhatsApp importado (' + (req.total || itens.length) + ' mensagens' + (ems.de ? ', de ' + String(ems.de).slice(0, 10).split('-').reverse().join('/') + ' a ' + String(ems.ate || '').slice(0, 10).split('-').reverse().join('/') : '') + '). A extensão continua daqui para frente.', origem: 'site' });
    var cc = nxLer('Clientes').filter(function (x) { return x.id === c.id; })[0];
    if (cc) { cc.conversaImportada = { em: new Date().toISOString(), por: u.nome, ate: String(ems.ate || '').slice(0, 19), total: req.total || itens.length }; nxGravar('Clientes', cc); }
  }
  return { ok: true, novas: r.novas, repetidas: r.repetidas };
}
function nxCrmConversa(u, req) {
  var c = nxCrmCliente(u, req.clienteId);
  var l = nxLer('Mensagens').filter(function (m) { return m.clienteId === c.id || (!m.clienteId && nxMesmoTelefone(m.telefone, c.telefone)); });
  l.sort(function (a, b) { return String(a.em).localeCompare(String(b.em)) || String(a.id).localeCompare(String(b.id)); });
  var lim = Math.min(+req.limite || 500, 2000), obs = nxCrmObsDe(c.id);
  return { ok: true, total: l.length, mensagens: l.slice(-lim).map(function (m) { return { id: m.id, em: m.em, de: m.de, autor: m.autor, texto: m.texto, tipo: m.tipo, obs: obs[m.id] || [] }; }) };
}
/* análise estratégica (KPI): o vendedor preenche os campos e escreve a reflexão. Se não for a Diretoria,
   vira atividade no BSC para um gestor revisar e levar à reunião mensal. A Diretoria marca o mês da reunião. */
function nxCrmKpiDe(neg) {
  if (neg && neg.kpi) return neg.kpi;
  var c = (neg && neg.asana && neg.asana.campos) || {}, campos = {};
  Object.keys(c).forEach(function (k) {
    var kk = NX_CRM_KPI_ALIAS[k] || k, def = nxCrmKpiLista().filter(function (d) { return d.k === kk; })[0]; if (!def || c[k] == null || c[k] === '') return;
    campos[kk] = def.multi ? String(c[k]).split(/,\s*(?=[A-ZÀ-Ý])/).map(function (x) { return x.trim(); }).filter(String) : String(c[k]).trim();
  });
  return Object.keys(campos).length ? { campos: campos, doAsana: true } : null;
}
function nxCrmKpi(u, req) {
  var c = nxCrmCliente(u, req.clienteId), neg = nxCrmNegocioDe(c.id, null);
  if (!neg) throw new Error('Este cliente ainda não está no funil.');
  var agora = new Date().toISOString(), k = neg.kpi || nxCrmKpiDe(neg) || {}, dir = u.papel === 'diretor';
  if (req.reuniao != null) {
    if (!dir) throw new Error('Só a Diretoria liga o negócio a uma reunião mensal.');
    var r = String(req.reuniao || ''); if (r && !/^\d{4}-\d{2}$/.test(r)) throw new Error('Mês da reunião inválido.');
    k.reuniao = r; neg.kpi = k; neg.atualizadoEm = agora; nxGravar('Negocios', neg);
    if (r) nxCrmEvento(u, 'kpi', c, neg, { texto: 'Negócio levado para a reunião mensal de ' + r.split('-').reverse().join('/') + '.' });
    return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
  }
  var campos = {};
  nxCrmKpiLista().forEach(function (d) {
    var v = (req.campos || {})[d.k]; if (v == null) return;
    /* aceita as opções da lista e também valores antigos que vieram do Asana */
    if (d.multi) { v = (Array.isArray(v) ? v : [v]).map(function (x) { return String(x).trim().slice(0, 160); }).filter(String).slice(0, 40); if (v.length) campos[d.k] = v; }
    else { v = String(v).trim().slice(0, 160); if (v) campos[d.k] = v; }
  });
  var refl = nxTexto(req.reflexao, 3000), proximo = nxTexto(req.proximo, 1000);
  if (!Object.keys(campos).length && !refl) throw new Error('Preencha ao menos um campo ou a reflexão.');
  k.campos = campos; k.reflexao = refl; k.proximo = proximo; k.por = u.nome; k.porId = u.id; k.em = agora; delete k.doAsana;
  neg.kpi = k; neg.atualizadoEm = agora; nxGravar('Negocios', neg);
  var resumo = Object.keys(campos).length + ' campo(s) de KPI' + (refl ? ' · reflexão: ' + refl.slice(0, 160) + (refl.length > 160 ? '…' : '') : '');
  var ev = nxCrmEvento(u, 'kpi', c, neg, { texto: 'Análise estratégica do vendedor: ' + resumo });
  if (!dir) {
    var gest = nxLer('Usuarios').filter(function (x) { return x.ativo && x.papel === 'diretor'; })[0];
    var aberta = nxLer('Atividades').filter(function (a) { return a.crm && a.crm.clienteId === c.id && a.crm.kpi && a.status !== 'concluida' && a.status !== 'cancelada'; })[0];
    if (gest && !aberta) {
      var hoje = new Date(), prazo = Utilities.formatDate(new Date(hoje.getTime() + 3 * 864e5), 'America/Recife', 'yyyy-MM-dd');
      var ra = nxSalvarAtividade(u, { atividade: { titulo: 'Revisar análise estratégica: ' + c.nome, bsc: 'vendas', responsavelId: gest.id, prazo: prazo, prioridade: 'normal',
        descricao: u.nome + ' fez a análise estratégica (KPI) do cliente ' + c.nome + (neg.fase ? ' · fase ' + neg.fase : '') + '.\n\n' + resumo + (proximo ? '\nPróximo passo: ' + proximo : '') + '\n\nAbra a ficha no CRM (aba Análise da gestão) e ligue o negócio à reunião mensal.' } });
      var at = nxLer('Atividades').filter(function (x) { return x.id === ra.atividade.id; })[0];
      if (at) { at.crm = { clienteId: c.id, cliente: c.nome, eventoId: ev ? ev.id : '', kpi: true }; nxGravar('Atividades', at); }
    }
  }
  return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
}
/* vendedor pede à Diretoria acesso a um cliente de outra pessoa (ficha no CRM e histórico de conversas) */
function nxCrmPedidoPendente(u, clienteId) {
  return nxLer('CrmEventos').filter(function (e) { return e.tipo === 'pedidoAcesso' && !e.excluido && !e.resolvido && e.clienteId === clienteId && e.porId === u.id; })[0] || null;
}
function nxCrmPedirAcesso(u, req) {
  var c = nxLer('Clientes').filter(function (x) { return x.id === req.clienteId && !x.excluido; })[0];
  if (!c) throw new Error('Cliente não encontrado.');
  var negs = nxLer('Negocios');
  if (nxCrmVe(u, c, negs, null)) return { ok: true, jaTem: true };
  if (nxCrmPedidoPendente(u, c.id)) return { ok: true, pendente: true };
  var neg = nxCrmNegocioDe(c.id, negs), motivo = nxTexto(req.motivo, 500);
  var dirs = nxCrmEquipe().filter(function (x) { return x.papel === 'diretor'; }).map(function (x) { return x.id; });
  nxCrmEvento(u, 'pedidoAcesso', c, neg, { mencoes: dirs, vistoPor: {}, texto: u.nome + ' pediu acesso a este cliente e ao histórico de conversas' + (neg && neg.responsavel ? ' (hoje com ' + neg.responsavel + ')' : '') + (motivo ? '. Motivo: ' + motivo : '') });
  return { ok: true, pendente: true };
}
function nxCrmLiberarAcesso(u, req) {
  var e = nxLer('CrmEventos').filter(function (x) { return x.id === req.eventoId && x.tipo === 'pedidoAcesso'; })[0];
  if (!e) throw new Error('Pedido não encontrado.');
  if (e.resolvido) return nxCrmBuscar(u, { clienteId: e.clienteId, eventos: req.eventos });
  var c = nxCrmCliente(u, e.clienteId), neg = nxCrmNegocioDe(c.id, null), ok = req.liberar !== false;
  if (ok) {
    if (!neg) throw new Error('Este cliente ainda não tem negócio no funil.');
    neg.seguidores = (neg.seguidores || []).concat([e.porId]).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
    nxGravar('Negocios', neg);
  }
  e.resolvido = ok ? 'liberado' : 'negado'; e.resolvidoPor = u.nome; e.resolvidoEm = new Date().toISOString();
  e.vistoPor = e.vistoPor || {}; e.vistoPor[u.id] = e.resolvidoEm;
  nxGravar('CrmEventos', e);
  nxCrmEvento(u, 'acesso', c, neg, { mencoes: [e.porId], vistoPor: {}, texto: (ok ? 'Acesso liberado para ' : 'Acesso negado para ') + e.por + (ok ? ': já vê a ficha e o histórico de conversas no CRM e na extensão.' : '.') });
  return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
}
/* observações da gestão em mensagens da conversa (ficam na linha do tempo como 'obsMsg') */
function nxCrmObsDe(clienteId) {
  var o = {};
  nxLer('CrmEventos').forEach(function (e) {
    if (e.tipo !== 'obsMsg' || e.excluido || e.clienteId !== clienteId || !e.msgId) return;
    (o[e.msgId] = o[e.msgId] || []).push({ id: e.id, por: e.por, em: e.em, texto: e.obs || e.texto });
  });
  Object.keys(o).forEach(function (k) { o[k].sort(function (a, b) { return String(a.em).localeCompare(String(b.em)); }); });
  return o;
}
function nxCrmObsMsg(u, req) {
  var c = nxCrmCliente(u, req.clienteId), neg = nxCrmNegocioDe(c.id, null);
  var txt = nxTexto(req.texto, 2000); if (!txt) throw new Error('Escreva a observação.');
  var id = String(req.msgId || '').slice(0, 160); if (!id) throw new Error('Escolha a mensagem.');
  var m = nxLer('Mensagens').filter(function (x) { return x.id === id; })[0];
  var trecho = String((m && m.texto) || req.trecho || '').slice(0, 300);
  var mencoes = neg && neg.responsavelId && neg.responsavelId !== u.id ? [neg.responsavelId] : [];
  nxCrmEvento(u, 'obsMsg', c, neg, { msgId: id, obs: txt, trecho: trecho, mencoes: mencoes, vistoPor: {}, texto: 'Observação da gestão na conversa: "' + trecho.slice(0, 80) + (trecho.length > 80 ? '…' : '') + '" → ' + txt });
  return { ok: true, obs: nxCrmObsDe(c.id) };
}

/* ---------- mídias e mensagens rápidas (da equipe = Diretoria; pessoais = de cada um) ---------- */
/* ---------- comentários: quem leu (✓), descrição do cliente e dados de contato ---------- */
function nxCrmLido(u, req) {
  var e = nxLer('CrmEventos').filter(function (x) { return x.id === req.eventoId; })[0];
  if (!e) throw new Error('Comentário não encontrado.');
  nxCrmCliente(u, e.clienteId);
  e.lidoPor = e.lidoPor || {}; e.lidoPor[u.id] = { em: new Date().toISOString(), nome: u.nome };
  if ((e.mencoes || []).indexOf(u.id) >= 0) { e.vistoPor = e.vistoPor || {}; e.vistoPor[u.id] = e.lidoPor[u.id].em; }
  nxGravar('CrmEventos', e);
  return nxCrmBuscar(u, { clienteId: e.clienteId, eventos: req.eventos });
}
function nxCrmDescricao(u, req) {
  var c = nxCrmCliente(u, req.clienteId), cc = nxLer('Clientes').filter(function (x) { return x.id === c.id; })[0];
  cc.descricao = nxTexto(req.texto, 8000); cc.descricaoEm = new Date().toISOString(); cc.descricaoPor = u.nome;
  nxGravar('Clientes', cc);
  return { ok: true, descricaoEm: cc.descricaoEm, descricaoPor: cc.descricaoPor };
}
function nxCrmSalvarContato(u, req) {
  var c0 = nxCrmCliente(u, req.clienteId), c = nxLer('Clientes').filter(function (x) { return x.id === c0.id; })[0], d = req.contato || {};
  var nome = nxTexto(d.nome, 200); if (!nome) throw new Error('O nome não pode ficar vazio.');
  var tel = nxTelNorm(d.telefone || c.telefone); if (nxDig(tel).length < 10) throw new Error('Telefone inválido (com DDD).');
  var email = nxTexto(d.email, 120).toLowerCase(); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('E-mail inválido.');
  var antesCond = c.condominioId || '';
  c.nome = nome; c.telefone = tel; c.email = email;
  ['endereco', 'bairro', 'cidade', 'apto', 'final', 'cep'].forEach(function (k) { if (d[k] != null) c[k] = nxTexto(d[k], 200); });
  var cond = d.condominioId ? nxLer('Condominios').filter(function (x) { return x.id === d.condominioId && !x.removido; })[0] : null;
  if (d.condominioId && !cond) throw new Error('Condomínio não encontrado.');
  c.condominioId = cond ? cond.id : ''; c.condominio = cond ? cond.nome : nxTexto(d.condominio, 160);
  c.atualizadoEm = new Date().toISOString();
  nxGravar('Clientes', c);
  var neg = nxCrmNegocioDe(c.id, null);
  if (neg && (neg.condominioId || '') !== c.condominioId) { neg.condominioId = c.condominioId; neg.condominio = c.condominio; nxGravar('Negocios', neg); }
  if (antesCond !== c.condominioId) {
    nxCrmEvento(u, 'status', c, neg, { texto: cond ? 'Ligado ao condomínio ' + cond.nome + (c.final ? ' · final ' + c.final : '') : 'Condomínio desligado', origem: 'site' });
    /* cadastro feito: a atividade "cadastrar condomínio" deste cliente fica concluída */
    if (cond) nxLer('Atividades').forEach(function (a) {
      if (a.crm && a.crm.condominio && a.crm.clienteId === c.id && a.status !== 'concluida' && !a.excluida) {
        a.status = 'concluida'; a.concluidaEm = new Date().toISOString();
        a.comentarios = (a.comentarios || []).concat([{ id: Utilities.getUuid(), em: a.concluidaEm, por: u.nome, porId: u.id, texto: 'Cliente ligado ao condomínio ' + cond.nome + ' no CRM.', acao: 'concluir', mencoes: [] }]);
        nxMexeu(a, u, 'concluir', 'condomínio ' + cond.nome); nxGravar('Atividades', a);
      }
    });
  }
  return nxCrmBuscar(u, { clienteId: c.id, eventos: req.eventos });
}

/* ---------- condomínios: cadastro com endereço, finais de apartamento e seus cômodos, fotos; os clientes/negócios se ligam a eles ---------- */
function nxPastaCondominios() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NX_PASTA_COND');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder('SOMMAR · Condomínios');
  p.setProperty('NX_PASTA_COND', pasta.getId());
  return pasta;
}
function nxCondominios(u, req) {
  var dir = u.papel === 'diretor', negs = nxLer('Negocios').filter(function (n) { return !n.excluido; }), orcs = null;
  var porCli = {}; negs.forEach(function (n) { if (!porCli[n.clienteId] || String(n.atualizadoEm) > String(porCli[n.clienteId].atualizadoEm)) porCli[n.clienteId] = n; });
  var clis = nxLer('Clientes').filter(function (c) { return !c.excluido && c.condominioId; });
  var l = nxLer('Condominios').filter(function (x) { return !x.removido; }).map(function (x) {
    var ligados = clis.filter(function (c) { return c.condominioId === x.id; }).map(function (c) {
      var n = porCli[c.id], ve = dir || c.vendedorId === u.id || (n && (n.responsavelId === u.id || (n.seguidores || []).indexOf(u.id) >= 0));
      return ve ? { id: c.id, nome: c.nome, final: c.final || '', apto: c.apto || '', fase: n ? n.fase : '', responsavel: n ? n.responsavel : '' } : { id: '', nome: 'Cliente de ' + ((n && n.responsavel) || 'outra pessoa'), fase: n ? n.fase : '', final: c.final || '' };
    });
    var o = {}; for (var k in x) if (k !== '_linha') o[k] = x[k];
    o.clientes = ligados; o.podeEditar = true; o.podeApagar = dir;
    return o;
  });
  l.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); });
  return { ok: true, condominios: l };
}
function nxSalvarCondominio(u, req) {
  var d = req.condominio || {}, todos = nxLer('Condominios'), agora = new Date().toISOString();
  var x = d.id ? todos.filter(function (y) { return y.id === d.id && !y.removido; })[0] : null;
  if (d.id && !x) throw new Error('Condomínio não encontrado.');
  var nome = nxTexto(d.nome, 160); if (nome.length < 2) throw new Error('Dê o nome do condomínio.');
  var cidade = nxTexto(d.cidade, 80);
  var igual = todos.filter(function (y) { return !y.removido && y.id !== (x && x.id) && nxNormNome(y.nome) === nxNormNome(nome) && nxNormNome(y.cidade || '') === nxNormNome(cidade); })[0];
  if (igual) throw new Error('Já existe o condomínio "' + igual.nome + '"' + (igual.cidade ? ' em ' + igual.cidade : '') + '.');
  if (!x) x = { id: Utilities.getUuid(), criadoEm: agora, criadoPor: u.nome, criadoPorId: u.id, fotos: [] };
  x.nome = nome; x.cidade = cidade;
  ['endereco', 'bairro', 'cep', 'construtora', 'administracao', 'contato'].forEach(function (k) { x[k] = nxTexto(d[k], 200); });
  x.obs = nxTexto(d.obs, 4000);
  x.finais = (d.finais || []).slice(0, 40).map(function (f) {
    var comodos = (f.comodos || []).slice(0, 40).map(function (cm) {
      var larg = +String(cm.largura || '').replace(',', '.') || 0, alt = +String(cm.altura || '').replace(',', '.') || 0, area = +String(cm.area || '').replace(',', '.') || 0;
      if (!area && larg && alt) area = Math.round(larg * alt * 100) / 100;
      return { nome: nxTexto(cm.nome, 80), largura: larg || '', altura: alt || '', area: area || '' };
    }).filter(function (cm) { return cm.nome || cm.area; });
    return { final: nxTexto(f.final, 30), descricao: nxTexto(f.descricao, 300), comodos: comodos, area: Math.round(comodos.reduce(function (s2, cm) { return s2 + (+cm.area || 0); }, 0) * 100) / 100 };
  }).filter(function (f) { return f.final || f.comodos.length; });
  x.atualizadoEm = agora; x.atualizadoPor = u.nome;
  nxGravar('Condominios', x);
  var r = nxCondominios(u, {}); r.condominio = x; return r;
}
function nxCondFoto(u, req) {
  var x = nxLer('Condominios').filter(function (y) { return y.id === req.id && !y.removido; })[0];
  if (!x) throw new Error('Condomínio não encontrado.');
  if (!req.base64) throw new Error('Escolha uma foto.');
  var bytes = Utilities.base64Decode(req.base64); if (bytes.length > 20 * 1048576) throw new Error('A foto passa de 20 MB.');
  var nome = nxTexto(req.nomeArquivo, 120).replace(/[\\\/:*?"<>|]+/g, '-') || 'foto', tipo = nxTexto(req.tipoArquivo, 100) || 'image/jpeg';
  var arq = nxPastaCondominios().createFile(Utilities.newBlob(bytes, tipo, x.nome.slice(0, 40) + ' - ' + nome));
  x.fotos = (x.fotos || []).concat([{ id: Utilities.getUuid(), arquivoId: arq.getId(), nome: nome, tipo: tipo, tamanho: bytes.length, legenda: nxTexto(req.legenda, 200), final: nxTexto(req.final, 30), em: new Date().toISOString(), por: u.nome, porId: u.id }]);
  x.atualizadoEm = new Date().toISOString();
  nxGravar('Condominios', x);
  return nxCondominios(u, {});
}
function nxCondBaixarFoto(u, req) {
  var x = nxLer('Condominios').filter(function (y) { return y.id === req.id && !y.removido; })[0];
  var f = x && (x.fotos || []).filter(function (y) { return y.id === req.fotoId; })[0];
  if (!f) throw new Error('Foto não encontrada.');
  return { ok: true, nome: f.nome, tipo: f.tipo, base64: Utilities.base64Encode(DriveApp.getFileById(f.arquivoId).getBlob().getBytes()) };
}
function nxCondApagarFoto(u, req) {
  var x = nxLer('Condominios').filter(function (y) { return y.id === req.id && !y.removido; })[0];
  var f = x && (x.fotos || []).filter(function (y) { return y.id === req.fotoId; })[0];
  if (!f) throw new Error('Foto não encontrada.');
  if (!(u.papel === 'diretor' || f.porId === u.id)) throw new Error('Só quem anexou (ou a Diretoria) apaga a foto.');
  try { DriveApp.getFileById(f.arquivoId).setTrashed(true); } catch (e) {}
  x.fotos = x.fotos.filter(function (y) { return y.id !== f.id; }); nxGravar('Condominios', x);
  return nxCondominios(u, {});
}
function nxApagarCondominio(u, req) {
  if (u.papel !== 'diretor') throw new Error('Só a Diretoria apaga um condomínio.');
  var x = nxLer('Condominios').filter(function (y) { return y.id === req.id && !y.removido; })[0];
  if (!x) throw new Error('Condomínio não encontrado.');
  x.removido = true; x.removidoEm = new Date().toISOString(); x.removidoPor = u.nome; nxGravar('Condominios', x);
  return nxCondominios(u, {});
}
/* projeto faturado: atividade para cadastrar o condomínio do cliente (se ele ainda não estiver ligado a um) */
function nxCondAtividadeFaturado(u, o) {
  var clis = nxLer('Clientes').filter(function (c) { return !c.excluido; });
  var c = (o.dados && o.dados.clienteId && clis.filter(function (x) { return x.id === o.dados.clienteId; })[0]) || clis.filter(function (x) { return nxMesmoTelefone(x.telefone, o.telefone || (o.dados && o.dados.telefone)); })[0];
  if (c && c.condominioId) return;
  var nomeCli = (c && c.nome) || o.cliente || 'cliente';
  var ja = nxLer('Atividades').filter(function (a) { return a.crm && a.crm.condominio && ((c && a.crm.clienteId === c.id) || a.crm.orcamentoId === o.id) && !a.excluida; })[0];
  if (ja) return;
  var us = nxLer('Usuarios').filter(function (x) { return x.ativo; });
  var resp = us.filter(function (x) { return x.id === o.vendedorId; })[0] || u;
  var dir = u.papel === 'diretor' ? u : us.filter(function (x) { return x.papel === 'diretor'; })[0];
  if (!dir) return;
  var prazo = Utilities.formatDate(new Date(Date.now() + 7 * 864e5), 'America/Recife', 'yyyy-MM-dd');
  var ra = nxSalvarAtividade(dir, { atividade: { titulo: 'Cadastrar o condomínio do cliente: ' + nomeCli, bsc: 'entrega', responsavelId: resp.id, prazo: prazo, prioridade: 'normal',
    descricao: 'O projeto ' + (o.numero || '') + ' de ' + nomeCli + ' foi faturado.' + (o.local ? '\nLocal: ' + o.local : '') +
      '\n\nCadastre o condomínio na página Condomínios (nome, endereço, final do apartamento, cômodos com as áreas e fotos) e ligue o cliente a ele na ficha do CRM, aba Contato. Ao ligar, esta atividade se conclui sozinha.' } });
  var at = nxLer('Atividades').filter(function (x) { return x.id === ra.atividade.id; })[0];
  if (at) { at.crm = { clienteId: c ? c.id : '', cliente: nomeCli, orcamentoId: o.id, condominio: true }; nxGravar('Atividades', at); }
}

function nxPastaMidias() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NX_PASTA_MIDIAS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder('SOMMAR · Mídias do WhatsApp');
  p.setProperty('NX_PASTA_MIDIAS', pasta.getId());
  return pasta;
}
function nxCrmMidiaPublica(m) { return { id: m.id, escopo: m.escopo, donoId: m.donoId, dono: m.dono, tipo: m.tipo, titulo: m.titulo, texto: m.texto || '', atalho: m.atalho || '', arquivo: m.arquivo ? { nome: m.arquivo.nome, mime: m.arquivo.mime, tamanho: m.arquivo.tamanho } : null, usos: m.usos || 0, atualizadoEm: m.atualizadoEm }; }
function nxCrmMidias(u) {
  var l = nxLer('Midias').filter(function (m) { return !m.removida && (m.escopo === 'equipe' || m.donoId === u.id); });
  l.sort(function (a, b) { return (a.escopo === b.escopo ? 0 : a.escopo === 'equipe' ? -1 : 1) || String(a.titulo).localeCompare(String(b.titulo)); });
  return { ok: true, midias: l.map(nxCrmMidiaPublica), podeEquipe: u.papel === 'diretor' };
}
function nxCrmSalvarMidia(u, req) {
  var d = req.midia || {}, todas = nxLer('Midias'), m = d.id ? todas.filter(function (x) { return x.id === d.id && !x.removida; })[0] : null, agora = new Date().toISOString();
  if (d.id && !m) throw new Error('Mídia não encontrada.');
  if (m && !(m.donoId === u.id || u.papel === 'diretor')) throw new Error('Só quem criou (ou a Diretoria) altera esta mídia.');
  var escopo = d.escopo === 'equipe' ? 'equipe' : 'pessoal';
  if (escopo === 'equipe' && u.papel !== 'diretor') throw new Error('Só a Diretoria cria mídias da equipe.');
  if (!m) m = { id: Utilities.getUuid(), criadoEm: agora, donoId: u.id, dono: u.nome, usos: 0 };
  m.escopo = escopo; m.titulo = nxTexto(d.titulo, 120); m.texto = nxTexto(d.texto, 4000); m.atalho = nxTexto(d.atalho, 30).replace(/\s+/g, '');
  if (req.base64) {
    var bytes = Utilities.base64Decode(req.base64); if (bytes.length > 25 * 1048576) throw new Error('O arquivo passa de 25 MB.');
    var mime = nxTexto(req.tipoArquivo, 100) || 'application/octet-stream', nome = nxTexto(req.nomeArquivo, 120).replace(/[\\\/:*?"<>|]+/g, '-') || 'arquivo';
    if (m.arquivo) { try { DriveApp.getFileById(m.arquivo.id).setTrashed(true); } catch (e) {} }
    var arq = nxPastaMidias().createFile(Utilities.newBlob(bytes, mime, nome));
    m.arquivo = { id: arq.getId(), nome: nome, mime: mime, tamanho: bytes.length };
  }
  m.tipo = !m.arquivo ? 'texto' : /^image\//.test(m.arquivo.mime) ? 'imagem' : /^video\//.test(m.arquivo.mime) ? 'video' : /pdf/.test(m.arquivo.mime) ? 'pdf' : /^audio\//.test(m.arquivo.mime) ? 'audio' : 'arquivo';
  if (!m.titulo) m.titulo = m.arquivo ? m.arquivo.nome : m.texto.slice(0, 40);
  if (!m.titulo) throw new Error('Escreva o texto ou escolha um arquivo.');
  m.atualizadoEm = agora;
  nxGravar('Midias', m);
  return nxCrmMidias(u);
}
function nxCrmApagarMidia(u, req) {
  var m = nxLer('Midias').filter(function (x) { return x.id === req.id && !x.removida; })[0];
  if (!m) throw new Error('Mídia não encontrada.');
  if (!(m.donoId === u.id || u.papel === 'diretor')) throw new Error('Só quem criou (ou a Diretoria) apaga esta mídia.');
  m.removida = true; m.atualizadoEm = new Date().toISOString();
  nxGravar('Midias', m);
  return nxCrmMidias(u);
}
function nxCrmBaixarMidia(u, req) {
  var m = nxLer('Midias').filter(function (x) { return x.id === req.id && !x.removida && (x.escopo === 'equipe' || x.donoId === u.id); })[0];
  if (!m || !m.arquivo) throw new Error('Arquivo não encontrado.');
  return { ok: true, nome: m.arquivo.nome, mime: m.arquivo.mime, base64: Utilities.base64Encode(DriveApp.getFileById(m.arquivo.id).getBlob().getBytes()) };
}

/* ---------- calculadora de orçamento (a mesma conta da proposta: NX_CALC.analise) ---------- */
function nxCrmCalcConfig(u) {
  var cfg = nxConfig(), perfil = NX_CALC.perfilDe(cfg, u), prods = NX_CALC.produtosDoPerfil(cfg, perfil) || cfg.produtos || {};
  var lista = Object.keys(prods).filter(function (k) { return prods[k] && prods[k].contaArea && (!prods[k].tipos || prods[k].tipos.indexOf('final') >= 0); }).map(function (k) { return { id: k, nome: prods[k].rotulo || prods[k].nome, valor: NX_CALC.num(prods[k].valor), minimoM2: NX_CALC.num(prods[k].ref), unidade: prods[k].unidade || 'm²' }; });
  return { ok: true, produtos: lista, categorias: (cfg.categorias || []).map(function (c) { return { id: c.id, nome: c.nome }; }), formas: NX_CALC.FORMAS };
}
function nxCrmCalcular(u, req) {
  var cfg = nxConfig(), d = req.calc || {};
  var itens = (d.comodos || []).slice(0, 60).map(function (c) {
    var q = NX_CALC.num(c.m2) > 0 ? NX_CALC.num(c.m2) : NX_CALC.r2(NX_CALC.num(c.largura) * NX_CALC.num(c.altura) * Math.max(1, NX_CALC.num(c.pecas) || 1));
    return { preset: d.produto, nome: '', area: String(c.nome || '').slice(0, 80), qtd: String(q), unidade: 'm²', valor: String(NX_CALC.num(d.valorM2)), contaArea: true };
  }).filter(function (it) { return NX_CALC.num(it.qtd) > 0; });
  var orc = { tipo: 'final', categoria: d.categoria || '', itens: itens, descValor: String(NX_CALC.num(d.desconto)), descTipo: d.descTipo === 'pct' ? 'pct' : 'valor', emissao: nxCrmDia(), simulacao: [{ forma: d.forma || 'PIX', pct: 100 }] };
  var a = NX_CALC.analise(orc, cfg, null, u);
  return { ok: true, itens: itens, area: a.area, total: a.total, desconto: a.desc, valorFinal: a.final, m2Efetivo: a.m2ef, refM2: a.ref, taxas: a.taxas, precisaAutorizacao: a.precisaAutorizacao, faixa: a.faixa || null };
}

/* ---------- procurar cliente pelo nome ou telefone (para ligar a conversa a um cliente) ---------- */
function nxCrmProcurar(u, req) {
  var q = nxNormNome(req.q || ''), d = nxDig(req.q); if (q.length < 2 && d.length < 4) return { ok: true, clientes: [] };
  var negs = nxLer('Negocios'), orcs = nxLer('Orcamentos');
  var l = nxLer('Clientes').filter(function (c) {
    if (c.excluido) return false;
    var ok = (q.length >= 2 && nxNormNome(c.nome).indexOf(q) >= 0) || (d.length >= 4 && nxDig(c.telefone).indexOf(d) >= 0);
    return ok && nxCrmVe(u, c, negs, orcs);
  }).slice(0, 10);
  return { ok: true, clientes: l.map(function (c) { var n = nxCrmNegocioDe(c.id, negs); return { id: c.id, nome: c.nome, telefone: c.telefone, fase: n ? n.fase : '' }; }) };
}

/* ---------- sugestões de melhoria (botão 💡 da extensão) ---------- */
/* melhorias e dúvidas do botão 💡 (extensão e site) ficam centralizadas nas Solicitações Sistema SOMMAR (aba Correcoes) */
function nxCrmSugestao(u, req) {
  var txt = nxTexto(req.texto, 3000); if (!txt) throw new Error('Escreva a sugestão.');
  var duvida = req.tipo === 'duvida', onde = nxTexto(req.onde, 120) || 'extensao';
  var c = { id: Utilities.getUuid(), em: new Date().toISOString(), por: u.nome, porId: u.id, status: 'aberta', prioridade: 'normal',
            pagina: (/^site/i.test(onde) ? onde.replace(/^site:\s*/i, '') : 'Extensão WhatsApp' + (req.versao ? ' ' + nxTexto(req.versao, 20) : '')),
            texto: (duvida ? 'Dúvida: ' : 'Melhoria: ') + txt, tipo: duvida ? 'duvida' : 'melhoria', origem: /^site/i.test(onde) ? 'site' : 'extensao' };
  nxGravar('Correcoes', c);
  return { ok: true, sugestao: nxCrmSugDeCorrecao(c), correcao: c };
}
/* as sugestões antigas (aba Sugestoes) passam uma vez para as Solicitações */
function nxCrmMigrarSugestoes() {
  try {
    nxLer('Sugestoes').forEach(function (x) {
      if (x.migrada) return;
      var c = { id: Utilities.getUuid(), em: x.em, por: x.por, porId: x.porId, status: x.status === 'feita' ? 'resolvida' : 'aberta', prioridade: 'normal',
                pagina: /^site/i.test(x.onde || '') ? String(x.onde).replace(/^site:\s*/i, '') : 'Extensão WhatsApp' + (x.versao ? ' ' + x.versao : ''),
                texto: (x.tipo === 'duvida' ? 'Dúvida: ' : 'Melhoria: ') + x.texto, tipo: x.tipo === 'duvida' ? 'duvida' : 'melhoria', origem: 'sugestao' };
      nxGravar('Correcoes', c); x.migrada = c.id; nxGravar('Sugestoes', x);
    });
  } catch (e) {}
}
function nxCrmSugDeCorrecao(c) {
  return { id: c.id, em: c.em, por: c.por, porId: c.porId, texto: String(c.texto || '').replace(/^(Melhoria|Dúvida): /, ''), tipo: c.tipo === 'duvida' ? 'duvida' : 'sugestao', onde: c.pagina || '',
           status: c.status === 'resolvida' ? 'feita' : c.vistaDir ? 'vista' : 'nova', resposta: c.resposta || '' };
}
function nxCrmSugestoes(u, req) {
  nxCrmMigrarSugestoes();
  var l = nxLer('Correcoes');
  if (u.papel === 'diretor' && req.id && req.status) {
    var c = l.filter(function (x) { return x.id === req.id; })[0];
    if (c) {
      c.status = req.status === 'feita' ? 'resolvida' : 'aberta'; c.vistaDir = req.status !== 'nova';
      c.resolvidoEm = c.status === 'resolvida' ? new Date().toISOString() : ''; c.resolvidoPor = c.status === 'resolvida' ? u.nome : '';
      nxGravar('Correcoes', c);
    }
  }
  if (u.papel !== 'diretor') l = l.filter(function (x) { return x.porId === u.id; });
  l.sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); });
  return { ok: true, sugestoes: l.slice(0, 100).map(nxCrmSugDeCorrecao), podeMarcar: u.papel === 'diretor' };
}

/* ---------- só a Diretoria exclui um registro da linha do tempo do CRM ---------- */
function nxCrmExcluirEvento(u, req) {
  if (u.papel !== 'diretor') throw new Error('Só os gestores (Diretoria) excluem atividades.');
  var e = nxLer('CrmEventos').filter(function (x) { return x.id === req.eventoId; })[0];
  if (!e) throw new Error('Registro não encontrado.');
  e.excluido = true; e.excluidoPor = u.nome; e.excluidoEm = new Date().toISOString();
  nxGravar('CrmEventos', e);
  return nxCrmBuscar(u, { clienteId: e.clienteId, eventos: req.eventos });
}

/* ===================== CRM: importação do Asana ([Nathalie] CRM) =====================
   Traz para o CRM as tarefas do Asana de um responsável, uma fase por vez, com o histórico
   (comentários, mudanças de fase e de campos) nas datas e com os autores originais.
   Fonte: a API do Asana (propriedade ASANA_TOKEN) ou, sem token, a planilha do painel SOMMAR
   (abas tarefas_snapshot_v2 e stories_raw_v2), pelo id em req.planilha.
   Não grava toques nem conta como atividade de quem importou. Rodar de novo não duplica:
   o cliente guarda asanaGid e cada evento guarda asanaStory. Cliente que já existe (mesmo
   telefone) é mesclado; se ele já tinha negócio criado no CRM, a fase não é trocada e o caso
   vai para a lista de dúvidas. */
var NX_ASANA = {
  base: 'https://app.asana.com/api/1.0',
  projeto: '1211320496251307',
  camposFora: ['atualizacao?', 'status do lead'],
  ordem: ['Negociação', 'Aguardando Medida', 'Em qualificação', 'LEAD INBOUND', 'Leads Formulário', 'Agenda Aplicação', 'Lead Futuro [FRIO]', 'Fechado com sucesso', 'Fechado sem sucesso', 'Parcerias'],
  /* campos personalizados que viram dados do negócio (o resto fica em negocio.asana.campos) */
  campos: { telefone: ['Telefone [M]'], email: ['E-mail'], endereco: ['Endereço [M]'], cidade: ['Cidade'], bairro: ['Bairro'], conta: ['Nome da conta'],
            orcamento: ['Orçamento total'], area: ['Área [m2]', 'Área [m²]'], valorM2: ['Valor do m2', 'Valor do m²'], origem: ['Origem do Lead'], classificacao: ['Classificação'],
            proximos: ['Próximos passos (Vendas)'], motivoFalha: ['Motivo da falha'], motivoFuturo: ['Motivo Futuro'], dataAplicacao: ['Data da aplicação'], mesFaturamento: ['Mês de faturamento'] },
  /* histórico que não interessa */
  /* histórico que entra: comentários, mudanças de seção e de campos, conclusão e anexos (o resto é ruído) */
  storiesDentro: ['comment_added', 'section_changed', 'enum_custom_field_changed', 'multi_enum_custom_field_changed', 'text_custom_field_changed', 'number_custom_field_changed',
                  'date_custom_field_changed', 'people_custom_field_changed', 'marked_complete', 'marked_incomplete', 'attachment_added']
};

function nxCrmImportarAsana(u, req) {
  var cfg = nxCrmCfg(), fase = nxAsanaFaseCrm(cfg, req.fase);
  if (!fase) throw new Error('Fase desconhecida: ' + req.fase + '. Use uma destas: ' + cfg.fases.join(', '));
  var usuarios = nxLer('Usuarios'), alvo = nxNormNome(req.responsavel || '');
  if (!alvo) throw new Error('Informe o responsável (ex.: Nathalie).');
  var resp = usuarios.filter(function (x) { return x.ativo && nxNormNome(x.nome).indexOf(alvo) >= 0; })[0];
  if (!resp) throw new Error('Não achei no CRM um usuário ativo com o nome "' + req.responsavel + '".');
  var limite = Math.max(1, Math.min(60, +req.limite || 25));
  /* com link da planilha (req.planilha) usa a planilha mesmo havendo token */
  var token = req.planilha ? '' : PropertiesService.getScriptProperties().getProperty('ASANA_TOKEN');
  var lote = token ? nxAsanaLoteApi(token, fase, alvo, req.offset || '', limite) : nxAsanaLotePlanilha(req.planilha, fase, alvo, +req.offset || 0, limite);
  if (req.gids && req.gids.length) lote.tarefas = lote.tarefas.filter(function (t) { return req.gids.indexOf(t.gid) >= 0; });
  var clientes = nxLer('Clientes').filter(function (c) { return !c.excluido; }), negs = nxLer('Negocios').filter(function (n) { return !n.excluido; });
  var evsJa = {}; nxLer('CrmEventos').forEach(function (e) { if (e.asanaStory) evsJa[e.asanaStory] = true; });
  var simular = req.simular !== false, saida = [], novosCli = [], novosNeg = [], novosEv = [], alterados = [];
  lote.tarefas.forEach(function (t) {
    var r = nxAsanaMapear(cfg, t, fase);
    if (t.erro) r.avisos.push(t.erro);
    var item = { gid: t.gid, nome: r.cliente.nome, telefone: r.cliente.telefone, fase: fase, criadoEm: r.cliente.criadoEm, eventos: 0, avisos: r.avisos.slice(), dados: r.negocio.asana, proximo: r.negocio.proximoPassoEm || '', url: t.url };
    var c = clientes.concat(novosCli).filter(function (x) { return x.asanaGid === t.gid; })[0]
         || (r.cliente.telefone ? clientes.concat(novosCli).filter(function (x) { return nxMesmoTelefone(x.telefone, r.cliente.telefone) || (x.telefones || []).some(function (y) { return nxMesmoTelefone(y, r.cliente.telefone); }); })[0] : null);
    var neg = null, criarNeg = false;
    if (c) {
      item.acao = c.asanaGid === t.gid ? 'atualizar' : 'mesclar';
      item.clienteId = c.id; item.clienteExistente = c.nome;
      if (c.asanaGid && c.asanaGid !== t.gid) item.avisos.push('Este telefone também está em outra tarefa do Asana (' + c.nome + '). Mesmo cliente, negócio separado.');
      if (nxNormNome(c.nome) !== nxNormNome(r.cliente.nome)) item.avisos.push('No CRM o nome é "' + c.nome + '".');
      /* cada tarefa do Asana vira um negócio; só junta com negócio criado no próprio CRM */
      var doCli = negs.concat(novosNeg).filter(function (n) { return n.clienteId === c.id; });
      neg = doCli.filter(function (n) { return n.asana && n.asana.gid === t.gid; })[0]
         || doCli.filter(function (n) { return n.origemCriacao !== 'asana' && !(n.asana && n.asana.gid); }).sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); })[0] || null;
      if (neg && neg.origemCriacao !== 'asana' && neg.fase !== fase) item.avisos.push('Já tinha negócio no CRM em "' + (neg.fase || 'sem fase') + '" com ' + (neg.responsavel || '—') + '. Fase mantida; confira.');
      if (neg && neg.responsavelId && neg.responsavelId !== resp.id && neg.origemCriacao !== 'asana') item.avisos.push('Responsável no CRM: ' + (neg.responsavel || '—') + '.');
      if (!neg) criarNeg = true;
    } else {
      item.acao = 'criar';
      var par = nxCrmParecidos({ papel: 'diretor', id: u.id }, clientes.concat(novosCli), negs, r.cliente.nome, '');
      if (par.length) item.avisos.push('Nome parecido já no CRM: ' + par.map(function (x) { return x.nome + (x.telefone ? ' (' + x.telefone + ')' : ''); }).join(', ') + '.');
      c = r.cliente; c.id = Utilities.getUuid(); c.vendedorId = resp.id; c.vendedor = resp.nome;
      criarNeg = true;
    }
    if (!r.cliente.telefone) item.avisos.push('Sem telefone no Asana.');
    var evs = r.eventos.filter(function (e) { return !evsJa[e.asanaStory]; });
    item.eventos = evs.length; item.amostraEventos = evs.slice(-3).map(function (e) { return e.em.slice(0, 10) + ' · ' + e.por + ' · ' + String(e.texto).slice(0, 140); });
    saida.push(item);
    if (simular) { if (item.acao === 'criar') novosCli.push(c); return; }
    /* gravação */
    var agora = new Date().toISOString();
    if (item.acao === 'criar') { c.atualizadoEm = agora; novosCli.push(c); }
    else {
      var mud = false;
      ['email', 'endereco', 'cidade', 'bairro'].forEach(function (k) { if (!c[k] && r.cliente[k]) { c[k] = r.cliente[k]; mud = true; } });
      if (!c.telefone && r.cliente.telefone) { c.telefone = r.cliente.telefone; mud = true; }
      else if (r.cliente.telefone && !nxMesmoTelefone(c.telefone, r.cliente.telefone) && !(c.telefones || []).some(function (y) { return nxMesmoTelefone(y, r.cliente.telefone); })) { c.telefones = (c.telefones || []).concat([r.cliente.telefone]); mud = true; }
      if (!c.asanaGid) { c.asanaGid = t.gid; c.asanaUrl = t.url; mud = true; }
      else if (c.asanaGid !== t.gid) { c.asanaGids = (c.asanaGids || []).concat([t.gid]).filter(function (x, i, l) { return l.indexOf(x) === i; }); mud = true; }
      if (mud) { c.atualizadoEm = agora; alterados.push(['Clientes', c]); }
    }
    if (criarNeg) {
      neg = r.negocio; neg.id = Utilities.getUuid(); neg.clienteId = c.id; neg.telefone = nxTelNorm(c.telefone);
      neg.responsavelId = resp.id; neg.responsavel = resp.nome; neg.atualizadoEm = r.ultimaAtividade; neg.importadoEm = agora;
      novosNeg.push(neg);
    } else if (neg.origemCriacao === 'asana') {
      /* reimportação: atualiza o que veio do Asana, sem desfazer o que já foi mexido no CRM depois */
      var mexido = String(neg.atualizadoEm || '') > String(neg.importadoEm || '');
      neg.asana = r.negocio.asana;
      if (!neg.touchBase && r.negocio.touchBase) neg.touchBase = { n: r.negocio.touchBase.n, em: NX_CRM_TOUCH_CORTE > String(neg.importadoEm || '') ? NX_CRM_TOUCH_CORTE : neg.importadoEm, campo: r.negocio.touchBase.campo };
      if (!mexido) { neg.fase = r.negocio.fase; neg.status = r.negocio.status; neg.faseDesde = r.negocio.faseDesde; neg.proximoPasso = r.negocio.proximoPasso; neg.proximoPassoEm = r.negocio.proximoPassoEm; neg.proximoTipo = r.negocio.proximoTipo; if (r.negocio.motivoPerda) neg.motivoPerda = r.negocio.motivoPerda; if (r.negocio.motivoFuturo) neg.motivoFuturo = r.negocio.motivoFuturo; if (r.negocio.prioridade) neg.prioridade = r.negocio.prioridade; }
      neg.importadoEm = agora; if (!mexido) neg.atualizadoEm = r.ultimaAtividade;
      alterados.push(['Negocios', neg]);
    } else if (!neg.asana) { neg.asana = r.negocio.asana; alterados.push(['Negocios', neg]); }
    evs.forEach(function (e) { e.id = Utilities.getUuid(); e.clienteId = c.id; e.negocioId = neg.id; evsJa[e.asanaStory] = true; novosEv.push(e); });
  });
  if (!simular) {
    nxGravarLote('Clientes', novosCli); nxGravarLote('Negocios', novosNeg); nxGravarLote('CrmEventos', novosEv);
    alterados.forEach(function (x) { nxGravar(x[0], x[1]); });
  }
  return { ok: true, simulado: simular, fase: fase, responsavel: resp.nome, fonte: token ? 'asana' : 'planilha', proximo: lote.proximo || '', lidas: lote.lidas, itens: saida,
           resumo: { criar: saida.filter(function (x) { return x.acao === 'criar'; }).length, mesclar: saida.filter(function (x) { return x.acao === 'mesclar'; }).length,
                     atualizar: saida.filter(function (x) { return x.acao === 'atualizar'; }).length, comAviso: saida.filter(function (x) { return x.avisos.length; }).length,
                     eventos: saida.reduce(function (s, x) { return s + x.eventos; }, 0) } };
}

/* várias linhas de uma vez (bem mais rápido que appendRow uma a uma) */
function nxGravarLote(nome, lista) {
  if (!lista.length) return;
  var sh = nxAba(nome), linhas = lista.map(function (o) { return nxLinha(nome, o); }), ini = sh.getLastRow() + 1;
  sh.getRange(ini, 1, linhas.length, linhas[0].length).setValues(linhas);
  lista.forEach(function (o, i) { o._linha = ini + i; });
}

function nxAsanaFaseCrm(cfg, nome) {
  var n = nxNormNome(nome);
  return cfg.fases.filter(function (f) { return nxNormNome(f) === n; })[0] || '';
}

/* ---- tarefa no formato comum: { gid, nome, secao, responsavel, criadoEm, notas, prazo, url, concluida, campos{}, stories[] } ---- */
function nxAsanaGet(token, url) {
  var r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('Asana respondeu ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}
function nxAsanaLoteApi(token, fase, alvo, offset, limite) {
  var secs = nxAsanaGet(token, NX_ASANA.base + '/projects/' + NX_ASANA.projeto + '/sections?limit=100').data || [];
  var sec = secs.filter(function (s) { return nxNormNome(s.name) === nxNormNome(fase); })[0];
  if (!sec) throw new Error('Seção "' + fase + '" não encontrada no projeto do Asana.');
  var campos = 'gid,name,notes,created_at,completed,due_on,permalink_url,assignee.name,custom_fields.name,custom_fields.display_value';
  var tarefas = [], lidas = 0, prox = offset;
  /* lê páginas até juntar "limite" tarefas do responsável (no máximo 6 páginas por chamada) */
  for (var p = 0; p < 6 && tarefas.length < limite; p++) {
    var j = nxAsanaGet(token, NX_ASANA.base + '/sections/' + sec.gid + '/tasks?limit=' + limite + '&opt_fields=' + encodeURIComponent(campos) + (prox ? '&offset=' + encodeURIComponent(prox) : ''));
    (j.data || []).forEach(function (t) {
      lidas++;
      if (!t.assignee || nxNormNome(t.assignee.name).indexOf(alvo) < 0 || !String(t.name || '').trim()) return;
      var cf = {}; (t.custom_fields || []).forEach(function (f) { if (f.display_value != null && f.display_value !== '') cf[f.name] = String(f.display_value); });
      tarefas.push({ gid: t.gid, nome: t.name, secao: fase, responsavel: t.assignee.name, criadoEm: t.created_at, notas: t.notes || '', prazo: t.due_on || '', url: t.permalink_url || '', concluida: !!t.completed, campos: cf, stories: [] });
    });
    prox = j.next_page && j.next_page.offset ? j.next_page.offset : '';
    if (!prox) break;
  }
  /* histórico de cada tarefa, 10 em paralelo */
  var sf = 'gid,created_at,created_by.name,resource_subtype,type,text,custom_field.name,old_section.name,new_section.name';
  for (var i = 0; i < tarefas.length; i += 10) {
    var grupo = tarefas.slice(i, i + 10);
    var resps = UrlFetchApp.fetchAll(grupo.map(function (t) { return { url: NX_ASANA.base + '/tasks/' + t.gid + '/stories?limit=100&opt_fields=' + encodeURIComponent(sf), headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true }; }));
    resps.forEach(function (r, k) {
      if (r.getResponseCode() >= 300) { grupo[k].erro = 'Histórico não lido (' + r.getResponseCode() + ')'; return; }
      var j = JSON.parse(r.getContentText()), lista = j.data || [];
      /* tarefa com mais de 100 eventos: busca o resto */
      for (var pg = 0; pg < 10 && j.next_page && j.next_page.uri; pg++) { j = nxAsanaGet(token, j.next_page.uri); lista = lista.concat(j.data || []); }
      grupo[k].stories = lista.map(function (s) {
        return { gid: s.gid, em: s.created_at, autor: s.created_by ? s.created_by.name : '', subtipo: s.resource_subtype || '', tipo: s.type || '', texto: s.text || '',
                 campo: s.custom_field ? s.custom_field.name : '', secaoDe: s.old_section ? s.old_section.name : '', secaoPara: s.new_section ? s.new_section.name : '' };
      });
    });
  }
  return { tarefas: tarefas, proximo: prox, lidas: lidas };
}
function nxAsanaLotePlanilha(id, fase, alvo, offset, limite) {
  id = String(id || '').replace(/^.*\/d\/([^/]+).*$/, '$1').trim();
  if (!id) throw new Error('Sem ASANA_TOKEN no servidor. Informe o link da planilha do painel SOMMAR (com as abas tarefas_snapshot_v2 e stories_raw_v2).');
  var ss = SpreadsheetApp.openById(id);
  function objetos(nome) {
    var sh = ss.getSheetByName(nome); if (!sh) throw new Error('A planilha não tem a aba ' + nome + '.');
    var v = sh.getDataRange().getValues(), h = v[0];
    return v.slice(1).map(function (l) { var o = {}; h.forEach(function (k, i) { o[k] = l[i]; }); return o; });
  }
  var todas = objetos('tarefas_snapshot_v2').filter(function (t) { return nxNormNome(t.secao_comercial_atual) === nxNormNome(fase) && nxNormNome(t.responsavel_nome).indexOf(alvo) >= 0 && String(t.nome_lead || '').trim(); });
  var fatia = todas.slice(offset, offset + limite), gids = {};
  var nomes = { telefone: 'Telefone [M]', email: 'E-mail', endereco: 'Endereço [M]', cidade: 'Cidade', bairro: 'Bairro', nome_conta: 'Nome da conta', orcamento_total: 'Orçamento total', area_m2: 'Área [m2]', valor_m2: 'Valor do m2',
                origem_lead: 'Origem do Lead', classificacao: 'Classificação', proximos_passos: 'Próximos passos (Vendas)', motivo_falha: 'Motivo da falha', motivo_futuro: 'Motivo Futuro', data_aplicacao: 'Data da aplicação',
                mes_faturamento: 'Mês de faturamento', necessidade_cliente: 'Necessidade do Cliente', local_interesse: 'Local de interesse', tipo_projeto: 'Tipo do Projeto', forma_pagamento: 'Forma de Pagamento',
                perfil_cliente: 'Perfil do Cliente', objecoes_identificadas: 'Objeções Identificadas', o_que_falta_avancar: 'O que falta para avançar', estado_decisao_cliente: 'Estado da decisão do cliente', nome_condominio: 'Nome Condomínio' };
  var tarefas = fatia.map(function (t) {
    var cf = {}; Object.keys(nomes).forEach(function (k) { var v = t[k]; if (v instanceof Date) v = Utilities.formatDate(v, 'America/Recife', 'yyyy-MM-dd'); if (v !== '' && v != null) cf[nomes[k]] = String(v); });
    gids[String(t.task_gid)] = true;
    return { gid: String(t.task_gid), nome: t.nome_lead, secao: fase, responsavel: t.responsavel_nome, criadoEm: t.created_at instanceof Date ? t.created_at.toISOString() : String(t.created_at || ''), notas: '', prazo: '', url: t.permalink_url || '', concluida: t.completed === true || t.completed === 'TRUE', campos: cf, stories: [] };
  });
  var porGid = {}; tarefas.forEach(function (t) { porGid[t.gid] = t; });
  objetos('stories_raw_v2').forEach(function (s) {
    var t = porGid[String(s.task_gid)]; if (!t) return;
    var em = s.data_atividade instanceof Date ? s.data_atividade.toISOString() : String(s.data_atividade || '');
    t.stories.push({ gid: String(s.story_gid), em: em, autor: s.autor_nome || '', subtipo: s.subtipo_story || '', tipo: s.tipo_story || '', texto: s.texto || '', campo: s.campo_alterado || '', secaoDe: s.secao_antiga || '', secaoPara: s.secao_nova || '' });
  });
  return { tarefas: tarefas, proximo: offset + limite < todas.length ? String(offset + limite) : '', lidas: fatia.length, total: todas.length };
}

/* ---- tarefa do Asana → cliente, negócio e eventos do CRM ---- */
function nxAsanaCampo(cf, nomes) {
  var ks = Object.keys(cf);
  for (var i = 0; i < nomes.length; i++) { var n = nxNormNome(nomes[i]); var k = ks.filter(function (x) { return nxNormNome(x) === n; })[0]; if (k) return cf[k]; }
  return '';
}
/* telefone a partir do campo, do nome da tarefa ("Fulano | 81 9999-9999") ou das notas ("Telefone: 5581...") */
function nxAsanaTelefone(t) {
  var cands = [nxAsanaCampo(t.campos, NX_ASANA.campos.telefone)];
  var partes = String(t.nome || '').split('|').slice(1); cands = cands.concat(partes);
  var m = String(t.notas || '').match(/(?:Telefone|Número|Numero|Whatsapp)\s*:\s*\+?([\d\s().-]{8,20})/i); if (m) cands.push(m[1]);
  for (var i = 0; i < cands.length; i++) {
    var s = String(cands[i] || ''); if (/@lid/i.test(s)) continue;
    var d = nxDig(s.replace(/@c\.us/i, ''));
    if (d.length >= 10 && d.length <= 13) return nxTelNorm(d);
  }
  return '';
}
/* "Fulano changed Área [m2] to "20.190"" → { campo, valor }; "cleared X" → valor vazio */
function nxAsanaMudancaCampo(s) {
  var t = String(s.texto || ''), campo = s.campo, i = t.indexOf(' ' + campo + ' to ');
  if (i >= 0) return { campo: campo, valor: t.slice(i + campo.length + 5).trim().replace(/^"([\s\S]*)"$/, '$1') };
  if (/ cleared /.test(t)) return { campo: campo, valor: '' };
  return null;
}
/* sem campos personalizados na API: o último valor de cada campo sai do histórico */
function nxAsanaCamposDoHistorico(stories) {
  var cf = {};
  (stories || []).slice().sort(function (a, b) { return String(a.em).localeCompare(String(b.em)); }).forEach(function (s) {
    if (!s.campo) return; var m = nxAsanaMudancaCampo(s); if (!m) return;
    if (m.valor) cf[m.campo] = m.valor; else delete cf[m.campo];
  });
  return cf;
}
function nxAsanaNomeCliente(nome) {
  var n = String(nome || '').split('|')[0].replace(/\s+/g, ' ').trim();
  return n || String(nome || '').trim();
}
function nxAsanaOrigem(cfg, o) {
  var n = nxNormNome(o); if (!n) return '';
  var exato = cfg.origens.filter(function (x) { return nxNormNome(x) === n; })[0]; if (exato) return exato;
  /* "Indicado ao Representante | Campanha indicação": fica a primeira opção do CRM que aparece no texto */
  var dentro = cfg.origens.filter(function (x) { return n.indexOf(nxNormNome(x)) >= 0; })[0]; if (dentro) return dentro;
  if (/meta|facebook|instagram/.test(n)) return 'Formulário Meta';
  if (/site/.test(n)) return 'Formulário Site';
  if (/indica/.test(n)) return 'Indicação direta SOMMAR';
  if (/whats/.test(n)) return 'Direto no WhatsApp';
  if (/inbound/.test(n)) return 'Inbound SOMMAR';
  if (/prospec/.test(n)) return 'Prospecção ativa Representante';
  return '';
}
function nxAsanaNum(v) {
  var s = String(v || '').replace(/[^\d,.-]/g, ''); if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  var n = parseFloat(s); return isNaN(n) ? null : n;
}
function nxAsanaMapear(cfg, t, fase) {
  var cf = t.campos || {}, C = NX_ASANA.campos, avisos = [];
  if (!Object.keys(cf).length) { cf = nxAsanaCamposDoHistorico(t.stories); t.campos = cf; }
  var origemAsana = nxAsanaCampo(cf, C.origem), origem = nxAsanaOrigem(cfg, origemAsana) || (/FORMUL[AÁ]RIO META|Meta formul/i.test(t.notas) ? 'Formulário Meta' : /indica/i.test(t.notas) ? 'Indicação direta SOMMAR' : 'Lead antigo');
  var tel = nxAsanaTelefone(t);
  var cliente = { nome: nxAsanaNomeCliente(t.nome).slice(0, 200), telefone: tel, email: nxAsanaCampo(cf, C.email), endereco: nxAsanaCampo(cf, C.endereco), cidade: nxAsanaCampo(cf, C.cidade), bairro: nxAsanaCampo(cf, C.bairro),
                  criadoEm: t.criadoEm || new Date().toISOString(), origem: origem, criadoPor: 'asana', asanaGid: t.gid, asanaUrl: t.url };
  /* fase atual desde: a última mudança de seção para ela */
  var faseDesde = '';
  (t.stories || []).forEach(function (s) { if (s.secaoPara && nxNormNome(s.secaoPara) === nxNormNome(fase)) faseDesde = s.em; });
  var proximos = nxAsanaCampo(cf, C.proximos);
  var guardar = {}; Object.keys(cf).forEach(function (k) { if (NX_ASANA.camposFora.indexOf(nxNormNome(k)) < 0) guardar[k] = cf[k]; });
  var negocio = { fase: fase, status: (cfg.status[fase] || [''])[0], criadoEm: cliente.criadoEm, faseDesde: faseDesde || cliente.criadoEm, origemCriacao: 'asana', importadoEm: new Date().toISOString(),
                  proximoPasso: t.prazo ? (proximos || 'Retomar contato (prazo que estava no Asana)').slice(0, 300) : '', proximoPassoEm: t.prazo || '', proximoTipo: t.prazo ? 'Follow-up' : '',
                  motivoPerda: fase === 'Fechado sem sucesso' ? nxAsanaCampo(cf, C.motivoFalha) || 'Outros' : '', motivoFuturo: fase === 'Lead Futuro [FRIO]' ? nxAsanaCampo(cf, C.motivoFuturo) || 'Outro' : '',
                  asana: { gid: t.gid, url: t.url, tarefa: t.nome, notas: String(t.notas || '').slice(0, 20000), concluida: t.concluida, origem: origemAsana, conta: nxAsanaCampo(cf, C.conta),
                           orcamento: nxAsanaNum(nxAsanaCampo(cf, C.orcamento)), area: nxAsanaNum(nxAsanaCampo(cf, C.area)), valorM2: nxAsanaNum(nxAsanaCampo(cf, C.valorM2)),
                           classificacao: nxAsanaCampo(cf, C.classificacao), proximos: proximos, dataAplicacao: nxAsanaCampo(cf, C.dataAplicacao), mesFaturamento: nxAsanaCampo(cf, C.mesFaturamento), campos: guardar } };
  if (!negocio.proximoPasso) delete negocio.proximoPasso;
  var tb0 = nxCrmTouchBase(negocio); if (tb0) negocio.touchBase = { n: tb0.n, em: negocio.importadoEm, campo: tb0.campo };
  /* Classificação do Asana (⭐ a ⭐⭐⭐⭐⭐) = qualidade do lead no CRM */
  var estrelas = (String(negocio.asana.classificacao).match(/⭐/g) || []).length;
  if (estrelas) negocio.prioridade = Math.min(5, estrelas);
  /* eventos: a criação, depois o histórico em ordem */
  var eventos = [{ em: cliente.criadoEm, tipo: 'cadastro', por: 'Asana', porId: '', origem: 'asana', asanaStory: 'criacao-' + t.gid, texto: 'Tarefa criada no Asana: ' + t.nome }];
  if (String(t.notas || '').trim()) eventos.push({ em: cliente.criadoEm, tipo: 'comentario', por: 'Descrição no Asana', porId: '', origem: 'asana', asanaStory: 'notas-' + t.gid, texto: String(t.notas).trim().slice(0, 5000), mencoes: [], vistoPor: {} });
  (t.stories || []).slice().sort(function (a, b) { return String(a.em).localeCompare(String(b.em)); }).forEach(function (s) {
    if (!String(s.texto || '').trim()) return;
    if (s.subtipo && NX_ASANA.storiesDentro.indexOf(s.subtipo) < 0 && !s.secaoPara && s.tipo !== 'comment') return;
    if (s.campo && NX_ASANA.camposFora.indexOf(nxNormNome(s.campo)) >= 0) return;
    var e = { em: s.em, por: s.autor || 'Asana', porId: '', origem: 'asana', asanaStory: s.gid };
    if (s.subtipo === 'comment_added' || s.tipo === 'comment') { e.tipo = 'comentario'; e.texto = String(s.texto).slice(0, 5000); e.mencoes = []; e.vistoPor = {}; }
    else if (s.secaoPara || s.subtipo === 'section_changed') { e.tipo = 'fase'; e.de = String(s.secaoDe || '').trim(); e.para = String(s.secaoPara || '').trim(); e.texto = 'No Asana: ' + (e.de || '—') + ' → ' + (e.para || '—'); }
    else {
      var mc = s.campo ? nxAsanaMudancaCampo(s) : null;
      if (s.campo && !mc) return; /* "changed Endereço" sem o valor não diz nada */
      e.tipo = 'historico'; e.texto = (mc ? mc.campo + ': ' + (mc.valor || '(apagado)') : String(s.texto)).slice(0, 2000);
    }
    eventos.push(e);
  });
  if (!tel) avisos.push('Telefone não encontrado.');
  /* último movimento no Asana: vira o "último contato" do cartão até haver conversa no CRM */
  var ultima = eventos.reduce(function (m, e) { return String(e.em) > m ? String(e.em) : m; }, String(cliente.criadoEm));
  return { cliente: cliente, negocio: negocio, eventos: eventos, avisos: avisos, ultimaAtividade: ultima };
}

/* ---------- tempo até a primeira resposta do lead (total e só em horário comercial) ---------- */

function nxCrmMin(hhmm) { var m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : 0; }
/* minutos entre dois instantes contando só o horário comercial (dias e horas de cfg.horario) */
function nxCrmMinutosUteis(ini, fim, h) {
  h = h || NX_CRM_PADRAO.horario;
  var a = new Date(ini), b = new Date(fim); if (isNaN(a) || isNaN(b) || b <= a) return 0;
  var hi = nxCrmMin(h.inicio), hf = nxCrmMin(h.fim), dias = h.dias || [1, 2, 3, 4, 5], tot = 0;
  var d = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  for (var k = 0; k < 400 && d <= b; k++) {
    if (dias.indexOf(d.getDay()) >= 0) {
      var s0 = new Date(d.getTime() + hi * 60000), s1 = new Date(d.getTime() + hf * 60000);
      var x = Math.max(s0.getTime(), a.getTime()), y = Math.min(s1.getTime(), b.getTime());
      if (y > x) tot += (y - x) / 60000;
    }
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return Math.round(tot);
}
var NX_CRM_ORIGENS_AUTO = ['formulario', 'automacao', 'planilha'];
function nxCrmLeadAutomatico(neg) { return !!(neg && NX_CRM_ORIGENS_AUTO.indexOf(neg.origemCriacao) >= 0); }
function nxCrmInicioLead(neg, c) { return (neg && neg.leadEm) || (c && (c.leadEm || c.criadoEm)) || (neg && neg.criadoEm) || ''; }
function nxCrmPrimeiraResposta(u, cli, emISO, via) {
  try {
    var neg = nxCrmNegocioDe(cli.id, null); if (!neg || !emISO) return;
    var pr = neg.primeiraResposta;
    if (pr && String(pr.em) <= String(emISO)) return;
    var ini = nxCrmInicioLead(neg, cli); if (!ini) return;
    var h = nxCrmCfg().horario, antes = new Date(emISO) < new Date(ini);
    neg.primeiraResposta = { em: emISO, via: via, porId: u.id, por: u.nome, minutos: antes ? 0 : Math.round((new Date(emISO) - new Date(ini)) / 60000), minutosUteis: antes ? 0 : nxCrmMinutosUteis(ini, emISO, h), antesDoCadastro: antes };
    nxGravar('Negocios', neg);
  } catch (e) {}
}
function nxCrmRespostaInfo(cfg, neg, c) {
  var ini = nxCrmInicioLead(neg, c); if (!ini) return null;
  var pr = neg && neg.primeiraResposta;
  if (pr) return { inicio: ini, respondido: true, em: pr.em, via: pr.via, por: pr.por, minutos: pr.minutos, minutosUteis: pr.minutosUteis, antesDoCadastro: !!pr.antesDoCadastro, automatico: nxCrmLeadAutomatico(neg) };
  /* "Aguardando 1ª resposta" só aparece para lead que entrou sozinho (formulário, planilha, automação): o cadastrado à mão já foi falado */
  if (!nxCrmLeadAutomatico(neg)) return { inicio: ini, respondido: false, manual: true };
  /* lead que veio do Asana: a 1ª resposta aconteceu antes do CRM e não foi medida */
  if (neg && neg.origemCriacao === 'asana') return { inicio: ini, respondido: false, importado: true };
  var fechado = neg && (cfg.fasesFechadas || []).indexOf(neg.fase) >= 0;
  var agora = new Date().toISOString();
  return { inicio: ini, respondido: false, fechado: fechado, minutos: Math.round((new Date(agora) - new Date(ini)) / 60000), minutosUteis: nxCrmMinutosUteis(ini, agora, cfg.horario) };
}
/* números de tempo de resposta de uma pessoa, para os leads que entraram desde 'ini' */
function nxCrmRespostasDe(uid, ini, negs, clis, cfg) {
  var l = negs.filter(function (n) { return !n.excluido && n.responsavelId === uid; }).map(function (n) { return { n: n, c: clis[n.clienteId] }; })
    .filter(function (x) { var i0 = nxCrmInicioLead(x.n, x.c); return x.c && !x.c.excluido && i0 && String(i0).slice(0, 10) >= ini; });
  var resp = l.filter(function (x) { return x.n.primeiraResposta && !x.n.primeiraResposta.antesDoCadastro; }).map(function (x) { return x.n.primeiraResposta; });
  var med = function (arr) { if (!arr.length) return null; arr = arr.slice().sort(function (a, b) { return a - b; }); var k = Math.floor(arr.length / 2); return arr.length % 2 ? arr[k] : Math.round((arr[k - 1] + arr[k]) / 2); };
  var media = function (arr) { return arr.length ? Math.round(arr.reduce(function (s, v) { return s + v; }, 0) / arr.length) : null; };
  var tot = resp.map(function (r) { return r.minutos || 0; }), ut = resp.map(function (r) { return r.minutosUteis || 0; });
  var aguardando = l.filter(function (x) { return !x.n.primeiraResposta && nxCrmLeadAutomatico(x.n) && (cfg.fasesFechadas || []).indexOf(x.n.fase) < 0; }).length;
  return { leads: l.length, respondidos: resp.length + l.filter(function (x) { return x.n.primeiraResposta && x.n.primeiraResposta.antesDoCadastro; }).length, aguardando: aguardando,
           medianaMin: med(tot), mediaMin: media(tot), medianaUteisMin: med(ut), mediaUteisMin: media(ut),
           ate15Pct: ut.length ? Math.round(100 * ut.filter(function (v) { return v <= 15; }).length / ut.length) : null,
           porLigacao: resp.filter(function (r) { return r.via === 'ligacao'; }).length, porMensagem: resp.filter(function (r) { return r.via === 'mensagem'; }).length };
}

/* ---------- Diretoria → CRM: status, passos de cada fase e horário comercial ---------- */
function nxCrmCfgEditar(u) {
  if (u.papel !== 'diretor') throw new Error('Só a Diretoria edita o CRM.');
  var cfg = nxCrmCfg();
  return { ok: true, fases: cfg.fases, status: cfg.status, passos: cfg.passos, mostrarPassos: !!cfg.mostrarPassos, horario: cfg.horario, tiposAtividade: cfg.tiposAtividade, diasParado: cfg.diasParado, kpi: nxCrmKpiLista(), kpiPadrao: NX_CRM_KPI,
           cores: cfg.cores, avisoFimExpediente: cfg.avisoFimExpediente, quenteDias: cfg.quenteDias, proporcao: cfg.proporcao, qualidade: cfg.qualidade };
}
/* textos do "CRM explicado": a Diretoria reescreve a explicação de cada item; vazio = texto padrão da página */
function nxCrmExplicacoes() {
  var l = nxLer('Config').filter(function (x) { return x.chave === 'explicacoes'; })[0];
  return { ok: true, textos: (l && l.valor) || {} };
}
function nxCrmSalvarExplicacao(u, req) {
  nxExigirDiretor(u);
  var k = String(req.chave || '').slice(0, 60); if (!/^[a-zA-Z0-9.]+$/.test(k)) throw new Error('Item inválido.');
  var l = nxLer('Config').filter(function (x) { return x.chave === 'explicacoes'; })[0] || { chave: 'explicacoes' }, v = l.valor || {};
  if (req.padrao) delete v[k];
  else v[k] = { titulo: nxTexto(req.titulo, 120), texto: String(req.texto || '').slice(0, 3000), por: u.nome, em: new Date().toISOString() };
  l.valor = v; l.atualizadoEm = new Date().toISOString(); l.por = u.nome;
  nxGravar('Config', l);
  return { ok: true, textos: v };
}
function nxCrmSalvarCfg(u, req) {
  if (u.papel !== 'diretor') throw new Error('Só a Diretoria edita o CRM.');
  var cfg = nxCrmCfg(), v = req.cfg || {}, out = {}, lista = function (l) { return (l || []).map(function (x) { return nxTexto(x, 120); }).filter(Boolean).slice(0, 40); };
  out.status = {}; out.passos = {};
  cfg.fases.forEach(function (f) {
    out.status[f] = lista((v.status || {})[f]); if (!out.status[f].length) out.status[f] = cfg.status[f] || [];
    out.passos[f] = lista((v.passos || {})[f]);
  });
  out.mostrarPassos = !!v.mostrarPassos;
  var h = v.horario || {}, hh = /^\d{1,2}:\d{2}$/;
  out.horario = { inicio: hh.test(h.inicio) ? h.inicio : cfg.horario.inicio, fim: hh.test(h.fim) ? h.fim : cfg.horario.fim, dias: (h.dias || cfg.horario.dias).map(Number).filter(function (d) { return d >= 0 && d <= 6; }) };
  out.tiposAtividade = lista(v.tiposAtividade); if (!out.tiposAtividade.length) out.tiposAtividade = cfg.tiposAtividade;
  out.diasParado = Math.max(1, Math.min(90, +v.diasParado || cfg.diasParado));
  var nn = function (x, pad, mn, mx) { var n = +x; return isFinite(n) && x !== '' && x != null ? Math.max(mn, Math.min(mx, n)) : pad; };
  var vc = v.cores || {}; out.cores = { verde: nn(vc.verde, cfg.cores.verde, 1, 365), amarelo: nn(vc.amarelo, cfg.cores.amarelo, 1, 365), vermelho: nn(vc.vermelho, cfg.cores.vermelho, 1, 365) };
  out.avisoFimExpediente = hh.test(v.avisoFimExpediente || '') ? v.avisoFimExpediente : (v.avisoFimExpediente === '' ? '' : cfg.avisoFimExpediente);
  out.quenteDias = nn(v.quenteDias, cfg.quenteDias, 1, 365);
  var vp = v.proporcao || {}; out.proporcao = { verde: nn(vp.verde, cfg.proporcao.verde, 0, 100), vermelho: nn(vp.vermelho, cfg.proporcao.vermelho, 0, 100) };
  var vq = v.qualidade || {}, q0 = cfg.qualidade; out.qualidade = {};
  ['pers', 'regular', 'nota', 'resposta'].forEach(function (k) { out.qualidade[k] = nn(vq[k], q0[k], 0, 100); });
  out.qualidade.respIdealMin = nn(vq.respIdealMin, q0.respIdealMin, 0, 1440); out.qualidade.respRuimMin = Math.max(out.qualidade.respIdealMin + 1, nn(vq.respRuimMin, q0.respRuimMin, 1, 2880));
  var linha = nxLer('Config').filter(function (x) { return x.chave === 'crm'; })[0] || { chave: 'crm' };
  if (linha.valor && linha.valor.kpi) out.kpi = linha.valor.kpi; /* os KPIs têm editor próprio */
  linha.valor = out; linha.atualizadoEm = new Date().toISOString(); linha.por = u.nome;
  nxGravar('Config', linha);
  return nxCrmCfgEditar(u);
}


/* ---------- sessões de trabalho (vendedores): tempo ativo, pausas por inatividade e alerta de 2 h sem atividade ----------
   Sessão = período contínuo com atividade no HUB ou na extensão. Mais de 30 min sem atividade fecha a sessão
   (o fim é a última atividade) e pede a senha de novo. As horas ficam na aba Sessoes (banco de horas);
   os alertas de 2 h sem atividade registrada, com a resposta da pessoa, na aba Ausencias. */
var NX_SES = { inativoMin: 30, ociosoMin: 120, janelas: [[9, 12], [14, 18]] };
function nxMonitorado(u) { return !!u && u.papel === 'vendedor'; }
function nxSesMs(x) { var t = new Date(x || 0).getTime(); return isNaN(t) ? 0 : t; }
/* fecha as sessões abertas paradas há mais de 30 min (ou de outro dia) e devolve a que segue aberta */
function nxSessaoAberta(u) {
  var agora = Date.now(), hoje = nxCrmDia(), aberta = null;
  nxLer('Sessoes').forEach(function (x) {
    if (x.usuarioId !== u.id || x.fim) return;
    var ult = nxSesMs(x.ult || x.inicio);
    if (agora - ult > NX_SES.inativoMin * 60000 || nxCrmDia(new Date(ult)) !== hoje) {
      x.fim = x.ult || x.inicio; x.motivo = nxCrmDia(new Date(ult)) !== hoje ? 'fim do dia' : 'inatividade';
      x.minutos = Math.max(0, Math.round((ult - nxSesMs(x.inicio)) / 60000));
      nxGravar('Sessoes', x);
    } else if (!aberta) aberta = x;
  });
  return aberta;
}
function nxSessaoUltimaAtividade(u) {
  var ult = ''; nxLer('Sessoes').forEach(function (x) { if (x.usuarioId === u.id && String(x.ult || x.inicio) > ult) ult = String(x.ult || x.inicio); });
  return ult;
}
function nxSessaoIniciar(u, origem, motivo) {
  var ses = nxSessaoAberta(u);
  if (ses) return { nova: false, ses: ses };
  var agora = new Date().toISOString(), antes = nxSessaoUltimaAtividade(u);
  ses = { id: Utilities.getUuid(), usuarioId: u.id, usuario: u.nome, dia: nxCrmDia(), inicio: agora, ult: agora, origem: origem === 'extensao' ? 'extensao' : 'site', motivoInicio: motivo || 'login', origens: {}, minutos: 0,
          pausaMin: antes && nxCrmDia(new Date(antes)) === nxCrmDia() ? Math.round((Date.now() - nxSesMs(antes)) / 60000) : null };
  ses.origens[ses.origem] = agora;
  nxGravar('Sessoes', ses);
  return { nova: true, ses: ses };
}
/* sessão atual e totais do dia */
function nxSessaoResumo(u, ses) {
  var hoje = nxCrmDia(), l = nxLer('Sessoes').filter(function (x) { return x.usuarioId === u.id && x.dia === hoje; }), min = 0;
  l.forEach(function (x) { min += x.fim ? (+x.minutos || 0) : Math.round((nxSesMs(x.ult) - nxSesMs(x.inicio)) / 60000); });
  return { ok: true, monitorado: true, pausada: !ses, atual: ses ? { inicio: ses.inicio, ult: ses.ult } : null, sessoesHoje: l.length, minutosHoje: min, inativoMin: NX_SES.inativoMin, agora: new Date().toISOString() };
}
/* sem sessão aberta: pede a senha (o cliente mostra o aviso de reconexão) */
function nxSessaoPortao(u) {
  if (!nxMonitorado(u)) return;
  var agora = Date.now(), hoje = nxCrmDia(), ok = nxLer('Sessoes').some(function (x) { return x.usuarioId === u.id && !x.fim && agora - nxSesMs(x.ult || x.inicio) <= NX_SES.inativoMin * 60000 && nxCrmDia(new Date(nxSesMs(x.ult || x.inicio))) === hoje; });
  if (ok) return;
  nxComTrava(function () { nxSessaoAberta(u); });
  var ult = nxSessaoUltimaAtividade(u);
  throw new Error('PAUSA: ' + (ult ? Math.round((agora - nxSesMs(ult)) / 60000) : NX_SES.inativoMin));
}
/* pulso dos clientes (a cada 2 min): ativo = houve clique, digitação ou rolagem desde o último pulso */
function nxSessaoPulso(u, req) {
  if (!nxMonitorado(u)) return { ok: true, monitorado: false };
  var ses = nxSessaoAberta(u);
  if (!ses) { var ult = nxSessaoUltimaAtividade(u), r0 = nxSessaoResumo(u, null); r0.inativoMin = ult ? Math.round((Date.now() - nxSesMs(ult)) / 60000) : NX_SES.inativoMin; return r0; }
  if (req.ativo) {
    var agora = new Date().toISOString(), o = req.origem === 'extensao' ? 'extensao' : 'site';
    ses.ult = agora; ses.origens = ses.origens || {}; ses.origens[o] = agora; ses.minutos = Math.round((nxSesMs(agora) - nxSesMs(ses.inicio)) / 60000);
    nxGravar('Sessoes', ses);
  }
  var r = nxSessaoResumo(u, ses);
  try { r.pergunta = nxSessaoOcioso(u); } catch (e) {}
  return r;
}
function nxSessaoReconectar(u, req) {
  var cache = CacheService.getScriptCache(), chave = 'tses_' + u.id, tent = +(cache.get(chave) || 0);
  if (tent >= 5) throw new Error('Muitas tentativas. Aguarde 10 minutos.');
  var eu = nxUsuario(u.id);
  if (!eu || eu.pinHash !== nxHashPin(eu.id, req.senha)) { cache.put(chave, String(tent + 1), 600); throw new Error('Senha incorreta.'); }
  cache.remove(chave);
  if (!nxMonitorado(u)) return { ok: true, monitorado: false };
  var x = nxSessaoIniciar(u, req.origem, 'reconexao'), r = nxSessaoResumo(u, x.ses); r.nova = x.nova;
  return r;
}
function nxSessaoEncerrar(u) {
  if (!nxMonitorado(u)) return { ok: true };
  var ses = nxSessaoAberta(u);
  if (ses) { var agora = new Date().toISOString(); ses.ult = agora; ses.fim = agora; ses.motivo = 'saiu'; ses.minutos = Math.round((nxSesMs(agora) - nxSesMs(ses.inicio)) / 60000); nxGravar('Sessoes', ses); }
  return { ok: true };
}
/* última atividade registrada no trabalho: mensagem enviada/ligação (Toques), evento no CRM, orçamento */
function nxTrabalhoUltimo(u) {
  var ult = '';
  var ver = function (x) { x = String(x || ''); if (x > ult) ult = x; };
  nxLer('Toques').forEach(function (t) { if (t.usuarioId === u.id && (t.mensagens > 0 || t.ligacoes > 0 || t.atualizacoes > 0)) ver(t.atualizadoEm); });
  nxLer('CrmEventos').forEach(function (e) { if (e.porId === u.id && e.origem !== 'asana' && e.origem !== 'importacao') ver(e.em); });
  nxLer('Orcamentos').forEach(function (o) { if (o.vendedorId === u.id && !o.excluido) ver(o.atualizadoEm || o.criadoEm); });
  return ult;
}
/* minutos dentro do horário (09h–12h e 14h–18h, segunda a sexta, hora de Recife) entre dois instantes */
function nxMinutosNoHorario(ini, fim) {
  var n = 0, off = 3 * 3600000;
  for (var t = Math.ceil(ini / 60000) * 60000; t < fim; t += 60000) {
    var l = new Date(t - off), h = l.getUTCHours(), w = l.getUTCDay();
    if (!w || w === 6) continue;
    if (NX_SES.janelas.some(function (j) { return h >= j[0] && h < j[1]; })) n++;
  }
  return n;
}
/* 2 h (no horário) sem atividade registrada: abre um alerta e pergunta à pessoa (uma vez a cada 10 min no máximo) */
function nxSessaoOcioso(u) {
  var c = CacheService.getScriptCache(), k = 'ocio_' + u.id; if (c.get(k)) return null; c.put(k, '1', 600);
  var agora = Date.now(), hoje = nxCrmDia(), ini0 = nxSesMs(hoje + 'T00:00:00-03:00'), ult = nxTrabalhoUltimo(u), desde = Math.max(nxSesMs(ult), ini0);
  var aus = nxLer('Ausencias').filter(function (x) { return x.usuarioId === u.id && x.dia === hoje; });
  var aberto = aus.filter(function (x) { return !x.resposta; })[0];
  if (aberto) return { id: aberto.id, desde: aberto.desde, minutos: aberto.minutos };
  var min = nxMinutosNoHorario(desde, agora);
  if (min < NX_SES.ociosoMin) return null;
  var desdeIso = new Date(desde).toISOString();
  if (aus.some(function (x) { return x.desde === desdeIso; })) return null;
  var a = { id: Utilities.getUuid(), usuarioId: u.id, usuario: u.nome, dia: hoje, em: new Date().toISOString(), desde: desdeIso, ultimaAtividade: ult || '', minutos: min };
  nxGravar('Ausencias', a);
  return { id: a.id, desde: a.desde, minutos: min };
}
function nxSessaoResposta(u, req) {
  var a = nxLer('Ausencias').filter(function (x) { return x.id === req.id && x.usuarioId === u.id; })[0];
  if (!a) throw new Error('Alerta não encontrado.');
  var tipo = ['folga', 'dificuldade', 'outra'].indexOf(req.tipo) >= 0 ? req.tipo : 'outra', txt = nxTexto(req.texto, 1000);
  if (tipo !== 'folga' && !txt) throw new Error('Conta pra gente em poucas palavras.');
  a.resposta = { tipo: tipo, texto: txt, em: new Date().toISOString() };
  nxGravar('Ausencias', a);
  CacheService.getScriptCache().remove('ocio_' + u.id);
  return { ok: true };
}
/* banco de horas de uma pessoa desde ini (inclusive) até fim */
function nxBancoHoras(uid, ini, sessoes, numeros) {
  var l = sessoes.filter(function (x) { return x.usuarioId === uid && x.dia >= ini; }), min = 0, dias = {}, pausas = 0;
  l.forEach(function (x) { min += x.fim ? (+x.minutos || 0) : Math.round((nxSesMs(x.ult) - nxSesMs(x.inicio)) / 60000); dias[x.dia] = true; if (x.motivo === 'inatividade') pausas++; });
  var at = numeros ? numeros.atividades || 0 : 0; /* a ligação já está dentro das atividades */
  return { sessoes: l.length, minutos: min, dias: Object.keys(dias).length, pausas: pausas, mediaSessaoMin: l.length ? Math.round(min / l.length) : null, minPorAtividade: at ? Math.round(min / at * 10) / 10 : null, atividades: at };
}

/* ---------- KPIs de análise editáveis pela Diretoria (Diretoria → Metas, atividades e KPIs) ----------
   Ficam na linha 'crm' da aba Config (campo kpi). Sem edição, vale a lista padrão NX_CRM_KPI.
   As respostas são guardadas pelo nome do campo: renomear cria um campo novo (as respostas antigas continuam salvas). */
function nxCrmKpiLista() { var c = nxCrmCfg(); return Array.isArray(c.kpi) && c.kpi.length ? c.kpi : NX_CRM_KPI; }
function nxCrmSalvarKpi(u, req) {
  if (u.papel !== 'diretor') throw new Error('Só a Diretoria edita os KPIs.');
  var linha = nxLer('Config').filter(function (x) { return x.chave === 'crm'; })[0] || { chave: 'crm', valor: {} };
  linha.valor = linha.valor || {};
  if (req.padrao) delete linha.valor.kpi;
  else {
    var vistos = {}, l = (req.kpi || []).slice(0, 40).map(function (d) {
      var k = nxTexto(d && d.k, 120), o = ((d && d.o) || []).map(function (x) { return nxTexto(x, 160); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 60);
      return { k: k, multi: !!(d && d.multi), o: o };
    }).filter(function (d) { if (!d.k || !d.o.length || vistos[d.k]) return false; vistos[d.k] = true; return true; });
    if (!l.length) throw new Error('Deixe pelo menos um KPI com opções.');
    linha.valor.kpi = l;
  }
  linha.atualizadoEm = new Date().toISOString(); linha.atualizadoPor = u.nome;
  nxGravar('Config', linha);
  return { ok: true, kpi: nxCrmKpiLista(), padrao: !linha.valor.kpi };
}

/* ===================== LEADS DO FORMULÁRIO (planilha "Leads Facebook") =====================
   Cada linha nova da planilha vira cliente no CRM (fase Leads Formulário), com nome, telefone e descrição preenchidos.
   Telefone que já é cliente: se o novo cadastro veio 2 dias ou mais depois do primeiro, ganha a tag "Cadastrou novamente",
   um aviso para o responsável e sobe na fila com a atividade "LEAD SE CADASTROU NOVAMENTE! Quentinho!".
   Roda sozinho a cada minuto (gatilho do Apps Script, só trabalha quando a planilha cresce) e pelo botão "Atualizar leads formulário". */
var NX_LEADS = { planilha: '1pSE3pZL50ljMLFrZqlAWTjhrpOcAGsW6hsAF6_O-caM', diasNovamente: 2, tag: 'Cadastrou novamente', atividade: 'LEAD SE CADASTROU NOVAMENTE! Quentinho!' };
function nxLeadsCfg() {
  var l = nxLer('Config').filter(function (x) { return x.chave === 'leads'; })[0], v = (l && l.valor) || {};
  return { planilha: v.planilha || NX_LEADS.planilha, desde: v.desde || '', responsavelId: v.responsavelId || '', ativo: v.ativo !== false, ultimaVez: v.ultimaVez || '', ultimoResultado: v.ultimoResultado || null };
}
function nxLeadsGravarCfg(mud) {
  var l = nxLer('Config').filter(function (x) { return x.chave === 'leads'; })[0] || { chave: 'leads', valor: {} };
  l.valor = l.valor || {}; for (var k in mud) l.valor[k] = mud[k];
  nxGravar('Config', l); return nxLeadsCfg();
}
function nxLeadsSalvarCfg(u, req) {
  var m = {};
  if (req.desde != null) { if (req.desde && !/^\d{4}-\d{2}-\d{2}$/.test(req.desde)) throw new Error('Data inválida.'); m.desde = req.desde; }
  if (req.responsavelId != null) m.responsavelId = String(req.responsavelId || '');
  if (req.planilha != null) { var id = /\/d\/([\w-]{20,})/.exec(req.planilha); m.planilha = id ? id[1] : String(req.planilha || '').trim(); }
  if (req.ativo != null) m.ativo = !!req.ativo;
  if (Object.keys(m).length) nxLeadsGravarCfg(m);
  return { ok: true, config: nxLeadsCfg(), equipe: nxCrmEquipe() };
}
/* abas da planilha de leads (separado para poder testar sem a planilha) */
function nxLeadsAbas(id) {
  return SpreadsheetApp.openById(id).getSheets().map(function (sh) { return { nome: sh.getName(), valores: sh.getDataRange().getValues() }; });
}
function nxLeadsTexto(v) { return String(v == null ? '' : v).replace(/_/g, ' ').replace(/\s+/g, ' ').trim(); }
/* lê todas as abas: acha as colunas pelo cabeçalho (cada mês o Meta muda um pouco os nomes) */
function nxLeadsLer(abas) {
  var out = [], vistos = {};
  abas.forEach(function (aba) {
    var v = aba.valores || []; if (v.length < 2) return;
    var h = v[0].map(function (x) { return nxNormNome(x); });
    var ix = function (re) { for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
    var iId = h.indexOf('id'), iT = ix(/^created_time$/), iTel = ix(/phone|telefone|whats/), iNome = ix(/full_name|^first_name$|^nome/), iSob = ix(/last_name|sobrenome/),
        iSol = ix(/sol/), iCamp = ix(/^campaign_name$/), iAd = ix(/^ad_name$/), iConj = ix(/^adset_name$/), iForm = ix(/^form_name$/), iPlat = ix(/^platform$/), iMail = ix(/e-?mail/);
    if (iId < 0 || iT < 0 || iTel < 0) return;
    for (var r = 1; r < v.length; r++) {
      var L = v[r], id = String(L[iId] || '').trim(); if (!id || vistos[id]) continue;
      var cru = L.join(' '); if (/test lead|dummy data/i.test(cru)) continue;
      var t = L[iT] instanceof Date ? L[iT] : new Date(String(L[iT] || '')); if (isNaN(t)) continue;
      var tel = nxTelNorm(String(L[iTel] || '').replace(/^p:/, ''));
      vistos[id] = true;
      out.push({ id: id, em: t.toISOString(), aba: aba.nome, nome: nxLeadsTexto(L[iNome]) + (iSob >= 0 && L[iSob] ? ' ' + nxLeadsTexto(L[iSob]) : ''), telefone: tel,
                 sol: iSol >= 0 ? nxLeadsTexto(L[iSol]) : '', campanha: iCamp >= 0 ? String(L[iCamp] || '').trim() : '', anuncio: iAd >= 0 ? String(L[iAd] || '').trim() : '',
                 conjunto: iConj >= 0 ? String(L[iConj] || '').trim() : '', formulario: iForm >= 0 ? String(L[iForm] || '').trim() : '', plataforma: iPlat >= 0 ? String(L[iPlat] || '').trim() : '', email: iMail >= 0 ? String(L[iMail] || '').trim() : '' });
    }
  });
  out.sort(function (a, b) { return a.em.localeCompare(b.em); });
  return out;
}
function nxLeadsDescricao(l) {
  var p = { fb: 'Facebook', ig: 'Instagram' }[String(l.plataforma).toLowerCase()] || l.plataforma;
  return 'Onde o sol anda incomodando: ' + (l.sol || '—') + '\n' +
    'Data do cadastro: ' + Utilities.formatDate(new Date(l.em), 'America/Recife', 'dd/MM/yyyy HH:mm') + '\n' +
    'Nome da campanha: ' + (l.campanha || '—') + '\n' +
    'Nome do ads: ' + (l.anuncio || '—') + (p ? '\nPlataforma: ' + p : '') + (l.email ? '\nE-mail: ' + l.email : '');
}
function nxLeadsResponsavel(cfg, equipe) {
  var r = equipe.filter(function (x) { return x.id === cfg.responsavelId; })[0];
  return r || equipe.filter(function (x) { return x.papel === 'vendedor'; })[0] || equipe.filter(function (x) { return x.papel === 'diretor'; })[0] || equipe[0];
}
/* u = quem apertou o botão (ou o gatilho). simular = só mostra o que faria. */
function nxLeadsImportar(u, req) {
  req = req || {};
  var cfg = nxLeadsCfg(), crm = nxCrmCfg(), agora = new Date(), agoraIso = agora.toISOString(), hoje = nxCrmDia();
  if (!cfg.desde) cfg = nxLeadsGravarCfg({ desde: hoje }); /* primeira vez: só os leads de hoje em diante (a Diretoria pode escolher outra data) */
  var leads = nxLeadsLer(nxLeadsAbas(cfg.planilha)).filter(function (l) { return nxCrmDia(new Date(l.em)) >= cfg.desde; });
  var feitos = {}; nxLer('LeadsForm').forEach(function (x) { feitos[x.id] = x; });
  var novos = leads.filter(function (l) { return !feitos[l.id]; });
  var equipe = nxCrmEquipe(), resp = nxLeadsResponsavel(cfg, equipe), fase = crm.fases.indexOf('Leads Formulário') >= 0 ? 'Leads Formulário' : crm.faseInicial;
  var clientes = nxLer('Clientes').filter(function (c) { return !c.excluido; }), negs = nxLer('Negocios').filter(function (n) { return !n.excluido; });
  var reg = nxLer('LeadsForm'), res = { ok: true, novos: [], novamente: [], repetidos: [], semTelefone: [], total: leads.length, desde: cfg.desde, responsavel: resp ? resp.nome : '' };
  var sis = { id: u.id || 'formulario', nome: u.nome || 'Formulário', papel: u.papel || 'diretor' };
  novos.forEach(function (l) {
    var item = { nome: l.nome, telefone: l.telefone, em: l.em, campanha: l.campanha };
    if (l.telefone.length < 10) { res.semTelefone.push(item); if (!req.simular) nxGravar('LeadsForm', { id: l.id, em: l.em, telefone: l.telefone, nome: l.nome, clienteId: '', acao: 'sem telefone', lead: l, importadoEm: agoraIso }); return; }
    var c = clientes.filter(function (x) { return nxMesmoTelefone(x.telefone, l.telefone) || (x.telefones || []).some(function (t) { return nxMesmoTelefone(t, l.telefone); }); })[0];
    if (!c) {
      res.novos.push(item); if (req.simular) { clientes.push({ id: 'sim' + l.id, telefone: l.telefone, criadoEm: l.em }); return; }
      c = { id: Utilities.getUuid(), criadoEm: l.em, atualizadoEm: agoraIso, vendedorId: resp ? resp.id : '', vendedor: resp ? resp.nome : '', nome: (l.nome || 'Lead do formulário').slice(0, 200), telefone: l.telefone,
            origem: 'Formulário Meta', criadoPor: 'formulario', descricao: nxLeadsDescricao(l), descricaoEm: agoraIso, descricaoPor: 'Formulário', email: l.email || '', lead: { id: l.id, campanha: l.campanha, anuncio: l.anuncio } };
      nxGravar('Clientes', c); clientes.push(c);
      var neg = { id: Utilities.getUuid(), clienteId: c.id, telefone: l.telefone, responsavelId: c.vendedorId, responsavel: c.vendedor, fase: fase, status: (crm.status[fase] || [''])[0], criadoEm: l.em, faseDesde: l.em, atualizadoEm: agoraIso,
                  proximoPasso: 'Mandar primeira mensagem', proximoPassoEm: hoje, proximoTipo: 'WhatsApp', proximoDesde: agoraIso, origemCriacao: 'formulario',
                  proximoPorId: 'formulario', proximoPor: 'Formulário (automático)', proximoResponsavelId: c.vendedorId, proximoResponsavel: c.vendedor };
      nxGravar('Negocios', neg); negs.push(neg);
      nxCrmEvento(sis, 'cadastro', c, neg, { texto: 'Lead do formulário' + (l.campanha ? ' · campanha ' + l.campanha : '') + (l.anuncio ? ' · ads ' + l.anuncio : ''), fase: neg.fase, status: neg.status, origem: 'formulario',
        mencoes: c.vendedorId ? [c.vendedorId] : [] });
      nxGravar('LeadsForm', { id: l.id, em: l.em, telefone: l.telefone, nome: l.nome, clienteId: c.id, acao: 'novo', lead: l, importadoEm: agoraIso });
      reg.push({ id: l.id, em: l.em, clienteId: c.id });
      return;
    }
    /* já é cliente: quando foi o primeiro cadastro? */
    var prim = [String(c.criadoEm || '')].concat(reg.filter(function (x) { return x.clienteId === c.id; }).map(function (x) { return String(x.em || ''); })).filter(Boolean).sort()[0] || l.em;
    var dias = (new Date(l.em) - new Date(prim)) / 86400000;
    if (dias < NX_LEADS.diasNovamente) {
      res.repetidos.push(item);
      if (!req.simular) { nxGravar('LeadsForm', { id: l.id, em: l.em, telefone: l.telefone, nome: l.nome, clienteId: c.id, acao: 'repetido', lead: l, importadoEm: agoraIso }); reg.push({ id: l.id, em: l.em, clienteId: c.id }); }
      return;
    }
    item.primeiro = prim; item.cliente = c.nome; res.novamente.push(item);
    if (req.simular) return;
    var n = negs.filter(function (x) { return x.clienteId === c.id; }).sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); })[0];
    if (!n) { n = { id: Utilities.getUuid(), clienteId: c.id, telefone: nxTelNorm(c.telefone), responsavelId: c.vendedorId || (resp && resp.id) || '', responsavel: c.vendedor || (resp && resp.nome) || '', fase: fase, status: (crm.status[fase] || [''])[0], criadoEm: agoraIso, faseDesde: agoraIso }; negs.push(n); }
    n.tags = (n.tags || []).filter(function (t) { return t !== NX_LEADS.tag; }).concat([NX_LEADS.tag]);
    n.quente = agoraIso; n.proximoPasso = NX_LEADS.atividade; n.proximoPassoEm = hoje; n.proximoTipo = 'WhatsApp'; n.proximoDesde = agoraIso; n.atualizadoEm = agoraIso;
    n.proximoPorId = 'formulario'; n.proximoPor = 'Formulário (automático)'; n.proximoResponsavelId = n.responsavelId; n.proximoResponsavel = n.responsavel;
    /* 🔥 com a frase inteira por quenteDias a partir do último recadastro; depois só 🔥 + número de cadastros */
    n.recadastros = (n.recadastros || []).concat([l.em]).slice(-50); n.ultimoRecadastro = l.em;
    nxGravar('Negocios', n);
    var cc = nxLer('Clientes').filter(function (x) { return x.id === c.id; })[0] || c;
    cc.descricao = nxTexto(nxLeadsDescricao(l) + '\n\n— Cadastro anterior —\n' + (cc.descricao || ''), 8000); cc.descricaoEm = agoraIso; cc.descricaoPor = 'Formulário'; cc.atualizadoEm = agoraIso;
    if (l.email && !cc.email) cc.email = l.email;
    nxGravar('Clientes', cc);
    var avisar = [n.responsavelId].concat(equipe.filter(function (x) { return x.papel === 'diretor'; }).map(function (x) { return x.id; })).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    nxCrmEvento(sis, 'recadastro', cc, n, { texto: '🔥 ' + NX_LEADS.atividade + ' ' + cc.nome + ' preencheu o formulário de novo (o 1º cadastro foi em ' + Utilities.formatDate(new Date(prim), 'America/Recife', 'dd/MM/yyyy') + ')' + (l.campanha ? ' · campanha ' + l.campanha : ''), mencoes: avisar, origem: 'formulario' });
    nxGravar('LeadsForm', { id: l.id, em: l.em, telefone: l.telefone, nome: l.nome, clienteId: c.id, acao: 'novamente', lead: l, importadoEm: agoraIso });
    reg.push({ id: l.id, em: l.em, clienteId: c.id });
  });
  if (!req.simular) nxLeadsGravarCfg({ ultimaVez: agoraIso, ultimoResultado: { novos: res.novos.length, novamente: res.novamente.length, repetidos: res.repetidos.length, semTelefone: res.semTelefone.length, por: u.nome || 'automático' } });
  res.config = nxLeadsCfg();
  return res;
}
/* gatilho de tempo (a cada minuto): só abre a trava e importa quando o número de linhas da planilha mudou */
function nxLeadsGatilho() {
  var cfg = nxLeadsCfg(); if (!cfg.ativo) return;
  var props = PropertiesService.getScriptProperties();
  var ss = SpreadsheetApp.openById(cfg.planilha), assin = ss.getSheets().map(function (sh) { return sh.getSheetId() + ':' + sh.getLastRow(); }).join(',') + '|' + cfg.desde;
  if (props.getProperty('NX_LEADS_ASSIN') === assin) return;
  nxComTrava(function () { nxLeadsImportar({ id: 'formulario', nome: 'Formulário (automático)', papel: 'diretor' }, {}); });
  props.setProperty('NX_LEADS_ASSIN', assin);
}
/* rode esta função uma vez no editor do Apps Script (ou use o botão da Diretoria) para ligar a importação automática */
function instalarGatilhoLeads() { return nxLeadsInstalarGatilho(); }
function nxLeadsInstalarGatilho() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'nxLeadsGatilho') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('nxLeadsGatilho').timeBased().everyMinutes(1).create();
  return { ok: true, gatilho: 'a cada 1 minuto' };
}


/* ===================== BANCO SUPABASE (migração, etapa 2) =====================
   Copia clientes e CRM da planilha para o Supabase, só para conferir.
   A planilha continua sendo a oficial: nada aqui muda o que o HUB mostra.
   A chave secret fica só nas propriedades do script (SUPABASE_SECRET) e nunca volta para o site. */
var NX_SUPA_URL = 'https://soamykpkalqnrpfwhrik.supabase.co';
var NX_SUPA_TABELAS = [ /* aba da planilha → tabela do banco */
  ['Usuarios', 'usuarios'], ['Clientes', 'clientes'], ['Negocios', 'negocios'], ['CrmEventos', 'crm_eventos'],
  ['Toques', 'toques'], ['Atividades', 'atividades'], ['Condominios', 'condominios'], ['Orcamentos', 'orcamentos_cliente']
];
function nxSupaUrl() { return PropertiesService.getScriptProperties().getProperty('SUPABASE_URL') || NX_SUPA_URL; }
function nxSupaChave() {
  var k = PropertiesService.getScriptProperties().getProperty('SUPABASE_SECRET');
  if (!k) throw new Error('Falta a chave secret do Supabase. Cole em Diretoria → Banco de dados.');
  return k;
}
function nxSupaSalvarChave(req) {
  var k = String(req.chave || '').trim();
  if (!/^sb_secret_/.test(k)) throw new Error('Essa não parece a chave secret (ela começa com sb_secret_).');
  var r = UrlFetchApp.fetch(nxSupaUrl() + '/rest/v1/usuarios?select=id&limit=1', { headers: { apikey: k }, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('O Supabase recusou a chave (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 200));
  PropertiesService.getScriptProperties().setProperty('SUPABASE_SECRET', k);
  return nxSupaStatus();
}
function nxSupaPedir(metodo, caminho, corpo, extra) {
  var h = { apikey: nxSupaChave() }, k;
  for (k in (extra || {})) h[k] = extra[k];
  var op = { method: metodo, headers: h, muteHttpExceptions: true };
  if (corpo != null) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  var r = UrlFetchApp.fetch(nxSupaUrl() + caminho, op), c = r.getResponseCode();
  if (c >= 300) throw new Error('Supabase ' + c + ' em ' + caminho.split('?')[0] + ': ' + r.getContentText().slice(0, 300));
  return r;
}
/* Tira do json o que não pode sair da planilha: PIN, senhas, tokens. */
function nxSupaLimpo(o) {
  var out = {}, k;
  for (k in o) if (k !== '_linha' && !/^pin|^senha|hash$|token|segredo/i.test(k)) out[k] = o[k];
  return out;
}
function nxSupaLinhas(aba) {
  var agora = new Date().toISOString();
  return nxLer(aba).filter(function (o) { return o && o.id; }).map(function (o) {
    if (aba === 'Orcamentos') return { id: String(o.id), cliente_id: (o.dados && o.dados.clienteId) || o.clienteId || null, vendedor_id: o.vendedorId || null, excluido: !!o.excluido, copiado_em: agora };
    return { id: String(o.id), dados: nxSupaLimpo(o), copiado_em: agora };
  });
}
function nxSupaContar(tabela) {
  var r = nxSupaPedir('get', '/rest/v1/' + tabela + '?select=id&limit=1', null, { Prefer: 'count=exact' });
  var cr = r.getHeaders()['Content-Range'] || r.getHeaders()['content-range'] || '';
  return +(String(cr).split('/')[1] || 0);
}
function nxSupaStatus() {
  var temChave = !!PropertiesService.getScriptProperties().getProperty('SUPABASE_SECRET');
  var cfg = nxSupaCfg(), tabelas = [];
  if (temChave) NX_SUPA_TABELAS.forEach(function (t) {
    var n = null; try { n = nxSupaContar(t[1]); } catch (e) {}
    tabelas.push({ aba: t[0], tabela: t[1], planilha: nxLer(t[0]).filter(function (o) { return o && o.id; }).length, banco: n });
  });
  return { ok: true, url: nxSupaUrl(), temChave: temChave, ultimaCopia: cfg.ultimaCopia || '', tabelas: tabelas };
}
function nxSupaCfg() { var p = PropertiesService.getScriptProperties().getProperty('NX_SUPA_CFG'); try { return p ? JSON.parse(p) : {}; } catch (e) { return {}; } }
/* Cada usuário ativo do HUB ganha um login no Supabase (e-mail interno, senha aleatória).
   Na etapa 3 o Apps Script entrega a sessão ao site depois do login normal do HUB. */
function nxSupaLogins() {
  var r = nxSupaPedir('get', '/rest/v1/usuarios?select=id,auth_id,ativo&auth_id=is.null&ativo=is.true');
  var faltam = JSON.parse(r.getContentText()), criados = 0;
  faltam.forEach(function (x) {
    var email = 'u-' + String(x.id).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '@hub.sommar.eco.br', aid = '';
    var senha = Utilities.getUuid() + Utilities.getUuid();
    var c = UrlFetchApp.fetch(nxSupaUrl() + '/auth/v1/admin/users', { method: 'post', contentType: 'application/json', headers: { apikey: nxSupaChave() }, muteHttpExceptions: true,
      payload: JSON.stringify({ email: email, password: senha, email_confirm: true, app_metadata: { hub_id: x.id } }) });
    if (c.getResponseCode() < 300) aid = JSON.parse(c.getContentText()).id;
    else { /* já existia: procura pelo e-mail */
      for (var pg = 1; pg <= 10 && !aid; pg++) {
        var l = JSON.parse(nxSupaPedir('get', '/auth/v1/admin/users?per_page=100&page=' + pg).getContentText()).users || [];
        l.forEach(function (au) { if (au.email === email) aid = au.id; });
        if (l.length < 100) break;
      }
    }
    if (aid) { nxSupaPedir('patch', '/rest/v1/usuarios?id=eq.' + encodeURIComponent(x.id), { auth_id: aid }, { Prefer: 'return=minimal' }); criados++; }
  });
  return criados;
}
function nxSupaCopiar(u) {
  var ini = Date.now(), res = [];
  NX_SUPA_TABELAS.forEach(function (t) {
    var linhas = nxSupaLinhas(t[0]);
    for (var i = 0; i < linhas.length; i += 500)
      nxSupaPedir('post', '/rest/v1/' + t[1] + '?on_conflict=id', linhas.slice(i, i + 500), { Prefer: 'resolution=merge-duplicates,return=minimal' });
    res.push({ aba: t[0], tabela: t[1], copiadas: linhas.length });
  });
  var logins = nxSupaLogins();
  var cfg = nxSupaCfg(); cfg.ultimaCopia = new Date().toISOString(); cfg.por = u.nome;
  PropertiesService.getScriptProperties().setProperty('NX_SUPA_CFG', JSON.stringify(cfg));
  var st = nxSupaStatus(); st.copiadas = res; st.logins = logins; st.segundos = Math.round((Date.now() - ini) / 1000);
  return st;
}
