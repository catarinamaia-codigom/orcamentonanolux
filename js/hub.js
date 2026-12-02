/* Sistema Nanolux · SOMMAR — HUB SOMMAR (tela inicial com os setores) e Marketing e materiais */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc;

var LOGO = 'https://www.sommar.eco.br/home-premium-assets/sommar-logo-branca-menu.png';
/* logo branca do site da SOMMAR; se não carregar, aparece o nome em texto */
NX.logoHub = function (alt) {
  return '<span class="hub-brand"><span class="hub-logo"><img src="' + LOGO + '" alt="SOMMAR" onerror="this.parentNode.classList.add(\'txt\');this.remove()"><b>SOMMAR</b></span>' + (alt ? '<span class="hub-logo-sub">' + esc(alt) + '</span>' : '') + '</span>';
};

var IC = {
  orc: '<svg viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 13h6M9 17h4"/></svg>',
  mkt: '<svg viewBox="0 0 24 24"><path d="M3 11l15-6v14L3 13z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
  frn: '<svg viewBox="0 0 24 24"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
  trc: '<svg viewBox="0 0 24 24"><path d="M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>',
  trt: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg>',
  seta: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};

function avisosGestao() {
  var me = S.user.id, l = (S.atividades || []).filter(function (a) { return !a.excluida && a.status !== 'concluida' && (a.responsavelId === me); }), n = (S.atividades || []).filter(function (a) { return NX.atividadeNova && NX.atividadeNova(a); }).length;
  var t = []; if (l.length) t.push(l.length + (l.length === 1 ? ' atividade com você' : ' atividades com você')); if (n) t.push(n + (n === 1 ? ' novidade' : ' novidades'));
  return t.length ? '<div class="hub-cnt g">● ' + esc(t.join(' · ')) + '</div>' : '';
}
function avisosComerciais() {
  var l = [], pend = NX.notasPendentes ? NX.notasPendentes() : [], cob = NX.notasParaCobrar && !NX.eDiretor() ? NX.notasParaCobrar() : [];
  if (pend.length) l.push(pend.length + (pend.length === 1 ? ' nota fiscal para emitir' : ' notas fiscais para emitir'));
  if (cob.length) l.push(cob.length + (cob.length === 1 ? ' nota fiscal perto do prazo' : ' notas fiscais perto do prazo'));
  return l.length ? '<div class="hub-cnt">● ' + esc(l.join(' · ')) + '</div>' : '';
}
NX.paginas.hub = function (root) {
  var u = S.user, prim = String(u.nome || '').trim().split(/\s+/)[0];
  var blocos = [
    { id: 'orc', ic: IC.orc, eyebrow: 'Setor comercial', t: 'Plataforma de orçamentos', d: 'Propostas Nanolux, clientes, histórico, comissões e tabelas.', href: '#/inicio', ok: NX.pode('proposta') || NX.pode('historico') || NX.eDiretor(), extra: avisosComerciais() },
    { id: 'mkt', ic: IC.mkt, eyebrow: 'Marketing e materiais', t: 'Materiais para o cliente', d: 'Catálogos, apresentações e PDFs prontos para baixar e enviar.', href: '#/materiais', ok: NX.pode('materiais') },
    { id: 'ati', ic: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>', eyebrow: 'Gestão · BSC', t: 'Atividades e solicitações', d: 'Peça atividades aos gestores e acompanhe pelo Balanced Scorecard.', href: '#/atividades', ok: true, extra: avisosGestao() },
    { id: 'trc', ic: IC.trc, eyebrow: 'Treinamento', t: 'Treinamento comercial', d: 'Vídeos, materiais e provas para o time comercial.', breve: true },
    { id: 'trt', ic: IC.trt, eyebrow: 'Treinamento', t: 'Treinamento técnico', d: 'Aplicação, ficha técnica e certificação Nanolux.', breve: true },
    { id: 'frn', ic: IC.frn, eyebrow: 'Aplicadores certificados', t: 'Fornecedores validados', d: 'Fornecedores validados pela SOMMAR para reposição de materiais de aplicação.', breve: true }
  ].concat(NX.blocosHubExtras ? NX.blocosHubExtras() : []).filter(function (b) { return b.breve || b.ok; });
  root.innerHTML = (S.demo ? '<div class="demo-band">Modo demonstração — os dados ficam só neste navegador.</div>' : '') +
    '<div class="hub">' +
      '<header class="hub-top">' + NX.logoHub('HUB') + '<div class="hub-user"><span id="hubAlertas"></span><span class="hub-who"><b>' + esc(u.nome) + '</b><small>' + esc(NX.papelRotulo(u)) + '</small></span>' +
        '<button class="hub-sair" id="hubSair" type="button" title="Sair">Sair</button></div></header>' +
      '<main class="hub-main"><div class="hub-eyebrow"><i></i>HUB SOMMAR · Plataforma interna</div>' +
        '<h1>Olá, ' + esc(prim) + '.<br><span class="grad">Para onde vamos hoje?</span></h1>' +
        '<div class="hub-grid">' + blocos.map(function (b) {
          var tag = b.breve ? '<span class="hub-tag">Em breve</span>' : '<span class="hub-go">Entrar ' + IC.seta + '</span>';
          var inner = '<div class="hub-ic">' + b.ic + '</div><div class="hub-eb">' + esc(b.eyebrow) + '</div><h2>' + esc(b.t) + '</h2><p>' + esc(b.d) + '</p>' + (b.extra || '') + tag;
          return b.breve ? '<div class="hub-card breve" data-bloco="' + b.id + '">' + inner + '</div>' : '<a class="hub-card" data-bloco="' + b.id + '" href="' + b.href + '">' + inner + '</a>';
        }).join('') + '</div></main>' +
      '<footer class="hub-foot">SOMMAR Soluções Sustentáveis · Nanotecnologia · Exclusividade SOMMAR</footer>' +
    '</div>';
  $('#hubSair').onclick = NX.pedirSair;
  if (NX.atualizarBarra) NX.atualizarBarra();
  if (NX.aoMontarHub) NX.aoMontarHub(root);
};

/* ---------- Marketing e materiais ---------- */
function tamTxt(b) { return b > 1048576 ? NX.f2(b / 1048576) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB'; }
NX.paginas.materiais = function (view) {
  if (!NX.pode('materiais')) return NX.ir('inicio');
  var ms = (S.materiais || []).filter(function (m) { return m.ativo !== false; }).sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });
  var mats = ms.filter(function (m) { return m.tipo !== 'capa'; }), capas = ms.filter(function (m) { return m.tipo === 'capa'; });
  var card = function (m) {
    return '<div class="mat-card"><div class="mc-ic">PDF</div><div class="mc-t"><b>' + esc(m.nome) + '</b><small>' + (m.paginas ? m.paginas + ' página' + (m.paginas === 1 ? '' : 's') + ' · ' : '') + tamTxt(m.tamanho) + '</small></div>' +
      '<button class="btn tiny ghost" type="button" data-baixar="' + esc(m.id) + '">Baixar</button></div>';
  };
  /* espaços (Material técnico residencial, concessionária, prédio…): vazios aparecem como "em breve" */
  var esps = (S.cfg.materiaisEspacos || []), ids = esps.map(function (x) { return x.id; });
  var grupos = esps.map(function (x) {
    var l = mats.filter(function (m) { return m.espaco === x.id; });
    return '<div class="esp-g' + (l.length ? '' : ' vazio') + '"><h3>' + esc(x.nome) + (l.length ? '' : ' <span class="tag breve">em breve</span>') + '</h3>' + (l.length ? '<div class="mat-grid">' + l.map(card).join('') + '</div>' : '') + '</div>';
  }).join('');
  var soltos = mats.filter(function (m) { return !m.espaco || ids.indexOf(m.espaco) < 0; });
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Marketing e materiais</h1><div class="sub">PDFs para baixar e enviar ao cliente. Os mesmos materiais podem entrar no “PDF completo” da proposta.</div></div>' +
      '<div class="actions"><a class="btn ghost" href="#/hub">' + NX.IC.hub + ' HUB SOMMAR</a>' + (NX.eDiretor() ? '<a class="btn ghost" href="#/diretoria">Gerenciar materiais</a>' : '') + '</div></div>' +
    (esps.length ? '<div class="card"><h2>Materiais</h2><div class="esp-grupos">' + grupos + '</div></div>' : '') +
    (soltos.length ? '<div class="card"><h2>' + (esps.length ? 'Outros materiais' : 'Materiais') + '</h2><div class="mat-grid">' + soltos.map(card).join('') + '</div></div>' : (!esps.length ? '<div class="card"><p class="muted" style="margin:0">Nenhum material publicado ainda.' + (NX.eDiretor() ? ' Envie os PDFs em Painel da Diretoria → Materiais em PDF.' : '') + '</p></div>' : '')) +
    (capas.length ? '<details class="card fold" data-fold="capas"><summary><h2>Capas <span class="opt">usadas no PDF completo da proposta</span></h2></summary><div class="fold-b"><div class="mat-grid">' + capas.map(card).join('') + '</div></div></details>' : '') +
    '<div class="card soon-card"><h2>Treinamentos e fornecedores validados</h2><p class="muted" style="margin:0">Treinamento comercial e técnico (vídeos, materiais e provas) e a lista de fornecedores validados para reposição — em breve.</p></div></div>';
  NX.dobras(view, 'materiais');
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-baixar]'); if (!b) return;
    var t = b.textContent; b.disabled = true; b.textContent = 'Baixando…';
    NX.api('baixarMaterial', { id: b.dataset.baixar }).then(function (r) {
      var bin = atob(r.base64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      NX.baixarArquivo(u8, r.nome + '.pdf', 'application/pdf'); b.disabled = false; b.textContent = t;
    }).catch(function (er) { b.disabled = false; b.textContent = t; NX.toast(er.message, true); });
  });
};
})();
