/* Sistema Nanolux · SOMMAR — Metas e indicadores: cada pessoa contra a meta (referências do painel
   SOMMAR Inteligência Comercial: 40 atividades e 15 ligações por dia, 10 análises por semana,
   faturamento por mês). Só a Diretoria e quem tem o módulo "metas" liberado veem. */
(function () {
'use strict';
var NX = window.NX;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, brl = NX.brl;
var P = { periodo: 'hoje' };
var NOMES = { hoje: 'Hoje', semana: 'Esta semana', mes: 'Este mês' };

/* histórico das metas: cada versão vale a partir de uma data (pode ser no passado) até a véspera da próxima */
function histHtml(hist) {
  hist = (hist || []).slice().sort(function (a, b) { return b.desde.localeCompare(a.desde); });
  if (!hist.length) return '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Ainda sem histórico: a primeira vez que salvar, as metas atuais viram a versão inicial.</p>';
  var hoje = NX.hoje(), vale = hist.filter(function (h) { return h.desde <= hoje; })[0];
  return '<h4 style="margin:14px 0 6px;font-size:14px">Histórico das metas</h4><div class="tbl-wrap"><table class="t"><thead><tr><th>Vale a partir de</th><th class="right">Atividades/dia</th><th class="right">Ligações/dia</th><th class="right">Clientes/dia</th><th class="right">Faturamento/mês</th><th>Metas por pessoa</th><th>Salvo por</th><th></th></tr></thead><tbody>' +
    hist.map(function (h) {
      var v = h.valores || {}, np = Object.keys(h.porPessoa || {}).length;
      return '<tr' + (h === vale ? ' style="background:rgba(7,157,187,.08)"' : '') + '><td class="nowrap"><b>' + (h.desde === '2000-01-01' ? 'início' : esc(NX.dataBR(h.desde))) + '</b>' + (h === vale ? ' <span class="tag mt-ok">vale hoje</span>' : h.desde > hoje ? ' <span class="tag">futura</span>' : '') + '</td>' +
        '<td class="right">' + esc(v.atividadesDia) + '</td><td class="right">' + esc(v.ligacoesDia) + '</td><td class="right">' + esc(v.clientesDia) + '</td><td class="right">' + brl(+v.faturamentoMes || 0) + '</td>' +
        '<td>' + (np ? np + ' pessoa(s) com meta própria' : '<span class="muted">—</span>') + '</td><td class="muted">' + esc(h.por || '') + '</td>' +
        '<td class="nowrap"><button class="btn tiny ghost" type="button" data-hver="' + esc(h.desde) + '">Editar</button>' + (h.desde !== '2000-01-01' ? ' <button class="btn tiny ghost" type="button" data-hdel="' + esc(h.desde) + '">Apagar</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="muted" style="font-size:12px;margin:6px 0 0">Para corrigir um período que já passou, escolha a data em "Vale a partir de" antes de salvar. Os números de Metas e indicadores passam a usar a meta que valia em cada dia.</p>';
}
/* liga o formulário de metas (Diretoria ou página Metas): data de início, editar e apagar versões */
NX.metasHistorico = function (el, r, campos, recarregar) {
  var box = el.querySelector('[data-mhist]'); if (box) box.innerHTML = histHtml(r.historico);
  NX.$$('[data-hver]', el).forEach(function (b) { b.onclick = function () {
    var h = (r.historico || []).filter(function (x) { return x.desde === b.dataset.hver; })[0]; if (!h) return;
    var d = el.querySelector('[data-mdesde]'); if (d) d.value = h.desde === '2000-01-01' ? '2000-01-01' : h.desde;
    campos(h); NX.toast('Versão carregada no formulário. Ajuste e salve.');
  }; });
  NX.$$('[data-hdel]', el).forEach(function (b) { b.onclick = function () {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmar'; return; }
    NX.api('crmSalvarMetas', { apagarDesde: b.dataset.hdel, periodo: P.periodo }).then(function () { NX.toast('Versão apagada'); recarregar(); }).catch(function (e) { NX.toast(e.message, true); });
  }; });
};
NX.metasDesdeHtml = function () { return '<label class="f" style="max-width:220px">Vale a partir de<input type="date" data-mdesde value="' + NX.hoje() + '"></label>'; };
function cor(pct) { return pct == null ? '' : pct >= 1 ? 'ok' : pct >= 0.6 ? 'amber' : 'red'; }
function barra(v, meta, fmt) {
  var pct = meta ? v / meta : null, w = pct == null ? 0 : Math.min(100, Math.round(pct * 100));
  return '<div class="mt-cel"><b>' + (fmt ? fmt(v) : v) + '</b><span class="muted"> / ' + (meta ? (fmt ? fmt(meta) : Math.round(meta)) : '—') + '</span>' +
    '<div class="mt-bar ' + cor(pct) + '"><i style="width:' + w + '%"></i></div></div>';
}
NX.paginas.metas = function (view) {
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Metas e indicadores</h1><div class="sub">O que cada pessoa fez no período contra a meta que valia em cada dia. Atividade = por cliente e por dia: mensagem enviada, ligação, orçamento feito, medição, visita ou aplicação.</div></div>' +
    '<div class="actions"><div class="seg" id="mtPer">' + Object.keys(NOMES).map(function (k) { return '<button type="button" data-per="' + k + '"' + (P.periodo === k ? ' class="on"' : '') + '>' + NOMES[k] + '</button>'; }).join('') + '</div></div></div>' +
    '<div id="mtCorpo"><div class="muted" style="padding:18px">Carregando…</div></div></div>';
  $$('#mtPer [data-per]').forEach(function (b) { b.onclick = function () { P.periodo = b.dataset.per; NX.paginas.metas(view); }; });
  NX.api('crmMetas', { periodo: P.periodo }).then(function (r) { desenhar(r); }).catch(function (e) { $('#mtCorpo').innerHTML = '<p class="err" style="padding:18px">' + esc(e.message) + '</p>'; });
};
function desenhar(r) {
  var dias = r.diasUteis, m = r.metas, per = r.periodo;
  /* meta do período: diária × dias úteis; faturamento: mensal proporcional aos dias úteis */
  var fator = function (k, meta, p) { var mp = p && p.metaPeriodo; if (k === 'faturamentoMes') return per === 'mes' ? (mp ? mp.faturamentoMes : meta) : null; if (mp) return k === 'atividadesDia' ? mp.atividades : k === 'ligacoesDia' ? mp.ligacoes : mp.clientes; return meta * dias; };
  var lim = m.automaticasLimite, aten = m.automaticasAtencao;
  var linhas = r.pessoas.map(function (p) {
    var n = p.numeros, me = p.meta, ap = n.automaticasPct;
    return '<tr><td><b>' + esc(p.nome) + '</b><div class="muted" style="font-size:12px">' + esc(p.papel) + '</div></td>' +
      '<td>' + barra(n.atividades, fator('atividadesDia', me.atividadesDia, p)) + '</td>' +
      '<td>' + barra(n.ligacoes, fator('ligacoesDia', me.ligacoesDia, p)) + '</td>' +
      '<td>' + barra(n.clientes, per === 'hoje' ? me.clientesDia : null) + '</td>' +
      '<td class="right">' + n.mensagens + '</td>' +
      '<td><span class="tag ' + (ap == null ? '' : ap >= lim ? 'mt-red' : ap >= aten ? 'alerta' : 'mt-ok') + '">' + (ap == null ? '—' : ap + '%') + '</span></td>' +
      '<td>' + (per === 'mes' ? barra(n.faturamento, fator('faturamentoMes', me.faturamentoMes, p), brl) : '<b>' + brl(n.faturamento) + '</b>') + '</td>' +
      '<td class="right">' + (n.semAgenda ? '<span class="tag alerta" title="Clientes dessa pessoa, em fase aberta, sem próxima atividade agendada">⚠ ' + n.semAgenda + '</span>' : '0') + '</td>' +
      '<td class="right">' + (n.agendadasPorOutros ? '<span class="tag" title="Atividades em aberto dessa pessoa que foram agendadas por outra pessoa (ex.: gestão)">' + n.agendadasPorOutros + '</span>' : '0') + '</td></tr>';
  }).join('');
  var html = '<p class="muted" style="margin:0 0 10px">' + esc(NOMES[per]) + ' · ' + dias + ' dia(s) útil(eis) desde ' + NX.dataBR(r.inicio) + '. Verde: meta batida · amarelo: 60% ou mais · vermelho: abaixo de 60%.</p>' +
    '<div class="card" style="padding:0"><div class="tbl-wrap"><table class="t mt-t"><thead><tr><th>Pessoa</th><th>Atividades</th><th>Ligações</th><th>Clientes falados' + (per === 'hoje' ? '' : ' (sem meta no período)') + '</th><th class="right">Mensagens</th><th title="Respostas rápidas ou textos repetidos">Automáticas</th><th>Faturamento' + (per === 'mes' ? '' : ' (meta mensal)') + '</th><th class="right" title="Clientes em fase aberta sem próxima atividade agendada">Nada agendado</th><th class="right" title="Atividades em aberto agendadas por outra pessoa para ela">Agendadas por outros</th></tr></thead><tbody>' +
    (linhas || '<tr><td colspan="9" class="muted">Ninguém ativo.</td></tr>') + '</tbody></table></div></div>';
  var fm = NX.fmtMin || function (m) { return m == null ? '—' : m + ' min'; };
  html += '<div class="card" style="padding:0;margin-top:14px"><div style="padding:12px 16px 0"><h3 style="margin:0;font-size:15px">Tempo até a primeira resposta dos leads</h3><p class="muted" style="margin:4px 0 8px;font-size:12.5px">Do cadastro do lead (formulário, Meta ou cadastro no CRM) até a primeira mensagem enviada ou ligação registrada. "Horário comercial" conta só o tempo dentro do expediente definido em Diretoria → CRM. Leads cadastrados ' + esc(NOMES[per].toLowerCase()) + '.</p></div>' +
    '<div class="tbl-wrap"><table class="t mt-t"><thead><tr><th>Pessoa</th><th class="right">Leads</th><th class="right">Respondidos</th><th class="right">Aguardando</th><th class="right">Mediana (total)</th><th class="right">Mediana (horário comercial)</th><th class="right">Até 15 min (comercial)</th><th class="right">Ligação / mensagem</th></tr></thead><tbody>' +
    r.pessoas.filter(function (p) { return p.resposta && p.resposta.leads; }).map(function (p) {
      var x = p.resposta, cor = x.medianaUteisMin == null ? '' : x.medianaUteisMin <= 15 ? 'mt-ok' : x.medianaUteisMin <= 60 ? 'alerta' : 'mt-red';
      return '<tr><td><b>' + esc(p.nome) + '</b></td><td class="right">' + x.leads + '</td><td class="right">' + x.respondidos + '</td><td class="right">' + (x.aguardando ? '<span class="tag mt-red">' + x.aguardando + '</span>' : '0') + '</td>' +
        '<td class="right">' + fm(x.medianaMin) + '</td><td class="right"><span class="tag ' + cor + '">' + fm(x.medianaUteisMin) + '</span></td><td class="right">' + (x.ate15Pct == null ? '—' : x.ate15Pct + '%') + '</td><td class="right">' + x.porLigacao + ' / ' + x.porMensagem + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (r.pessoas.some(function (p) { return p.resposta && p.resposta.leads; }) ? '' : '<p class="muted" style="padding:0 16px 12px">Nenhum lead novo no período.</p>') + '</div>';
  /* banco de horas: sessões no HUB + extensão e os alertas de 2 h sem atividade com a resposta da pessoa */
  var hm = NX.sessaoHm || function (m) { return m + ' min'; }, RESP = { folga: 'Precisei de uma folga', dificuldade: 'Estou com dificuldade', outra: 'Estava em outra tarefa' };
  var comHoras = r.pessoas.filter(function (p) { return p.monitorado || (p.horas && p.horas.sessoes); });
  html += '<div class="card" style="padding:0;margin-top:14px"><div style="padding:12px 16px 0"><h3 style="margin:0;font-size:15px">Banco de horas</h3><p class="muted" style="margin:4px 0 8px;font-size:12.5px">Tempo ativo no HUB SOMMAR e na extensão do WhatsApp (os dois contam juntos). Sessão = uso sem interrupção; mais de 30 min sem atividade pausa a sessão e pede a senha. Atividades = as mesmas de cima (por cliente e por dia).</p></div>' +
    '<div class="tbl-wrap"><table class="t mt-t"><thead><tr><th>Pessoa</th><th class="right">Dias</th><th class="right">Sessões</th><th class="right">Horas ativas</th><th class="right">Média por sessão</th><th class="right">Pausas por inatividade</th><th class="right">Atividades</th><th class="right">Tempo por atividade</th></tr></thead><tbody>' +
    (comHoras.map(function (p) {
      var h = p.horas || {};
      return '<tr><td><b>' + esc(p.nome) + '</b></td><td class="right">' + (h.dias || 0) + '</td><td class="right">' + (h.sessoes || 0) + '</td><td class="right"><b>' + hm(h.minutos || 0) + '</b></td><td class="right">' + (h.mediaSessaoMin == null ? '—' : hm(h.mediaSessaoMin)) + '</td>' +
        '<td class="right">' + (h.pausas ? '<span class="tag alerta">' + h.pausas + '</span>' : '0') + '</td><td class="right">' + (h.atividades || 0) + '</td><td class="right">' + (h.minPorAtividade == null ? '—' : String(h.minPorAtividade).replace('.', ',') + ' min') + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="muted">Nenhuma sessão no período.</td></tr>') + '</tbody></table></div>' +
    '<div style="padding:12px 16px 0"><h3 style="margin:0;font-size:14px">Alertas de 2 h sem atividade</h3><p class="muted" style="margin:4px 0 8px;font-size:12.5px">Das 9h às 12h e das 14h às 18h, de segunda a sexta. A pessoa responde se precisou de folga, se está com dificuldade ou se estava em outra tarefa.</p></div>' +
    ((r.ausencias || []).length ? '<div class="tbl-wrap"><table class="t mt-t"><thead><tr><th>Quando</th><th>Pessoa</th><th class="right">Sem atividade</th><th>Resposta</th></tr></thead><tbody>' + r.ausencias.map(function (a) {
      var d = new Date(a.em), q = NX.dataBR(d) + ' ' + NX.pad(d.getHours()) + ':' + NX.pad(d.getMinutes());
      return '<tr><td class="nowrap">' + q + '</td><td>' + esc(a.usuario) + '</td><td class="right">' + hm(a.minutos) + '</td><td>' + (a.resposta ? '<b>' + esc(RESP[a.resposta.tipo] || a.resposta.tipo) + '</b>' + (a.resposta.texto ? ' · ' + esc(a.resposta.texto) : '') : '<span class="tag mt-red">sem resposta</span>') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="muted" style="padding:0 16px 12px">Nenhum alerta no período.</p>') + '</div>';
  if (r.podeEditar) {
    html += '<details class="card mt-cfg" style="margin-top:14px;padding:14px 16px"><summary><b>Ajustar metas</b> <span class="muted">(só a Diretoria)</span></summary>' +
      '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr));margin-top:10px">' +
      [['atividadesDia', 'Atividades por dia'], ['ligacoesDia', 'Ligações por dia'], ['clientesDia', 'Clientes falados por dia'], ['analisesSemana', 'Análises por semana'], ['faturamentoMes', 'Faturamento por mês (R$)'], ['automaticasAtencao', 'Automáticas: amarelo a partir de (%)'], ['automaticasLimite', 'Automáticas: vermelho a partir de (%)']]
        .map(function (x) { return '<label class="f">' + x[1] + '<input type="number" min="0" data-meta="' + x[0] + '" value="' + esc(m[x[0]]) + '"></label>'; }).join('') + '</div>' +
      '<h3 style="margin:14px 0 6px;font-size:14px">Meta própria por pessoa <span class="muted" style="font-weight:400">(vazio = usa a meta geral)</span></h3><div class="tbl-wrap"><table class="t"><thead><tr><th>Pessoa</th><th>Atividades/dia</th><th>Ligações/dia</th><th>Clientes/dia</th><th>Faturamento/mês</th></tr></thead><tbody>' +
      r.pessoas.map(function (p) { var o = (m.porPessoa || {})[p.id] || {}; return '<tr data-pessoa="' + esc(p.id) + '"><td>' + esc(p.nome) + '</td>' + ['atividadesDia', 'ligacoesDia', 'clientesDia', 'faturamentoMes'].map(function (k) { return '<td><input type="number" min="0" data-pk="' + k + '" value="' + esc(o[k] != null ? o[k] : '') + '" placeholder="' + esc(m[k]) + '" style="width:110px"></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><div class="inline" style="justify-content:space-between;align-items:flex-end;margin-top:10px;flex-wrap:wrap;gap:10px">' + NX.metasDesdeHtml() + '<button class="btn primary small" id="mtSalvar" type="button">Salvar metas</button></div><div data-mhist></div></details>';
  }
  $('#mtCorpo').innerHTML = html;
  var sv = $('#mtSalvar');
  if (sv) sv.onclick = function () {
    var metas = { porPessoa: {} };
    $$('[data-meta]').forEach(function (i) { metas[i.dataset.meta] = i.value; });
    $$('[data-pessoa]').forEach(function (tr) { var o = {}; $$('[data-pk]', tr).forEach(function (i) { if (i.value !== '') o[i.dataset.pk] = i.value; }); metas.porPessoa[tr.dataset.pessoa] = o; });
    sv.disabled = true;
    var ds = $('[data-mdesde]'); sv.disabled = true;
    NX.api('crmSalvarMetas', { metas: metas, periodo: P.periodo, desde: ds ? ds.value : '' }).then(function (r2) { NX.toast('Metas salvas'); desenhar(r2); }).catch(function (e) { sv.disabled = false; NX.toast(e.message, true); });
  };
  var cfgEl = $('.mt-cfg');
  if (cfgEl) NX.metasHistorico(cfgEl, r, function (h) {
    var v = h.valores || {}; $$('[data-meta]').forEach(function (i) { i.value = v[i.dataset.meta] != null ? v[i.dataset.meta] : ''; });
    $$('[data-pessoa]').forEach(function (tr) { var o = (h.porPessoa || {})[tr.dataset.pessoa] || {}; $$('[data-pk]', tr).forEach(function (i) { i.value = o[i.dataset.pk] != null ? o[i.dataset.pk] : ''; }); });
    cfgEl.open = true;
  }, function () { NX.api('crmMetas', { periodo: P.periodo }).then(desenhar); });
}
})();
