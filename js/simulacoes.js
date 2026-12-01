/* Sistema Nanolux · SOMMAR — Simulações de taxa: quanto cada forma de pagamento custa,
   comparação de duas propostas, PDF para o gestor e aprovação pela Diretoria */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, num = NX.num, f2 = NX.f2, brl = NX.brl;
var r2 = C.r2;

/* ---------- estado da tela (guardado neste navegador) ---------- */
function padrao() {
  return { origem: 'livre', valor: '10.000,00', cliente: '', orcId: '', busca: '', modo: 'absorve', gestorId: '', obs: '',
    sims: [{ div: 'pct', partes: [{ v: 30, f: 'PIX' }, { v: 70, f: 'Cartão 10x' }] }, { div: 'pct', partes: [{ v: 100, f: 'Cartão 12x' }] }] };
}
var K = null;
function chave() { return 'nx-simtaxa-' + (S.user ? S.user.id : 'x') + (S.demo ? '-demo' : ''); }
function carregar() {
  try { var r = JSON.parse(localStorage.getItem(chave()) || 'null'); if (r && r.sims && r.sims.length === 2) { K = Object.assign(padrao(), r); return; } } catch (e) {}
  K = padrao();
}
function guardar() { try { localStorage.setItem(chave(), JSON.stringify(K)); } catch (e) {} }

/* ---------- dados ---------- */
function hoje() { return NX.hoje(); }
function tabela() { return C.tabelaEm(S.cfg, hoje()); }
function formas() { return C.FORMAS.slice().sort(function (a, b) { return (C.eCartao(a) ? 1 : 0) - (C.eCartao(b) ? 1 : 0); }).map(function (f) { return { f: f, t: C.taxa(S.cfg, f, hoje()) * 100, n: C.eCartao(f) ? C.parcelas(f) : 1 }; }); }
function orcSel() { return K.origem === 'orc' && K.orcId ? S.orcs.filter(function (o) { return o.id === K.orcId && !o.excluido; })[0] || null : null; }
function base() { if (K.origem === 'orc') { var o = orcSel(); return o ? r2(num(o.valorFinal)) : 0; } return Math.max(0, r2(num(K.valor))); }
function comodosDe(o) {
  return ((o && o.dados && o.dados.itens) || []).map(function (it) {
    return { nome: it.area || it.nome || '', item: it.nome || '', qtd: num(it.qtd), unidade: it.unidade || '', sub: r2(num(it.qtd) * num(it.valor)), contaArea: !!it.contaArea };
  });
}
function nomeForma(f) { return f === 'PIX' ? 'Pix' : f; }
function rotuloParte(p) { return p.n > 1 ? p.n + '× ' + brl(p.parcela) : brl(p.cliente) + ' ' + (p.forma === 'PIX' ? 'no Pix' : /^Cart/.test(p.forma) ? 'em 1x' : 'em ' + p.forma.toLowerCase()); }

/* registro no mesmo formato que o servidor guarda; serve para o PDF da tela e para enviar */
function montarRegistro(eds) {
  var o = orcSel(), v = base();
  var sims = eds.map(function (ed, i) { var r = ed.resultado(); return { letra: i ? 'B' : 'A', completo: r.completo, partes: r.sim.partes, valor: r.sim.valor, cliente: r.sim.cliente, perda: r.sim.perda, recebe: r.sim.recebe }; });
  return {
    criadoEm: new Date().toISOString(), vendedor: S.user.nome, status: 'rascunho', valor: v, modo: K.modo, obs: K.obs, sims: sims,
    orcamentoId: o ? o.id : '', numero: o ? o.numero : '', versao: o ? NX.versao(o) : '', cliente: o ? o.cliente : K.cliente, telefone: o ? o.telefone : '',
    projeto: o ? o.projeto : '', local: o ? o.local : '', area: o ? o.area : 0, totalOrcamento: o ? o.total : 0, descontoOrcamento: o ? o.desconto : 0,
    valorOrcamento: o ? o.valorFinal : 0, comodos: comodosDe(o), tabelaDesde: tabela().desde
  };
}

