/* Sistema Nanolux · SOMMAR — Histórico de orçamentos e faturamento */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, num = NX.num, f2 = NX.f2, brl = NX.brl, pad = NX.pad;
var CORES = [['#079dbb', '#f4fbfd'], ['#55be4b', '#f6fbf4'], ['#7a5fd0', '#f8f6fd'], ['#e08a1e', '#fffaf2'], ['#d2457a', '#fdf5f8'], ['#2f7fd6', '#f4f8fe']];

/* filtros compartilhados (busca + período) */
NX.filtroTexto = function (o, q) {
  if (!q) return true;
  var n = NX.norm(q), d = NX.digitos(q);
  var alvo = NX.norm([o.cliente, o.local, o.projeto, o.numero, o.vendedor].join(' '));
  return alvo.indexOf(n) >= 0 || (d.length >= 3 && NX.digitos(o.telefone).indexOf(d) >= 0);
};
NX.presetsPeriodo = function (sel) {
  var ps = [['todos', 'Tudo'], ['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['mesant', 'Mês passado'], ['ano', 'Este ano']];
  return '<div class="presets">' + ps.map(function (p) { return '<button type="button" data-per="' + p[0] + '"' + (p[0] === sel ? ' class="on"' : '') + '>' + p[1] + '</button>'; }).join('') + '</div>';
};
NX.periodo = function (k) {
  var h = NX.hoje(), ym = NX.ym(h);
  if (k === '7') return [NX.somaDias(h, -7), h];
  if (k === '30') return [NX.somaDias(h, -30), h];
  if (k === 'mes') return [ym + '-01', h];
  if (k === 'mesant') { var a = C.somaMes(ym, -1); return [a + '-01', NX.somaDias(ym + '-01', -1)]; }
  if (k === 'ano') return [h.slice(0, 4) + '-01-01', h];
  return ['', ''];
};

var F = { q: '', de: '', ate: '', per: 'todos', status: '', sit: '', vend: '' }, aba = 'todos';
function abas() {
  var pend = S.fats.filter(function (f) { var k = NX.notaStatus(f).k; return k === 'nao' || k === 'atrasada' || k === 'vence'; }).length;
  return '<div class="sub-tabs" id="hAbas"><button type="button" data-aba="todos" class="' + (aba === 'todos' ? 'on' : '') + '">Orçamentos</button><button type="button" data-aba="faturados" class="' + (aba === 'faturados' ? 'on' : '') + '">Faturados <span class="n">' + S.fats.length + '</span>' + (pend ? '<span class="n warn" title="Notas não solicitadas ou perto do prazo">' + pend + ' NF</span>' : '') + '</button></div>';
}
NX.paginas.historico = function (view) {
  if (aba === 'faturados') return faturados(view);
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Histórico de orçamentos</h1><div class="sub">Versões do mesmo cliente ficam agrupadas no mesmo bloco de cor.</div></div>' +
    '<div class="actions"><button class="btn ghost" id="hRec" type="button">Atualizar lista</button><button class="btn primary" id="hNovo" type="button">+ Novo orçamento</button></div></div>' + abas() +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="filters">' +
      '<label class="f grow">Buscar<input type="search" id="fq" placeholder="Nome, telefone, cidade ou nº do orçamento" value="' + esc(F.q) + '"></label>' +
      '<label class="f">Emissão de<input type="date" id="fde" value="' + F.de + '"></label><label class="f">até<input type="date" id="fate" value="' + F.ate + '"></label>' +
      '<label class="f">Status<select id="fst"><option value="">Todos</option><option value="rascunho">Rascunho</option><option value="pdf">PDF baixado</option><option value="faturado">Faturado</option></select></label>' +
      '<label class="f">Validade<select id="fsit"><option value="">Todas</option><option value="valido">Válidos</option><option value="vencido">Vencidos</option><option value="faturado">Faturados</option><option value="dup">Possíveis duplicados</option></select></label>' +
      (NX.eDiretor() ? '<label class="f">Vendedor<select id="fv"><option value="">Todos</option>' + S.users.map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(u.nome) + '</option>'; }).join('') + '</select></label>' : '') +
    '</div><div id="fper">' + NX.presetsPeriodo(F.per) + '</div></div>' +
    '<div class="tiles mini" id="hResumo"></div><p class="count" id="hCount"></p><div class="tbl-wrap" id="hTbl"></div></div>';
  $('#fst').value = F.status; $('#fsit').value = F.sit; if ($('#fv')) $('#fv').value = F.vend;
  var upd = function () { F.q = $('#fq').value; F.de = $('#fde').value; F.ate = $('#fate').value; F.status = $('#fst').value; F.sit = $('#fsit').value; F.vend = $('#fv') ? $('#fv').value : ''; tabela(); };
  $$('.filters input, .filters select', view).forEach(function (el) { el.addEventListener('input', function () { if (el.type === 'date') { F.per = ''; $$('#fper button').forEach(function (b) { b.classList.remove('on'); }); } upd(); }); });
  $('#fper').addEventListener('click', function (e) {
    var b = e.target.closest('[data-per]'); if (!b) return;
    F.per = b.dataset.per; var p = NX.periodo(F.per); $('#fde').value = p[0]; $('#fate').value = p[1];
    $$('#fper button').forEach(function (x) { x.classList.toggle('on', x === b); }); upd();
  });
  $('#hNovo').onclick = function () { NX.proposta.novo(); };
  $('#hAbas').addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (!b) return; aba = b.dataset.aba; NX.paginas.historico(view); });
  $('#hRec').onclick = function () { var b = this; b.disabled = true; NX.recarregar().then(function () { b.disabled = false; tabela(); NX.toast('Lista atualizada'); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); };
  $('#hTbl').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return;
    var id = b.dataset.id;
    if (b.dataset.a === 'abrir') NX.proposta.abrir(id);
    else if (b.dataset.a === 'atualizar') NX.proposta.atualizar(id);
    else if (b.dataset.a === 'duplicar') NX.proposta.duplicar(id);
    else if (b.dataset.a === 'faturar') NX.faturar(id);
    else if (b.dataset.a === 'verfat') NX.verFaturamento(b.dataset.fat);
    else if (b.dataset.a === 'asana') NX.vincularAsana(id, tabela);
    else if (b.dataset.a === 'excluir') NX.excluirOrcamento(id);
  });
  tabela();
};

