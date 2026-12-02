/* Sistema Nanolux · SOMMAR — textos explicativos para vendedores e representantes:
   como a comissão é calculada (mínimo + excedente, zonas), deslocamento, subsídio, parcerias, bônus do trimestre,
   estoque aprovisionado, venda para aplicador certificado e condições de pagamento.
   Os números vêm das tabelas (sempre iguais aos do cálculo). */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var esc = NX.esc, num = NX.num, f2 = NX.f2, brl = NX.brl;

function pct(v) { return f2(v).replace(/,00$/, '') + '%'; }
function zonasDe(p) { return (((p.excedente || {}).zonas) || []).slice().sort(function (a, b) { return num(a.de) - num(b.de); }); }
function faixaZona(zs, i) {
  var de = num(zs[i].de), ate = zs[i + 1] ? num(zs[i + 1].de) : null;
  if (!de && ate != null) return 'do mínimo até +' + pct(ate);
  if (ate == null) return 'a partir de +' + pct(de);
  return 'de +' + pct(de) + ' até +' + pct(ate);
}
/* exemplo com a tabela da pessoa: projeto sem custos fixos, PIX, área sem deslocamento */
function exemplo(p, cfg) {
  var dsl = p.deslocamento || {}, area = Math.max(150, dsl.ativo && num(dsl.ateM2) ? num(dsl.ateM2) + 30 : 150), cat = ((cfg.categorias || [])[0] || {}).id || '';
  var vend = { perfil: p.id, papel: p.id === 'representante' ? 'representante' : 'vendedor' };
  var base = C.analise({ tipo: 'final', categoria: cat, emissao: NX.hoje(), itens: [{ preset: 'nanolux', qtd: String(area), valor: '1', contaArea: true }], simulacao: [{ forma: 'PIX', pct: 100 }] }, cfg, null, vend);
  var min = base.ref; if (!(min > 0)) return '';
  var zs = zonasDe(p), pontos = [0].concat(zs.slice(1).map(function (z) { return num(z.de) + 3; }));
  var linhas = pontos.map(function (x) {
    var m2 = Math.round(min * (1 + x / 100) * 100) / 100;
    var a = C.analise({ tipo: 'final', categoria: cat, emissao: NX.hoje(), itens: [{ preset: 'nanolux', qtd: String(area), valor: String(m2), contaArea: true }], simulacao: [{ forma: 'PIX', pct: 100 }] }, cfg, null, vend);
    var e = a.exc || {};
    return '<tr><td class="nowrap"><b>' + brl(m2) + '</b>/m²</td><td>' + (x ? '+' + pct(Math.round(e.acima * 10) / 10) : 'no mínimo') + '</td><td>' + esc(e.zona ? e.zona.nome : '—') + '</td>' +
      '<td class="right nowrap">' + brl(e.parteMinimo) + ' + ' + brl(e.parteExcedente) + '</td><td class="right nowrap"><b>' + brl(a.comissao) + '</b></td><td class="right">' + pct(Math.round(a.comissao / a.final * 1000) / 10) + '</td></tr>';
  }).join('');
  return '<div class="exp-ex"><b>Exemplo com a sua tabela:</b> projeto de ' + f2(area) + ' m² (' + esc(((cfg.categorias || [])[0] || {}).nome || '') + ', m² mínimo efetivo ' + brl(min) + '), pago no PIX, sem outros itens.' +
    '<div class="tbl-wrap" style="margin-top:8px"><table class="t"><thead><tr><th>m² efetivo</th><th>Acima do mínimo</th><th>Zona</th><th class="right">Mínimo + excedente</th><th class="right">Comissão</th><th class="right">% do valor</th></tr></thead><tbody>' + linhas + '</tbody></table></div></div>';
}

