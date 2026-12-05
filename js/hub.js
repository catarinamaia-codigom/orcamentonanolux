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
  var nm = NX.recadosNovos ? NX.recadosNovos().length : 0; if (nm) t.push(nm + (nm === 1 ? ' mensagem nova' : ' mensagens novas'));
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
    { id: 'crm', ic: '<svg viewBox="0 0 24 24"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>', eyebrow: 'Setor comercial', t: 'CRM SOMMAR', d: 'Funil, status do lead, última conversa e toques do WhatsApp.', href: '#/crm', ok: true },
    { id: 'metas', ic: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>', eyebrow: 'Setor comercial', t: 'Metas e indicadores', d: 'Atividades, ligações, clientes falados, personalização e faturamento de cada pessoa contra a meta.', href: '#/metas', ok: NX.pode('metas') },
    { id: 'mkt', ic: IC.mkt, eyebrow: 'Marketing e materiais', t: 'Materiais para o cliente', d: 'Catálogos, apresentações e PDFs prontos para baixar e enviar.', href: '#/materiais', ok: NX.pode('materiais') },
    { id: 'ati', ic: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>', eyebrow: 'Gestão · BSC', t: 'Threads', d: 'Atividades e BSC, mensagens da Diretoria e avisos automáticos.', href: '#/atividades', ok: true, extra: avisosGestao() },
    { id: 'trc', ic: IC.trc, eyebrow: 'Treinamento', t: 'Treinamento comercial', d: 'Vídeos, materiais e provas para o time comercial.', breve: true },
    { id: 'trt', ic: IC.trt, eyebrow: 'Treinamento', t: 'Treinamento técnico', d: 'Aplicação, ficha técnica e certificação Nanolux.', breve: true },
    { id: 'frn', ic: IC.frn, eyebrow: 'Aplicadores certificados', t: 'Fornecedores validados', d: 'Fornecedores validados pela SOMMAR para reposição de materiais de aplicação.', breve: true }
  ].concat(NX.blocosHubExtras ? NX.blocosHubExtras() : []).filter(function (b) { return b.breve || b.ok; });
  root.innerHTML = (S.demo ? '<div class="demo-band">Modo demonstração — os dados ficam só neste navegador.</div>' : '') +
    '<div class="hub">' +
      '<header class="hub-top">' + NX.logoHub('HUB') + '<div class="hub-user"><span id="hubAlertas"></span><button type="button" class="hub-who" id="hubEu" title="Trocar minha senha"><b>' + esc(u.nome) + '</b><small>' + esc(NX.papelRotulo(u)) + ' · trocar senha</small></button>' +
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
  $('#hubEu').onclick = function () { NX.trocarSenha(false); };
  if (NX.atualizarBarra) NX.atualizarBarra();
  if (NX.aoMontarHub) NX.aoMontarHub(root);
};

})();