function resumo(gs) {
  var at = gs.map(function (g) { return g.atual; }), cont = function (f) { return at.filter(f).length; };
  var fat = gs.filter(function (g) { return g.faturado; }), soma = function (l) { return l.reduce(function (s, o) { return s + (o.valorFinal || 0); }, 0); };
  var vFat = soma(fat.map(function (g) { return g.versoes.filter(function (x) { return x.status === 'faturado'; })[0] || g.atual; }));
  var abertos = at.filter(function (o) { return o.status !== 'faturado'; }), area = at.reduce(function (s, o) { return s + (o.area || 0); }, 0);
  var m2 = area > 0 ? at.reduce(function (s, o) { return s + (o.m2Efetivo || 0) * (o.area || 0); }, 0) / area : 0;
  var t = function (k, v, sub, cls) { return '<div class="tile' + (cls ? ' ' + cls : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>'; };
  $('#hResumo').innerHTML = t('Orçamentos', gs.length, gs.reduce(function (s, g) { return s + g.versoes.length; }, 0) + ' versões') +
    t('Em aberto', brl(soma(abertos)), abertos.length + ' orçamento' + (abertos.length === 1 ? '' : 's')) +
    t('Válidos', cont(function (o) { return NX.situacao(o).k === 'valido'; }), 'dentro da validade', 'b-valido') +
    t('Vencidos', cont(function (o) { return NX.situacao(o).k === 'vencido'; }), 'precisam de nova oferta', 'b-vencido') +
    t('Rascunho · PDF', cont(function (o) { return o.status === 'rascunho'; }) + ' · ' + cont(function (o) { return o.status === 'pdf'; }), 'situação da versão atual') +
    t('Faturados', fat.length, brl(vFat), 'b-fat') +
    t('Ticket médio', at.length ? brl(soma(at) / at.length) : '—', 'versão atual de cada cliente') +
    t('m² efetivo médio', area > 0 ? brl(m2) : '—', 'ponderado pela área');
}
function linhaSim(o) {
  var sim = (o.simulacao || []).filter(function (p) { return num(p.pct) > 0; });
  if (!sim.length) return '<span class="muted">—</span>';
  return '<div class="stk">' + sim.map(function (p) { return '<span>' + esc(String(p.pct).replace('.', ',')) + '% ' + esc(p.forma) + '</span>'; }).join('') +
    '<small>comissão ≈ ' + brl(o.comissaoSimulada) + '</small></div>';
}
function tabela() {
  var gs = NX.grupos(), dir = NX.eDiretor(), dups = duplicados();
  var passa = function (o) {
    if (!NX.filtroTexto(o, F.q)) return false;
    if (F.de && (o.emissao || '') < F.de) return false;
    if (F.ate && (o.emissao || '') > F.ate) return false;
    if (F.status && o.status !== F.status) return false;
    if (F.sit === 'dup') { if (!dups[o.id]) return false; }
    else if (F.sit && NX.situacao(o).k !== F.sit) return false;
    if (F.vend && o.vendedorId !== F.vend) return false;
    return true;
  };
  gs = gs.filter(function (g) { return g.versoes.some(passa); }).sort(function (a, b) { return (b.ultimo || '').localeCompare(a.ultimo || ''); });
  var nOrc = gs.reduce(function (s, g) { return s + g.versoes.length; }, 0);
  $('#hCount').textContent = gs.length + ' cliente' + (gs.length === 1 ? '' : 's') + ' / orçamento' + (gs.length === 1 ? '' : 's') + ' · ' + nOrc + ' vers' + (nOrc === 1 ? 'ão' : 'ões');
  resumo(gs);
  if (!gs.length) { $('#hTbl').innerHTML = '<div class="empty">' + (S.orcs.length ? 'Nada encontrado com esses filtros.' : 'Nenhum orçamento salvo ainda. Monte uma proposta e clique em <b>Salvar</b>.') + '</div>'; return; }
  var head = '<thead><tr><th class="stick">Cliente</th><th>Orçamento</th><th>Situação</th><th>Desconto</th><th class="right">Valores</th><th>Simulação</th><th>Ações</th></tr></thead>';
  var corpo = gs.map(function (g, gi) {
    var cor = CORES[gi % CORES.length];
    return '<tbody class="grp" style="--gc:' + cor[0] + ';--gb:' + cor[1] + '">' + g.versoes.map(function (o) {
      var fat = S.fats.filter(function (f) { return f.orcamentoId === o.id; })[0];
      var asana = NX.url(o.asanaUrl);
      var acts = '<button class="btn tiny ghost" data-a="abrir" data-id="' + o.id + '">Abrir</button>';
      if (!g.faturado) acts += '<button class="btn tiny ghost" data-a="atualizar" data-id="' + o.id + '" title="Cria a próxima versão a partir desta; esta continua valendo">Nova versão</button><button class="btn tiny dark" data-a="faturar" data-id="' + o.id + '">Faturar</button>';
      acts += '<button class="btn tiny ghost" data-a="duplicar" data-id="' + o.id + '" title="Cria um orçamento novo, com outro número, a partir deste">Duplicar</button>';
      if (fat) acts += '<button class="btn tiny ghost" data-a="verfat" data-fat="' + fat.id + '" data-id="' + o.id + '">Ver faturamento</button>';
      if (o.status !== 'faturado') acts += '<button class="ibtn del" data-a="excluir" data-id="' + o.id + '" title="Excluir este orçamento">✕</button>';
      var loc = [o.local, o.projeto].filter(Boolean).map(esc).join(' · ');
      return '<tr>' +
        '<td class="stick"><div class="cli">' + (asana ? '<a class="cli-nome" href="' + esc(asana) + '" target="_blank" rel="noopener" title="Abrir este cliente no Asana">' + esc(o.cliente || 'Sem nome') + '</a>'
            : '<button class="cli-nome" type="button" data-a="asana" data-id="' + o.id + '" title="Vincular o link do Asana deste cliente">' + esc(o.cliente || 'Sem nome') + '</button>') +
          '<span class="nowrap">' + esc(o.telefone || 'sem telefone') + '</span>' + (loc ? '<span style="display:block">' + loc + '</span>' : '') +
          '<button class="asana-tag ' + (asana ? 'on' : 'off') + '" type="button" data-a="asana" data-id="' + o.id + '" title="' + (asana ? 'Vinculado ao Asana — clique para trocar o link' : 'Sem link do Asana — clique para vincular') + '">Asana ' + (asana ? 'ON' : 'OFF') + '</button></div></td>' +
        '<td><div class="stk"><span class="nowrap">' + esc(o.numero || '') + '<span class="vtag">' + esc(NX.versao(o)) + '</span>' + (dups[o.id] ? '<span class="tag alerta" style="margin-left:6px" title="Outro registro tem o mesmo número e versão">possível duplicado</span>' : '') + '</span><small class="nowrap">emissão ' + NX.dataBR(o.emissao) + '</small>' + (dir && o.vendedor ? '<small>' + esc(o.vendedor) + '</small>' : '') + '</div></td>' +
        '<td><div class="stk" style="gap:4px;align-items:flex-start">' + NX.statusTag(o) + (o.status === 'faturado' ? '' : NX.situacaoTag(o)) + '<small class="nowrap">validade ' + NX.dataBR(o.validade) + '</small></div></td>' +
        '<td>' + (o.desconto > 0 ? '<div class="stk"><span>' + esc(o.nomeDesconto || 'Desconto') + '</span><b class="nowrap">− ' + brl(o.desconto) + '</b></div>' : '<span class="muted">Sem desconto</span>') + '</td>' +
        '<td class="right"><div class="stk"><b class="nowrap">' + brl(o.valorFinal) + '</b>' + (o.area > 0 ? '<small class="nowrap">' + brl(o.valorM2) + '/m² · ' + f2(o.area) + ' m²</small><small class="nowrap">efetivo ' + brl(o.m2Efetivo) + '/m²</small>' + (o.precisaAutorizacao ? '<small style="color:#9a4b00;font-weight:700">precisa de autorização</small>' : '') : '') + '</div></td>' +
        '<td>' + linhaSim(o) + '</td>' +
        '<td><div class="acts">' + acts + '</div></td></tr>';
    }).join('') + '</tbody>';
  }).join('');
  $('#hTbl').innerHTML = '<table class="t">' + head + corpo + '</table>';
}

function versaoFat(f) { var o = S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0]; return o ? NX.versao(o) : 'V' + pad(f.versao || 1); }
/* possíveis duplicados: mesmo número de orçamento e mesma versão em mais de um registro */
function duplicados() {
  var por = {}, out = {};
  S.orcs.forEach(function (o) { var k = (o.numero || '') + '|' + NX.norm(NX.versao(o)); (por[k] = por[k] || []).push(o); });
  Object.keys(por).forEach(function (k) { if (por[k].length > 1) por[k].forEach(function (o) { out[o.id] = true; }); });
  return out;
}
NX.excluirOrcamento = function (id, depois) {
  var o = S.orcs.filter(function (x) { return x.id === id; })[0]; if (!o) return;
  if (o.status === 'faturado') return NX.toast('Este orçamento está faturado. Exclua o faturamento primeiro.', true);
  var motivos = (S.cfg.motivosExclusao || []).filter(Boolean);
  NX.modal('<div class="modal-h"><div><h2>Excluir orçamento</h2><p>' + esc(o.cliente || 'Sem nome') + ' · ' + esc(o.numero || '') + ' ' + esc(NX.versao(o)) + ' · ' + brl(o.valorFinal) + ' · ' + NX.dataBR(o.emissao) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><p style="margin:0 0 12px;font-size:13.5px">O orçamento sai do histórico e dos resumos. As outras versões não mudam. A exclusão fica registrada na planilha.</p>' +
    '<label class="f"><span>Motivo <span style="color:var(--danger)">*</span></span><select id="eoSel"><option value="">Escolha o motivo…</option>' + motivos.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '<option value="__outro">Outro (escrever)</option></select></label>' +
    '<label class="f" id="eoOutroBox" style="margin-top:10px" hidden>Qual motivo?<input type="text" id="eoMot" placeholder="Descreva o motivo"></label>' +
    '<label class="f" style="margin-top:10px">Detalhe <span class="hint">(opcional)</span><input type="text" id="eoDet" placeholder="Ex.: ficou o ORC-… V02"></label><div class="err" id="eoErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn danger" id="eoOk" type="button" disabled>Excluir orçamento</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '560px';
      var sel = $('#eoSel', m), outro = $('#eoMot', m), ok = $('#eoOk', m);
      var motivo = function () { return sel.value === '__outro' ? outro.value.trim() : sel.value; };
      var checar = function () { $('#eoOutroBox', m).hidden = sel.value !== '__outro'; ok.disabled = !motivo(); };
      sel.onchange = function () { checar(); if (sel.value === '__outro') outro.focus(); };
      outro.oninput = checar;
      ok.onclick = function () {
        var b = this, det = $('#eoDet', m).value.trim(); if (!motivo()) return; b.disabled = true;
        NX.api('excluirOrcamento', { id: id, motivo: motivo() + (det ? ' — ' + det : '') }).then(function (r) {
          S.orcs = S.orcs.filter(function (x) { return x.id !== id; });
          (r.orcamentos || []).forEach(function (x) { if (x.id !== id && !x.excluido) NX.atualizarLocal(x); });
          fechar(); NX.toast('Orçamento excluído');
          if (depois) depois(); else if (NX.rotaAtual() === 'historico') NX.paginas.historico($('#view'));
        }).catch(function (e) { b.disabled = false; $('#eoErr', m).textContent = e.message; });
      };
    });
};

