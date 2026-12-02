/* Sistema Nanolux · SOMMAR — Tabelas e comissões (preços, m² mínimo, regras de comissão, taxas) e guia "Como montar seu orçamento" */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, num = NX.num, f2 = NX.f2, brl = NX.brl;

var cfg, perfilSel = 'vendedor', abaSel = null, filtroTipo = 'todos', tabelas = [];
function tiposCfg(c) { return (c || S.cfg).tipos || C.CONFIG_PADRAO.tipos; }
function nomeTipo(k, c) { return k === '*' ? 'Todos os tipos' : (tiposCfg(c)[k] || {}).nome || k; }
function curtoTipo(k, c) { return k === '*' ? 'Todos' : (tiposCfg(c)[k] || {}).curto || k; }
function slug(s) { return NX.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'item'; }
function vazio(v) { return v === '' || v == null; }
function dobra(id, titulo, sub, corpo, aberto) {
  return '<details class="card fold" data-fold="' + id + '"' + (aberto ? ' open' : '') + '><summary><h2>' + titulo + (sub ? ' <span class="opt">' + sub + '</span>' : '') + '</h2></summary><div class="fold-b">' + corpo + '</div></details>';
}

/* ================= editor de regras de comissão (também usado na Diretoria → Usuários) ================= */
var R = NX.regras = {
  linha: function (r, i, n) {
    var ts = ['*'].concat(C.TIPOS);
    return '<div class="rg-row" data-r="' + i + '"><span class="rg-n">' + (i + 1) + '</span>' +
      '<select data-rk="tipo" title="Tipo de orçamento">' + ts.map(function (t) { return '<option value="' + t + '"' + ((r.tipo || '*') === t ? ' selected' : '') + '>' + esc(curtoTipo(t, cfg)) + '</option>'; }).join('') + '</select>' +
      '<label class="rg-f">desconto acima de<span><input type="text" inputmode="decimal" data-rk="descDe" value="' + (num(r.descDe) ? f2(num(r.descDe)) : '0') + '">%</span></label>' +
      '<label class="rg-f">até<span><input type="text" inputmode="decimal" data-rk="descAte" placeholder="livre" title="Vazio = sem limite" value="' + (vazio(r.descAte) ? '' : f2(num(r.descAte))) + '">%</span></label>' +
      '<label class="rg-f">comissão<span><input type="text" inputmode="decimal" data-rk="pct" placeholder="tabela" value="' + (vazio(r.pct) ? '' : f2(num(r.pct))) + '">%</span></label>' +
      '<select data-rk="base" title="Sobre o quê a % incide"><option value="liquida"' + (r.base !== 'final' ? ' selected' : '') + '>da base líquida</option><option value="final"' + (r.base === 'final' ? ' selected' : '') + '>do valor final</option></select>' +
      '<span class="rg-acts"><button class="ibtn" type="button" data-ra="up"' + (i === 0 ? ' disabled' : '') + ' title="Subir">↑</button><button class="ibtn" type="button" data-ra="down"' + (i === n - 1 ? ' disabled' : '') + ' title="Descer">↓</button><button class="ibtn del" type="button" data-ra="del" title="Remover">✕</button></span></div>';
  },
  html: function (regras) {
    var l = regras || [];
    return '<div class="rg-list">' + (l.length ? l.map(function (r, i) { return R.linha(r, i, l.length); }).join('') : '<p class="muted" style="margin:0">Nenhuma regra: vale a % da tabela de vigência sobre a base líquida.</p>') + '</div>' +
      '<button class="btn add small" type="button" data-ra="add" style="margin-top:8px">+ Regra</button>';
  },
  ler: function (box) {
    return $$('.rg-row', box).map(function (row) {
      var g = function (k) { return $('[data-rk="' + k + '"]', row).value; };
      return { tipo: g('tipo'), descDe: num(g('descDe')), descAte: String(g('descAte')).trim() === '' ? '' : num(g('descAte')), pct: String(g('pct')).trim() === '' ? '' : num(g('pct')), base: g('base') === 'final' ? 'final' : 'liquida' };
    });
  },
  ligar: function (box, aoMudar) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ra]'); if (!b) return;
      var l = R.ler(box), row = b.closest('[data-r]'), i = row ? +row.dataset.r : -1, a = b.dataset.ra;
      if (a === 'add') { var ult = l[l.length - 1]; l.push({ tipo: ult ? ult.tipo : '*', descDe: ult && !vazio(ult.descAte) ? ult.descAte : 0, descAte: '', pct: '', base: ult ? ult.base : 'liquida' }); }
      else if (a === 'del') l.splice(i, 1);
      else if (a === 'up' && i > 0) l.splice(i - 1, 0, l.splice(i, 1)[0]);
      else if (a === 'down' && i < l.length - 1) l.splice(i + 1, 0, l.splice(i, 1)[0]);
      box.innerHTML = R.html(l); if (aoMudar) aoMudar();
    });
    box.addEventListener('input', function () { if (aoMudar) aoMudar(); });
  },
  /* texto de uma regra, para quem só lê */
  texto: function (r, c) {
    var de = num(r.descDe), ate = vazio(r.descAte) ? null : num(r.descAte), partes = [];
    if (de > 0 && ate != null) partes.push('desconto acima de ' + f2(de) + '% até ' + f2(ate) + '%');
    else if (de > 0) partes.push('desconto acima de ' + f2(de) + '%');
    else if (ate != null) partes.push('desconto até ' + f2(ate) + '%');
    else partes.push('qualquer desconto');
    var pct = vazio(r.pct) ? f2(C.pctComissao(c || S.cfg, NX.hoje())) + '% (tabela de vigência)' : f2(num(r.pct)) + '%';
    return '<b>' + esc(nomeTipo(r.tipo || '*', c)) + '</b> · ' + partes.join('') + ' → <b>' + pct + '</b> ' + NX.nomeBase(r.base);
  }
};