/* ---------- editor de partes (uma proposta dividida em partes) ---------- */
var PRESETS = [['Tudo no Pix', [[100, 'PIX']]], ['30% Pix + 10x', [[30, 'PIX'], [70, 'Cartão 10x']]], ['50% Pix + 6x', [[50, 'PIX'], [50, 'Cartão 6x']]], ['Tudo em 12x', [[100, 'Cartão 12x']]]];
function editorPartes(box, est, opts) {
  /* est = { div: 'pct'|'rs', partes: [{v, f}] }; opts = { base(), aoMudar(), id, titulo, modo() } */
  var id = opts.id;
  function valorParte(p, V) { return est.div === 'pct' ? r2(V * num(p.v) / 100) : r2(num(p.v)); }
  function resultado() {
    var V = opts.base(), partes = est.partes.map(function (p) { return { forma: p.f, valor: valorParte(p, V) }; });
    var sim = C.simularPartes(S.cfg, partes, opts.modo(), hoje()), soma = r2(partes.reduce(function (s, p) { return s + p.valor; }, 0));
    return { V: V, partes: partes, sim: sim, soma: soma, falta: r2(V - soma), completo: V > 0 && Math.abs(V - soma) < 0.02 };
  }
  function opcoes(sel) { return formas().map(function (x) { return '<option value="' + esc(x.f) + '"' + (x.f === sel ? ' selected' : '') + '>' + esc(nomeForma(x.f)) + ' (' + f2(x.t) + '%)</option>'; }).join(''); }
  function montar() {
    box.innerHTML = (opts.titulo ? '<div class="sx-ed-h">' + opts.titulo + '</div>' : '') +
      '<div class="sx-ed-bar"><span class="seg" role="group" aria-label="Dividir por"><button type="button" data-div="pct" class="' + (est.div === 'pct' ? 'on' : '') + '">%</button><button type="button" data-div="rs" class="' + (est.div === 'rs' ? 'on' : '') + '">R$</button></span>' +
      '<button class="btn add small" type="button" data-acao="add">+ Parte</button><button class="linkbtn" type="button" data-acao="igual">Dividir igualmente</button></div>' +
      '<div class="presets sx-presets">' + PRESETS.map(function (p, i) { return '<button type="button" data-preset="' + i + '">' + p[0] + '</button>'; }).join('') + '</div>' +
      '<div class="sx-partes">' + est.partes.map(function (p, i) {
        return '<div class="sx-parte" data-i="' + i + '"><span class="sx-n">' + (i + 1) + '</span>' +
          '<label class="sx-val">' + (est.div === 'rs' ? '<span>R$</span>' : '') + '<input type="text" inputmode="decimal" id="' + id + '-v' + i + '" aria-label="Parte ' + (i + 1) + (est.div === 'pct' ? ' em %' : ' em R$') + '" value="' + f2(num(p.v)) + '">' + (est.div === 'pct' ? '<span>%</span>' : '') + '</label>' +
          '<select id="' + id + '-f' + i + '" aria-label="Forma de pagamento da parte ' + (i + 1) + '">' + opcoes(p.f) + '</select>' +
          '<button type="button" class="sx-rm" data-rm="' + i + '" aria-label="Remover parte ' + (i + 1) + '"' + (est.partes.length < 2 ? ' hidden' : '') + '>×</button>' +
          '<div class="sx-res" id="' + id + '-r' + i + '"></div></div>';
      }).join('') + '</div><div class="sx-falta" id="' + id + '-falta"></div><div class="sx-tot" id="' + id + '-tot"></div>';
    est.partes.forEach(function (p, i) {
      var inp = $('#' + id + '-v' + i, box), sel = $('#' + id + '-f' + i, box);
      inp.addEventListener('input', function () { p.v = Math.max(0, num(inp.value)); atualizar(); opts.aoMudar(); });
      inp.addEventListener('blur', function () { inp.value = f2(num(p.v)); });
      inp.addEventListener('focus', function () { inp.select(); });
      sel.addEventListener('change', function () { p.f = sel.value; atualizar(); opts.aoMudar(); });
    });
    atualizar();
  }
  function trocarDiv(novo) {
    if (novo === est.div) return;
    var V = opts.base();
    est.partes.forEach(function (p) { p.v = novo === 'rs' ? r2(V * num(p.v) / 100) : (V ? r2(num(p.v) / V * 100) : 0); });
    est.div = novo; montar(); opts.aoMudar();
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !box.contains(b)) return;
    var V = opts.base();
    if (b.dataset.div) return trocarDiv(b.dataset.div);
    if (b.dataset.rm != null) { est.partes.splice(+b.dataset.rm, 1); }
    else if (b.dataset.preset != null) { est.partes = PRESETS[+b.dataset.preset][1].map(function (x) { return { v: est.div === 'pct' ? x[0] : r2(V * x[0] / 100), f: x[1] }; }); }
    else if (b.dataset.acao === 'add') { var r = resultado(); est.partes.push({ v: est.div === 'pct' ? (V ? r2(Math.max(0, r.falta) / V * 100) : 0) : Math.max(0, r.falta), f: 'Cartão 1x' }); }
    else if (b.dataset.acao === 'igual') { var n = est.partes.length, tot = est.div === 'pct' ? 100 : V; est.partes.forEach(function (p, i) { p.v = i < n - 1 ? r2(tot / n) : r2(tot - r2(tot / n) * (n - 1)); }); }
    else if (b.dataset.acao === 'ajustar') { var rr = resultado(), last = est.partes[est.partes.length - 1]; last.v = Math.max(0, r2(num(last.v) + (est.div === 'pct' ? (V ? rr.falta / V * 100 : 0) : rr.falta))); }
    else return;
    montar(); opts.aoMudar();
    if (b.dataset.acao === 'add') { var inp = $('#' + id + '-v' + (est.partes.length - 1), box); if (inp) inp.focus(); }
  });
  function atualizar() {
    var r = resultado(), repassa = opts.modo() === 'repassa';
    est.partes.forEach(function (p, i) {
      var el = $('#' + id + '-r' + i, box); if (!el) return;
      var c = C.custoForma(S.cfg, p.f, valorParte(p, r.V), opts.modo(), hoje());
      el.innerHTML = '<span><small>' + (est.div === 'pct' ? 'Valor da parte' : '% do total') + '</small>' + (est.div === 'pct' ? brl(c.valor) : (r.V ? f2(c.valor / r.V * 100) + '%' : '—')) + '</span>' +
        '<span><small>' + (c.n > 1 ? 'Parcela' : 'Cliente paga') + '</small>' + (c.n > 1 ? c.n + '× ' + brl(c.parcela) : brl(c.cliente)) + '</span>' +
        '<span class="l"><small>' + (repassa ? 'Acréscimo' : 'Você perde') + '</small>' + brl(c.perda) + '</span>';
    });
    var fl = $('#' + id + '-falta', box);
    if (r.completo) { fl.className = 'sx-falta ok'; fl.textContent = '✓ Valor todo distribuído.'; }
    else if (!r.V) { fl.className = 'sx-falta pend'; fl.textContent = 'Informe o valor a simular.'; }
    else {
      fl.className = 'sx-falta ' + (r.falta > 0 ? 'pend' : 'exc');
      fl.innerHTML = (r.falta > 0 ? 'Falta distribuir ' : 'Passou do valor em ') + brl(Math.abs(r.falta)) + ' (' + f2(Math.abs(r.falta) / r.V * 100) + '%). <button class="linkbtn" type="button" data-acao="ajustar">Ajustar na última parte</button>';
    }
    var pix = r2(r.sim.perda - C.custoForma(S.cfg, 'PIX', r.soma, opts.modo(), hoje()).perda);
    $('#' + id + '-tot', box).innerHTML =
      '<div><small>Cliente paga no total</small><b>' + brl(r.sim.cliente) + '</b><em>' + esc(r.sim.partes.map(rotuloParte).join(' + ')) + '</em></div>' +
      '<div><small>SOMMAR recebe</small><b>' + brl(r.sim.recebe) + '</b><em>' + (r.V ? f2(r.sim.recebe / (repassa ? (r.sim.cliente || 1) : r.V) * 100) + '% ' + (repassa ? 'do que o cliente paga' : 'do valor') : '') + '</em></div>' +
      '<div class="perda"><small>' + (repassa ? 'Acréscimo para o cliente' : 'Quanto você perde') + '</small><b>' + (r.sim.perda > 0 && !repassa ? '− ' : '') + brl(r.sim.perda) + '</b><em>' + (r.V ? f2(r.sim.perda / r.V * 100) + '% do valor' : '') + '</em></div>' +
      '<div><small>A mais que tudo no Pix</small><b>' + brl(pix) + '</b><em>de taxa</em></div>';
    return r;
  }
  montar();
  return { resultado: resultado, atualizar: atualizar, montar: montar, estado: function () { return est; } };
}

