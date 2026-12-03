/* Sistema Nanolux · SOMMAR — Metas e indicadores: cada pessoa contra a meta (referências do painel
   SOMMAR Inteligência Comercial: 40 atividades e 15 ligações por dia, 10 análises por semana,
   faturamento por mês). Só a Diretoria e quem tem o módulo "metas" liberado veem. */
(function () {
'use strict';
var NX = window.NX;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, brl = NX.brl;
var P = { periodo: 'hoje' };
var NOMES = { hoje: 'Hoje', semana: 'Esta semana', mes: 'Este mês' };

function cor(pct) { return pct == null ? '' : pct >= 1 ? 'ok' : pct >= 0.6 ? 'amber' : 'red'; }
function barra(v, meta, fmt) {
  var pct = meta ? v / meta : null, w = pct == null ? 0 : Math.min(100, Math.round(pct * 100));
  return '<div class="mt-cel"><b>' + (fmt ? fmt(v) : v) + '</b><span class="muted"> / ' + (meta ? (fmt ? fmt(meta) : Math.round(meta)) : '—') + '</span>' +
    '<div class="mt-bar ' + cor(pct) + '"><i style="width:' + w + '%"></i></div></div>';
}
NX.paginas.metas = function (view) {
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Metas e indicadores</h1><div class="sub">O que cada pessoa fez no período contra a meta. Atividade = mensagem enviada pelo WhatsApp, atualização no CRM ou ligação registrada.</div></div>' +
    '<div class="actions"><div class="seg" id="mtPer">' + Object.keys(NOMES).map(function (k) { return '<button type="button" data-per="' + k + '"' + (P.periodo === k ? ' class="on"' : '') + '>' + NOMES[k] + '</button>'; }).join('') + '</div></div></div>' +
    '<div id="mtCorpo"><div class="muted" style="padding:18px">Carregando…</div></div></div>';
  $$('#mtPer [data-per]').forEach(function (b) { b.onclick = function () { P.periodo = b.dataset.per; NX.paginas.metas(view); }; });
  NX.api('crmMetas', { periodo: P.periodo }).then(function (r) { desenhar(r); }).catch(function (e) { $('#mtCorpo').innerHTML = '<p class="err" style="padding:18px">' + esc(e.message) + '</p>'; });
};
function desenhar(r) {
  var dias = r.diasUteis, m = r.metas, per = r.periodo;
  /* meta do período: diária × dias úteis; faturamento: mensal proporcional aos dias úteis */
  var fator = function (k, meta) { return k === 'faturamentoMes' ? (per === 'mes' ? meta : null) : meta * dias; };
  var lim = m.automaticasLimite, aten = m.automaticasAtencao;
  var linhas = r.pessoas.map(function (p) {
    var n = p.numeros, me = p.meta, ap = n.automaticasPct;
    return '<tr><td><b>' + esc(p.nome) + '</b><div class="muted" style="font-size:12px">' + esc(p.papel) + '</div></td>' +
      '<td>' + barra(n.atividades, fator('atividadesDia', me.atividadesDia)) + '</td>' +
      '<td>' + barra(n.ligacoes, fator('ligacoesDia', me.ligacoesDia)) + '</td>' +
      '<td>' + barra(n.clientes, per === 'hoje' ? me.clientesDia : null) + '</td>' +
      '<td class="right">' + n.mensagens + '</td>' +
      '<td><span class="tag ' + (ap == null ? '' : ap >= lim ? 'mt-red' : ap >= aten ? 'alerta' : 'mt-ok') + '">' + (ap == null ? '—' : ap + '%') + '</span></td>' +
      '<td>' + (per === 'mes' ? barra(n.faturamento, me.faturamentoMes, brl) : '<b>' + brl(n.faturamento) + '</b>') + '</td></tr>';
  }).join('');
  var html = '<p class="muted" style="margin:0 0 10px">' + esc(NOMES[per]) + ' · ' + dias + ' dia(s) útil(eis) desde ' + NX.dataBR(r.inicio) + '. Verde: meta batida · amarelo: 60% ou mais · vermelho: abaixo de 60%.</p>' +
    '<div class="card" style="padding:0"><div class="tbl-wrap"><table class="t mt-t"><thead><tr><th>Pessoa</th><th>Atividades</th><th>Ligações</th><th>Clientes falados' + (per === 'hoje' ? '' : ' (sem meta no período)') + '</th><th class="right">Mensagens</th><th title="Respostas rápidas ou textos repetidos">Automáticas</th><th>Faturamento' + (per === 'mes' ? '' : ' (meta mensal)') + '</th></tr></thead><tbody>' +
    (linhas || '<tr><td colspan="7" class="muted">Ninguém ativo.</td></tr>') + '</tbody></table></div></div>';
  if (r.podeEditar) {
    html += '<details class="card mt-cfg" style="margin-top:14px;padding:14px 16px"><summary><b>Ajustar metas</b> <span class="muted">(só a Diretoria)</span></summary>' +
      '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr));margin-top:10px">' +
      [['atividadesDia', 'Atividades por dia'], ['ligacoesDia', 'Ligações por dia'], ['clientesDia', 'Clientes falados por dia'], ['analisesSemana', 'Análises por semana'], ['faturamentoMes', 'Faturamento por mês (R$)'], ['automaticasAtencao', 'Automáticas: amarelo a partir de (%)'], ['automaticasLimite', 'Automáticas: vermelho a partir de (%)']]
        .map(function (x) { return '<label class="f">' + x[1] + '<input type="number" min="0" data-meta="' + x[0] + '" value="' + esc(m[x[0]]) + '"></label>'; }).join('') + '</div>' +
      '<h3 style="margin:14px 0 6px;font-size:14px">Meta própria por pessoa <span class="muted" style="font-weight:400">(vazio = usa a meta geral)</span></h3><div class="tbl-wrap"><table class="t"><thead><tr><th>Pessoa</th><th>Atividades/dia</th><th>Ligações/dia</th><th>Clientes/dia</th><th>Faturamento/mês</th></tr></thead><tbody>' +
      r.pessoas.map(function (p) { var o = (m.porPessoa || {})[p.id] || {}; return '<tr data-pessoa="' + esc(p.id) + '"><td>' + esc(p.nome) + '</td>' + ['atividadesDia', 'ligacoesDia', 'clientesDia', 'faturamentoMes'].map(function (k) { return '<td><input type="number" min="0" data-pk="' + k + '" value="' + esc(o[k] != null ? o[k] : '') + '" placeholder="' + esc(m[k]) + '" style="width:110px"></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><div class="inline" style="justify-content:flex-end;margin-top:10px"><button class="btn primary small" id="mtSalvar" type="button">Salvar metas</button></div></details>';
  }
  $('#mtCorpo').innerHTML = html;
  var sv = $('#mtSalvar');
  if (sv) sv.onclick = function () {
    var metas = { porPessoa: {} };
    $$('[data-meta]').forEach(function (i) { metas[i.dataset.meta] = i.value; });
    $$('[data-pessoa]').forEach(function (tr) { var o = {}; $$('[data-pk]', tr).forEach(function (i) { if (i.value !== '') o[i.dataset.pk] = i.value; }); metas.porPessoa[tr.dataset.pessoa] = o; });
    sv.disabled = true;
    NX.api('crmSalvarMetas', { metas: metas, periodo: P.periodo }).then(function (r2) { NX.toast('Metas salvas'); desenhar(r2); }).catch(function (e) { sv.disabled = false; NX.toast(e.message, true); });
  };
}
})();