/* ================= página ================= */
NX.paginas.tabelas = function (view) {
  if (!NX.pode('tabelas')) return NX.ir('inicio');
  if (!NX.eDiretor()) return leitura(view);
  cfg = JSON.parse(JSON.stringify(S.cfg));
  if (!cfg.perfis[perfilSel]) perfilSel = 'vendedor';
  try { if (abaSel == null) abaSel = localStorage.getItem('nx-tab-aba') || 'vendedor'; } catch (e) { abaSel = abaSel || 'vendedor'; }
  if (abaSel !== 'geral' && !cfg.perfis[abaSel]) abaSel = 'vendedor';
  if (abaSel !== 'geral') perfilSel = abaSel;
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Tabelas e comissões</h1><div class="sub">Uma aba para cada perfil (vendedor, representante) com os preços, o m² e a comissão dele, e a aba Geral com o que vale para todos. Valem para os novos cálculos assim que você salvar.</div></div>' +
      '<div class="actions"><a class="btn ghost" href="#/guia">Como montar um orçamento</a></div></div>' +
    (cfg.tabelasExemplo ? '<div class="exemplo-band">' + NX.IC.alerta + '<span><b>Valores de exemplo.</b> Os preços de kit/estoque, as faixas de m² dos representantes e as regras de comissão abaixo são sugestões para você ajustar. Confira tudo e clique em <b>Salvar tabelas</b> — o aviso some depois disso.</span></div>' : '') +
    '<div class="tb-abas" id="tAbas" role="tablist"></div>' +
    '<div class="tb-stack">' +
      '<div class="tb-aba-intro card" data-aba="perfil"><div><b class="pnome-t"></b><span class="muted">Tudo nesta aba vale só para quem usa este perfil (Diretoria → Usuários → Perfil comercial). Campos em branco usam a aba Geral.</span></div><div class="tb-inicio" id="tInicio"></div></div>' +
      dobra('pprecos', 'Preços deste perfil', '<span class="pnome"></span> · valor inicial no orçamento, mínimo e o texto que a pessoa lê', '<div id="tPPrecos"></div>', true).replace('<details', '<details data-aba="perfil"') +
      dobra('m2', 'm² base e mínimo por faixa de área', '<span class="pnome"></span>', '<div id="tM2"></div>', true).replace('<details', '<details data-aba="perfil"') +
      dobra('comissao', 'Comissão, deslocamento e bônus', '<span class="pnome"></span>', '<div id="tCom"></div>', true).replace('<details', '<details data-aba="perfil"') +
      dobra('previa', 'O que a pessoa lê', '<span class="pnome"></span> · explicações da página Tabelas (com os valores atuais)', '<div id="tPrevia"></div>', false).replace('<details', '<details data-aba="perfil"') +
      dobra('tipos', 'Tipos de orçamento', 'o que é cada um e os textos padrão', '<div id="tTipos"></div>', false).replace('<details', '<details data-aba="geral"') +
      dobra('precos', 'Tabela de preços geral', 'produtos de cada tipo, preço padrão e mínimo sem autorização (cada perfil pode ter os seus)',
        '<div class="chips" id="tFiltro" style="margin-bottom:10px"></div><div id="tProd"></div><button class="btn add small" id="tProdAdd" type="button" style="margin-top:10px">+ Produto</button>', true).replace('<details', '<details data-aba="geral"') +
      dobra('taxas', 'Taxas das formas de pagamento e % padrão de comissão', 'com vigência por data',
        '<p class="muted tb-p">As taxas incidem sobre o valor pago em cada forma (ex.: 50% no PIX e 50% em 12x → a taxa de 12x incide só sobre os 50%). Cada tabela vale <b>a partir da data</b> indicada até a véspera da próxima. Orçamentos usam a tabela da data de emissão; faturamentos usam a da <b>data de cada pagamento</b>. A “% padrão” é usada pelas regras de comissão com a % em branco.</p>' +
        '<div class="grid" style="margin-bottom:12px"><label class="f full">Cartão parcelado<select id="dModo"><option value="integral">Comissão integral (mês seguinte à 1ª parcela)</option><option value="parcelas">Dividida pelos meses das parcelas</option></select></label></div>' +
        '<div id="dTabs"></div><button class="btn add small" id="dTabAdd" type="button" style="margin-top:10px">+ Nova tabela de taxas (com data de início)</button>', false).replace('<details', '<details data-aba="geral"') +
      dobra('custos', 'Custos fixos e validade', 'projeto para cliente final',
        '<div class="grid"><label class="f">Custo fixo por projeto (R$)<input type="text" inputmode="decimal" id="dFixo"></label>' +
        '<label class="f">Validade padrão do orçamento (dias)<input type="number" min="1" id="dVal"></label>' +
        '<label class="chk full"><input type="checkbox" id="dFora"> Descontar os itens que não somam área (ex.: Protocolo técnico VT01) como custo fixo</label>' +
        '<p class="muted full" style="margin:0;font-size:12.5px">m² efetivo = (valor total − custos fixos − desconto − taxas) ÷ área. Em kit e estoque não há custos fixos: o mínimo é a soma dos preços mínimos dos produtos, comparada com o que a SOMMAR recebe (valor final − taxas).</p></div>', false).replace('<details', '<details data-aba="geral"') +
    '</div>' +
    '<div class="savebar"><div class="inner"><span class="muted" id="tMsg" style="font-size:12.5px">Salva todas as abas de uma vez.</span><button class="btn primary" id="tSalvar" type="button">Salvar tabelas</button></div></div></div>';
  NX.dobras(view, 'tabelas');
  $('#dModo').value = cfg.modoParcelado; $('#dFixo').value = f2(cfg.custoFixo); $('#dVal').value = cfg.validadePadrao; $('#dFora').checked = cfg.descontarForaArea !== false;
  tabelas = (cfg.tabelasTaxas || []).map(function (t) { return { desde: t.desde, taxas: JSON.parse(JSON.stringify(t.taxas)), comissaoPct: t.comissaoPct != null ? t.comissaoPct : cfg.comissaoPct }; });
  if (!tabelas.length) tabelas = [{ desde: '2000-01-01', taxas: JSON.parse(JSON.stringify(cfg.taxas || {})), comissaoPct: cfg.comissaoPct }];
  desenharTipos(); desenharProdutos(); desenharPerfis(); desenharTabelas();
  mostrarAba();
  ligar();
};
/* abas: Geral + uma por perfil */
function desenharAbas() {
  $('#tAbas').innerHTML = Object.keys(cfg.perfis).map(function (k) { return '<button type="button" role="tab" data-aba-b="' + k + '" class="' + (abaSel === k ? 'on' : '') + '">' + esc(cfg.perfis[k].nome || k) + '</button>'; }).join('') +
    '<button type="button" role="tab" data-aba-b="geral" class="' + (abaSel === 'geral' ? 'on' : '') + '">Geral · todos os perfis</button>';
}
function mostrarAba() {
  desenharAbas();
  $$('[data-aba]').forEach(function (el) { el.hidden = (el.dataset.aba === 'geral') !== (abaSel === 'geral'); });
}

/* ---------- tipos ---------- */
function desenharTipos() {
  var ts = cfg.tipos;
  $('#tTipos').innerHTML = C.TIPOS.map(function (k) {
    var t = ts[k], tx = t.textos || {}, final = k === 'final';
    return '<div class="tipo-ed" data-tk="' + k + '"><div class="grid">' +
      '<label class="f">Nome<input type="text" data-tf="nome" value="' + esc(t.nome) + '"></label><label class="f">Nome curto<input type="text" data-tf="curto" value="' + esc(t.curto) + '"></label>' +
      '<label class="f full">O que é <span class="hint">(aparece no cartão de escolha da proposta)</span><textarea data-tf="desc" rows="2">' + esc(t.desc) + '</textarea></label>' +
      '<label class="f">Rótulo do prazo no PDF<input type="text" data-tf="rotuloPrazo" value="' + esc(t.rotuloPrazo) + '"></label><label class="f">Rótulo curto (pág. 2)<input type="text" data-tf="rotuloPrazoCurto" value="' + esc(t.rotuloPrazoCurto) + '"></label>' +
      (k === 'estoque' ? '<label class="f">m² mínimo e base menores em <span class="hint">(% sobre a aplicação completa)</span><input type="text" inputmode="decimal" data-tf="reducaoMinimo" value="' + f2(num(t.reducaoMinimo)) + '"></label><p class="muted" style="margin:0;font-size:12.5px;align-self:end">O estoque aprovisionado é por m² (produto + aplicação). O produto é pago antecipadamente e não conta como custo fixo.</p>' : '') +
      (final ? '<p class="muted full" style="margin:0;font-size:12.5px">Os textos do projeto para cliente final são os <b>Textos padrão da proposta</b> (Diretoria).</p>' :
        '<label class="f full">Texto de apresentação<textarea data-tt="intro" rows="3">' + esc(tx.intro || '') + '</textarea></label>' +
        '<label class="f">Prazo padrão<input type="text" data-tt="prazo" value="' + esc(tx.prazo || '') + '"></label><label class="f">Execução / entrega<input type="text" data-tt="execucao" value="' + esc(tx.execucao || '') + '"></label>' +
        '<label class="f">Pagamento (resumo) <span class="hint">vazio = o geral</span><input type="text" data-tt="pagResumo" value="' + esc(tx.pagResumo || '') + '"></label><label class="f">Pagamento (detalhes)<input type="text" data-tt="pagDetalhe" value="' + esc(tx.pagDetalhe || '') + '"></label>' +
        '<label class="f full">Observações<textarea data-tt="obs" rows="2">' + esc(tx.obs || '') + '</textarea></label>') +
      '</div></div>';
  }).join('');
}
function lerTipos() {
  $$('#tTipos [data-tk]').forEach(function (el) {
    var t = cfg.tipos[el.dataset.tk];
    $$('[data-tf]', el).forEach(function (i) { t[i.dataset.tf] = i.dataset.tf === 'reducaoMinimo' ? num(i.value) : i.value.trim(); });
    t.textos = t.textos || {};
    $$('[data-tt]', el).forEach(function (i) { t.textos[i.dataset.tt] = i.value.trim(); });
  });
}