/* ---------- página ---------- */
var eds = [];
NX.paginas.simulacoes = function (view) {
  carregar();
  var gest = S.gestores || [];
  if (!K.gestorId || !gest.some(function (g) { return g.id === K.gestorId; })) K.gestorId = gest.length === 1 ? gest[0].id : '';
  var tab = tabela();
  view.innerHTML = '<div class="page sx-page">' +
    '<div class="page-head"><div><h1>Simulações de taxa</h1><div class="sub">Veja quanto cada forma de pagamento custa, compare duas propostas e mande para o gestor validar.</div></div>' +
      '<div class="actions"><button class="btn ghost" id="sxLimpar" type="button">Nova simulação</button></div></div>' +
    '<div id="sxAvisos"></div>' +
    '<div class="card sx-origem no-print"><div class="sx-origem-g">' +
      '<div class="f"><span>De onde vem o valor</span><span class="seg" role="group" aria-label="Origem do valor"><button type="button" data-origem="livre">Digitar valor</button><button type="button" data-origem="orc">Orçamento do cliente</button></span></div>' +
      '<div id="sxLivre" class="sx-livre"><label class="f">Valor a simular<div class="sx-valor"><span>R$</span><input type="text" inputmode="decimal" id="sxValor" value="' + esc(K.valor) + '"></div></label>' +
        '<label class="f">Cliente <span class="hint">(opcional, vai no cabeçalho)</span><input type="text" id="sxCliente" value="' + esc(K.cliente) + '" placeholder="Nome do cliente"></label></div>' +
      '<div id="sxOrc" class="sx-orcsel"><label class="f">Buscar orçamento<input type="search" id="sxBusca" placeholder="Cliente, telefone, cidade ou nº" value="' + esc(K.busca) + '"></label>' +
        '<label class="f">Orçamento<select id="sxOrcSel"></select></label></div>' +
      '<div class="f"><span>Quem paga a taxa?</span><span class="seg" role="group" aria-label="Quem paga a taxa"><button type="button" data-modo="absorve">SOMMAR absorve</button><button type="button" data-modo="repassa">Repassar ao cliente</button></span></div>' +
    '</div><p class="sx-nota" id="sxNota"></p></div>' +
    '<div class="card"><h2>Todas as formas de pagamento</h2><p class="sx-nota" style="margin-top:-8px" id="sxTabSub"></p>' +
      '<div class="tbl-wrap sx-tblwrap"><table class="t sx-tab"><thead><tr><th>Forma</th><th class="right">Taxa</th><th class="right">Parcela do cliente</th><th class="right">Cliente paga</th><th class="right">SOMMAR recebe</th><th class="sx-perda-h" id="sxPerdaH">Quanto você perde</th></tr></thead><tbody id="sxTab"></tbody></table></div>' +
      '<p class="sx-nota">Taxas da tabela ' + (tab.desde <= '2000-01-01' ? 'inicial' : 'vigente desde ' + NX.dataBR(tab.desde)) + ', cadastradas no ' + (NX.eDiretor() ? '<a href="#/diretoria">Painel da Diretoria</a>' : 'Painel da Diretoria') + '.</p></div>' +
    '<div class="card sx-area" id="sxArea">' +
      '<div class="sx-cab" id="sxCab"></div>' +
      '<div class="sx-acoes no-print"><button class="btn dark small" type="button" id="sxPdf">Baixar PDF</button><button class="btn ghost small" type="button" id="sxPrint">Imprimir</button><span class="sx-nota">O PDF leva o cabeçalho com os dados do cliente e as duas simulações.</span></div>' +
      '<div class="verdict ok sx-veredito" id="sxVer"></div>' +
      '<div class="sx-sims"><div class="sx-sim" id="sxA"></div><div class="sx-sim" id="sxB"></div></div>' +
      '<div class="sx-envio no-print"><h3>Enviar para o gestor aprovar</h3>' +
        '<div class="grid"><label class="f">Gestor<select id="sxGestor"><option value="">Escolha quem vai aprovar</option>' + gest.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === K.gestorId ? ' selected' : '') + '>' + esc(g.nome) + '</option>'; }).join('') + '</select></label>' +
        '<label class="f">Observação para o gestor <span class="hint">(opcional)</span><textarea id="sxObs" rows="2" placeholder="Ex.: cliente pediu entrada menor e o resto em 10x">' + esc(K.obs) + '</textarea></label></div>' +
        '<div class="inline" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary" type="button" id="sxEnviar">Enviar para aprovação</button><span class="err" id="sxErr"></span></div></div>' +
    '</div>' +
    '<div class="card no-print" id="sxDem"></div>' +
  '</div>';

  var aoMudar = function () { guardar(); cabecalho(); veredito(); };
  eds = [
    editorPartes($('#sxA'), K.sims[0], { id: 'sxa', titulo: '<span class="sx-letra">A</span> Simulação A <span class="sx-selo" hidden>Perde menos</span>', base: base, modo: function () { return K.modo; }, aoMudar: aoMudar }),
    editorPartes($('#sxB'), K.sims[1], { id: 'sxb', titulo: '<span class="sx-letra">B</span> Simulação B <span class="sx-selo" hidden>Perde menos</span>', base: base, modo: function () { return K.modo; }, aoMudar: aoMudar })
  ];

  $$('[data-origem]', view).forEach(function (b) { b.onclick = function () { K.origem = b.dataset.origem; tudo(); }; });
  $$('[data-modo]', view).forEach(function (b) { b.onclick = function () { K.modo = b.dataset.modo; tudo(); }; });
  $('#sxValor').addEventListener('input', function () { K.valor = this.value; tudo(true); });
  $('#sxValor').addEventListener('blur', function () { this.value = K.valor = f2(num(this.value)); guardar(); });
  $('#sxValor').addEventListener('focus', function () { this.select(); });
  $('#sxCliente').addEventListener('input', function () { K.cliente = this.value; guardar(); cabecalho(); });
  $('#sxBusca').addEventListener('input', function () { K.busca = this.value; listaOrcs(); });
  $('#sxOrcSel').addEventListener('change', function () { K.orcId = this.value; tudo(); });
  $('#sxGestor').addEventListener('change', function () { K.gestorId = this.value; guardar(); });
  $('#sxObs').addEventListener('input', function () { K.obs = this.value; guardar(); });
  $('#sxLimpar').onclick = function () { K = padrao(); guardar(); NX.paginas.simulacoes(view); };
  $('#sxPdf').onclick = function () { pdf(montarRegistro(eds)); };
  $('#sxPrint').onclick = function () { window.print(); };
  $('#sxEnviar').onclick = enviar;

  function tudo(semLista) {
    guardar();
    $$('[data-origem]', view).forEach(function (b) { b.classList.toggle('on', b.dataset.origem === K.origem); });
    $$('[data-modo]', view).forEach(function (b) { b.classList.toggle('on', b.dataset.modo === K.modo); });
    $('#sxLivre').hidden = K.origem !== 'livre'; $('#sxOrc').hidden = K.origem !== 'orc';
    if (!semLista) listaOrcs();
    var o = orcSel();
    $('#sxNota').innerHTML = K.origem === 'orc' ? (o ? 'Simulando o valor final do orçamento: <b>' + brl(o.valorFinal) + '</b>' + (o.desconto > 0 ? ' (já com ' + brl(o.desconto) + ' de desconto)' : '') + '.' : 'Escolha um orçamento para puxar os dados do cliente.') :
      (K.modo === 'repassa' ? 'O preço sobe para cobrir a taxa: a SOMMAR recebe o valor cheio em qualquer forma.' : 'O cliente paga o valor e a taxa sai do que a SOMMAR recebe.');
    tabelaFormas();
    eds.forEach(function (e) { e.montar(); });
    cabecalho(); veredito(); demandas();
  }
  tudo();
  avisos();
};