/* ---------- aba Faturados: projetos faturados e notas fiscais ---------- */
var FF = { q: '', nf: '' };
function faturados(view) {
  var dir = NX.eDiretor();
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Histórico de orçamentos</h1><div class="sub">Projetos faturados e a nota fiscal de cada um. Prazo da nota: até o último dia do mês do faturamento.</div></div>' +
    '<div class="actions">' + (NX.podeNotas() ? '<a class="btn ghost" href="#/notas">Notas fiscais para emitir</a>' : '') + '</div></div>' + abas() +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="inline" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><div class="chips" id="ffNf" style="gap:8px">' +
      [['', 'Todos'], ['nao', 'NF não solicitada'], ['pendente', 'NF solicitada'], ['atrasada', 'NF atrasada'], ['emitida', 'NF emitida']].map(function (x) { return '<button type="button" class="chip' + (FF.nf === x[0] ? ' on' : '') + '" data-nf-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '</div><input type="search" id="ffQ" placeholder="Buscar cliente, nº ou nota" value="' + esc(FF.q) + '" style="max-width:320px"></div></div>' +
    '<div class="card" style="padding:0;overflow:hidden"><div class="tbl-wrap" id="ffTab"></div></div></div>';
  $('#hAbas').addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (!b) return; aba = b.dataset.aba; NX.paginas.historico(view); });
  $('#ffNf').addEventListener('click', function (e) { var b = e.target.closest('[data-nf-f]'); if (!b) return; FF.nf = b.dataset.nfF; faturados(view); });
  $('#ffQ').oninput = function () { FF.q = this.value; tabelaFat(); };
  $('#ffTab').addEventListener('click', function (e) { var b = e.target.closest('[data-verfat]'); if (b) NX.verFaturamento(b.dataset.verfat); var p = e.target.closest('[data-pdffat]'); if (p) NX.pdfFaturamento(p.dataset.pdffat, NX.anexosFatPadrao()); });
  tabelaFat();
}
function tabelaFat() {
  var q = NX.norm(FF.q), dir = NX.eDiretor();
  var l = S.fats.filter(function (f) {
    var k = NX.notaStatus(f).k;
    if (FF.nf === 'pendente' && !(k === 'pendente' || k === 'vence')) return false;
    if (FF.nf && FF.nf !== 'pendente' && k !== FF.nf) return false;
    return !q || NX.norm([f.cliente, f.numero, f.vendedor, f.nf && f.nf.numero].join(' ')).indexOf(q) >= 0;
  }).sort(function (a, b) { return String(b.faturadoEm).localeCompare(String(a.faturadoEm)); });
  $('#ffTab').innerHTML = l.length ? '<table class="t"><thead><tr><th>Faturado em</th><th>Cliente</th><th>Orçamento</th>' + (dir ? '<th>Vendedor(a)</th>' : '') + '<th class="right">Valor final</th><th>Pagamento</th><th>Nota fiscal</th><th></th></tr></thead><tbody>' + l.map(function (f) {
    var st = NX.notaStatus(f);
    return '<tr><td class="nowrap">' + NX.dataBR(String(f.faturadoEm).slice(0, 10)) + '</td><td><b>' + esc(f.cliente || '') + '</b><div class="muted" style="font-size:12px">' + esc(f.telefone || '') + '</div></td>' +
      '<td class="nowrap">' + esc(f.numero || '') + '</td>' + (dir ? '<td>' + esc(f.vendedor || '') + '</td>' : '') + '<td class="right nowrap">' + brl(f.valorFinal) + '</td>' +
      '<td style="font-size:12.5px">' + (f.pagamentos || []).map(function (p) { return esc(p.forma); }).join(' + ') + '</td>' +
      '<td><span class="tag ' + st.cls + '">' + esc(st.t) + '</span>' + (f.nf && f.nf.status !== 'emitida' && f.nf.prazo ? '<div class="muted" style="font-size:12px">prazo ' + NX.dataBR(f.nf.prazo) + '</div>' : '') + '</td>' +
      '<td class="nowrap"><span class="acts">' + NX.botoesNF(f) + '<button class="btn tiny ghost" type="button" data-pdffat="' + f.id + '" title="PDF de faturamento (A4) com os documentos do faturamento anexados">PDF</button><button class="btn tiny ghost" type="button" data-verfat="' + f.id + '">Ver faturamento</button></span></td></tr>';
  }).join('') + '</tbody></table>' : '<p class="muted" style="padding:18px;margin:0">Nenhum projeto faturado neste filtro.</p>';
}