/* ---------- produtos ---------- */
function desenharProdutos() {
  $('#tFiltro').innerHTML = ['todos'].concat(C.TIPOS).map(function (k) { return '<button type="button" class="chip' + (filtroTipo === k ? ' on' : '') + '" data-ft="' + k + '">' + (k === 'todos' ? 'Todos' : esc(curtoTipo(k, cfg))) + '</button>'; }).join('');
  var ks = Object.keys(cfg.produtos).filter(function (k) { return filtroTipo === 'todos' || C.tiposDoProduto(cfg.produtos[k], k).indexOf(filtroTipo) >= 0; });
  $('#tProd').innerHTML = '<div class="tbl-wrap"><table class="t prod-tbl"><thead><tr><th>Produto / serviço</th><th>Unid.</th><th title="Preço que entra no orçamento. Em produto por m², é o m² base.">Preço padrão<br><small>(m² base)</small></th><th title="Projeto por m²: menor m² efetivo que pode ser ofertado sem autorização">m² mínimo efetivo<br><small>autorizado</small></th><th title="Kit e estoque: preço mínimo por unidade sem autorização">Mínimo/un.</th><th title="Soma na área total (preço por m²)">Soma área</th><th>Tipos</th><th title="Como o item entra no cálculo">Função</th><th></th></tr></thead><tbody>' + ks.map(function (k) {
    var p = cfg.produtos[k], ts = C.tiposDoProduto(p, k);
    return '<tr data-pk="' + esc(k) + '"><td style="min-width:200px"><input type="text" data-pf="nome" value="' + esc(p.nome || p.rotulo || '') + '" placeholder="' + (k === 'outro' ? '(em branco: personalizado)' : '') + '"><textarea data-pf="desc" rows="2" style="margin-top:6px;font-size:12.5px;min-height:0" placeholder="Descrição padrão">' + esc(p.desc || '') + '</textarea></td>' +
      '<td style="width:84px"><input type="text" list="unidades" data-pf="unidade" value="' + esc(p.unidade || '') + '"></td>' +
      '<td style="width:104px"><input type="text" inputmode="decimal" data-pf="valor" value="' + f2(num(p.valor)) + '"></td>' +
      '<td style="width:96px"><input type="text" inputmode="decimal" data-pf="ref" value="' + f2(num(p.ref)) + '"></td>' +
      '<td style="width:96px"><input type="text" inputmode="decimal" data-pf="minimo" value="' + f2(num(p.minimo)) + '"></td>' +
      '<td style="width:62px;text-align:center"><input type="checkbox" data-pf="contaArea"' + (p.contaArea ? ' checked' : '') + ' class="ck"></td>' +
      '<td style="width:150px"><div class="tchips">' + C.TIPOS.map(function (t) { return '<label class="chk sm"><input type="checkbox" data-ptipo="' + t + '"' + (ts.indexOf(t) >= 0 ? ' checked' : '') + '> ' + esc(curtoTipo(t, cfg)) + '</label>'; }).join('') + '</div></td>' +
      '<td style="width:150px"><select data-pf="funcao">' + FUNCOES.map(function (f) { return '<option value="' + f[0] + '"' + (funcaoDe(p) === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select>' +
        '<label class="rend" title="Estoque: quantos m² cada unidade rende (para calcular a quantidade pela área)">rende <input type="text" inputmode="decimal" data-pf="rendimento" value="' + (num(p.rendimento) ? f2(num(p.rendimento)) : '') + '" placeholder="—"> m²/un</label></td>' +
      '<td style="width:40px"><button class="ibtn del" type="button" data-pdel="' + esc(k) + '" title="Remover">✕</button></td></tr>';
  }).join('') + '</tbody></table></div>' + (ks.length ? '' : '<p class="muted">Nenhum produto neste tipo.</p>');
}
/* função do item no cálculo (uma por produto) */
var FUNCOES = [['', 'Normal'], ['produto', 'Produto antecipado (estoque)'], ['deslocamento', 'Deslocamento (repasse)'], ['repasse', 'Repasse, sem comissão'], ['kitInicial', 'Kit inicial obrigatório'], ['exigeKit', 'Nanolux (exige kit inicial)']];
function funcaoDe(p) { return p.parte === 'produto' ? 'produto' : p.deslocamento ? 'deslocamento' : p.kitInicial ? 'kitInicial' : p.exigeKit ? 'exigeKit' : p.repasse ? 'repasse' : ''; }
function lerProdutos() {
  $$('#tProd tr[data-pk]').forEach(function (tr) {
    var k = tr.dataset.pk, g = function (f) { return $('[data-pf="' + f + '"]', tr); }, nome = g('nome').value.trim();
    var tipos = $$('[data-ptipo]', tr).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.ptipo; });
    /* mantém os outros campos do produto (rendimento, versão…); só a função é reescrita */
    var o = JSON.parse(JSON.stringify(cfg.produtos[k] || {})), fn = g('funcao') ? g('funcao').value : funcaoDe(o);
    ['parte', 'deslocamento', 'repasse', 'kitInicial', 'exigeKit'].forEach(function (f) { delete o[f]; });
    if (fn === 'produto') o.parte = 'produto'; else if (fn === 'deslocamento') { o.deslocamento = true; o.repasse = true; } else if (fn) o[fn] = true;
    var rd = g('rendimento') ? num(g('rendimento').value) : num(o.rendimento); if (rd > 0) o.rendimento = rd; else delete o.rendimento;
    o.rotulo = nome || (k === 'outro' ? 'Outro (personalizado)' : 'Produto'); o.nome = nome; o.desc = g('desc').value.trim(); o.unidade = g('unidade').value.trim() || 'un';
    o.valor = num(g('valor').value); o.ref = num(g('ref').value); o.minimo = num(g('minimo').value); o.contaArea = g('contaArea').checked; o.tipos = tipos.length ? tipos : ['final'];
    cfg.produtos[k] = o;
  });
}

/* ---------- perfis: faixas de m² e regras de comissão ---------- */
function desenharPerfis() {
  $$('.pnome').forEach(function (e) { e.textContent = '· ' + (cfg.perfis[perfilSel].nome || perfilSel); });
  $$('.pnome-t').forEach(function (e) { e.textContent = 'Tabelas do perfil ' + (cfg.perfis[perfilSel].nome || perfilSel); });
  desenharPPrecos(); desenharM2(); desenharCom(); previa(); inicioPerfil();
}
/* ---------- preços próprios do perfil ---------- */
function prodsDoPerfil() {
  var p = cfg.perfis[perfilSel], ts = p.tipos && p.tipos.length ? p.tipos : C.TIPOS;
  return Object.keys(cfg.produtos).filter(function (k) { return k !== 'outro' && C.tiposDoProduto(cfg.produtos[k], k).some(function (t) { return ts.indexOf(t) >= 0; }); })
    .sort(function (a, b) { return (cfg.produtos[b].contaArea ? 1 : 0) - (cfg.produtos[a].contaArea ? 1 : 0); });
}
function desenharPPrecos() {
  var p = cfg.perfis[perfilSel], pr = p.precos || {}, faixas = p.usarFaixas && (p.faixas || []).length;
  $('#tPPrecos').innerHTML = '<p class="muted tb-p"><b>Preço inicial</b> é o valor com que o item entra no orçamento de quem usa este perfil (no Nanolux por m², é o m² base: ex.: vendedor começa em 440). <b>Mínimo</b> é o m² mínimo efetivo (itens por m²) ou o preço mínimo por unidade, sem autorização.' +
      (faixas ? ' Este perfil usa a <b>tabela de faixas</b>: nos itens por m², o m² base e o mínimo da faixa valem primeiro; o preço inicial é o valor com que o orçamento abre.' : '') +
      ' <b>O que a pessoa lê</b> substitui o valor na tabela de preços e nas explicações (ex.: “Valor em definição pela Diretoria”, “sob consulta”). Em branco = usa a aba Geral.</p>' +
    '<div class="tbl-wrap"><table class="t pp-tbl"><thead><tr><th>Produto / serviço</th><th class="right">Geral<br><small>preço · mínimo</small></th><th>Preço inicial<br><small>neste perfil (R$)</small></th><th>Mínimo<br><small>neste perfil (R$)</small></th><th>O que a pessoa lê<br><small>no lugar do valor</small></th></tr></thead><tbody>' +
    prodsDoPerfil().map(function (k) {
      var q = cfg.produtos[k], x = pr[k] || {}, mg = q.contaArea ? num(q.ref) : num(q.minimo);
      return '<tr data-pp="' + esc(k) + '"' + (q.contaArea ? ' class="pp-area"' : '') + '><td><b>' + esc(q.nome || q.rotulo || k) + '</b><div class="muted" style="font-size:11.5px">' + esc(q.unidade || 'un') + ' · ' + C.tiposDoProduto(q, k).map(function (t) { return esc(curtoTipo(t, cfg)); }).join(', ') + (q.contaArea ? ' · <b>m² base / m² mínimo efetivo</b>' : '') + '</div></td>' +
        '<td class="right nowrap muted">' + brl(num(q.valor)) + '<br><small>' + (mg ? 'mín. ' + brl(mg) : 'sem mínimo') + '</small></td>' +
        '<td style="width:120px"><input type="text" inputmode="decimal" data-ppf="valor" placeholder="' + f2(num(q.valor)) + '" value="' + (num(x.valor) ? f2(num(x.valor)) : '') + '"></td>' +
        '<td style="width:120px"><input type="text" inputmode="decimal" data-ppf="minimo" placeholder="' + (mg ? f2(mg) : '—') + '" value="' + (num(x.minimo) ? f2(num(x.minimo)) : '') + '"></td>' +
        '<td style="min-width:200px"><input type="text" data-ppf="texto" maxlength="120" placeholder="o valor (' + brl(num(x.valor) || num(q.valor)) + ')" value="' + esc(x.texto || '') + '"></td></tr>';
    }).join('') + '</tbody></table></div>';
}
function lerPPrecos() {
  var p = cfg.perfis[perfilSel]; if (!$('#tPPrecos [data-pp]')) return;
  var pr = JSON.parse(JSON.stringify(p.precos || {}));
  $$('#tPPrecos tr[data-pp]').forEach(function (tr) {
    var g = function (f) { return $('[data-ppf="' + f + '"]', tr).value; }, o = { valor: num(g('valor')), minimo: num(g('minimo')), texto: String(g('texto') || '').trim() };
    if (!o.valor) delete o.valor; if (!o.minimo) delete o.minimo; if (!o.texto) delete o.texto;
    if (Object.keys(o).length) pr[tr.dataset.pp] = o; else delete pr[tr.dataset.pp];
  });
  p.precos = pr;
}
/* resumo: com que valor o orçamento deste perfil começa */
function inicioPerfil() {
  var el = $('#tInicio'); if (!el) return;
  lerPPrecos();
  var p = cfg.perfis[perfilSel], ps = C.produtosDoPerfil(cfg, p), n = ps.nanolux, faixas = p.usarFaixas && (p.faixas || []).length;
  el.innerHTML = n ? '<span>O orçamento começa com</span><b>' + brl(num(n.valor)) + '<small>/m²</small></b><span>mínimo efetivo ' + (faixas ? 'pela faixa de área' : brl(num(n.ref)) + '/m²') + '</span>' : '';
}
function blocosHTML(bs) { return bs.map(function (b) { return '<div class="exp-bloco" id="exp-' + b.id + '"><h3>' + esc(b.titulo) + '</h3>' + b.html + '</div>'; }).join(''); }
function previa() {
  var el = $('#tPrevia'); if (!el) return;
  try { lerExc(); lerPPrecos(); lerProdutos(); lerTipos(); var c2 = C.mesclar(cfg), pf = C.perfilDe(c2, { perfil: perfilSel }); el.innerHTML = blocosHTML(NX.explicacoes(pf, c2, pf.tipos)) || '<p class="muted">Nada a explicar neste perfil.</p>'; }
  catch (e) { el.innerHTML = '<p class="muted">' + esc(e.message) + '</p>'; }
}
function desenharM2() {
  lerPPrecos();
  var p = cfg.perfis[perfilSel], cats = cfg.categorias, nano = C.produtosDoPerfil(cfg, p).nanolux;
  var fx = (p.faixas || []).slice().sort(function (a, b) { return (vazio(a.ate) ? Infinity : num(a.ate)) - (vazio(b.ate) ? Infinity : num(b.ate)); });
  $('#tM2').innerHTML = '<label class="chk" style="margin-bottom:10px"><input type="checkbox" id="mUsar"' + (p.usarFaixas ? ' checked' : '') + '> Usar tabela de faixas neste perfil</label>' +
    '<p class="muted tb-p" id="mSem"' + (p.usarFaixas ? ' hidden' : '') + '>Sem faixas, valem os Preços deste perfil (ou os da aba Geral)' + (nano ? ': Aplicação Nanolux com m² base <b>' + brl(num(nano.valor)) + '</b> · m² mínimo efetivo autorizado <b>' + brl(num(nano.ref)) + '</b>' : '') + '.</p>' +
    '<div id="mCom"' + (p.usarFaixas ? '' : ' hidden') + '><p class="muted tb-p">Para cada faixa de <b>área total</b> e <b>categoria</b>: o <b>m² base</b> (valor sugerido para ofertar; vazio = preço padrão do produto) e, ao lado, o <b>m² mínimo efetivo autorizado</b> (abaixo dele, precisa de autorização). Cada linha vale até a área indicada; deixe “até” vazio na última para “acima disso”.</p>' +
    '<div class="tbl-wrap"><table class="t m2-tbl"><thead><tr><th rowspan="2">Área total até</th>' + cats.map(function (c) { return '<th colspan="2" class="cat-h">' + esc(c.nome) + '</th>'; }).join('') + '<th rowspan="2"></th></tr>' +
      '<tr>' + cats.map(function () { return '<th class="sub-h">m² base</th><th class="sub-h min">m² mínimo efetivo</th>'; }).join('') + '</tr></thead><tbody>' +
    fx.map(function (f, i) {
      return '<tr data-fx="' + i + '"><td style="width:130px"><span class="inline" style="gap:4px"><input type="text" inputmode="decimal" data-fa="ate" placeholder="acima" value="' + (vazio(f.ate) ? '' : f2(num(f.ate))) + '"> m²</span></td>' +
        cats.map(function (c) {
          return '<td><input type="text" inputmode="decimal" data-fb="' + esc(c.id) + '" placeholder="padrão" title="Vazio = preço padrão do produto" value="' + (num((f.base || {})[c.id]) ? f2(num(f.base[c.id])) : '') + '"></td>' +
            '<td class="min"><input type="text" inputmode="decimal" data-fc="' + esc(c.id) + '" value="' + (num((f.valores || {})[c.id]) ? f2(num(f.valores[c.id])) : '') + '"></td>';
        }).join('') +
        '<td style="width:40px"><button class="ibtn del" type="button" data-fdel="' + i + '" title="Remover faixa">✕</button></td></tr>';
    }).join('') + '</tbody></table></div><button class="btn add small" id="fxAdd" type="button" style="margin-top:8px">+ Faixa</button>' +
    '<div class="sub-sec"><b>Categorias de projeto</b> <span class="muted">(valem para todos os perfis; aparecem na proposta)</span><div class="cat-list" id="mCats">' +
      cats.map(function (c, i) { return '<span class="cat-it" data-ci="' + i + '"><input type="text" data-cn value="' + esc(c.nome) + '"><button class="ibtn del" type="button" data-cdel="' + i + '" title="Remover"' + (cats.length < 2 ? ' disabled' : '') + '>✕</button></span>'; }).join('') +
      '<button class="btn add tiny" id="catAdd" type="button">+ Categoria</button></div></div>' +
    '<div class="m2-teste"><b>Teste:</b> <input type="text" inputmode="decimal" id="mtArea" value="45" style="width:70px"> m² · <select id="mtCat">' + cats.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.nome) + '</option>'; }).join('') + '</select> → <span id="mtRes"></span></div></div>';
  testeM2();
}
function lerM2() {
  var p = cfg.perfis[perfilSel];
  if (!$('#mUsar')) return;
  p.usarFaixas = $('#mUsar').checked;
  $$('#mCats [data-ci]').forEach(function (el) { var c = cfg.categorias[+el.dataset.ci]; c.nome = $('[data-cn]', el).value.trim() || c.nome; });
  p.faixas = $$('#tM2 tr[data-fx]').map(function (tr) {
    var v = {}, bs = {}; $$('[data-fc]', tr).forEach(function (i) { if (String(i.value).trim()) v[i.dataset.fc] = num(i.value); });
    $$('[data-fb]', tr).forEach(function (i) { if (String(i.value).trim()) bs[i.dataset.fb] = num(i.value); });
    var a = $('[data-fa="ate"]', tr).value; return { ate: String(a).trim() === '' ? '' : num(a), base: bs, valores: v };
  });
}
function testeM2() {
  var el = $('#mtRes'); if (!el) return;
  lerM2();
  var fx = C.faixaM2(cfg.perfis[perfilSel], num($('#mtArea').value)), cat = $('#mtCat').value, v = fx ? num(fx.valores[cat]) : 0, b = fx ? num((fx.base || {})[cat]) : 0;
  var pb = num((C.produtosDoPerfil(cfg, cfg.perfis[perfilSel]).nanolux || {}).valor);
  el.innerHTML = v > 0 ? 'm² base <b>' + brl(b || pb) + '</b>' + (b ? '' : ' <span class="muted">(preço padrão)</span>') + ' · m² mínimo efetivo autorizado <b>' + brl(v) + '</b> <span class="muted">(faixa ' + NX.faixaTxt(fx) + ')</span>' : '<span class="muted">sem valor nesta faixa: vale o m² mínimo da Tabela de preços</span>';
}
function zonaLinha(z) {
  return '<div class="zn-row" data-zid="' + esc(z.id) + '"><span class="zn-dot z-' + esc(z.id) + '"></span><input type="text" data-zf="nome" value="' + esc(z.nome) + '" style="max-width:170px">' +
    '<label class="rg-f">a partir de<span><input type="text" inputmode="decimal" data-zf="de" value="' + f2(num(z.de)) + '"' + (z.id === 'ruim' ? ' disabled title="Começa no mínimo"' : '') + '>% acima do mínimo</span></label>' +
    '<label class="rg-f">comissão sobre o excedente<span><input type="text" inputmode="decimal" data-zf="pct" value="' + f2(num(z.pct)) + '">%</span></label></div>';
}
function bonusLinha(f, i) {
  return '<tr data-bi="' + i + '"><td><span class="inline" style="gap:4px">a partir de <input type="text" inputmode="decimal" data-bf="m2" value="' + f2(num(f.m2)) + '" style="width:80px"> m²</span></td>' +
    ['otima', 'ok', 'ruim'].map(function (z) { return '<td><input type="text" inputmode="decimal" data-bf="' + z + '" value="' + (num(f[z]) ? f2(num(f[z])) : '') + '" placeholder="0,00"></td>'; }).join('') +
    '<td style="width:40px"><button class="ibtn del" type="button" data-bdel="' + i + '" title="Remover">✕</button></td></tr>';
}
function desenharExc(p) {
  var ex = p.excedente || JSON.parse(JSON.stringify(C.CONFIG_PADRAO.perfis.representante.excedente)), dsl = p.deslocamento || { ativo: false, ateM2: 120, custo: 600 }, bo = p.bonus || { ativo: false, faixas: [] };
  var zn = {}; (ex.zonas || []).forEach(function (z) { zn[z.id] = z.nome; });
  return '<div class="grid" style="margin-bottom:10px"><label class="f">Modelo de comissão<select id="cModelo"><option value="excedente"' + (p.modelo === 'excedente' ? ' selected' : '') + '>% sobre o mínimo + % sobre o excedente (zonas)</option><option value="regras"' + (p.modelo !== 'excedente' ? ' selected' : '') + '>Regras por tipo e desconto</option></select></label>' +
      '<p class="muted" style="margin:0;font-size:12.5px;align-self:end">Pessoas com regras próprias (Diretoria → Usuários) usam as regras delas.</p></div>' +
    '<div id="cExc"' + (p.modelo === 'excedente' ? '' : ' hidden') + '>' +
      '<div class="com-how"><p><b>Comissão = ' + '<input type="text" inputmode="decimal" id="cPctMin" value="' + f2(num(ex.pctMinimo)) + '" style="width:64px;display:inline-block"> % sobre o valor mínimo</b> (m² mínimo efetivo × área; em kit, a soma dos mínimos) <b>+ a % da zona sobre o que passar do mínimo</b>. Abaixo do mínimo (subsídio), só a % fixa sobre o valor efetivo.</p></div>' +
      '<div id="cZonas">' + (ex.zonas || []).map(zonaLinha).join('') + '</div>' +
      '<div class="sub-sec"><b>Deslocamento em projetos pequenos</b><div class="grid" style="margin-top:8px"><label class="chk full"><input type="checkbox" id="cDslOn"' + (dsl.ativo ? ' checked' : '') + '> Descontar do m² efetivo o deslocamento não cobrado</label>' +
        '<label class="f">Projetos abaixo de (m²)<input type="text" inputmode="decimal" id="cDslM2" value="' + f2(num(dsl.ateM2)) + '"></label><label class="f">Custo do deslocamento (R$)<input type="text" inputmode="decimal" id="cDslR" value="' + f2(num(dsl.custo)) + '"></label></div></div>' +
      '<div class="sub-sec"><b>Bônus do trimestre</b> <span class="muted">(m² faturados no trimestre, sem projetos subsidiados, × zona média)</span><label class="chk" style="margin:8px 0"><input type="checkbox" id="cBonOn"' + (bo.ativo ? ' checked' : '') + '> Mostrar e calcular o bônus para este perfil</label>' +
        '<div class="tbl-wrap"><table class="t"><thead><tr><th>m² no trimestre</th><th>Zona ' + esc(zn.otima || 'Ótima') + ' (R$)</th><th>Zona ' + esc(zn.ok || 'Ok') + ' (R$)</th><th>Zona ' + esc(zn.ruim || 'Ruim') + ' (R$)</th><th></th></tr></thead><tbody id="cBon">' +
        (bo.faixas || []).map(bonusLinha).join('') + '</tbody></table></div><button class="btn add small" id="cBonAdd" type="button" style="margin-top:8px">+ Faixa de bônus</button></div>' +
    '</div>';
}
function lerExc() {
  var p = cfg.perfis[perfilSel]; if (!$('#cModelo')) return;
  p.modelo = $('#cModelo').value;
  var ex = p.excedente || JSON.parse(JSON.stringify(C.CONFIG_PADRAO.perfis.representante.excedente));
  ex.pctMinimo = num($('#cPctMin').value);
  ex.zonas = $$('#cZonas [data-zid]').map(function (r) { var g = function (k) { return $('[data-zf="' + k + '"]', r).value; }; return { id: r.dataset.zid, nome: g('nome').trim() || r.dataset.zid, de: r.dataset.zid === 'ruim' ? 0 : num(g('de')), pct: num(g('pct')) }; });
  p.excedente = ex;
  p.deslocamento = { ativo: $('#cDslOn').checked, ateM2: num($('#cDslM2').value), custo: num($('#cDslR').value) };
  p.bonus = { ativo: $('#cBonOn').checked, faixas: $$('#cBon tr[data-bi]').map(function (tr) { var o = {}; $$('[data-bf]', tr).forEach(function (i) { o[i.dataset.bf] = num(i.value); }); return o; }).filter(function (f) { return f.m2 > 0; }) };
}
function desenharCom() {
  var p = cfg.perfis[perfilSel], pctTab = C.pctComissao(cfg, NX.hoje()), proprios = S.users.filter(function (u) { return u.comissaoPropria && (u.perfil || (u.papel === 'representante' ? 'representante' : 'vendedor')) === perfilSel; });
  $('#tCom').innerHTML = desenharExc(p) + '<div id="cRegras"' + (p.modelo === 'excedente' ? ' hidden' : '') + '><div class="com-how"><p><b>Como funciona:</b> vale a <b>primeira regra da lista</b> que combina com o tipo do orçamento e com o desconto concedido (em % do valor total). ' +
      'Comissão em branco = usa a % padrão da tabela de vigência (hoje <b>' + f2(pctTab) + '%</b>).</p>' +
      '<p><b>Base líquida</b> = valor total − custos fixos − desconto − taxas da forma de pagamento. <b>Valor final</b> = o que o cliente paga (já com desconto, antes das taxas).</p></div>' +
    '<div id="rgBox">' + R.html(p.regras) + '</div></div>' +
    '<div class="grid" style="margin-top:14px"><label class="f">% que a pessoa vê<select id="cBaseEx"><option value="calculo">A mesma % do cálculo</option><option value="liquida">Convertida para a base líquida</option><option value="final">Convertida para o valor final</option></select></label>' +
      '<p class="muted" style="margin:0;font-size:12.5px;align-self:end">O valor em R$ é sempre o mesmo. Ex.: 4% do valor final pode aparecer para a pessoa como ~5% da base líquida. A Diretoria sempre vê a % do cálculo.</p></div>' +
    '<div class="com-sim"><b>Simular:</b> <select id="csTipo">' + C.TIPOS.map(function (t) { return '<option value="' + t + '">' + esc(curtoTipo(t, cfg)) + '</option>'; }).join('') + '</select>' +
      ' valor total <input type="text" inputmode="decimal" id="csTot" value="40.000,00" style="width:110px"> em <input type="text" inputmode="decimal" id="csArea" value="100" style="width:60px" title="Área (projeto por m²)"> m², desconto <input type="text" inputmode="decimal" id="csDesc" value="5" style="width:56px">% em <select id="csForma">' + C.FORMAS.map(function (f) { return '<option' + (f === 'PIX' ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select>' +
      '<div id="csRes" class="cs-res"></div></div>' +
    (proprios.length ? '<p class="muted" style="font-size:12.5px;margin:12px 0 0">Com regras próprias (Diretoria → Usuários): ' + proprios.map(function (u) { return '<b>' + esc(u.nome) + '</b>'; }).join(', ') + '.</p>' : '');
  $('#cBaseEx').value = p.baseExibida || 'calculo';
  R.ligar($('#rgBox'), simCom);
  simCom();
}
function lerCom() { var p = cfg.perfis[perfilSel]; if (!$('#rgBox')) return; p.regras = R.ler($('#rgBox')); p.baseExibida = $('#cBaseEx').value; lerExc(); }
/* simulação com um orçamento de exemplo: m² a R$ 395 (ou 1 item de kit), desconto em % e uma forma de pagamento */
function simCom() {
  var out = $('#csRes'); if (!out) return;
  lerCom(); lerPPrecos(); lerProdutos(); lerTabelas(); lerCustos();
  var tipo = $('#csTipo').value, tot = num($('#csTot').value), d = { tipo: tipo, emissao: NX.hoje(), descTipo: 'pct', descValor: String(num($('#csDesc').value)), simulacao: [{ forma: $('#csForma').value, pct: 100 }] };
  var area = Math.max(1, num($('#csArea').value) || 100);
  if (tipo === 'final') { var vt = num((cfg.produtos.protocolo || {}).valor); d.itens = [{ preset: 'protocolo', qtd: '1', valor: String(vt), contaArea: false }, { preset: 'nanolux', qtd: String(area), valor: String(Math.max(0, (tot - vt) / area)), contaArea: true }]; }
  else d.itens = [{ preset: 'outro', qtd: '1', valor: String(tot), contaArea: false }];
  if (tipo !== 'kit') d.categoria = (cfg.categorias[0] || {}).id;
  if (tipo === 'estoque') { var pe = cfg.produtos['nanolux-estoque'], ap = cfg.produtos['aplicacao-estoque']; if (pe && ap) { var lt = Math.max(1, Math.ceil(area / (num(pe.rendimento) || 40))); d.itens = [{ preset: 'nanolux-estoque', qtd: String(lt), valor: String(num(pe.valor)), contaArea: false }, { preset: 'aplicacao-estoque', qtd: String(area), valor: String(Math.max(0, (tot - lt * num(pe.valor)) / area)), contaArea: true }]; } }
  var c2 = C.mesclar(cfg), a = C.analise(d, c2, null, { perfil: perfilSel, papel: perfilSel === 'representante' ? 'representante' : 'vendedor' });
  if (a.exc) {
    var e = a.exc;
    out.innerHTML = (a.usaArea ? 'Área ' + f2(a.area) + ' m² · m² efetivo ' + brl(a.m2ef) + ' · mínimo ' + brl(a.ref) + '/m²' : 'Mínimo do pedido ' + brl(e.minimoValor)) + (a.deslocamento && a.deslocamento.falta ? ' · deslocamento não cobrado −' + brl(a.deslocamento.falta) : '') +
      '<br>' + (e.sub ? 'Abaixo do mínimo: ' + f2(e.pctMinimo) + '% sobre ' + brl(e.base) : f2(e.pctMinimo) + '% × ' + brl(e.minimoValor) + ' = ' + brl(e.parteMinimo) + ' + ' + f2(e.zona.pct) + '% × excedente ' + brl(e.excedente) + ' = ' + brl(e.parteExcedente) + ' · zona <b>' + esc(e.zona.nome) + '</b> (' + f2(e.acima) + '% acima)') +
      '<br><b>Comissão ' + brl(a.comissao) + '</b> = ' + f2(a.comissaoPct) + '% da base líquida · ' + f2(a.final ? a.comissao / a.final * 100 : 0) + '% do valor final';
    return;
  }
  out.innerHTML = 'Regra ' + (a.regra.indice >= 0 ? a.regra.indice + 1 : 'padrão') + ' · ' + R.texto(a.regra, c2) +
    '<br>Valor final ' + brl(a.final) + ' · taxas ' + brl(a.taxas) + (a.fixos ? ' · fixos ' + brl(a.fixos) : '') + ' · base líquida ' + brl(a.baseLiquida) +
    '<br><b>Comissão ' + brl(a.comissao) + '</b> = ' + f2(a.comissaoPct) + '% ' + NX.nomeBase(a.baseCalculo) +
    (a.baseExibida !== 'calculo' ? ' · a pessoa vê <b>' + f2(a.comissaoPctExibido) + '% ' + NX.nomeBase(a.baseExibida) + '</b>' : '');
}

/* ---------- taxas por vigência ---------- */
function desenharTabelas() {
  var hoje = NX.hoje(), ord = tabelas.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) { return b.t.desde.localeCompare(a.t.desde); });
  var asc = ord.slice().reverse(), vigente = null;
  asc.forEach(function (x) { if (x.t.desde <= hoje) vigente = x; });
  if (!vigente && asc.length) vigente = asc[0];
  $('#dTabs').innerHTML = ord.map(function (x) {
    var pos = asc.indexOf(x), prox = asc[pos + 1], ate = prox ? NX.somaDias(prox.t.desde, -1) : '';
    var st = x === vigente ? '<span class="tag ok">Em vigor</span>' : x.t.desde > hoje ? '<span class="tag valido">Futura</span>' : '<span class="tag invalido">Encerrada</span>';
    var periodo = (x.t.desde <= '2000-01-01' ? 'Desde o início' : 'De ' + NX.dataBR(x.t.desde)) + (ate ? ' até ' + NX.dataBR(ate) : ' em diante') + ' · comissão padrão ' + f2(num(x.t.comissaoPct)) + '%';
    var aberto = x === vigente || x.t.desde > hoje || x.t.nova;
    return '<details class="taxtab"' + (aberto ? ' open' : '') + ' data-ti="' + x.i + '"><summary><span class="tt-per">' + periodo + '</span>' + st + '</summary>' +
      '<div class="tt-head"><label class="f">Vale a partir de<input type="date" data-tdesde="' + x.i + '" value="' + (x.t.desde <= '2000-01-01' ? '' : esc(x.t.desde)) + '"></label>' +
      '<label class="f">% padrão de comissão<input type="text" inputmode="decimal" data-tpct="' + x.i + '" value="' + f2(num(x.t.comissaoPct)) + '"></label>' +
      '<button class="btn tiny danger" type="button" data-tdel="' + x.i + '">Remover tabela</button></div>' +
      '<div class="taxgrid">' + C.FORMAS.map(function (f) { return '<label class="f">' + esc(f) + '<input type="text" inputmode="decimal" data-tx="' + esc(f) + '" value="' + f2(num(x.t.taxas[f])) + '"></label>'; }).join('') + '</div></details>';
  }).join('');
}
function lerTabelas() {
  $$('#dTabs [data-ti]').forEach(function (el) {
    var t = tabelas[+el.dataset.ti], d = $('[data-tdesde]', el).value;
    t.desde = d || (t.desde <= '2000-01-01' ? '2000-01-01' : '');
    $$('[data-tx]', el).forEach(function (i) { t.taxas[i.dataset.tx] = num(i.value); });
    t.comissaoPct = num($('[data-tpct]', el).value);
  });
  cfg.tabelasTaxas = tabelas.filter(function (t) { return t.desde; }).map(function (t) { return { desde: t.desde, taxas: t.taxas, comissaoPct: t.comissaoPct }; });
}
function lerCustos() {
  if (!$('#dFixo')) return;
  cfg.modoParcelado = $('#dModo').value; cfg.custoFixo = num($('#dFixo').value);
  cfg.validadePadrao = Math.max(1, Math.round(num($('#dVal').value) || 10)); cfg.descontarForaArea = $('#dFora').checked;
}

/* ---------- eventos e salvar ---------- */
function ligar() {
  $('#tFiltro').addEventListener('click', function (e) { var b = e.target.closest('[data-ft]'); if (!b) return; lerProdutos(); filtroTipo = b.dataset.ft; desenharProdutos(); });
  $('#tProdAdd').onclick = function () {
    lerProdutos();
    var k = 'p-' + Math.random().toString(36).slice(2, 7), tipo = filtroTipo === 'todos' ? 'final' : filtroTipo;
    cfg.produtos[k] = { rotulo: 'Novo produto', nome: 'Novo produto', desc: '', unidade: tipo === 'final' ? 'm²' : 'un', valor: 0, ref: 0, minimo: 0, contaArea: false, tipos: [tipo] };
    desenharProdutos(); var tr = $('#tProd tr[data-pk="' + k + '"] [data-pf="nome"]'); if (tr) { tr.focus(); tr.select(); }
  };
  $('#tProd').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pdel]'); if (!b) return; lerProdutos();
    if (Object.keys(cfg.produtos).length <= 1) return NX.toast('Mantenha pelo menos um produto.', true);
    if (confirm('Remover este produto da tabela? Orçamentos já salvos não mudam.')) { delete cfg.produtos[b.dataset.pdel]; desenharProdutos(); }
  });
  $('#tAbas').addEventListener('click', function (e) {
    var b = e.target.closest('[data-aba-b]'); if (!b) return;
    lerPPrecos(); lerM2(); lerCom(); lerProdutos(); lerTipos();
    abaSel = b.dataset.abaB; try { localStorage.setItem('nx-tab-aba', abaSel); } catch (er) {}
    if (abaSel !== 'geral' && abaSel !== perfilSel) { perfilSel = abaSel; desenharPerfis(); }
    else if (abaSel !== 'geral') { desenharPPrecos(); inicioPerfil(); }
    else desenharProdutos();
    mostrarAba();
  });
  $('#tPPrecos').addEventListener('input', function () { inicioPerfil(); });
  $('#tPPrecos').addEventListener('change', function () { simCom(); previa(); testeM2(); });
  var pv = $('details[data-fold="previa"]'); if (pv) pv.addEventListener('toggle', function () { if (pv.open) previa(); });
  var m2 = $('#tM2');
  m2.addEventListener('change', function (e) {
    if (e.target.id === 'mUsar') { lerM2(); var p = cfg.perfis[perfilSel]; if (p.usarFaixas && !(p.faixas || []).length) p.faixas = JSON.parse(JSON.stringify(C.CONFIG_PADRAO.perfis.representante.faixas)); desenharM2(); }
    else testeM2();
  });
  m2.addEventListener('input', function (e) { if (e.target.id === 'mtArea' || e.target.dataset.fc != null || e.target.dataset.fb != null || e.target.dataset.fa) testeM2(); });
  m2.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'fxAdd') { lerM2(); var p = cfg.perfis[perfilSel], ult = (p.faixas || []).filter(function (f) { return !vazio(f.ate); }).map(function (f) { return num(f.ate); }).sort(function (a, c) { return a - c; }).pop() || 0; p.faixas.push({ ate: ult + 50, valores: {} }); desenharM2(); }
    else if (b.dataset.fdel != null) { lerM2(); var fs = $$('#tM2 tr[data-fx]'); cfg.perfis[perfilSel].faixas.splice(fs.indexOf(b.closest('tr')), 1); desenharM2(); }
    else if (b.id === 'catAdd') { lerM2(); var nome = 'Nova categoria', id = slug(nome) + '-' + Math.random().toString(36).slice(2, 5); cfg.categorias.push({ id: id, nome: nome }); desenharM2(); var ins = $$('#mCats [data-cn]'); var l = ins[ins.length - 1]; if (l) { l.focus(); l.select(); } }
    else if (b.dataset.cdel != null) { lerM2(); var c = cfg.categorias[+b.dataset.cdel]; if (confirm('Remover a categoria “' + c.nome + '”? Os valores dela nas faixas de todos os perfis somem.')) { cfg.categorias.splice(+b.dataset.cdel, 1); desenharM2(); } }
  });
  var com = $('#tCom');
  com.addEventListener('change', function (e) {
    if (e.target.id === 'cModelo') { $('#cExc').hidden = e.target.value !== 'excedente'; $('#cRegras').hidden = e.target.value === 'excedente'; }
    simCom(); previa();
  });
  com.addEventListener('input', function (e) { if (/^cs|^cPctMin|^cDsl/.test(e.target.id) || e.target.dataset.zf) simCom(); });
  com.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'cBonAdd') { lerExc(); var bo = cfg.perfis[perfilSel].bonus, ult = (bo.faixas || []).map(function (f) { return num(f.m2); }).sort(function (a, c) { return a - c; }).pop() || 0; bo.faixas.push({ m2: ult + 300, otima: 0, ok: 0, ruim: 0 }); $('#cBon').innerHTML = bo.faixas.map(bonusLinha).join(''); }
    else if (b.dataset.bdel != null) { lerExc(); cfg.perfis[perfilSel].bonus.faixas.splice(+b.dataset.bdel, 1); $('#cBon').innerHTML = cfg.perfis[perfilSel].bonus.faixas.map(bonusLinha).join(''); }
  });
  $('#dTabAdd').onclick = function () {
    lerTabelas();
    var ult = tabelas.slice().sort(function (a, b) { return a.desde.localeCompare(b.desde); }).pop(), d = NX.somaDias(NX.hoje(), 1);
    while (tabelas.some(function (t) { return t.desde === d; })) d = NX.somaDias(d, 1);
    tabelas.push({ desde: d, taxas: JSON.parse(JSON.stringify(ult.taxas)), comissaoPct: ult.comissaoPct, nova: true });
    desenharTabelas(); NX.toast('Nova tabela criada a partir de amanhã, com a comissão e as taxas atuais. Ajuste a data e os valores.');
  };
  $('#dTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tdel]'); if (!b) return; lerTabelas();
    if (tabelas.length < 2) return NX.toast('Mantenha pelo menos uma tabela de taxas.', true);
    if (confirm('Remover esta tabela de taxas? Orçamentos e faturamentos já salvos não mudam; novos cálculos dessas datas passam a usar a tabela anterior.')) { tabelas.splice(+b.dataset.tdel, 1); desenharTabelas(); }
  });
  $('#dTabs').addEventListener('change', function (e) { if (e.target.dataset.tdesde != null) { lerTabelas(); desenharTabelas(); } });
  $('#tSalvar').onclick = salvar;
}
function salvar() {
  lerTipos(); lerProdutos(); lerPPrecos(); lerM2(); lerCom(); lerTabelas(); lerCustos();
  if (tabelas.some(function (t) { return !t.desde; })) return NX.toast('Preencha a data de início de todas as tabelas de taxas.', true);
  var datas = tabelas.map(function (t) { return t.desde; }); if (datas.some(function (d, i) { return datas.indexOf(d) !== i; })) return NX.toast('Duas tabelas de taxas com a mesma data de início.', true);
  for (var k in cfg.perfis) {
    var fs = (cfg.perfis[k].faixas || []).filter(function (f) { return vazio(f.ate); });
    if (fs.length > 1) return NX.toast('No perfil ' + cfg.perfis[k].nome + ', só a última faixa pode ficar sem o “até”.', true);
  }
  cfg.tabelasExemplo = false;
  var b = $('#tSalvar'); b.disabled = true; $('#tMsg').textContent = 'Salvando…';
  NX.api('salvarConfig', { config: cfg }).then(function (r) {
    S.cfg = C.mesclar(r.config); b.disabled = false; NX.toast('Tabelas salvas');
    NX.paginas.tabelas($('#view'));
  }).catch(function (e) { b.disabled = false; $('#tMsg').textContent = e.message; NX.toast(e.message, true); });
}