function avisos() {
  var el = $('#sxAvisos'); if (!el) return;
  var h = '';
  if (!S.simServidor) h += '<div class="verdict no" style="margin-bottom:14px">' + NX.IC.alerta + '<span>O servidor ainda não foi atualizado para guardar simulações. Dá para simular e baixar o PDF, mas o envio ao gestor só funciona depois de colar o novo <code>backend/Codigo.js</code> no Apps Script e publicar uma nova versão.</span></div>';
  var novas = NX.simulacoesNovas();
  if (novas.length) h += '<div class="verdict ok sx-aviso-novas" style="margin-bottom:14px">' + NX.IC.ok + '<span>' + (NX.eDiretor()
    ? (novas.length === 1 ? '1 simulação espera' : novas.length + ' simulações esperam') + ' a sua aprovação.'
    : 'O gestor respondeu ' + (novas.length === 1 ? '1 simulação sua' : novas.length + ' simulações suas') + '.') + ' <button class="linkbtn" type="button" id="sxIrDem">Ver agora</button></span></div>';
  el.innerHTML = h;
  var b = $('#sxIrDem'); if (b) b.onclick = function () { $('#sxDem').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}

function listaOrcs() {
  var sel = $('#sxOrcSel'); if (!sel) return;
  var q = K.busca, lista = S.orcs.filter(function (o) { return !o.excluido && (NX.filtroTexto ? NX.filtroTexto(o, q) : true); })
    .sort(function (a, b) { return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || '')); }).slice(0, 200);
  var atual = orcSel();
  if (atual && lista.indexOf(atual) < 0) lista.unshift(atual);
  sel.innerHTML = '<option value="">' + (lista.length ? 'Escolha o orçamento (' + lista.length + ')' : 'Nenhum orçamento encontrado') + '</option>' + lista.map(function (o) {
    return '<option value="' + esc(o.id) + '"' + (o.id === K.orcId ? ' selected' : '') + '>' + esc((o.cliente || 'Sem nome') + ' · ' + (o.numero || '') + ' ' + NX.versao(o) + ' · ' + brl(o.valorFinal) + (o.area ? ' · ' + f2(o.area) + ' m²' : '')) + '</option>';
  }).join('');
}

function tabelaFormas() {
  var V = base(), repassa = K.modo === 'repassa', linhas = formas().map(function (x) { return C.custoForma(S.cfg, x.f, V, K.modo, hoje()); });
  var max = Math.max.apply(null, linhas.map(function (c) { return c.perda; }).concat([0.0001]));
  $('#sxPerdaH').textContent = repassa ? 'Acréscimo para o cliente' : 'Quanto você perde';
  $('#sxTabSub').textContent = repassa ? 'Com a taxa repassada, a coluna vermelha mostra quanto o cliente paga a mais.' : 'A coluna vermelha mostra quanto sai do bolso da SOMMAR em cada forma.';
  var grupo = '';
  $('#sxTab').innerHTML = linhas.map(function (c) {
    var g = /^Cart/.test(c.forma) ? 'Cartão de crédito' : 'À vista', cab = '';
    if (g !== grupo) { grupo = g; cab = '<tr class="sx-grp"><td colspan="6">' + g + '</td></tr>'; }
    return cab + '<tr><td><b>' + esc(nomeForma(c.forma)) + '</b></td><td class="right">' + f2(c.taxaPct) + '%</td>' +
      '<td class="right">' + (c.n > 1 ? '<small class="muted">' + c.n + '× </small>' : '') + '<b>' + brl(c.parcela) + '</b></td>' +
      '<td class="right">' + brl(c.cliente) + '</td><td class="right">' + brl(c.recebe) + '</td>' +
      '<td class="sx-perda"><div><span class="sx-bar"><i style="width:' + (c.perda / max * 100) + '%"></i></span><b class="' + (c.perda > 0 ? '' : 'zero') + '">' + (c.perda > 0 && !repassa ? '− ' : '') + brl(c.perda) + '</b></div></td></tr>';
  }).join('');
}

function dadosCab(rec) {
  var area = rec.area ? f2(rec.area) + ' m²' : '—';
  var com = (rec.comodos || []).filter(function (c) { return c.contaArea && c.nome; });
  return [
    ['Cliente', rec.cliente || '—'], ['Telefone', rec.telefone || '—'],
    ['Orçamento', rec.numero ? rec.numero + ' · ' + rec.versao : 'Valor digitado (sem orçamento)'], ['Projeto', [rec.projeto, rec.local].filter(Boolean).join(' · ') || '—'],
    ['Área total', area], ['Valor total do orçamento', rec.numero ? brl(rec.totalOrcamento) + (rec.descontoOrcamento > 0 ? ' − ' + brl(rec.descontoOrcamento) + ' desc. = ' + brl(rec.valorOrcamento) : '') : '—'],
    ['Valor simulado', brl(rec.valor)], ['Cômodos', com.length ? com.map(function (c) { return c.nome + ' (' + f2(c.qtd) + ' ' + (c.unidade || '') + ')'; }).join(', ') : '—']
  ];
}
function cabecalho() {
  var el = $('#sxCab'); if (!el) return;
  var rec = montarRegistro(eds);
  el.innerHTML = '<div class="sx-cab-top"><div><div class="logo">SOMMAR</div><h2>Simulação de pagamento</h2></div><div class="sx-cab-meta">' + NX.dataBR(hoje()) + '<br>Vendedor(a): <b>' + esc(S.user.nome) + '</b><br>' + (K.modo === 'repassa' ? 'Taxa repassada ao cliente' : 'Taxa absorvida pela SOMMAR') + '</div></div>' +
    '<dl class="sx-dl">' + dadosCab(rec).map(function (p) { return '<div' + (p[0] === 'Cômodos' ? ' class="full"' : '') + '><dt>' + p[0] + '</dt><dd>' + esc(p[1]) + '</dd></div>'; }).join('') + '</dl>';
}
function veredito() {
  var a = eds[0].resultado(), b = eds[1].resultado(), v = $('#sxVer'); if (!v) return;
  $$('.sx-sim').forEach(function (x) { x.classList.remove('melhor'); var s = $('.sx-selo', x); if (s) s.hidden = true; });
  if (!a.completo || !b.completo) { v.className = 'verdict sx-veredito neutro'; v.textContent = 'Distribua o valor todo nas duas simulações para comparar.'; return; }
  var d = r2(a.sim.perda - b.sim.perda);
  if (Math.abs(d) < 0.01) { v.className = 'verdict sx-veredito neutro'; v.textContent = 'As duas simulações têm o mesmo custo de taxa: ' + brl(a.sim.perda) + '.'; return; }
  var m = d < 0 ? 0 : 1, box = m ? $('#sxB') : $('#sxA'), selo = $('.sx-selo', box);
  box.classList.add('melhor'); if (selo) { selo.hidden = false; selo.textContent = K.modo === 'repassa' ? 'Mais barata pro cliente' : 'Perde menos'; }
  var L = ['A', 'B'];
  v.className = 'verdict ok sx-veredito';
  v.textContent = K.modo === 'repassa' ? 'Na simulação ' + L[m] + ' o cliente paga ' + brl(Math.abs(d)) + ' a menos que na ' + L[1 - m] + '.'
    : 'Na simulação ' + L[m] + ' você perde ' + brl(Math.abs(d)) + ' a menos que na ' + L[1 - m] + ' (' + brl(m ? b.sim.perda : a.sim.perda) + ' contra ' + brl(m ? a.sim.perda : b.sim.perda) + ').';
}