/* ---------- vínculo com o Asana ---------- */
NX.vincularAsana = function (id, depois) {
  var o = S.orcs.filter(function (x) { return x.id === id; })[0]; if (!o) return;
  var atual = NX.url(o.asanaUrl), base = NX.url(S.cfg.asanaUrl) || 'https://app.asana.com/';
  NX.modal('<div class="modal-h"><div><h2>' + (atual ? 'Link do Asana' : 'Vincular ao Asana') + '</h2><p>' + esc(o.cliente || 'Sem nome') + (o.telefone ? ' · ' + esc(o.telefone) : '') + ' — vale para todas as versões deste orçamento.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><label class="f">Link do cliente no Asana<input type="url" id="aUrl" placeholder="https://app.asana.com/…" value="' + esc(atual) + '"></label>' +
    '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Não tem o link à mão? <a href="' + esc(base) + '" target="_blank" rel="noopener">Abrir o Asana da SOMMAR</a>, copie o link da tarefa do cliente e cole aqui.</p><div class="err" id="aErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f">' + (atual ? '<button class="btn danger" id="aDel" type="button" style="margin-right:auto">Remover link</button><a class="btn ghost" href="' + esc(atual) + '" target="_blank" rel="noopener">Abrir no Asana</a>' : '') + '<button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="aOk" type="button">Salvar link</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '560px';
      var inp = $('#aUrl', m); setTimeout(function () { inp.focus(); }, 50);
      var enviar = function (url) {
        if (url && !/^https?:\/\/\S+$/i.test(url)) { $('#aErr', m).textContent = 'Cole um link completo, começando com https://'; return; }
        $('#aOk', m).disabled = true;
        NX.api('vincularAsana', { id: id, url: url }).then(function (r) {
          (r.orcamentos || []).forEach(function (x) { NX.atualizarLocal(x); });
          fechar(); NX.toast(url ? 'Asana vinculado: ON' : 'Link do Asana removido'); if (depois) depois();
        }).catch(function (e) { $('#aOk', m).disabled = false; $('#aErr', m).textContent = e.message; });
      };
      $('#aOk', m).onclick = function () { enviar(inp.value.trim()); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') enviar(inp.value.trim()); });
      var del = $('#aDel', m); if (del) del.onclick = function () { if (confirm('Remover o link do Asana deste cliente?')) enviar(''); };
    });
};