/* ================= leitura (vendedor, representante) ================= */
function leitura(view) {
  var u = S.user, p = NX.perfil(u), tipos = NX.tiposPermitidos(u), ts = tiposCfg(), ps = C.produtosDoPerfil(S.cfg, p), tab = C.tabelaEm(S.cfg, NX.hoje());
  var regras = C.regrasDe(S.cfg, u), mostraRegras = (p.baseExibida || 'calculo') === 'calculo' || u.comissaoPropria;
  var prods = Object.keys(ps).filter(function (k) { return k !== 'outro' && C.tiposDoProduto(ps[k], k).some(function (t) { return tipos.indexOf(t) >= 0; }); });
  var fx = (p.faixas || []).slice().sort(function (a, b) { return (vazio(a.ate) ? Infinity : num(a.ate)) - (vazio(b.ate) ? Infinity : num(b.ate)); }), de = 0;
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Tabelas e comissões</h1><div class="sub">Os valores que valem para você (' + esc(p.nome) + '). Em caso de dúvida, fale com a Diretoria.</div></div><div class="actions"><a class="btn ghost" href="#/guia">Como montar um orçamento</a></div></div>' +
    '<div class="tb-stack">' +
    dobra('tipos', 'Tipos de orçamento que você pode fazer', '', '<div class="tipo-cards">' + tipos.map(function (k) { return '<div class="tipo-card on" style="cursor:default"><b>' + esc(ts[k].nome) + '</b><span>' + esc(ts[k].desc) + '</span></div>'; }).join('') + '</div>', true) +
    dobra('precos', 'Tabela de preços', '', '<div class="tbl-wrap"><table class="t"><thead><tr><th>Produto / serviço</th><th>Tipo</th><th>Unid.</th><th class="right">Preço padrão<br><small>(m² base)</small></th><th class="right">Mínimo efetivo<br><small>autorizado</small></th></tr></thead><tbody>' +
      prods.map(function (k) {
        var q = ps[k], mn = q.contaArea ? (p.usarFaixas && fx.length ? 'pela faixa de m² (abaixo)' : (num(q.ref) ? brl(num(q.ref)) + '/m²' : '—')) : (num(q.minimo) ? brl(num(q.minimo)) + '/' + esc(q.unidade || 'un') : '—'), tx = C.textoPreco(p, k);
        return '<tr><td><b>' + esc(q.nome || q.rotulo) + '</b>' + (q.desc ? '<div class="muted" style="font-size:12px">' + esc(q.desc) + '</div>' : '') + '</td><td>' + C.tiposDoProduto(q, k).filter(function (t) { return tipos.indexOf(t) >= 0; }).map(function (t) { return esc(curtoTipo(t)); }).join(', ') + '</td><td>' + esc(q.unidade || '') + '</td>' +
          (tx ? '<td class="right" colspan="2"><i>' + esc(tx) + '</i></td>' : '<td class="right nowrap">' + brl(num(q.valor)) + '</td><td class="right">' + mn + '</td>') + '</tr>';
      }).join('') + '</tbody></table></div>', true) +
    (tipos.indexOf('final') >= 0 || tipos.indexOf('estoque') >= 0 ? dobra('m2', 'm² mínimo sem autorização', 'projeto por m²' + (tipos.indexOf('estoque') >= 0 && num(ts.estoque.reducaoMinimo) ? ' · no estoque aprovisionado, ' + f2(num(ts.estoque.reducaoMinimo)) + '% menor' : ''),
      p.usarFaixas && fx.length ? '<p class="muted tb-p">Para cada faixa de área total e categoria do projeto: o <b>m² base</b> para ofertar e, ao lado, o <b>m² mínimo efetivo autorizado</b>. Abaixo do mínimo, o orçamento precisa de autorização da Diretoria.</p>' +
        '<div class="tbl-wrap"><table class="t m2-tbl"><thead><tr><th rowspan="2">Área total</th>' + S.cfg.categorias.map(function (c) { return '<th colspan="2" class="cat-h">' + esc(c.nome) + '</th>'; }).join('') + '</tr>' +
        '<tr>' + S.cfg.categorias.map(function () { return '<th class="sub-h right">m² base</th><th class="sub-h min right">mínimo efetivo</th>'; }).join('') + '</tr></thead><tbody>' +
        fx.map(function (f) {
          var txt = NX.faixaTxt({ de: de, ate: vazio(f.ate) ? '' : num(f.ate) }); de = vazio(f.ate) ? de : num(f.ate);
          return '<tr><td>' + txt + '</td>' + S.cfg.categorias.map(function (c) { var v = num((f.valores || {})[c.id]), b = num((f.base || {})[c.id]) || num((ps.nanolux || {}).valor); return '<td class="right nowrap">' + (b ? brl(b) : '—') + '</td><td class="right nowrap min"><b>' + (v ? brl(v) : '—') + '</b></td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>'
      : '<div class="m2-par"><div><span>m² base</span><b>' + brl(num((ps.nanolux || {}).valor)) + '</b></div><div class="min"><span>m² mínimo efetivo autorizado</span><b>' + brl(num((ps.nanolux || {}).ref)) + '</b></div></div>' +
        '<p class="muted" style="margin:10px 0 0;font-size:12.5px">Aplicação Nanolux. Abaixo do mínimo efetivo, o orçamento precisa de autorização da Diretoria.</p>', true) : '') +
    (p.modelo === 'excedente' && !u.comissaoPropria ? '' : dobra('comissao', 'Sua comissão', '', mostraRegras ?
      '<p class="muted tb-p">Vale a primeira regra que combina com o tipo do orçamento e com o desconto concedido. A comissão de cada orçamento aparece na calculadora da proposta.</p><ol class="regras-lista">' + regras.map(function (r) { return '<li>' + R.texto(r) + '</li>'; }).join('') + '</ol>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Base líquida = valor total − custos fixos (VT01) − desconto − taxas da forma de pagamento. Valor final = o que o cliente paga.</p>'
      : '<p style="margin:0">A % e o valor da sua comissão aparecem em cada orçamento, na calculadora da proposta, e no faturamento. Quanto maior o desconto, menor pode ser a comissão.</p>', true)) +
    NX.explicacoes(u.comissaoPropria ? Object.assign({}, p, { modelo: 'regras' }) : p, S.cfg, tipos).map(function (b, i) { return dobra('exp-' + b.id, esc(b.titulo), esc(b.sub || ''), b.html, i < 2); }).join('') +
    dobra('taxas', 'Taxas das formas de pagamento', 'vigentes hoje', '<div class="taxgrid ro">' + C.FORMAS.map(function (f) { return '<div class="f"><span>' + esc(f) + '</span><b>' + f2(num(tab.taxas[f])) + '%</b></div>'; }).join('') + '</div>', false) +
    '</div></div>';
  NX.dobras(view, 'tabelas-ro');
}

/* ================= guia ================= */
NX.paginas.guia = function (view) {
  if (!NX.pode('guia')) return NX.ir('inicio');
  var u = S.user, p = NX.perfil(u), tipos = NX.tiposPermitidos(u), ts = tiposCfg(), faixas = p.usarFaixas && (p.faixas || []).length;
  var passo = function (n, t, corpo) { return '<div class="gstep"><div class="gn">' + n + '</div><div><h3>' + t + '</h3>' + corpo + '</div></div>'; };
  view.innerHTML = '<div class="page guia"><div class="page-head"><div><h1>Como montar seu orçamento</h1><div class="sub">Passo a passo da proposta comercial Nanolux.</div></div>' +
      '<div class="actions">' + (NX.pode('tabelas') ? '<a class="btn ghost" href="#/tabelas">Ver tabelas</a>' : '') + (NX.pode('proposta') ? '<a class="btn primary" href="#/proposta">Ir para a proposta</a>' : '') + '</div></div>' +
    '<div class="card"><h2>1º — Escolha o tipo de orçamento</h2><div class="tipo-cards">' + tipos.map(function (k) { return '<div class="tipo-card" style="cursor:default"><b>' + esc(ts[k].nome) + '</b><span>' + esc(ts[k].desc) + '</span></div>'; }).join('') + '</div>' +
      '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Cada tipo tem os seus produtos, os seus textos no PDF e as suas regras de comissão. Trocar o tipo troca os itens e os textos padrão.</p></div>' +
    '<div class="card gsteps">' +
      passo(2, 'Dados do cliente', '<p>Nome, telefone, projeto e local. Ao digitar um cliente que já existe, o sistema pergunta se é um projeto novo ou uma nova versão. Em projeto para cliente final, escolha também a <b>categoria do projeto</b>' + (faixas ? ' — ela define o seu m² mínimo junto com a área' : '') + '.</p>') +
      passo(3, 'Itens', '<p><b>Cliente final:</b> Protocolo técnico (VT01) + Aplicação Nanolux com a área em m² (quantidade)' + (num(((p.deslocamento || {}).ateM2)) && (p.deslocamento || {}).ativo ? '; abaixo de ' + f2(num(p.deslocamento.ateM2)) + ' m², decida se cobra o deslocamento' : '') + '. <b>Estoque aprovisionado:</b> aplicação por m² + produto Nanolux (use “calcular pela área” para os litros). <b>Kit:</b> só para aplicador certificado, com o kit inicial na primeira compra. Use “+ Outro item” para algo fora da tabela.</p>') +
      passo(4, 'Confira o mínimo', '<p>Na calculadora, ' + (faixas ? 'o <b>m² efetivo</b> precisa ficar acima do mínimo da sua tabela de faixas (área total × categoria)' : 'o <b>m² efetivo</b> precisa ficar acima da referência') + '. Em kit e estoque, o que a SOMMAR recebe precisa ficar acima da soma dos preços mínimos. Abaixo disso, aparece o aviso de autorização da Diretoria. As barras mostram o mínimo do m² e o desconto máximo sem autorização.</p>') +
      passo(5, 'Forma de pagamento e comissão', '<p>Use as <b>condições prontas</b> (à vista 60/40, PIX, cartão no ato da marcação' + (tipos.indexOf('estoque') >= 0 ? ', produto antecipado + aplicação 60/40' : '') + ') ou simule as formas de pagamento: as taxas saem do m² efetivo e da base da comissão. ' +
        (p.modelo === 'excedente' ? 'A calculadora mostra a sua comissão (' + f2(num((p.excedente || {}).pctMinimo)) + '% sobre o mínimo + a % da zona sobre o excedente) e em que <b>zona</b> o m² está: Ruim, Ok ou Ótima. Venda o Nanolux posicionado.' : 'A calculadora mostra a regra de comissão aplicada — em geral, quanto maior o desconto, menor a comissão.') + '</p>') +
      passo(6, 'Desconto, prazo e validade', '<p>O desconto é opcional (em R$ ou %). O <b>prazo</b> do PDF é o prazo de conclusão do projeto (ou de entrega, no kit); a <b>validade</b> é quantos dias a proposta vale depois da emissão.</p>') +
      passo(7, 'Salvar e baixar o PDF', '<p><b>Salvar</b> guarda como rascunho. <b>Baixar PDF</b> também salva e marca “PDF baixado”. Para mudar uma proposta já enviada, use <b>Nova versão</b> (ou mude a versão/número) — a anterior continua no histórico. <b>Duplicar</b> cria outro orçamento a partir deste.</p>') +
      passo(8, 'Faturar', '<p>Quando o cliente fechar, no Histórico clique em <b>Faturar</b> e informe as formas de pagamento reais, com as datas. A comissão é paga no mês seguinte a cada recebimento.</p>') +
    '</div>' + NX.explicacoes(p, S.cfg, tipos).filter(function (b) { return b.id === 'estoque' || b.id === 'aplicador'; }).map(function (b) { return '<div class="card"><h2>' + esc(b.titulo) + '</h2>' + b.html + '</div>'; }).join('') + '</div>';
};
})();