function enviar() {
  var err = $('#sxErr'), btn = $('#sxEnviar'); err.textContent = '';
  if (!S.simServidor) { err.textContent = 'Atualize o servidor (Apps Script) para enviar ao gestor.'; return; }
  var rec = montarRegistro(eds);
  if (!(rec.valor > 0)) { err.textContent = K.origem === 'orc' ? 'Escolha o orçamento.' : 'Informe o valor a simular.'; return; }
  if (!K.gestorId) { err.textContent = 'Escolha o gestor que vai aprovar.'; return; }
  var completas = rec.sims.filter(function (s) { return s.completo; });
  if (!completas.length) { err.textContent = 'Distribua o valor todo em pelo menos uma simulação.'; return; }
  if (completas.length < 2 && !confirm('Só a simulação ' + completas[0].letra + ' está com o valor todo distribuído. Enviar só ela?')) return;
  btn.disabled = true;
  NX.api('enviarSimulacao', { simulacao: {
    valor: rec.valor, modo: K.modo, gestorId: K.gestorId, obs: K.obs, cliente: rec.cliente,
    origem: { orcamentoId: rec.orcamentoId }, sims: completas.map(function (s) { return { partes: s.partes.map(function (p) { return { forma: p.forma, valor: p.valor }; }) }; })
  } }).then(function (r) {
    btn.disabled = false; S.simulacoes.push(r.simulacao); K.obs = ''; guardar(); $('#sxObs').value = '';
    NX.toast('Simulação enviada para ' + r.simulacao.gestor + '.'); demandas(); NX.badgeSimulacoes();
  }).catch(function (e) { btn.disabled = false; err.textContent = e.message; });
}

/* ---------- demandas de aprovação ---------- */
var STATUS = { pendente: ['alerta', 'Aguardando gestor'], aprovada: ['ok', 'Aprovada'], recusada: ['vencido', 'Recusada'] };
function tagStatus(s) { var m = STATUS[s.status] || STATUS.pendente; return '<span class="tag ' + m[0] + '">' + m[1] + '</span>'; }
function demandas() {
  var el = $('#sxDem'); if (!el) return;
  var dir = NX.eDiretor(), lista = (S.simulacoes || []).slice().sort(function (a, b) {
    var pa = a.status === 'pendente' ? 0 : 1, pb = b.status === 'pendente' ? 0 : 1;
    return pa - pb || String(b.respondidoEm || b.criadoEm).localeCompare(String(a.respondidoEm || a.criadoEm));
  });
  var novas = NX.simulacoesNovas().map(function (x) { return x.id; });
  el.innerHTML = '<h2>' + (dir ? 'Demandas de aprovação' : 'Enviadas ao gestor') + '</h2>' +
    (lista.length ? '<div class="tbl-wrap"><table class="t"><thead><tr><th>Enviada em</th><th>Cliente</th><th class="right">Valor</th>' + (dir ? '<th>Vendedor(a)</th>' : '') + '<th>Gestor</th><th>Situação</th><th class="right">Aprovado</th><th></th></tr></thead><tbody>' +
      lista.map(function (s) {
        return '<tr' + (novas.indexOf(s.id) >= 0 ? ' class="sx-nova"' : '') + '><td class="nowrap">' + NX.dataBR(String(s.criadoEm).slice(0, 10)) + '</td><td><div class="cli"><b>' + esc(s.cliente || 'Sem nome') + '</b><span>' + esc(s.numero ? s.numero + ' · ' + s.versao : 'Valor digitado') + '</span></div></td>' +
          '<td class="right nowrap">' + brl(s.valor) + '</td>' + (dir ? '<td>' + esc(s.vendedor) + '</td>' : '') + '<td>' + esc(s.gestor) + '</td><td>' + tagStatus(s) + (novas.indexOf(s.id) >= 0 ? ' <span class="vtag">novo</span>' : '') + '</td>' +
          '<td class="right nowrap">' + (s.resposta && s.resposta.valorAprovado ? brl(s.resposta.valorAprovado) : '—') + '</td>' +
          '<td><button class="btn tiny ' + (dir && s.status === 'pendente' ? 'primary' : 'ghost') + '" type="button" data-sim="' + esc(s.id) + '">' + (dir && s.status === 'pendente' ? 'Analisar' : 'Abrir') + '</button></td></tr>';
      }).join('') + '</tbody></table></div>'
    : '<p class="muted" style="margin:0">' + (dir ? 'Nenhuma simulação enviada para aprovação ainda.' : 'Você ainda não enviou simulações ao gestor. Monte a simulação acima e clique em "Enviar para aprovação".') + '</p>');
  $$('[data-sim]', el).forEach(function (b) { b.onclick = function () { NX.abrirSimulacao(b.dataset.sim); }; });
}