/* ---------- faturamento ---------- */
function formasOpts(sel) { return C.FORMAS.map(function (f) { return '<option' + (f === sel ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join(''); }
var LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function textoWhats(o, pags) {
  var itens = [['Nome', o.cliente || ''], ['Telefone', o.telefone || ''], ['Valor total', brl(o.valorFinal)]];
  pags.forEach(function (p, i) {
    var L = LETRAS[i] || String(i + 1);
    itens.push(['Valor de pagamento ' + L, brl(num(p.valor))], ['Forma de pagamento ' + L, p.forma], ['Validade final ' + L, NX.dataBR(p.data)]);
  });
  return itens;
}
/* janela de pagamentos — usada para faturar e para alterar um faturamento */
function modalPagamentos(op) {
  var o = op.orc, h = NX.hoje(), pags = op.pags;
  NX.modal('<div class="modal-h"><div><h2>' + op.titulo + '</h2><p>' + esc(o.cliente || 'Sem nome') + (o.telefone ? ' · ' + esc(o.telefone) : '') + ' · ' + esc(o.numero) + ' ' + esc(NX.versao(o)) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="fat-grid"><div>' + (op.aviso || '') +
      (op.motivo ? '<label class="f" style="margin-bottom:12px"><span>Motivo da alteração <span style="color:var(--danger)">*</span> <span class="hint">(obrigatório — fica registrado no histórico)</span></span><textarea id="fMot" rows="2" placeholder="Ex.: cliente mudou a forma de pagamento para PIX"></textarea></label>' : '') +
      '<details class="aj-box" id="fAj"><summary style="cursor:pointer;font-weight:700;font-size:13px;color:#8a5300">Ajustes no faturamento <span class="hint" style="font-weight:500">área ou desconto a mais — o orçamento é atualizado junto</span></summary><div style="margin-top:10px">' +
        '<div class="grid3"><label class="f">Área a mais (m²)<input type="text" inputmode="decimal" data-aj="areaQtd" placeholder="0"></label>' +
        '<label class="f">Valor do m² (R$)<input type="text" inputmode="decimal" data-aj="areaValor" placeholder="' + esc(f2(o.valorM2 || 0)) + '"></label>' +
        '<label class="f">Referência<input type="text" data-aj="areaRef" placeholder="Ex.: janela extra"></label></div>' +
        '<div class="grid" style="margin-top:10px"><label class="f">Desconto a mais (R$)<input type="text" inputmode="decimal" data-aj="descExtra" placeholder="0,00"></label><div></div>' +
        '<label class="f full"><span>Observação interna <span style="color:var(--danger)">*</span> <span class="hint">(obrigatória com ajuste: o orçamento não tinha sido alterado antes)</span></span><textarea data-aj="obsInterna" rows="2" placeholder="Ex.: na visita o cliente incluiu mais uma janela; desconto combinado com a Diretoria"></textarea></label></div>' +
        '<div class="aj-res" id="fAjRes"></div></div></details>' +
      '<div class="cbox"><h3>Formas de pagamento <span style="color:var(--danger)">*</span></h3><div class="muted" style="font-size:12px;margin:-4px 0 8px">Obrigatório. A soma precisa ser igual ao valor final de <b id="fAlvo">' + brl(o.valorFinal) + '</b>. Data = vencimento/recebimento de cada pagamento (no cartão, a 1ª parcela). <b>A comissão é calculada por essas datas</b>: elas definem a tabela de comissão e taxas em vigor e o mês de recebimento (comissão paga no mês seguinte).</div>' +
        '<div id="fHead"></div><div id="fRows"></div><div class="inline" style="justify-content:space-between;margin-top:6px"><button class="btn add tiny" id="fAdd" type="button">+ forma de pagamento</button><span class="inline" style="gap:8px"><button class="linkbtn" id="fDist" type="button" hidden>ajustar ao valor final</button><span class="sumline" id="fSum"></span></span></div>' +
        '<div class="df-partes" id="fPartes" hidden></div></div>' +
      '<div class="cbox" style="margin-top:12px"><h3>Comissão e m² efetivo</h3><div id="fFin"></div></div>' +
      '<label class="f" style="margin-top:12px">Observações do faturamento <span class="hint">(opcional)</span><textarea id="fObs" rows="2">' + esc(op.obs || '') + '</textarea></label>' +
    '</div><div><div id="dfWrap"></div>' +
      '<div class="wa-box" style="margin-top:12px"><div class="hd"><b>Para facilitar colocar no Grupo de Pagamentos</b>, copie e cole cada item separadamente e sem assinatura do WhatsApp:</div><div class="copy-list" id="fWa"></div>' +
      '<button class="btn tiny ghost" id="fWaAll" type="button" style="margin-top:10px">Copiar tudo de uma vez</button></div>' +
      '<p class="muted" style="margin:12px 0 0;font-size:12.5px">Depois de confirmar, a janela do faturamento abre com o botão <b>Baixar PDF de faturamento</b> (A4, no formato de nota), onde você escolhe os anexos.</p></div></div></div>' +
    '<div class="modal-f"><span class="err" id="fErr" style="margin-right:auto;align-self:center"></span><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="fOk">' + op.botao + '</button></div>',
    function (m, fechar) {
      var aj = { areaQtd: '', areaValor: '', areaRef: '', descExtra: '', obsInterna: '' }, alvo = o.valorFinal;
      var doc = op.doc, cadastro = !!op.cadastro;
      function dadosAj() { return C.temAjustes(aj) ? C.aplicarAjustes(o.dados, aj, S.cfg) : o.dados; }
      function rows() {
        var dv = doc.dividido, nm = function (i) { return esc(String(doc.tomadores[i] && doc.tomadores[i].nome || 'Pessoa ' + (i + 1)).split(' ')[0] || 'Pessoa ' + (i + 1)); };
        $('#fHead', m).innerHTML = '<div class="payrow fat' + (dv ? ' div' : '') + '" style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase"><span>Forma</span><span>Valor (R$)</span><span>Data</span>' + (dv ? '<span>Pago por</span>' : '') + '<span></span></div>';
        $('#fRows', m).innerHTML = pags.map(function (p, i) {
          return '<div class="payrow fat' + (dv ? ' div' : '') + '" data-p="' + i + '"><select data-pk="forma">' + formasOpts(p.forma) + '</select><input type="text" inputmode="decimal" data-pk="valor" value="' + esc(p.valor) + '"><input type="date" data-pk="data" value="' + esc(p.data) + '">' +
            (dv ? '<select data-pk="tomador" title="Quem paga este pagamento"><option value="0"' + (+p.tomador !== 1 ? ' selected' : '') + '>1 · ' + nm(0) + '</option><option value="1"' + (+p.tomador === 1 ? ' selected' : '') + '>2 · ' + nm(1) + '</option></select>' : '') +
            '<button class="ibtn del" type="button" data-pdel="' + i + '"' + (pags.length < 2 ? ' disabled' : '') + ' title="Remover">✕</button></div>';
        }).join('');
      }
      function desenharDoc() {
        var c = $('#dfCad', m); if (c) cadastro = c.checked;
        $('#dfWrap', m).innerHTML = NX.docFatHTML(doc, { cadastro: op.cadastro });
        c = $('#dfCad', m); if (c) c.checked = cadastro;
      }
      function atualizar() {
        var temAj = C.temAjustes(aj), a = C.analise(dadosAj(), S.cfg, pags.map(function (p) { return { forma: p.forma, valor: num(p.valor), data: p.data }; }), NX.usuarioPorId(o.vendedorId));
        alvo = a.final; $('#fAlvo', m).textContent = brl(a.final);
        var dif = Math.round((a.final - a.somaPag) * 100) / 100, ok = Math.abs(dif) < 0.01;
        var s = $('#fSum', m); s.textContent = 'Soma: ' + brl(a.somaPag) + (ok ? ' ✓' : dif > 0 ? ' · faltam ' + brl(dif) : ' · passou ' + brl(-dif)); s.classList.toggle('bad', !ok);
        $('#fDist', m).hidden = ok;
        $('#fAjRes', m).innerHTML = temAj ? '<span>Orçamento: <b>' + brl(o.valorFinal) + '</b> · ' + f2(o.area) + ' m²</span><span>Com ajustes: <b>' + brl(a.final) + '</b> · ' + f2(a.area) + ' m²' + (a.desc > 0 ? ' · desconto ' + brl(a.desc) : '') + '</span>' : '<span class="muted">Sem ajustes: fatura o valor do orçamento.</span>';
        var ag = C.agenda(a.pagamentos, S.cfg), porMes = {};
        ag.forEach(function (x) { porMes[x.mesComissao] = (porMes[x.mesComissao] || 0) + x.valor; });
        $('#fFin', m).innerHTML =
          '<div class="kv"><span>Valor final</span><b>' + brl(a.final) + '</b></div><div class="kv"><span>Custos fixos <small class="muted">(VT01 e fixos)</small></span><b>− ' + brl(a.fixos) + '</b></div>' +
          '<div class="kv"><span>Taxas da forma de pagamento</span><b>− ' + brl(a.taxas) + '</b></div><div class="kv"><span><b>Base da comissão</b></span><b>' + brl(a.baseComissao) + '</b></div>' +
          '<div class="kv"><span>m² efetivo <small class="muted">(ref. ' + brl(a.ref) + ')</small></span><b>' + (a.area > 0 ? brl(a.m2ef) : '—') + '</b></div>' +
          (a.precisaAutorizacao ? '<div class="verdict no" style="margin:6px 0">' + NX.IC.alerta + '<span>m² efetivo abaixo da referência — confirme a autorização da Diretoria.</span></div>' : '') +
          a.pagamentos.map(function (p, i) { return '<div class="kv" style="font-size:12px;color:var(--muted)"><span>' + (LETRAS[i] || i + 1) + '. ' + esc(p.forma) + ' · ' + NX.dataBR(p.data) + ' · ' + f2(p.comissaoPct) + '% / taxa ' + f2(p.taxaPct) + '%</span><span>' + brl(p.comissao) + '</span></div>'; }).join('') +
          '<div class="kv" style="font-size:14px"><span><b>Comissão</b> <small class="muted">(' + f2(NX.eDiretor() ? a.comissaoPct : a.comissaoPctExibido) + '% ' + NX.nomeBase(NX.eDiretor() || a.baseExibida === 'calculo' ? a.baseCalculo : a.baseExibida) + ')</small></span><b style="color:#126e64;font-size:16px">' + brl(a.comissao) + '</b></div>' +
          (op.antes != null ? '<div class="muted" style="font-size:12px">Antes da alteração: ' + brl(op.antes) + '</div>' : '') +
          (Object.keys(porMes).length ? '<div class="muted" style="font-size:12px;margin-top:6px">Recebimento da comissão: ' + Object.keys(porMes).sort().map(function (k) { return '<b>' + brl(porMes[k]) + '</b> em ' + NX.mesNome(k, true); }).join(' · ') + '</div>' : '');
        var itens = textoWhats({ cliente: o.cliente, telefone: o.telefone, valorFinal: a.final }, pags);
        $('#fWa', m).innerHTML = itens.map(function (it, i) { return '<div class="copy-row"><div class="t"><small>' + esc(it[0]) + '</small><span>' + esc(it[1] || '—') + '</span></div><button type="button" data-cp="' + i + '">Copiar</button></div>'; }).join('');
        $('#fWa', m)._itens = itens;
        var mot = $('#fMot', m);
        var obsAj = $('[data-aj="obsInterna"]', m); obsAj.classList.toggle('bad', temAj && aj.obsInterna.trim().length < 5);
        /* documento: obrigatórios e divisão entre 2 pessoas */
        var erroDoc = NX.docFatErro(doc, pags);
        $('#dfErr', m).textContent = erroDoc;
        var fp = $('#fPartes', m); fp.hidden = !doc.dividido;
        if (doc.dividido) {
          var ps = [0, 0]; pags.forEach(function (p) { ps[+p.tomador === 1 ? 1 : 0] += num(p.valor); });
          fp.innerHTML = ps.map(function (v, i) { return '<span><b>' + esc((doc.tomadores[i] && doc.tomadores[i].nome) || 'Pessoa ' + (i + 1)) + '</b> ' + brl(v) + (a.final > 0 ? ' · ' + f2(v / a.final * 100) + '%' : '') + '</span>'; }).join('');
        }
        $('#fOk', m).disabled = !ok || !!erroDoc || pags.some(function (p) { return !p.data || num(p.valor) <= 0; }) || (mot && mot.value.trim().length < 5) || (temAj && aj.obsInterna.trim().length < 5);
      }
      desenharDoc(); rows(); atualizar();
      m.addEventListener('input', function (e) {
        if (e.target.id === 'fMot') return atualizar();
        if (e.target.dataset.aj) { aj[e.target.dataset.aj] = e.target.value; return atualizar(); }
        if (e.target.dataset.dt || e.target.dataset.dd) { NX.docFatLer(m, doc); if (e.target.dataset.dt === 'nome' && doc.dividido) rowsNomes(); return atualizar(); }
        var r = e.target.closest('[data-p]'); if (!r) return; pags[+r.dataset.p][e.target.dataset.pk] = e.target.value; atualizar();
      });
      function rowsNomes() { $$('#fRows [data-pk="tomador"]', m).forEach(function (sel) { [0, 1].forEach(function (i) { sel.options[i].textContent = (i + 1) + ' · ' + (String(doc.tomadores[i].nome || '').split(' ')[0] || 'Pessoa ' + (i + 1)); }); }); }
      m.addEventListener('change', function (e) { if (e.target.dataset.pk === 'valor' && String(e.target.value).trim()) { var i = +e.target.closest('[data-p]').dataset.p; pags[i].valor = e.target.value = f2(num(e.target.value)); atualizar(); } });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.id === 'fAdd') { var soma = pags.reduce(function (s, p) { return s + num(p.valor); }, 0); pags.push({ forma: 'PIX', valor: f2(Math.max(0, alvo - soma)), data: NX.somaDias(h, 30), tomador: doc.dividido && !pags.some(function (p) { return +p.tomador === 1; }) ? 1 : 0 }); rows(); atualizar(); }
        else if (b.dataset.df === 'dividir') {
          NX.docFatLer(m, doc); doc.dividido = true; doc.tomadores.push({ nome: '', documento: '', telefone: '', email: '' });
          /* com um só pagamento, divide ao meio: metade de cada pessoa (dá para mudar os valores) */
          if (pags.length === 1) { var v = num(pags[0].valor), m1 = Math.round(v / 2 * 100) / 100; pags[0].valor = f2(m1); pags[0].tomador = 0; pags.push({ forma: pags[0].forma, valor: f2(Math.round((v - m1) * 100) / 100), data: pags[0].data, tomador: 1 }); }
          desenharDoc(); rows(); atualizar(); var n2 = $('[data-pessoa="1"] [data-dt="nome"]', m); if (n2) n2.focus();
        }
        else if (b.dataset.df === 'tirar') { NX.docFatLer(m, doc); doc.tomadores = doc.tomadores.slice(0, 1); doc.dividido = false; pags.forEach(function (p) { delete p.tomador; }); desenharDoc(); rows(); atualizar(); }
        else if (b.id === 'fDist') {
          var tot = pags.reduce(function (s, p) { return s + num(p.valor); }, 0), acum = 0;
          pags.forEach(function (p, i) { var v = i === pags.length - 1 ? Math.round((alvo - acum) * 100) / 100 : (tot > 0 ? Math.round(num(p.valor) / tot * alvo * 100) / 100 : Math.round(alvo / pags.length * 100) / 100); acum += v; p.valor = f2(v); });
          rows(); atualizar();
        }
        else if (b.dataset.pdel != null) { pags.splice(+b.dataset.pdel, 1); rows(); atualizar(); }
        else if (b.dataset.cp != null) NX.copiar(String($('#fWa', m)._itens[+b.dataset.cp][1] || ''), b);
        else if (b.id === 'fWaAll') NX.copiar($('#fWa', m)._itens.map(function (it) { return it[1]; }).join('\n'), b);
        else if (b.id === 'fOk') {
          b.disabled = true; $('#fErr', m).textContent = '';
          NX.docFatLer(m, doc); var cad = $('#dfCad', m);
          op.confirmar(pags.map(function (p) { var x = { forma: p.forma, valor: num(p.valor), data: p.data }; if (doc.dividido) x.tomador = +p.tomador === 1 ? 1 : 0; return x; }), $('#fObs', m).value, $('#fMot', m) ? $('#fMot', m).value.trim() : '', C.temAjustes(aj) ? aj : null, NX.docFatLimpo(doc), !!(cad && cad.checked))
            .then(function () { fechar(); })
            .catch(function (err) { b.disabled = false; $('#fErr', m).textContent = err.message; });
        }
      });
    });
}
function reabrirTela(orcId) {
  if (NX.rotaAtual() === 'historico') NX.paginas.historico($('#view'));
  else if (NX.rotaAtual() === 'comissoes') NX.paginas.comissoes($('#view'));
  else if (NX.rotaAtual() === 'proposta' && NX.proposta.meta() && NX.proposta.meta().id === orcId) NX.proposta.abrir(orcId);
}
NX.faturar = function (id) {
  var o = S.orcs.filter(function (x) { return x.id === id; })[0];
  if (!o) return NX.toast('Orçamento não encontrado', true);
  if (o.status === 'faturado') return NX.toast('Este orçamento já foi faturado.', true);
  if (S.orcs.some(function (x) { return x.grupo === o.grupo && x.id !== o.id && x.status === 'faturado'; })) return NX.toast('Outra versão deste orçamento já foi faturada.', true);
  var a0 = C.analise(o.dados, S.cfg, null, NX.usuarioPorId(o.vendedorId)), h = NX.hoje();
  modalPagamentos({
    orc: o, titulo: 'Faturar projeto', botao: 'Confirmar faturamento',
    pags: a0.pagamentos.map(function (p) { return { forma: p.forma, valor: f2(p.valor), data: h }; }),
    doc: NX.docFatPadrao(o, null), cadastro: !!NX.clienteDoFat({ cliente: o.cliente, telefone: o.telefone, orcamentoId: o.id }, o).id,
    aviso: o.validade && o.validade < h ? '<div class="verdict no" style="margin-bottom:12px">' + NX.IC.alerta + '<span>A validade deste orçamento venceu em ' + NX.dataBR(o.validade) + '. Confira se as condições ainda valem antes de faturar.</span></div>' : '',
    confirmar: function (pags, obs, motivo, ajustes, doc, cadastro) {
      return NX.api('faturar', { id: o.id, pagamentos: pags, obs: obs, ajustes: ajustes, doc: doc }).then(function (r) {
        NX.atualizarLocal(r.orcamento); S.fats.push(r.faturamento);
        if (cadastro) NX.completarCliente(o, doc);
        reabrirTela(o.id);
        (NX.festa ? NX.festa(r.faturamento) : Promise.resolve()).then(function () { NX.verFaturamento(r.faturamento.id); });
      });
    }
  });
};
NX.alterarFaturamento = function (fid) {
  var f = S.fats.filter(function (x) { return x.id === fid; })[0]; if (!f) return;
  var o = S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0];
  if (!o) return NX.toast('Orçamento deste faturamento não encontrado.', true);
  modalPagamentos({
    orc: o, titulo: 'Alterar faturamento', botao: 'Salvar alteração', motivo: true, obs: f.obs, antes: f.comissao,
    pags: (f.pagamentos || []).map(function (p) { return { forma: p.forma, valor: f2(p.valor), data: p.data, tomador: p.tomador }; }),
    doc: NX.docFatPadrao(o, f),
    aviso: '<div class="verdict ok" style="margin-bottom:12px;background:#eef6fb;color:#1c5bb0">' + NX.IC.historico.replace('<svg', '<svg style="stroke:currentColor;fill:none;stroke-width:2"') + '<span>A alteração recalcula taxas e comissão com a configuração atual da Diretoria e fica registrada no histórico deste faturamento.</span></div>',
    confirmar: function (pags, obs, motivo, ajustes, doc) {
      return NX.api('alterarFaturamento', { id: fid, pagamentos: pags, obs: obs, motivo: motivo, ajustes: ajustes, doc: doc }).then(function (r) {
        var i = S.fats.findIndex(function (x) { return x.id === fid; }); S.fats[i] = r.faturamento;
        if (r.orcamento) NX.atualizarLocal(r.orcamento);
        NX.toast('Faturamento alterado e registrado no histórico');
        reabrirTela(o.id); NX.verFaturamento(fid);
      });
    }
  });
};
NX.excluirFaturamento = function (fid) {
  var f = S.fats.filter(function (x) { return x.id === fid; })[0]; if (!f) return;
  NX.modal('<div class="modal-h"><div><h2>Excluir faturamento</h2><p>' + esc(f.cliente || '') + ' · ' + esc(f.numero || '') + ' ' + esc(versaoFat(f)) + ' · ' + brl(f.valorFinal) + ' · comissão ' + brl(f.comissao) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="verdict no" style="margin-bottom:12px">' + NX.IC.alerta + '<span>O faturamento sai das comissões e das previsões. O orçamento volta para <b>' + (S.orcs.filter(function (o) { return o.id === f.orcamentoId; }).map(function (o) { return o.pdfEm ? 'PDF baixado' : 'Rascunho'; })[0] || 'o status anterior') + '</b> e pode ser faturado de novo. A exclusão fica registrada na planilha com o motivo.</span></div>' +
    '<label class="f"><span>Motivo da exclusão <span style="color:var(--danger)">*</span></span><textarea id="xMot" rows="3" placeholder="Ex.: cliente desistiu; faturado por engano"></textarea></label><div class="err" id="xErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn danger" id="xOk" type="button" disabled>Excluir faturamento</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '600px';
      var mot = $('#xMot', m), b = $('#xOk', m);
      setTimeout(function () { mot.focus(); }, 50);
      mot.addEventListener('input', function () { b.disabled = mot.value.trim().length < 5; });
      b.onclick = function () {
        b.disabled = true; $('#xErr', m).textContent = '';
        NX.api('excluirFaturamento', { id: fid, motivo: mot.value.trim() }).then(function (r) {
          S.fats = S.fats.filter(function (x) { return x.id !== fid; });
          if (r.orcamento) NX.atualizarLocal(r.orcamento);
          fechar(); NX.toast('Faturamento excluído. O orçamento voltou a ficar disponível para faturar.');
          reabrirTela(f.orcamentoId);
        }).catch(function (e) { b.disabled = false; $('#xErr', m).textContent = e.message; });
      };
    });
};
/* editar só os dados do documento (tomadores, endereço, quem paga cada pagamento) — não muda valores nem comissão */
NX.editarDocFat = function (fid) {
  var f = S.fats.filter(function (x) { return x.id === fid; })[0]; if (!f) return;
  var o = S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0], doc = NX.docFatPadrao(o, f), pg = (f.pagamentos || []).map(function (p) { return { tomador: +p.tomador === 1 ? 1 : 0, valor: p.valor }; });
  NX.modal('<div class="modal-h"><div><h2>Dados do documento de faturamento</h2><p>' + esc(f.cliente || '') + ' · ' + esc(f.numero || '') + ' · ' + brl(f.valorFinal) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div id="edDoc"></div><div class="cbox" id="edPag" style="margin-top:12px" hidden></div></div>' +
    '<div class="modal-f"><span class="err" id="edErr" style="margin-right:auto;align-self:center"></span><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="edOk" type="button">Salvar dados</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '640px';
      var desenhar = function () {
        $('#edDoc', m).innerHTML = NX.docFatHTML(doc, {});
        var bx = $('#edPag', m); bx.hidden = !doc.dividido;
        if (doc.dividido) bx.innerHTML = '<h3>Quem paga cada pagamento</h3>' + (f.pagamentos || []).map(function (p, i) {
          return '<div class="kv"><span><b>' + (LETRAS[i] || i + 1) + '.</b> ' + esc(p.forma) + ' · ' + NX.dataBR(p.data) + ' · <b>' + brl(p.valor) + '</b></span><select data-pg="' + i + '"><option value="0"' + (pg[i].tomador !== 1 ? ' selected' : '') + '>Pessoa 1</option><option value="1"' + (pg[i].tomador === 1 ? ' selected' : '') + '>Pessoa 2</option></select></div>';
        }).join('') + ((f.pagamentos || []).length < 2 ? '<p class="muted" style="font-size:12.5px;margin:6px 0 0">Só há um pagamento. Para dividir o valor entre as duas pessoas, use <b>Alterar faturamento</b> e separe em dois pagamentos.</p>' : '');
        checar();
      };
      var checar = function () { var e = NX.docFatErro(doc, pg); $('#dfErr', m).textContent = e; $('#edOk', m).disabled = !!e; };
      desenhar();
      m.addEventListener('input', function (e) { if (e.target.dataset.dt || e.target.dataset.dd) { NX.docFatLer(m, doc); checar(); } });
      m.addEventListener('change', function (e) { if (e.target.dataset.pg != null) { pg[+e.target.dataset.pg].tomador = +e.target.value; checar(); } });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.df === 'dividir') { NX.docFatLer(m, doc); doc.dividido = true; doc.tomadores.push({ nome: '', documento: '', telefone: '', email: '' }); if (pg.length > 1 && !pg.some(function (p) { return p.tomador === 1; })) pg[pg.length - 1].tomador = 1; desenhar(); }
        else if (b.dataset.df === 'tirar') { NX.docFatLer(m, doc); doc.tomadores = doc.tomadores.slice(0, 1); doc.dividido = false; desenhar(); }
        else if (b.id === 'edOk') {
          NX.docFatLer(m, doc); b.disabled = true; $('#edErr', m).textContent = '';
          NX.api('docFaturamento', { id: fid, doc: NX.docFatLimpo(doc), pagadores: pg.map(function (p) { return p.tomador; }) }).then(function (r) {
            var i = S.fats.findIndex(function (x) { return x.id === fid; }); S.fats[i] = r.faturamento;
            fechar(); NX.toast('Dados do documento salvos'); NX.verFaturamento(fid);
          }).catch(function (er) { b.disabled = false; $('#edErr', m).textContent = er.message; });
        }
      });
    });
};
NX.verFaturamento = function (fid) {
  var f = S.fats.filter(function (x) { return x.id === fid; })[0]; if (!f) return;
  var oF = S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0], docF = NX.docFatPadrao(oF, f), divF = !!(docF.dividido && docF.tomadores[1]), partesF = divF ? NX.partesFat(f) : null;
  var itens = textoWhats(f, f.pagamentos || []), porMes = {}, hist = (f.historico || []).slice().reverse();
  (f.agenda || []).forEach(function (x) { porMes[x.mesComissao] = (porMes[x.mesComissao] || 0) + x.valor; });
  var resumoPag = function (l) { return (l || []).map(function (p) { return esc(p.forma) + ' ' + brl(p.valor); }).join(' + '); };
  NX.modal('<div class="modal-h"><div><h2>Faturamento · ' + esc(f.cliente || '') + '</h2><p>' + esc(f.numero || '') + ' ' + esc(versaoFat(f)) + ' · faturado em ' + NX.dataBR(String(f.faturadoEm).slice(0, 10)) + (f.faturadoPor ? ' por ' + esc(f.faturadoPor) : '') + (f.alteradoEm ? ' · alterado em ' + NX.dataBR(String(f.alteradoEm).slice(0, 10)) : '') + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="fat-grid"><div><div class="cbox"><h3>Pagamentos</h3>' + (f.pagamentos || []).map(function (p, i) {
      return '<div class="kv"><span><b>' + (LETRAS[i] || i + 1) + '.</b> ' + esc(p.forma) + ' · ' + NX.dataBR(p.data) + (divF ? ' · <span class="tag ok">pessoa ' + (+p.tomador === 1 ? 2 : 1) + '</span>' : '') + (p.comissao != null ? '<br><small class="muted">comissão ' + brl(p.comissao) + (p.comissaoPct != null ? ' (' + f2(p.comissaoPct) + '%' + (p.taxaPct ? ', taxa ' + f2(p.taxaPct) + '%' : '') + ')' : '') + '</small>' : '') + '</span><b>' + brl(p.valor) + '</b></div>';
    }).join('') + '</div>' +
      '<div class="cbox" style="margin-top:12px"><h3>Documento de faturamento' + (divF ? ' <span class="tag alerta">dividido entre 2 pessoas</span>' : '') + '</h3>' +
        docF.tomadores.map(function (t, i) {
          var dg = NX.digitos(t.documento);
          return '<div class="df-res"><b>' + (divF ? (i + 1) + '. ' : '') + esc(t.nome || '-') + (divF ? ' <span class="muted">· ' + brl(partesF[i].valor) + ' (' + f2(partesF[i].pct) + '%)</span>' : '') + '</b><span>Telefone ' + esc(t.telefone || '-') + ' · CPF/CNPJ ' + esc(dg ? NX.docFmt(dg) : '-') + ' · E-mail ' + esc(t.email || '-') + '</span></div>';
        }).join('') +
        '<div class="df-res"><span><b>Aplicação:</b> ' + esc(docF.endereco || '-') + '</span></div>' +
        (!f.doc ? '<p class="muted" style="font-size:12px;margin:6px 0 0">Dados tirados do cadastro do cliente. Confira e complete antes de baixar o PDF.</p>' : '') +
        '<button class="btn tiny ghost" id="vDoc" type="button" style="margin-top:8px">Editar dados do documento</button></div>' +
      '<div class="cbox" style="margin-top:12px"><h3>Comissão</h3>' +
      '<div class="kv"><span>Valor final</span><b>' + brl(f.valorFinal) + '</b></div><div class="kv"><span>Taxas da máquina</span><b>− ' + brl(f.taxas) + '</b></div>' +
      (f.baseComissao != null ? '<div class="kv"><span>Custos fixos</span><b>− ' + brl(f.fixos) + '</b></div><div class="kv"><span>Base da comissão</span><b>' + brl(f.baseComissao) + '</b></div>' : '<div class="kv"><span>Valor líquido <small class="muted">(regra antiga)</small></span><b>' + brl(f.liquido) + '</b></div>') + '<div class="kv"><span>m² efetivo</span><b>' + (f.area > 0 ? brl(f.m2Efetivo) : '—') + '</b></div>' +
      '<div class="kv"><span><b>Comissão</b> (' + NX.pctComissaoFat(f) + ')</span><b style="color:#126e64">' + brl(f.comissao) + '</b></div>' +
      '<div class="muted" style="font-size:12px;margin-top:6px">Recebimento: ' + Object.keys(porMes).sort().map(function (k) { return '<b>' + brl(porMes[k]) + '</b> em ' + NX.mesNome(k, true); }).join(' · ') + '</div></div>' +
      (f.obs ? '<p class="muted" style="font-size:13px">Obs.: ' + esc(f.obs) + '</p>' : '') +
      ((f.ajustes || []).length ? '<div class="cbox" style="margin-top:12px;border-color:#f1cf7a;background:#fffbf0"><h3 style="color:#8a5300">Ajustes no faturamento</h3>' + f.ajustes.map(function (x) {
        return '<div class="hist-item" style="border-left-color:#f1cf7a;background:#fff"><div class="hd"><b>' + NX.dataBR(String(x.em).slice(0, 10)) + '</b> · ' + esc(x.por || '') + '</div><div class="dif">' +
          (x.areaQtd > 0 ? '<span>+ ' + f2(x.areaQtd) + ' m²' + (x.areaRef ? ' (' + esc(x.areaRef) + ')' : '') + (x.areaValor > 0 ? ' a ' + brl(x.areaValor) + '/m²' : '') + '</span>' : '') +
          (x.descExtra > 0 ? '<span>− ' + brl(x.descExtra) + ' de desconto a mais</span>' : '') + '</div><div class="mot">Obs. interna: “' + esc(x.obsInterna) + '”</div></div>';
      }).join('') + '</div>' : '') +
      '<div class="cbox" style="margin-top:12px"><h3>Histórico de alterações</h3>' + (hist.length ? '<div class="hist-list">' + hist.map(function (h) {
        return '<div class="hist-item"><div class="hd"><b>' + NX.dataBR(String(h.em).slice(0, 10)) + ' ' + String(new Date(h.em).toTimeString()).slice(0, 5) + '</b> · ' + esc(h.por || '') + '</div>' +
          '<div class="mot">“' + esc(h.motivo) + '”</div>' +
          '<div class="dif"><span>Antes: ' + resumoPag(h.antes && h.antes.pagamentos) + ' · comissão ' + brl(h.antes && h.antes.comissao) + '</span><span>Depois: ' + resumoPag(h.depois && h.depois.pagamentos) + ' · comissão ' + brl(h.depois && h.depois.comissao) + '</span></div></div>';
      }).join('') + '</div>' : '<p class="muted" style="margin:0;font-size:12.5px">Nenhuma alteração. O faturamento está como foi registrado.</p>') + '</div>' +
    '</div><div><div class="wa-box"><div class="hd"><b>Para facilitar colocar no Grupo de Pagamentos</b>, copie e cole cada item separadamente e sem assinatura do WhatsApp:</div><div class="copy-list">' +
      itens.map(function (it, i) { return '<div class="copy-row"><div class="t"><small>' + esc(it[0]) + '</small><span>' + esc(it[1] || '—') + '</span></div><button type="button" data-cp="' + i + '">Copiar</button></div>'; }).join('') +
      '</div><button class="btn tiny ghost" data-all type="button" style="margin-top:10px">Copiar tudo de uma vez</button></div>' +
      '<div class="cbox fat-pdf" style="margin-top:12px"><h3>PDF de faturamento <span class="tag valido">A4 · formato de nota</span></h3>' +
        '<p class="muted" style="margin:-4px 0 10px;font-size:12.5px">Cliente, itens, valores, pagamentos e informações complementares. Marque o que vai anexado depois das páginas do faturamento:</p>' +
        '<div class="anx-list" id="vAnx">' + NX.anexosFatHTML(NX.anexosFatPadrao()) + '</div>' +
        '<label class="f" style="margin-top:10px">Anexar PDF do computador <span class="hint">(só neste arquivo, não vai para a biblioteca)</span><input type="file" id="vAnxArq" accept="application/pdf,.pdf" multiple></label>' +
        (divF ? '<div class="inline" style="margin-top:10px;flex-wrap:wrap;gap:6px">' + docF.tomadores.map(function (t, i) { return '<button class="btn primary small" type="button" data-vpdf="' + i + '">PDF · ' + esc(String(t.nome || 'Pessoa ' + (i + 1)).split(' ')[0]) + '</button>'; }).join('') + '<button class="btn ghost small" type="button" data-vpdf="ambos">Os dois (1 arquivo)</button></div>'
          : '<button class="btn primary small" id="vPdf" type="button" style="margin-top:10px">Baixar PDF de faturamento</button>') + '</div></div></div></div>' +
    '<div class="modal-f"><button class="btn danger" id="vDel" type="button" style="margin-right:auto">Excluir faturamento</button><button class="btn ghost" id="vAlt" type="button">Alterar faturamento</button><button class="btn primary" data-fechar>Fechar</button></div>',
    function (m, fechar) {
      m.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.cp != null) NX.copiar(String(itens[+b.dataset.cp][1] || ''), b);
        else if (b.hasAttribute('data-all')) NX.copiar(itens.map(function (it) { return it[1]; }).join('\n'), b);
        else if (b.id === 'vPdf' || b.dataset.vpdf != null) NX.pdfFaturamento(fid, $$('#vAnx [data-anx]', m).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.anx; }), Array.prototype.slice.call($('#vAnxArq', m).files || []), b.dataset.vpdf === 'ambos' || b.dataset.vpdf == null ? 'ambos' : +b.dataset.vpdf);
        else if (b.id === 'vDoc') { fechar(); NX.editarDocFat(fid); }
        else if (b.id === 'vAlt') { fechar(); NX.alterarFaturamento(fid); }
        else if (b.id === 'vDel') { fechar(); NX.excluirFaturamento(fid); }
      });
    });
};
})();