/* blocos: [{id, titulo, sub, html}] */
NX.explicacoes = function (perfil, cfg, tipos) {
  cfg = cfg || S.cfg; var p = perfil, out = [], ex = p.excedente || {}, pm = num(ex.pctMinimo), zs = zonasDe(p), dsl = p.deslocamento || {}, bo = p.bonus || {};
  tipos = tipos || p.tipos || C.TIPOS;
  if (p.modelo === 'excedente') {
    out.push({ id: 'como', titulo: 'Como a sua comissão é calculada', sub: 'base justa, mínimo e excedente', html:
      '<p class="exp-lead">A SOMMAR se remunera no Nanolux. Por isso a sua comissão é calculada sobre o que fica para o Nanolux em cada projeto, e não simplesmente sobre o que o cliente paga.</p>' +
      '<div class="exp-grid">' +
        '<div class="exp-c"><span class="exp-n">1</span><b>Base justa</b><p>Base = valor do orçamento − desconto − itens que não são Nanolux (Protocolo VT01, adicionais, deslocamento, frete) − taxas da forma de pagamento. É a mesma conta do <b>m² efetivo</b> (base ÷ área).</p></div>' +
        '<div class="exp-c"><span class="exp-n">2</span><b>' + pct(pm) + ' sobre o mínimo</b><p>Sobre o valor mínimo do projeto (m² mínimo efetivo da sua tabela × área) você recebe sempre ' + pct(pm) + '.</p></div>' +
        '<div class="exp-c"><span class="exp-n">3</span><b>% sobre o excedente</b><p>Do que você negociar acima do mínimo, você recebe uma % que cresce com a zona do m² efetivo.</p></div>' +
      '</div>' +
      '<div class="tbl-wrap"><table class="t zonas-t"><thead><tr><th>Zona</th><th>m² efetivo</th><th class="right">Sua % sobre o excedente</th></tr></thead><tbody>' +
        zs.map(function (z, i) { return '<tr class="zt-' + esc(z.id) + '"><td><b>' + esc(z.nome) + '</b></td><td>' + faixaZona(zs, i) + ' acima do mínimo</td><td class="right"><b>' + pct(num(z.pct)) + '</b></td></tr>'; }).join('') +
        '<tr class="zt-sub"><td><b>Abaixo do mínimo</b></td><td>subsídio da SOMMAR, precisa de autorização da Diretoria</td><td class="right">' + pct(pm) + ' sobre o valor efetivo</td></tr>' +
      '</tbody></table></div>' +
      '<p><b>Por que existem zonas.</b> O Nanolux é um produto de qualidade, que disputa o mercado das soluções transparentes de alto desempenho, como a 3M Prestige 70, e precisa ser compreendido assim pelo cliente. As zonas mostram se você está vendendo o Nanolux bem posicionado ou trabalhando muito em função de desconto. A zona <b>' + esc((zs[zs.length - 1] || {}).nome || 'Ótima') + '</b> é a ideal: o produto está posicionado e você ganha mais. A calculadora da proposta mostra em que zona o orçamento está e quanto falta para a próxima.</p>' +
      exemplo(p, cfg) });
    if (dsl.ativo && num(dsl.custo) > 0) out.push({ id: 'deslocamento', titulo: 'Deslocamento em projetos pequenos', sub: 'abaixo de ' + f2(num(dsl.ateM2)) + ' m²', html:
      '<p>Em projetos com área total abaixo de <b>' + f2(num(dsl.ateM2)) + ' m²</b>, a SOMMAR considera um custo de deslocamento de <b>' + brl(num(dsl.custo)) + '</b>. Você pode cobrar o deslocamento à parte (item “Deslocamento da equipe”) ou não cobrar, se o m² efetivo continuar acima do mínimo.</p>' +
      '<p>Se não cobrar (ou cobrar menos), a diferença sai do m² efetivo e da base da comissão. Ex.: num projeto de 80 m² sem cobrar o deslocamento, ' + brl(num(dsl.custo)) + ' ÷ 80 m² = <b>' + brl(num(dsl.custo) / 80) + '</b> a menos no m² efetivo. A calculadora mostra essa linha quando ela entra.</p>' });
    out.push({ id: 'subsidio', titulo: 'Projetos abaixo do mínimo', sub: 'subsídio da SOMMAR', html:
      '<p>Quando o m² efetivo fica abaixo do mínimo, o orçamento só pode ser ofertado com autorização da Diretoria: a SOMMAR está subsidiando o projeto. Nesse caso a comissão é de <b>' + pct(pm) + ' sobre o valor efetivo</b> (e não sobre o mínimo), e o projeto <b>não entra na soma do bônus do trimestre</b>.</p>' });
    out.push({ id: 'parcerias', titulo: 'Parcerias', sub: 'quem divide é você', html:
      '<p>Se você fechar uma venda em parceria com outra pessoa, a parte dela sai da <b>sua comissão</b>: você decide se vai dividir e quanto. A SOMMAR não paga uma segunda comissão pelo mesmo projeto.</p>' });
  }
  if (bo.ativo && (bo.faixas || []).length) {
    var fs = bo.faixas.slice().sort(function (a, b) { return num(a.m2) - num(b.m2); }), zsr = zs.slice().reverse();
    out.push({ id: 'bonus', titulo: 'Bônus do trimestre', sub: 'pela soma dos m² e pela zona média', html:
      '<p>A cada trimestre, a SOMMAR soma os m² dos seus projetos <b>faturados no trimestre</b> e calcula a zona média (o quanto, na média, o m² efetivo ficou acima do mínimo). O bônus depende das duas coisas:</p>' +
      '<div class="tbl-wrap"><table class="t"><thead><tr><th>m² faturados no trimestre</th>' + zsr.map(function (z) { return '<th class="right">Zona ' + esc(z.nome) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        fs.map(function (f) { return '<tr><td>a partir de <b>' + f2(num(f.m2)) + ' m²</b></td>' + zsr.map(function (z) { return '<td class="right nowrap"><b>' + (num(f[z.id]) ? brl(num(f[z.id])) : '—') + '</b></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' +
      '<p class="muted" style="font-size:12.5px">Projetos abaixo do mínimo (com subsídio da SOMMAR) não contam na soma. Acompanhe o seu trimestre na página <a href="#/comissoes">Comissões</a>.</p>' });
  }
  if (tipos.indexOf('estoque') >= 0) {
    var red = num(((cfg.tipos || {}).estoque || {}).reducaoMinimo);
    out.push({ id: 'estoque', titulo: 'Estoque aprovisionado', sub: 'o que é e como orçar', html:
      '<p>A SOMMAR faz reposições de estoque em vários momentos do ano, tanto do próprio estoque quanto de compras maiores para clientes. Manter estoque nacionalizado para pronta entrega tem custo de capital parado; comprar já sabendo que o estoque é de um cliente específico reduz esse custo e <b>permite cobrar mais barato</b>' + (red ? ' (na tabela, o m² mínimo e o m² base ficam ' + pct(red) + ' menores)' : '') + '.</p>' +
      '<p>Por isso o orçamento de estoque aprovisionado é bem diferente: ele leva a etiqueta grande <b>ESTOQUE APROVISIONADO</b> e não é só a aplicação completa do Nanolux. Ele é dividido em duas partes:</p>' +
      '<ol class="exp-ol"><li><b>Compra do produto Nanolux</b>: segue as regras do processo de importação e é <b>paga antecipadamente</b>, na confirmação do pedido.</li><li><b>Serviço de aplicação e taxas</b>: pode ser pago em outras condições (ex.: 60% no agendamento e 40% na conclusão).</li></ol>' +
      '<p class="muted" style="font-size:12.5px">Na proposta, informe a área na aplicação e use “calcular pela área” no produto para chegar à quantidade de litros. O prazo do projeto considera a chegada do estoque.</p>' });
  }
  if (tipos.indexOf('kit') >= 0) {
    /* valores do pacote e da capacitação: só o texto que a Diretoria escreveu no perfil (Tabelas → aba do perfil → Preços) */
    var t20 = C.textoPreco(p, 'pacote-20l'), tlic = C.textoPreco(p, 'licenca-treinamento');
    out.push({ id: 'aplicador', titulo: 'Venda para aplicador certificado', sub: 'Nanolux físico, treinamento e licenciamento', html:
      '<p>A venda só de Nanolux (sem aplicação) é autorizada <b>apenas para aplicadores certificados</b>. A SOMMAR vai lançar uma plataforma de treinamento e licenciamento para empresas, que serão <b>selecionadas</b>: a ideia é ter aplicadores em locais estratégicos, com perfil parecido com o que a SOMMAR espera, ou seja, empresas que saibam executar o serviço, que trabalhem com obras ou áreas correlatas e que tenham equipe própria.</p>' +
      '<p><b>O treinamento tem duas etapas:</b></p><ol class="exp-ol">' +
        '<li><b>Online</b>: para a equipe de vendas e o engenheiro ou responsável técnico do projeto (parte técnica do Nanolux, vendas, produto, como ocorre a aplicação e casos específicos) e para os aplicadores (o produto e, principalmente, a aplicação).</li>' +
        '<li><b>Presencial</b>: treinamento prático de aplicação.</li></ol>' +
      '<div class="exp-grid">' +
        '<div class="exp-c"><b>Com compra de estoque</b><p>Na compra de 20 litros: 5 treinamentos online + treinamento presencial de 3 dias, usando o estoque comprado pelo cliente.' + (t20 ? ' Valor: <b>' + esc(t20) + '</b>.' : '') + '</p></div>' +
        '<div class="exp-c"><b>Só capacitação</b><p>Sem comprar estoque próprio: treinamento SOMMAR' + (tlic ? ' (<b>' + esc(tlic) + '</b>)' : '') + ', com 2 litros de Nanolux usados no treinamento presencial; a sobra dá para começar obras de até cerca de 80 m².</p></div>' +
      '</div>' +
      '<p>Na compra de Nanolux, é obrigatório comprar também o <b>kit inicial de aplicação</b> (kit mínimo). Depois, o aplicador pode comprar reposições diretamente com a SOMMAR e alguns itens com fornecedores validados (lista em breve no HUB).</p>' });
  }
  var cs = (cfg.condicoes || []).filter(function (c) { return !c.tipos || c.tipos.some(function (t) { return tipos.indexOf(t) >= 0; }); });
  if (cs.length) out.push({ id: 'pagamento', titulo: 'Condições de pagamento', sub: 'prontas na proposta', html:
    '<p>Na calculadora da proposta, as condições prontas preenchem o texto do PDF e a simulação de uma vez. Para pagamento à vista, o normal é <b>60/40</b>. No cartão, o pagamento é feito antes, <b>no ato da marcação</b> do serviço.</p>' +
    '<ul class="exp-ul">' + cs.map(function (c) { return '<li><b>' + esc(c.nome) + '</b>: ' + esc(c.detalhe || c.resumo || '') + '</li>'; }).join('') + '</ul>' });
  return out;
};
})();