function blocoSim(s, titulo) {
  return '<div class="sx-ro"><div class="sx-ro-h">' + titulo + '</div><table class="sx-mini"><thead><tr><th>Forma</th><th class="right">Valor</th><th class="right">Taxa</th><th class="right">Cliente</th><th class="right">Perda</th></tr></thead><tbody>' +
    (s.partes || []).map(function (p) { return '<tr><td>' + esc(nomeForma(p.forma)) + '</td><td class="right">' + brl(p.valor) + '</td><td class="right">' + f2(p.taxaPct) + '%</td><td class="right">' + (p.n > 1 ? p.n + '× ' + brl(p.parcela) : brl(p.cliente)) + '</td><td class="right l">' + brl(p.perda) + '</td></tr>'; }).join('') +
    '</tbody></table><div class="sx-ro-t"><span>Cliente paga <b>' + brl(s.cliente) + '</b></span><span>SOMMAR recebe <b>' + brl(s.recebe) + '</b></span><span class="l">Perde <b>' + brl(s.perda) + '</b></span></div></div>';
}
function orcamentoOriginal(s) {
  var o = s.orcamentoId ? S.orcs.filter(function (x) { return x.id === s.orcamentoId; })[0] : null;
  if (!s.orcamentoId) return '<div class="sx-orig"><h3>Orçamento original</h3><p class="muted">Esta simulação foi feita com um valor digitado, sem orçamento vinculado.</p></div>';
  if (!o) return '<div class="sx-orig"><h3>Orçamento original</h3><p class="muted">O orçamento ' + esc(s.numero) + ' não está mais no histórico.</p></div>';
  var d = o.dados || {}, t = C.totais(d, S.cfg);
  return '<div class="sx-orig"><div class="lab-row"><h3>Orçamento original · ' + esc(o.numero) + ' ' + esc(NX.versao(o)) + '</h3>' + NX.statusTag(o) + '</div>' +
    '<p class="sx-nota">' + esc(o.cliente || '') + (o.telefone ? ' · ' + esc(o.telefone) : '') + (o.projeto ? ' · ' + esc(o.projeto) : '') + (o.local ? ' · ' + esc(o.local) : '') + '<br>Emissão ' + NX.dataBR(o.emissao) + ' · validade ' + NX.dataBR(o.validade) + ' · vendedor(a) ' + esc(o.vendedor || '') + '</p>' +
    '<table class="sx-mini"><thead><tr><th>Cômodo / item</th><th class="right">Qtd</th><th class="right">Unitário</th><th class="right">Subtotal</th></tr></thead><tbody>' +
    (d.itens || []).map(function (it) { return '<tr><td><b>' + esc(it.area || '—') + '</b><br><small class="muted">' + esc(it.nome || '') + '</small></td><td class="right nowrap">' + f2(num(it.qtd)) + ' ' + esc(it.unidade || '') + '</td><td class="right">' + brl(num(it.valor)) + '</td><td class="right">' + brl(num(it.qtd) * num(it.valor)) + '</td></tr>'; }).join('') +
    '</tbody></table><div class="sx-orig-tot"><div class="kv"><span>Área total</span><b>' + f2(t.area) + ' m²</b></div><div class="kv"><span>Valor total</span><b>' + brl(t.total) + '</b></div>' +
    (t.desc > 0 ? '<div class="kv"><span>' + esc(t.nomeDesc) + '</span><b>− ' + brl(t.desc) + '</b></div>' : '') +
    '<div class="kv"><span><b>Valor final</b></span><b>' + brl(t.final) + '</b></div><div class="kv"><span>m² efetivo / referência</span><b>' + brl(o.m2Efetivo) + ' / ' + brl(o.ref) + '</b></div>' +
    '<div class="kv"><span>Pagamento no PDF</span><b style="white-space:normal;text-align:right">' + esc(d.pagResumo || '—') + '</b></div></div>' +
    '<button class="btn ghost small" type="button" id="sxAbrirOrc" data-orc="' + esc(o.id) + '">Abrir na proposta</button></div>';
}

NX.abrirSimulacao = function (id) {
  var s = (S.simulacoes || []).filter(function (x) { return x.id === id; })[0]; if (!s) return NX.toast('Simulação não encontrada', true);
  var dir = NX.eDiretor(), podeResponder = dir && s.status === 'pendente', resp = s.resposta;
  NX.modal('<div class="modal-h"><div><h2>Simulação · ' + esc(s.cliente || 'Sem nome') + '</h2><p>Enviada por ' + esc(s.vendedor) + ' para ' + esc(s.gestor) + ' em ' + NX.dataBR(String(s.criadoEm).slice(0, 10)) + ' · ' + tagStatus(s) + '</p></div>' +
    '<div class="inline"><button class="btn ghost small" type="button" id="sxmPdf">Baixar PDF</button><button class="btn ghost small" data-fechar>Fechar</button></div></div>' +
    '<div class="modal-b sx-modal">' + orcamentoOriginal(s) +
      '<div class="sx-dir"><h3>Simulação do vendedor · ' + brl(s.valor) + ' <small class="muted">(' + (s.modo === 'repassa' ? 'taxa repassada ao cliente' : 'taxa absorvida pela SOMMAR') + ')</small></h3>' +
      (s.obs ? '<div class="sx-obs"><b>Observação do vendedor:</b> ' + esc(s.obs) + '</div>' : '') +
      (s.sims || []).map(function (x) { return blocoSim(x, 'Simulação ' + x.letra); }).join('') +
      (resp ? '<div class="sx-resp ' + resp.decisao + '"><div class="sx-ro-h">' + (resp.decisao === 'aprovada' ? 'Aprovado por ' : 'Recusado por ') + esc(resp.por) + ' em ' + NX.dataBR(String(resp.em).slice(0, 10)) + '</div>' +
        (resp.decisao === 'aprovada' ? '<div class="sx-resp-g"><div><small>Desconto</small><b>' + brl(resp.desconto) + '</b></div><div><small>Valor aprovado</small><b>' + brl(resp.valorAprovado) + '</b></div><div><small>SOMMAR recebe</small><b>' + brl(resp.recebe) + '</b></div><div class="l"><small>Perda com taxas</small><b>' + brl(resp.perda) + '</b></div></div>' +
          blocoSim({ partes: resp.partes, cliente: resp.cliente, recebe: resp.recebe, perda: resp.perda }, 'Pagamento aprovado') : '') +
        (resp.comentario ? '<div class="sx-obs"><b>Comentário do gestor:</b> ' + esc(resp.comentario) + '</div>' : '') + '</div>' : '') +
      (podeResponder ? '<div class="sx-aprov"><h3>Sua aprovação</h3><p class="sx-nota">Ajuste a forma de pagamento e o desconto. O vendedor é avisado quando você responder.</p>' +
        '<div class="sx-aprov-g"><label class="f">Partir da<select id="sxmBase">' + (s.sims || []).map(function (x) { return '<option value="' + x.letra + '">Simulação ' + x.letra + '</option>'; }).join('') + '</select></label>' +
        '<div class="f"><span>Desconto</span><div class="inline"><span class="seg" role="group" aria-label="Tipo de desconto"><button type="button" data-dt="valor" class="on">R$</button><button type="button" data-dt="pct">%</button></span><input type="text" inputmode="decimal" id="sxmDesc" value="0,00" aria-label="Desconto"></div></div>' +
        '<div class="sx-aprov-final"><small>Valor aprovado</small><b id="sxmFinal"></b></div></div>' +
        '<div id="sxmEd" class="sx-sim"></div>' +
        '<label class="f" style="margin-top:10px">Comentário para o vendedor<textarea id="sxmCom" rows="3" placeholder="Ex.: aprovado com 5% de desconto e entrada de 30% no Pix"></textarea></label>' +
        '<div class="err" id="sxmErr"></div></div>' : '') +
      '</div></div>' +
    (podeResponder ? '<div class="modal-f"><button class="btn danger" type="button" id="sxmRec">Recusar</button><button class="btn primary" type="button" id="sxmOk">Aprovar</button></div>' : ''),
    function (m, fechar) {
      m.style.maxWidth = '1320px';
      $('#sxmPdf', m).onclick = function () { pdf(s); };
      var ab = $('#sxAbrirOrc', m); if (ab) ab.onclick = function () { fechar(); NX.proposta.abrir(ab.dataset.orc); };
      if (!dir && s.status !== 'pendente' && !s.vistoEm && S.simServidor) {
        NX.api('simulacaoVista', { id: s.id }).then(function (r) { Object.assign(s, r.simulacao); NX.badgeSimulacoes(); avisos(); demandas(); }).catch(function () {});
      }
      if (!podeResponder) return;
      var dt = 'valor', est = { div: 'rs', partes: [] };
      function desconto() { var v = num($('#sxmDesc', m).value); return r2(Math.max(0, Math.min(s.valor, dt === 'pct' ? s.valor * Math.min(v, 100) / 100 : v))); }
      function finalAprov() { return r2(s.valor - desconto()); }
      function partirDe(letra) {
        var sim = (s.sims || []).filter(function (x) { return x.letra === letra; })[0] || s.sims[0], F = finalAprov(), tot = sim.valor || 1, acum = 0;
        est.partes = sim.partes.map(function (p, i) { var v = i < sim.partes.length - 1 ? r2(F * p.valor / tot) : r2(F - acum); acum = r2(acum + v); return { v: v, f: p.forma }; });
      }
      partirDe($('#sxmBase', m).value);
      var ed = editorPartes($('#sxmEd', m), est, { id: 'sxm', titulo: 'Pagamento aprovado', base: finalAprov, modo: function () { return s.modo; }, aoMudar: function () {} });
      function atualizarFinal() { $('#sxmFinal', m).textContent = brl(finalAprov()); }
      atualizarFinal();
      $('#sxmBase', m).onchange = function () { partirDe(this.value); ed.montar(); };
      $('#sxmDesc', m).addEventListener('input', function () {
        atualizarFinal();
        if (est.div === 'rs') { var F = finalAprov(), soma = est.partes.reduce(function (a, p) { return a + num(p.v); }, 0) || 1, acum = 0; est.partes.forEach(function (p, i) { var v = i < est.partes.length - 1 ? r2(F * num(p.v) / soma) : r2(F - acum); acum = r2(acum + v); p.v = v; }); ed.montar(); }
        else ed.atualizar();
      });
      $$('[data-dt]', m).forEach(function (b) { b.onclick = function () { dt = b.dataset.dt; $$('[data-dt]', m).forEach(function (x) { x.classList.toggle('on', x === b); }); $('#sxmDesc', m).dispatchEvent(new Event('input')); }; });
      function responder(decisao, btn) {
        var err = $('#sxmErr', m); err.textContent = '';
        var com = $('#sxmCom', m).value.trim(), r = ed.resultado();
        if (decisao === 'recusada' && com.length < 3) { err.textContent = 'Escreva no comentário por que a simulação foi recusada.'; $('#sxmCom', m).focus(); return; }
        if (decisao === 'aprovada' && !r.completo) { err.textContent = 'As partes precisam somar o valor aprovado (' + brl(finalAprov()) + ').'; return; }
        btn.disabled = true;
        NX.api('responderSimulacao', { id: s.id, resposta: { decisao: decisao, comentario: com, base: $('#sxmBase', m).value, descontoTipo: dt, descontoValor: num($('#sxmDesc', m).value), desconto: desconto(),
          partes: r.partes.filter(function (p) { return p.valor > 0; }) } }).then(function (res) {
          Object.assign(s, res.simulacao); fechar(); NX.toast(decisao === 'aprovada' ? 'Aprovado. ' + s.vendedor + ' vai ver a resposta.' : 'Recusado. ' + s.vendedor + ' vai ver o seu comentário.');
          NX.badgeSimulacoes(); avisos(); demandas();
        }).catch(function (e) { btn.disabled = false; err.textContent = e.message; });
      }
      $('#sxmOk', m).onclick = function () { responder('aprovada', this); };
      $('#sxmRec', m).onclick = function () { responder('recusada', this); };
    });
};

/* ---------- PDF (A4 retrato) ---------- */
function pdf(rec) {
  if (!window.jspdf || !window.NX_FONT) return NX.toast('A biblioteca de PDF não carregou. Recarregue a página.', true);
  var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS('NX-Regular.ttf', NX_FONT.r); doc.addFont('NX-Regular.ttf', 'NX', 'normal');
  doc.addFileToVFS('NX-Bold.ttf', NX_FONT.b); doc.addFont('NX-Bold.ttf', 'NX', 'bold');
  var W = 595.28, H = 841.89, M = 40, y = 0, TEAL = [7, 157, 187], INK = [17, 23, 25], MUT = [100, 117, 125], RED = [179, 38, 30], LINE = [223, 232, 235];
  function cor(c) { doc.setTextColor(c[0], c[1], c[2]); }
  function txt(s, x, yy, o) { o = o || {}; doc.setFont('NX', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 9.5); cor(o.c || INK); doc.text(String(s), x, yy, { align: o.a || 'left', maxWidth: o.w }); }
  function linha(yy, c) { c = c || LINE; doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(0.6); doc.line(M, yy, W - M, yy); }
  function quebra(h) { if (y + h > H - 50) { rodape(); doc.addPage(); y = 50; } }
  function rodape() { txt('SOMMAR Soluções Sustentáveis · simulação gerada em ' + NX.dataBR(hoje()) + ' por ' + (S.user ? S.user.nome : ''), M, H - 24, { s: 7.5, c: MUT }); }
  doc.setFillColor(TEAL[0], TEAL[1], TEAL[2]); doc.rect(0, 0, W, 6, 'F');
  txt('SOMMAR', M, 44, { b: true, s: 22, c: TEAL });
  txt('Simulação de pagamento', M, 64, { b: true, s: 13 });
  txt(NX.dataBR(String(rec.criadoEm || '').slice(0, 10) || hoje()), W - M, 40, { a: 'right', s: 9, c: MUT });
  txt('Vendedor(a): ' + (rec.vendedor || ''), W - M, 53, { a: 'right', s: 9, c: MUT });
  txt(rec.modo === 'repassa' ? 'Taxa repassada ao cliente' : 'Taxa absorvida pela SOMMAR', W - M, 66, { a: 'right', s: 9, c: MUT });
  linha(78); y = 96;
  var cab = dadosCab(rec), colW = (W - 2 * M) / 2;
  cab.forEach(function (p, i) {
    var full = p[0] === 'Cômodos', x = full || i % 2 === 0 ? M : M + colW;
    if (full && i % 2 === 1) y += 26;
    var linhas = doc.setFont('NX', 'bold').setFontSize(10).splitTextToSize(String(p[1]), (full ? W - 2 * M : colW) - 12);
    txt(p[0].toUpperCase(), x, y, { s: 7, c: MUT, b: true });
    linhas.forEach(function (l, k) { txt(l, x, y + 12 + k * 12, { b: true, s: 10 }); });
    if (full || i % 2 === 1) y += 14 + linhas.length * 12 + 6;
  });
  var com = (rec.comodos || []).filter(function (c) { return c.nome || c.item; });
  if (com.length) {
    quebra(40); y += 4; txt('Itens do orçamento', M, y, { b: true, s: 10.5 }); y += 14;
    var cx = [M, M + 250, W - M - 90, W - M];
    txt('CÔMODO / ITEM', cx[0], y, { s: 7, b: true, c: MUT }); txt('QTD', cx[2] - 10, y, { s: 7, b: true, c: MUT, a: 'right' }); txt('SUBTOTAL', cx[3], y, { s: 7, b: true, c: MUT, a: 'right' }); y += 5; linha(y); y += 11;
    com.forEach(function (c) { quebra(16); txt(c.nome + (c.item && c.item !== c.nome ? ' · ' + c.item : ''), cx[0], y, { s: 9, w: cx[2] - cx[0] - 70 }); txt(f2(c.qtd) + ' ' + (c.unidade || ''), cx[2] - 10, y, { s: 9, a: 'right' }); txt(brl(c.sub), cx[3], y, { s: 9, a: 'right' }); y += 14; });
  }
  function tabelaSim(titulo, s, destaque) {
    quebra(60 + (s.partes || []).length * 14); y += 10;
    txt(titulo, M, y, { b: true, s: 11.5, c: destaque ? TEAL : INK }); y += 14;
    var c = [M, M + 160, M + 215, M + 325, M + 420, W - M];
    ['FORMA', 'VALOR', 'TAXA', 'CLIENTE PAGA', 'SOMMAR RECEBE', 'PERDA'].forEach(function (h, i) { txt(h, i === 0 ? c[0] : c[i], y, { s: 7, b: true, c: MUT, a: i === 0 ? 'left' : 'right' }); });
    y += 5; linha(y); y += 11;
    (s.partes || []).forEach(function (p) {
      txt(nomeForma(p.forma), c[0], y, { s: 9.5, b: true }); txt(brl(p.valor), c[1], y, { s: 9.5, a: 'right' }); txt(f2(p.taxaPct) + '%', c[2], y, { s: 9.5, a: 'right' });
      txt(p.n > 1 ? p.n + '× ' + brl(p.parcela) : brl(p.cliente), c[3], y, { s: 9.5, a: 'right' }); txt(brl(p.recebe), c[4], y, { s: 9.5, a: 'right' }); txt(brl(p.perda), c[5], y, { s: 9.5, a: 'right', c: RED, b: true }); y += 14;
    });
    linha(y - 6); y += 6;
    txt('Cliente paga ' + brl(s.cliente) + '   ·   SOMMAR recebe ' + brl(s.recebe), M, y, { s: 9.5, b: true });
    txt((rec.modo === 'repassa' ? 'Acréscimo ' : 'Você perde ') + brl(s.perda), W - M, y, { s: 10.5, b: true, c: RED, a: 'right' }); y += 16;
  }
  var sims = (rec.sims || []).filter(function (s) { return s.partes && s.partes.length && s.completo !== false; });
  sims.forEach(function (s) { tabelaSim('Simulação ' + s.letra, s); });
  if (sims.length === 2) { quebra(24); y += 14; var d = r2(sims[0].perda - sims[1].perda); txt(Math.abs(d) < 0.01 ? 'As duas simulações têm o mesmo custo de taxa.' : 'A simulação ' + (d < 0 ? 'A' : 'B') + ' custa ' + brl(Math.abs(d)) + ' a menos em taxas que a ' + (d < 0 ? 'B' : 'A') + '.', M, y, { b: true, s: 10, c: TEAL }); y += 4; }
  if (rec.obs) { quebra(40); y += 16; txt('Observação do vendedor', M, y, { b: true, s: 9, c: MUT }); y += 12; doc.setFont('NX', 'normal').setFontSize(9.5).splitTextToSize(rec.obs, W - 2 * M).forEach(function (l) { quebra(13); txt(l, M, y); y += 12; }); }
  var r = rec.resposta;
  if (r) {
    quebra(70); y += 18; linha(y - 10, TEAL);
    txt((r.decisao === 'aprovada' ? 'Aprovado por ' : 'Recusado por ') + r.por + ' em ' + NX.dataBR(String(r.em).slice(0, 10)), M, y, { b: true, s: 11.5, c: r.decisao === 'aprovada' ? [27, 116, 56] : RED }); y += 4;
    if (r.decisao === 'aprovada') { y += 12; txt('Desconto ' + brl(r.desconto) + '   ·   Valor aprovado ' + brl(r.valorAprovado), M, y, { b: true, s: 10 }); y += 8; tabelaSim('Pagamento aprovado', { partes: r.partes, cliente: r.cliente, recebe: r.recebe, perda: r.perda }, true); }
    if (r.comentario) { quebra(30); y += 16; txt('Comentário do gestor', M, y, { b: true, s: 9, c: MUT }); y += 12; doc.setFont('NX', 'normal').setFontSize(9.5).splitTextToSize(r.comentario, W - 2 * M).forEach(function (l) { quebra(13); txt(l, M, y); y += 12; }); }
  }
  rodape();
  var nome = 'Simulacao-' + (NX.norm(rec.cliente || 'cliente').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cliente') + '-' + hoje() + '.pdf';
  NX.baixarArquivo(doc.output('arraybuffer'), nome, 'application/pdf');
}
})();
