/* Sistema Nanolux · SOMMAR — núcleo: utilidades, sessão, API, menu e página inicial */
(function () {
'use strict';
var NX = window.NX = window.NX || {};
var C = window.NX_CALC;

/* ---------- utilidades ---------- */
NX.$ = function (s, r) { return (r || document).querySelector(s); };
NX.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
NX.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
NX.num = C.num;
NX.f2 = function (v) { return (Math.round((+v || 0) * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
NX.brl = function (v) { return 'R$ ' + NX.f2(v); };
NX.pad = function (n) { return (n < 10 ? '0' : '') + n; };
NX.iso = function (d) { return d.getFullYear() + '-' + NX.pad(d.getMonth() + 1) + '-' + NX.pad(d.getDate()); };
NX.hoje = function () { return NX.iso(new Date()); };
NX.parseISO = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
NX.dataBR = function (s) { var d = typeof s === 'string' ? NX.parseISO(s) : s; return d ? NX.pad(d.getDate()) + '/' + NX.pad(d.getMonth() + 1) + '/' + d.getFullYear() : '—'; };
NX.somaDias = function (iso, n) { var d = NX.parseISO(iso) || new Date(); return NX.iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
NX.dias = function (a, b) { var x = NX.parseISO(a), y = NX.parseISO(b); return x && y ? Math.round((y - x) / 86400000) : null; };
NX.ym = function (iso) { return String(iso || '').slice(0, 7); };
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
NX.mesNome = function (ym, curto) { var m = +String(ym).slice(5, 7) - 1, y = String(ym).slice(0, 4); if (m < 0) return '—'; var n = MESES[m]; return curto ? n.slice(0, 3) + '/' + y.slice(2) : n + ' de ' + y; };
NX.norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
NX.digitos = function (s) { return String(s || '').replace(/\D/g, ''); };
NX.url = function (s) { s = String(s || '').trim(); return /^https?:\/\//i.test(s) ? s : ''; };
/* próximo número de versão do grupo, olhando o número salvo e o que foi digitado (V03, v4…) */
NX.proximaVersao = function (grupo) {
  var n = 0;
  S.orcs.forEach(function (x) { if (x.grupo !== grupo) return; var m = /(\d+)/.exec(NX.versao(x)); n = Math.max(n, x.versao || 1, m ? +m[1] : 0); });
  return n + 1;
};
NX.versao = function (o) { var v = o && o.dados && String(o.dados.versao || '').trim(); return v || ('V' + NX.pad((o && o.versao) || 1)); };
NX.carregarScript = function (src) {
  NX._scripts = NX._scripts || {};
  if (!NX._scripts[src]) NX._scripts[src] = new Promise(function (ok, erro) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete NX._scripts[src]; erro(new Error('Não foi possível carregar ' + src)); }; document.head.appendChild(s); });
  return NX._scripts[src];
};
NX.baixarArquivo = function (bytes, nome, mime) {
  var url = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' })), a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 4000);
};
NX.clienteRotulo = function (d) { var n = (d.cliente || '').trim() || 'Nome do cliente', t = (d.telefone || '').trim(); return t ? n + ' | ' + t : n; };

NX.toast = function (m, erro) {
  var t = NX.$('#toast'); t.textContent = m; t.classList.toggle('err', !!erro); t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, erro ? 5000 : 2600);
};
NX.copiar = function (txt, btn) {
  var ok = function () { if (btn) { var o = btn.textContent; btn.textContent = 'Copiado'; btn.classList.add('done'); setTimeout(function () { btn.textContent = o; btn.classList.remove('done'); }, 1400); } else NX.toast('Copiado'); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, function () { fallback(); });
  else fallback();
  function fallback() { var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { NX.toast('Não foi possível copiar', true); } document.body.removeChild(ta); }
};
NX.modal = function (html, onMount) {
  var bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
  document.body.appendChild(bg);
  var fechar = function () { if (bg.parentNode) bg.parentNode.removeChild(bg); document.removeEventListener('keydown', esc); };
  var esc = function (e) { if (e.key !== 'Escape') return; var todos = document.querySelectorAll('.modal-bg'); if (todos[todos.length - 1] === bg) { e.stopImmediatePropagation(); fechar(); } };
  document.addEventListener('keydown', esc);
  bg.addEventListener('mousedown', function (e) { if (e.target === bg) fechar(); });
  NX.$$('[data-fechar]', bg).forEach(function (b) { b.addEventListener('click', fechar); });
  if (onMount) onMount(bg.firstChild, fechar);
  return fechar;
};

var IC = NX.IC = {
  inicio: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  proposta: '<svg viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 13h6M9 17h4"/></svg>',
  historico: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>',
  comissoes: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  diretoria: '<svg viewBox="0 0 24 24"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  asana: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.6"/><circle cx="6.2" cy="16" r="3.6"/><circle cx="17.8" cy="16" r="3.6"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/></svg>',
  sair: '<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  alerta: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  mais: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  crm: '<svg viewBox="0 0 24 24"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>',
  metas: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
  condominios: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v16M14 9h4a1 1 0 0 1 1 1v11"/><path d="M8 8h2M8 12h2M8 16h2"/></svg>',
  clientes: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>',
  materiais: '<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  notas: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h7M9 17h7M9 9h2"/></svg>',
  atividades: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  hub: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg>',
  tabelas: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 15h18M9.5 4v16"/></svg>',
  guia: '<svg viewBox="0 0 24 24"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 19.5A2 2 0 0 0 6 21.5h13M9 7h6M9 11h4"/></svg>',
  simulacoes: '<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/></svg>',
  correcao: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4M12 14h.01"/></svg>'
};

/* ---------- sessão e API ---------- */
var S = NX.S = { token: null, user: null, cfg: C.mesclar({}), orcs: [], fats: [], users: [], materiais: [], correcoes: [], clientes: [], simulacoes: [], gestores: [], simServidor: false, demo: false, carregadoEm: 0 };
var API = (window.NX_CONFIG && window.NX_CONFIG.apiUrl || '').trim();
try { if (!API && localStorage.getItem('nx-api')) API = localStorage.getItem('nx-api'); } catch (e) {}
try { S.token = localStorage.getItem('nx-token'); } catch (e) {}
/* "ver como": a Diretoria vê o sistema como outra pessoa (só leitura). Vale só nesta aba do navegador */
NX.verComo = function () { try { return JSON.parse(sessionStorage.getItem('nx-vercomo') || 'null'); } catch (e) { return null; } };
NX.entrarVerComo = function (u) { try { sessionStorage.setItem('nx-vercomo', JSON.stringify({ id: u.id, nome: u.nome })); } catch (e) {} location.reload(); };
NX.sairVerComo = function () { try { sessionStorage.removeItem('nx-vercomo'); } catch (e) {} location.reload(); };
NX.api = function (acao, dados) {
  var req = Object.assign({ acao: acao, token: S.token }, dados || {});
  var vc = NX.verComo(); if (vc && acao !== 'login' && acao !== 'status') req.verComo = vc.id;
  var p = S.demo
    ? new Promise(function (res) { setTimeout(function () { res(window.NX_DEMO.chamar(req)); }, 120); })
    : fetch(API, { method: 'POST', body: JSON.stringify(req) }).then(function (r) { if (!r.ok) throw new Error('Servidor respondeu ' + r.status); return r.json(); });
  return p.then(function (r) {
    if (!r || !r.ok) {
      var m = (r && r.erro) || 'Erro desconhecido';
      if (/^SESSAO/.test(m)) { NX.sair(true); if (/senha para iniciar/.test(m)) setTimeout(function () { NX.toast(m.replace(/^SESSAO:\s*/, '')); }, 300); }
      if (/^PAUSA/.test(m)) {
        /* mais de 30 min sem atividade: a sessão pausou e pede a senha */
        var pe = new Error('Sessão pausada por inatividade. Digite sua senha para continuar.'); pe.pausa = true; pe.min = parseInt(m.replace(/\D+/g, ''), 10) || 30;
        if (NX.sessaoPausa && acao !== 'carregar') NX.sessaoPausa(pe.min);
        throw pe;
      }
      throw new Error(m.replace(/^SESSAO:\s*/, ''));
    }
    return r;
  });
};
NX.recarregar = function () {
  return NX.api('carregar').then(function (r) {
    S.user = r.usuario; S.cfg = C.mesclar(r.config); S.orcs = r.orcamentos || []; S.fats = r.faturamentos || []; S.users = r.usuarios || [];
    S.materiais = r.materiais || []; S.correcoes = r.correcoes || []; S.clientes = r.clientes || []; S.notas = r.notas || []; S.atividades = r.atividades || []; S.equipe = r.equipe || []; S.carregadoEm = Date.now();
    S.simServidor = Array.isArray(r.simulacoes); S.simulacoes = r.simulacoes || []; S.gestores = r.gestores || [];
    S.recados = r.recados || [];
    return r;
  });
};
NX.eDiretor = function () { return S.user && S.user.papel === 'diretor'; };
NX.eRepresentante = function () { return S.user && S.user.papel === 'representante'; };
NX.papelRotulo = function (u) { return !u ? '' : u.papel === 'diretor' ? 'Diretoria' : u.papel === 'representante' ? 'Representante' : 'Vendedor(a)'; };
NX.usuarioPorId = function (id) { return id === (S.user && S.user.id) ? S.user : S.users.filter(function (u) { return u.id === id; })[0] || null; };
/* acessos: a Diretoria vê tudo; os demais, os módulos e tipos de orçamento liberados para eles (ou os do perfil) */
NX.pode = function (mod) { return !mod || (!!S.user && C.modulosPermitidos(S.cfg, S.user).indexOf(mod) >= 0); };
NX.tiposPermitidos = function (u) { return C.tiposPermitidos(S.cfg, u || S.user); };
NX.perfil = function (u) { return C.perfilDe(S.cfg, u || S.user); };
/* blocos <details class="fold" data-fold="…"> lembram se ficaram abertos ou fechados */
NX.dobras = function (view, pagina) {
  NX.$$('details.fold[data-fold]', view).forEach(function (d) {
    var k = 'nx-dobra-' + pagina + '-' + d.dataset.fold;
    try { var v = localStorage.getItem(k); if (v === '1') d.open = true; else if (v === '0') d.open = false; } catch (e) {}
    d.addEventListener('toggle', function () { try { localStorage.setItem(k, d.open ? '1' : '0'); } catch (e) {} });
  });
};
NX.nomeBase = function (k) { return k === 'final' ? 'do valor final' : 'da base líquida'; };
/* % da comissão de um faturamento: a Diretoria vê a % de cálculo; a pessoa vê a % exibida (mesmo valor em R$) */
NX.pctComissaoFat = function (f) {
  if (f.baseComissao == null) return NX.f2(f.comissaoPct) + '% do líquido';
  var ex = !NX.eDiretor() && f.baseExibida && f.baseExibida !== 'calculo' && f.comissaoPctExibido != null;
  return NX.f2(ex ? f.comissaoPctExibido : f.comissaoPct) + '% ' + NX.nomeBase(ex ? f.baseExibida : (f.baseCalculo || 'liquida'));
};
/* "sair sem salvar?": Continuar editando / Salvar / Apenas sair */
NX.perguntarSairSemSalvar = function (seguir) {
  NX.modal('<div class="modal-h"><div><h2>Sair sem salvar?</h2><p>Este orçamento tem alterações que ainda não foram salvas no histórico.</p></div></div>' +
    '<div class="modal-b"><p class="muted" style="margin:0;font-size:13px">Se sair sem salvar, o rascunho continua neste navegador, mas não aparece no histórico.</p></div>' +
    '<div class="modal-f"><button class="btn ghost" id="ssApenas" type="button">Apenas sair</button><button class="btn ghost" id="ssCont" type="button">Continuar editando</button><button class="btn primary" id="ssSalvar" type="button">Salvar e sair</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '520px';
      NX.$('#ssCont', m).onclick = fechar;
      NX.$('#ssApenas', m).onclick = function () { fechar(); seguir(); };
      NX.$('#ssSalvar', m).onclick = function () { var b = this; b.disabled = true; NX.proposta.salvarJa().then(function () { fechar(); seguir(); }, function () { b.disabled = false; }); };
    });
};
NX.pedirSair = function () {
  var sair = function () { NX.sair(); };
  if (NX.rotaAtual() === 'proposta' && NX.proposta && NX.proposta.temAlteracoes && NX.proposta.temAlteracoes()) return NX.perguntarSairSemSalvar(sair);
  if (confirm('Sair da sua conta?')) sair();
};
window.addEventListener('beforeunload', function (e) {
  if (S.user && NX.rotaAtual() === 'proposta' && NX.proposta && NX.proposta.temAlteracoes && NX.proposta.temAlteracoes()) { e.preventDefault(); e.returnValue = ''; }
});
NX.sair = function (silencioso) {
  if (!silencioso && S.token && NX.sessaoEncerrar) NX.sessaoEncerrar();
  if (NX.sessaoParar) NX.sessaoParar();
  try { sessionStorage.removeItem('nx-vercomo'); } catch (e) {}
  var mlb = document.getElementById('nxMelhoria'); if (mlb) mlb.parentNode.removeChild(mlb);
  S.token = null; S.user = null; S.orcs = []; S.fats = []; S.users = []; S.materiais = []; S.correcoes = []; S.simulacoes = []; S.gestores = []; S.clientes = []; S.notas = []; S.atividades = []; S.equipe = []; cascaMontada = false; if (NX.desmontarBarra) NX.desmontarBarra(); if (NX.proposta && NX.proposta.limpar) NX.proposta.limpar(); try { localStorage.removeItem('nx-token'); } catch (e) {}
  if (!silencioso) NX.telaLogin();
  else setTimeout(NX.telaLogin, 0);
};
/* tamanho da plataforma (letra e cards): 75%, 85%, 100% ou 115%. Padrão 75%, fica salvo neste navegador */
var ESCALAS = [0.75, 0.85, 1, 1.15];
NX.escala = function (passo) {
  var v; try { v = parseFloat(localStorage.getItem('nx_escala')); } catch (e) {}
  if (ESCALAS.indexOf(v) < 0) v = 0.75;
  if (passo) { var i = Math.max(0, Math.min(ESCALAS.length - 1, ESCALAS.indexOf(v) + passo)); v = ESCALAS[i]; try { localStorage.setItem('nx_escala', String(v)); } catch (e) {} }
  document.documentElement.style.setProperty('--z', String(v));
  return v;
};
NX.escala();
/* botãozinho de melhorias e dúvidas, no canto direito de todas as páginas: já diz em que página a pessoa está */
function botaoMelhoria() {
  if (!S.user || document.getElementById('nxMelhoria')) return;
  var b = document.createElement('button'); b.id = 'nxMelhoria'; b.type = 'button'; b.className = 'nx-melhoria'; b.title = 'Sugerir melhoria ou tirar dúvida'; b.textContent = '💡';
  document.body.appendChild(b);
  b.onclick = function () {
    var rota = NX.rotaAtual ? NX.rotaAtual() : '', pagina = (document.title || '').replace(/ · Nanolux SOMMAR$/, '') + ' (#/' + rota + ')';
    NX.modal('<div class="modal-h"><div><h2>Melhoria ou dúvida</h2><p>Página: <b>' + NX.esc(pagina) + '</b></p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
      '<div class="modal-b"><div class="seg" id="mlTipo"><button type="button" data-t="sugestao" class="on">Melhoria</button><button type="button" data-t="duvida">Dúvida</button></div>' +
      '<label class="f full" style="margin-top:10px">O que você quer?<textarea id="mlT" rows="4" placeholder="Ex.: aqui podia ter um botão para…"></textarea></label><div class="err" id="mlE"></div></div>' +
      '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="mlOk" type="button">Enviar</button></div>',
      function (m, fechar) {
        m.style.maxWidth = '480px'; var tipo = 'sugestao'; setTimeout(function () { NX.$('#mlT', m).focus(); }, 50);
        NX.$$('#mlTipo [data-t]', m).forEach(function (x) { x.onclick = function () { tipo = x.dataset.t; NX.$$('#mlTipo [data-t]', m).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
        NX.$('#mlOk', m).onclick = function () {
          var t = NX.$('#mlT', m).value.trim(), bt = this; if (!t) return;
          bt.disabled = true;
          NX.api('crmSugestao', { texto: t, tipo: tipo, onde: 'site: ' + pagina }).then(function (r) { if (r.correcao && S.correcoes) { S.correcoes.push(r.correcao); if (NX.badgeCorrecoes) NX.badgeCorrecoes(); } fechar(); NX.toast('Obrigado! Está nas Solicitações Sistema SOMMAR.'); }).catch(function (e) { bt.disabled = false; NX.$('#mlE', m).textContent = e.message; });
        };
      });
  };
}
NX.upsertCliente = function (c) {
  if (!c) return; S.clientes = S.clientes || [];
  var i = S.clientes.findIndex(function (x) { return x.id === c.id; });
  if (c.excluido) { if (i >= 0) S.clientes.splice(i, 1); } else if (i >= 0) S.clientes[i] = c; else S.clientes.push(c);
};
/* orçamentos de um cliente: ligados pelo cadastro ou, nos antigos, pelo mesmo nome + telefone */
NX.orcsDoCliente = function (c) {
  var n = NX.norm(c.nome), t = NX.digitos(c.telefone).slice(-8);
  return S.orcs.filter(function (o) {
    var d = o.dados || {};
    if (d.clienteId) return d.clienteId === c.id;
    if (NX.norm(String(o.cliente || '').trim()) !== n) return false;
    var t2 = NX.digitos(o.telefone).slice(-8); return !t || !t2 || t === t2;
  });
};
NX.clienteResumo = function (c) {
  var os = NX.orcsDoCliente(c), gs = {}, fats = S.fats.filter(function (f) { return os.some(function (o) { return o.id === f.orcamentoId; }); });
  os.forEach(function (o) { gs[o.grupo || o.id] = true; });
  var ult = os.slice().sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); })[0];
  return { orcs: os, grupos: Object.keys(gs).length, versoes: os.length, fats: fats, faturados: fats.length, valorFaturado: fats.reduce(function (s, f) { return s + (f.valorFinal || 0); }, 0),
           areaFaturada: fats.reduce(function (s, f) { return s + (f.area || 0); }, 0), ultimo: ult };
};
/* ---------- notas fiscais ---------- */
NX.podeNotas = function () { return NX.eDiretor() || NX.pode('notas'); };
/* situação da nota de um faturamento: não solicitada, solicitada (no prazo / vence logo / atrasada) ou emitida */
NX.notaStatus = function (f) {
  var nf = f && f.nf; if (!nf) return { k: 'nao', t: 'NF não solicitada', cls: 'invalido' };
  if (nf.status === 'emitida') return { k: 'emitida', t: 'NF emitida' + (nf.numero ? ' nº ' + nf.numero : ''), cls: 'ok' };
  var d = NX.dias(NX.hoje(), nf.prazo);
  if (d == null) return { k: 'pendente', t: 'NF solicitada', cls: 'alerta' };
  if (d < 0) return { k: 'atrasada', t: 'NF atrasada · ' + (-d) + (d === -1 ? ' dia' : ' dias'), cls: 'vencido', d: d };
  return { k: d <= 1 ? 'vence' : 'pendente', t: d === 0 ? 'NF vence hoje' : d === 1 ? 'NF vence amanhã' : 'NF até ' + NX.dataBR(nf.prazo), cls: d <= 1 ? 'vencido' : 'alerta', d: d };
};
/* fila de quem emite: a Diretoria vê os faturamentos; quem tem a permissão recebe a lista do servidor */
NX.listaNotas = function () { return (NX.eDiretor() ? S.fats : (S.notas || [])).filter(function (f) { return f.nf; }); };
NX.notasPendentes = function () { return NX.podeNotas() ? NX.listaNotas().filter(function (f) { return f.nf.status !== 'emitida'; }) : []; };
/* para quem vendeu: notas pendentes a partir da véspera do prazo (hora de cobrar o gestor) */
NX.notasParaCobrar = function () {
  return S.fats.filter(function (f) { if (f.vendedorId !== S.user.id || !f.nf || f.nf.status === 'emitida') return false; var d = NX.dias(NX.hoje(), f.nf.prazo); return d != null && d <= 1; });
};
NX.badgeNotas = function () {
  var b = NX.$('#nfBadge'); if (!b) return;
  var l = NX.notasPendentes(), atr = l.filter(function (f) { return NX.notaStatus(f).k === 'atrasada'; }).length;
  b.textContent = l.length ? l.length + ' p/ emitir' : ''; b.hidden = !l.length; b.classList.toggle('red', atr > 0);
};
NX.atualizarFat = function (f) { if (!f) return; var i = S.fats.findIndex(function (x) { return x.id === f.id; }); if (i >= 0) S.fats[i] = f; else if (f.vendedorId === S.user.id || NX.eDiretor()) S.fats.push(f); };
NX.atualizarNota = function (n) { if (!n) return; S.notas = S.notas || []; var i = S.notas.findIndex(function (x) { return x.id === n.id; }); if (i >= 0) S.notas[i] = n; else if (!NX.eDiretor() && NX.pode('notas')) S.notas.push(n); };
NX.atualizarLocal = function (o) {
  var i = S.orcs.findIndex(function (x) { return x.id === o.id; });
  if (i >= 0) S.orcs[i] = o; else S.orcs.push(o);
};

/* ---------- regras de status ---------- */
NX.situacao = function (o) {
  if (o.status === 'faturado') return { k: 'faturado', t: 'Faturado' };
  if (o.validade && o.validade >= NX.hoje()) return { k: 'valido', t: 'Válido' };
  return { k: 'vencido', t: 'Vencido' };
};
NX.statusTag = function (o) {
  var m = { rascunho: ['rascunho', 'Rascunho'], pdf: ['pdf', 'PDF baixado'], faturado: ['faturado', 'Faturado'] }[o.status] || ['rascunho', 'Rascunho'];
  return '<span class="tag ' + m[0] + '">' + m[1] + '</span>';
};
NX.situacaoTag = function (o) { var s = NX.situacao(o); return '<span class="tag ' + s.k + '">' + s.t + '</span>'; };
NX.grupos = function (orcs) {
  var m = {};
  (orcs || S.orcs).forEach(function (o) { (m[o.grupo] = m[o.grupo] || []).push(o); });
  return Object.keys(m).map(function (k) {
    var vs = m[k].sort(function (a, b) { return (b.versao || 1) - (a.versao || 1); });
    var criado = vs.map(function (x) { return x.criadoEm || ''; }).sort()[0];
    var ativo = vs[0]; /* versão mais nova; as anteriores continuam válidas */
    return { id: k, versoes: vs, atual: ativo, criadoEm: criado, faturado: vs.some(function (x) { return x.status === 'faturado'; }),
             ultimo: vs.map(function (x) { return x.atualizadoEm || ''; }).sort().pop() };
  });
};
NX.nomeUsuario = function (id) { var u = S.users.filter(function (x) { return x.id === id; })[0]; return u ? u.nome : ''; };

/* ---------- casca ---------- */
var ROTAS = [
  { id: 'inicio', t: 'Resumo comercial', ic: 'inicio', g: 'comercial' },
  { id: 'crm', t: 'CRM SOMMAR', ic: 'crm', g: 'comercial' },
  { id: 'crmdemo', t: 'CRM explicado', ic: 'crm', g: 'comercial' },
  { id: 'metas', t: 'Metas e indicadores', ic: 'metas', mod: 'metas', g: 'comercial' },
  { id: 'proposta', t: 'Proposta comercial', ic: 'proposta', mod: 'proposta', g: 'comercial' },
  { id: 'historico', t: 'Histórico de orçamentos', ic: 'historico', mod: 'historico', g: 'comercial' },
  { id: 'clientes', t: 'Clientes', ic: 'clientes', mod: 'clientes', g: 'comercial' },
  { id: 'condominios', t: 'Condomínios', ic: 'condominios', g: 'comercial' },
  { id: 'simulacoes', t: 'Simulações taxa', ic: 'simulacoes', mod: 'simulacoes', g: 'comercial' },
  { id: 'comissoes', t: 'Comissões', ic: 'comissoes', mod: 'comissoes', g: 'faturamento' },
  { id: 'notas', t: 'Notas fiscais', ic: 'notas', mod: 'notas', g: 'faturamento' },
  { id: 'tabelas', t: 'Tabelas e comissões', ic: 'tabelas', mod: 'tabelas', g: 'regras' },
  { id: 'guia', t: 'Como montar seu orçamento', ic: 'guia', mod: 'guia', g: 'regras' },
  { id: 'materiais', t: 'Marketing e materiais', ic: 'materiais', mod: 'materiais', g: 'marketing' },
  { id: 'atividades', t: 'Threads', ic: 'atividades', g: 'demandas' },
  { id: 'diretoria', t: 'Painel da Diretoria', ic: 'diretoria', dir: true, g: 'diretoria' }
];
/* setores do menu lateral: cada um recolhe e abre (e lembra); o do lugar em que você está abre sozinho */
var SETORES = [
  { id: 'comercial', t: 'Comercial' },
  { id: 'faturamento', t: 'Faturamento e comissões' },
  { id: 'regras', t: 'Tabelas e treinamento' },
  { id: 'marketing', t: 'Marketing' },
  { id: 'demandas', t: 'Demandas e gestão' },
  { id: 'diretoria', t: 'Diretoria' }
];
NX.ROTAS = ROTAS; NX.SETORES = SETORES;
/* menu padrão (setores e itens na ordem do código) e o organizado pela Diretoria (cfg.menu, vale para todos).
   Página nova que ainda não está no menu salvo entra no fim do setor padrão dela. */
NX.menuPadrao = function () {
  return SETORES.map(function (g) { return { id: g.id, t: g.t, itens: ROTAS.filter(function (r) { return r.g === g.id; }).map(function (r) { return r.id; }).concat(g.id === 'demandas' ? ['_solicitacoes'] : []) }; });
};
NX.menuSetores = function () {
  var m = S.cfg && S.cfg.menu && S.cfg.menu.setores;
  if (!m || !m.length) return NX.menuPadrao();
  var l = JSON.parse(JSON.stringify(m)), ja = {};
  l.forEach(function (g) { g.itens = (g.itens || []).filter(function (id) { var ok = !ja[id] && (id === '_solicitacoes' || ROTAS.some(function (r) { return r.id === id; })); ja[id] = 1; return ok; }); });
  NX.menuPadrao().forEach(function (gp) {
    gp.itens.forEach(function (id) {
      if (ja[id]) return;
      var alvo = l.filter(function (g) { return g.id === gp.id; })[0];
      if (!alvo) { alvo = { id: gp.id, t: gp.t, itens: [] }; l.push(alvo); }
      alvo.itens.push(id); ja[id] = 1;
    });
  });
  return l;
};
NX.paginas = {};
function iniciais(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase(); }
function montarCasca() {
  var root = NX.$('#root');
  root.innerHTML = (S.demo ? '<div class="demo-band">Modo demonstração — os dados ficam só neste navegador. <button class="btn tiny ghost" id="sairDemo">Sair do modo demonstração</button></div>' : '') +
    '<div class="shell"><aside class="side" id="side">' +
      '<button class="collapse-btn" id="collapse" title="Recolher/expandir menu">' + IC.chev + '</button>' +
      '<a class="brandbox" href="#/hub" title="Voltar ao HUB SOMMAR"><div><div class="logo">SOMMAR</div><div class="logo-sub">Plataforma de orçamentos</div></div></a>' +
      '<nav><a class="nav-a hub-link" href="#/hub" title="Voltar para a tela de início (HUB SOMMAR)">' + IC.hub + '<span class="label">Início · HUB SOMMAR</span></a>' +
        '<div class="nav-tools"><button type="button" class="nav-tool" id="navAbrir">Abrir todos</button><button type="button" class="nav-tool" id="navFechar">Recolher todos</button>' + (NX.eDiretor() ? '<button type="button" class="nav-tool nav-org" id="navOrg" title="Organizar o menu: mudar a ordem e os setores (vale para todos)">✎</button>' : '') + '</div>' +
        NX.menuSetores().map(function (g) {
          var itens = g.itens.map(function (id) { return ROTAS.filter(function (r) { return r.id === id; })[0] || (id === '_solicitacoes' ? { id: id } : null); }).filter(function (r) { return r && (r.id === '_solicitacoes' || ((!r.dir || NX.eDiretor()) && NX.pode(r.mod))); }).map(function (r) {
            if (r.id === '_solicitacoes') return '<button class="nav-a" id="btnCorrecao" type="button" title="Pedir uma correção no sistema ou uma atividade a um gestor">' + IC.correcao + '<span class="label">Solicitações Sistema SOMMAR</span>' + (NX.eDiretor() ? '<span class="soon" id="corrBadge"></span>' : '') + '</button>';
            return '<a class="nav-a" href="#/' + r.id + '" data-rota="' + r.id + '" title="' + r.t + '">' + IC[r.ic] + '<span class="label">' + r.t + '</span>' + (r.id === 'simulacoes' ? '<span class="soon badge-sim" id="simBadge" hidden></span>' : r.id === 'notas' ? '<span class="soon badge-sim" id="nfBadge" hidden></span>' : '') + '</a>';
          });
          if (!itens.length) return '';
          return '<div class="nav-g" data-g="' + g.id + '"><button type="button" class="nav-gh" data-gh="' + g.id + '" aria-expanded="true"><span class="label">' + g.t + '</span><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button><div class="nav-gb">' + itens.join('') + '</div></div>';
        }).join('') +
      '</nav>' +
      '<div class="foot"><button type="button" class="eu" id="btnEu" title="Minha conta: trocar minha senha"><span class="avatar">' + NX.esc(iniciais(S.user.nome)) + '</span><span class="who"><b>' + NX.esc(S.user.nome) + '</b><span>' + NX.papelRotulo(S.user) + ' · trocar senha</span></span></button>' +
      '<button class="iconbtn" id="btnSair" title="Sair">' + IC.sair + '</button></div>' +
    '</aside><div class="scrim" id="scrim"></div>' +
    '<div class="main"><div class="topbar"><button class="iconbtn" id="btnMenu" title="Menu">' + IC.menu + '</button><span class="logo">SOMMAR</span><span class="muted" style="font-size:12.5px">Nanolux</span></div>' +
    '<div id="view"></div></div></div>';
  try { if (localStorage.getItem('nx-mini') === '1') document.body.classList.add('mini'); } catch (e) {}
  NX.$('#collapse').onclick = function () { var on = document.body.classList.toggle('mini'); try { localStorage.setItem('nx-mini', on ? '1' : '0'); } catch (e) {} if (NX.aoRedimensionar) setTimeout(NX.aoRedimensionar, 220); };
  NX.$('#btnMenu').onclick = function () { document.body.classList.add('menu'); };
  NX.$('#scrim').onclick = function () { document.body.classList.remove('menu'); };
  NX.$('#btnSair').onclick = NX.pedirSair;
  NX.$('#btnEu').onclick = function () { document.body.classList.remove('menu'); NX.trocarSenha(false); };
  var bo = NX.$('#navOrg'); if (bo) bo.onclick = function () { if (NX.organizarMenu) NX.organizarMenu(); };
  var bc = NX.$('#btnCorrecao'); if (bc) bc.onclick = function () { document.body.classList.remove('menu'); NX.solicitacoes(); };
  /* setores recolhíveis: lembra no navegador quais ficaram fechados */
  var fechados = {}; try { fechados = JSON.parse(localStorage.getItem('nx-setores') || '{}') || {}; } catch (e) {}
  var aplicar = function (g, fechado) { g.classList.toggle('fechado', fechado); NX.$('.nav-gh', g).setAttribute('aria-expanded', fechado ? 'false' : 'true'); };
  var guardar = function () { try { localStorage.setItem('nx-setores', JSON.stringify(fechados)); } catch (e) {} };
  NX.$$('.nav-g').forEach(function (g) { aplicar(g, !!fechados[g.dataset.g]); });
  NX.$('#side nav').addEventListener('click', function (e) {
    var h = e.target.closest('[data-gh]');
    if (h) { var g = h.parentNode, f = !g.classList.contains('fechado'); aplicar(g, f); fechados[g.dataset.g] = f; guardar(); return; }
    if (e.target.id === 'navAbrir' || e.target.id === 'navFechar') { var fe = e.target.id === 'navFechar'; NX.$$('.nav-g').forEach(function (g) { aplicar(g, fe); fechados[g.dataset.g] = fe; }); guardar(); }
  });
  NX.badgeCorrecoes(); NX.badgeSimulacoes(); NX.badgeNotas();
  var sd = NX.$('#sairDemo'); if (sd) sd.onclick = function () { try { localStorage.removeItem('nx-demo'); localStorage.removeItem('nx-token'); } catch (e) {} location.href = location.pathname; };
}
NX.rotaAtual = function () { var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0]; return h === 'hub' || !h ? 'hub' : ROTAS.some(function (r) { return r.id === h; }) ? h : 'inicio'; };
var cascaMontada = false, rotaAnterior = null, liberado = false;
NX.remontarCasca = function () { cascaMontada = false; navegar(); };
NX.ir = function (rota) { if (location.hash === '#/' + rota) navegar(); else location.hash = '#/' + rota; };
function navegar() {
  if (!S.user) return;
  var r = NX.rotaAtual();
  /* saindo da proposta com alterações não salvas: pergunta antes */
  if (rotaAnterior === 'proposta' && r !== 'proposta' && !liberado && NX.proposta && NX.proposta.temAlteracoes && NX.proposta.temAlteracoes()) {
    var destino = location.hash || '#/hub';
    history.replaceState(null, '', '#/proposta');
    NX.perguntarSairSemSalvar(function () { liberado = true; location.hash = destino; });
    return;
  }
  liberado = false; rotaAnterior = r;
  if (r === 'hub') { cascaMontada = false; document.body.classList.remove('menu'); NX.$$('.modal-bg').forEach(function (m) { if (m.parentNode) m.parentNode.removeChild(m); }); document.title = 'HUB SOMMAR'; window.scrollTo(0, 0); return NX.paginas.hub(NX.$('#root')); }
  if (!cascaMontada) { montarCasca(); cascaMontada = true; }
  var def = ROTAS.filter(function (x) { return x.id === r; })[0];
  if ((def.dir && !NX.eDiretor()) || !NX.pode(def.mod)) { NX.ir('inicio'); return; }
  document.body.classList.remove('menu');
  NX.$$('.modal-bg').forEach(function (m) { if (m.parentNode) m.parentNode.removeChild(m); });
  NX.$$('.nav-a[data-rota]').forEach(function (a) { a.classList.toggle('on', a.dataset.rota === r); });
  /* o setor da página aberta fica sempre aberto */
  NX.$$('.nav-g').forEach(function (g) { if (NX.$('.nav-a.on', g) && g.classList.contains('fechado')) { g.classList.remove('fechado'); NX.$('.nav-gh', g).setAttribute('aria-expanded', 'true'); } });
  /* links diretos (extensão do WhatsApp): #/proposta?orc=ID abre o orçamento; #/proposta?cliente=ID começa um novo para o cliente */
  var q = new URLSearchParams((location.hash.split('?')[1]) || '');
  if (r === 'proposta' && (q.get('orc') || q.get('cliente')) && NX.proposta) {
    history.replaceState(null, '', '#/proposta');
    var orcId = q.get('orc'), cid = q.get('cliente'), calc = null;
    try { calc = q.get('calc') ? JSON.parse(q.get('calc')) : null; } catch (e) { calc = null; }
    var temOrc = function () { return (S.orcs || []).some(function (o) { return o.id === orcId; }); };
    var temCli = function () { return (S.clientes || []).some(function (c) { return c.id === cid; }); };
    if (orcId) {
      /* ?orc=ID abre; &versao=1&calc=… cria nova versão com a calculadora da extensão; &pdf=1 baixa o PDF */
      var abrirOrc = function () {
        if (q.get('versao') && calc) NX.proposta.novaVersaoComCalc(orcId, calc); else NX.proposta.abrir(orcId);
        if (q.get('pdf')) setTimeout(function () { NX.proposta.baixarPdf(); }, 1200);
      };
      if (temOrc()) { abrirOrc(); return; }
      /* orçamento feito depois que o site abriu: recarrega e abre */
      NX.recarregar().then(function () { if (temOrc()) abrirOrc(); else { NX.toast('Orçamento não encontrado', true); NX.ir('proposta'); } }).catch(function (e) { NX.toast(e.message, true); });
      return;
    }
    if (temCli()) return NX.proposta.novoParaCliente(cid, calc);
    /* cliente cadastrado pela extensão depois do login: busca no CRM e já começa o orçamento com nome e telefone */
    NX.api('crmBuscar', { clienteId: cid }).then(function (rb) {
      if (rb.cliente && !rb.restrito) { NX.upsertCliente(rb.cliente); return NX.proposta.novoParaCliente(cid, calc); }
      return NX.recarregar().then(function () { if (temCli()) NX.proposta.novoParaCliente(cid, calc); else { NX.toast('Cliente não encontrado', true); NX.ir('proposta'); } });
    }).catch(function (e) { NX.toast(e.message, true); NX.ir('proposta'); });
    return;
  }
  botaoMelhoria(); if (NX.botaoRecado) NX.botaoRecado();
  var view = NX.$('#view'); view.innerHTML = '';
  window.scrollTo(0, 0);
  document.title = def.t + ' · Nanolux SOMMAR';
  (NX.paginas[r] || NX.paginas.inicio)(view);
  if (NX.atualizarBarra) NX.atualizarBarra();
}
window.addEventListener('hashchange', navegar);

/* ---------- entrada ---------- */
NX.iniciar = function () {
  var demo = false;
  try { demo = /[?&]demo=1/.test(location.search) || localStorage.getItem('nx-demo') === '1'; } catch (e) {}
  if (!API && !demo) return telaInstalacao();
  if (demo) {
    S.demo = true; try { localStorage.setItem('nx-demo', '1'); } catch (e) {}
    var s = document.createElement('script'); s.src = 'dev/gas-mock.js'; s.onload = continuar; document.head.appendChild(s);
  } else continuar();
  function continuar() {
    if (!S.token) return NX.telaLogin();
    NX.$('#root').innerHTML = '<div class="gate"><div class="loading"><span class="spinner spin-sm"></span> Carregando seus orçamentos…</div></div>';
    NX.recarregar().then(entrar).catch(function (e) {
      if (e.pausa && NX.sessaoPausa) return NX.sessaoPausa(e.min, function () { NX.recarregar().then(entrar).catch(function (e2) { NX.toast(e2.message, true); }); });
      if (S.token) { NX.$('#root').innerHTML = '<div class="gate"><div class="gate-card"><div class="logo">SOMMAR</div><h1>Não foi possível conectar</h1><p>' + NX.esc(e.message) + '</p><button class="btn primary" onclick="location.reload()">Tentar de novo</button></div></div>'; } });
  }
};
function entrar() {
  cascaMontada = false; rotaAnterior = null;
  if (NX.montarBarra) { NX.montarBarra(); NX.iniciarNovidades(); }
  if (NX.sessaoIniciar) { NX.sessaoIniciar(S.sessaoLogin); S.sessaoLogin = null; }
  navegar();
  if (S.user.senhaTemporaria) setTimeout(function () { NX.trocarSenha(true); }, 400);
  var n = NX.simulacoesNovas().length;
  if (n && NX.rotaAtual() !== 'simulacoes') setTimeout(function () { NX.toast(NX.eDiretor() ? n + (n === 1 ? ' simulação esperando' : ' simulações esperando') + ' a sua aprovação em Simulações taxa.' : 'O gestor respondeu ' + (n === 1 ? '1 simulação sua' : n + ' simulações suas') + '. Veja em Simulações taxa.'); }, 600);
}
/* simulações que pedem atenção: para o gestor, as pendentes dele; para o vendedor, as respondidas que ele ainda não viu */
NX.simulacoesNovas = function () {
  if (!S.user) return [];
  return (S.simulacoes || []).filter(function (x) {
    return NX.eDiretor() ? x.status === 'pendente' && x.gestorId === S.user.id : x.vendedorId === S.user.id && x.status !== 'pendente' && !x.vistoEm;
  });
};
NX.badgeSimulacoes = function () {
  var b = NX.$('#simBadge'); if (!b) return;
  var n = NX.simulacoesNovas().length;
  b.textContent = n ? (NX.eDiretor() ? n + ' p/ aprovar' : n + ' nova' + (n === 1 ? '' : 's')) : ''; b.hidden = !n;
};
function telaInstalacao() {
  NX.$('#root').innerHTML = '<div class="gate"><div class="gate-card wide"><div class="logo">SOMMAR</div><h1>Falta conectar a planilha</h1>' +
    '<p>O site guarda os orçamentos numa planilha Google através de um pequeno servidor (Google Apps Script). Faça uma vez:</p>' +
    '<ol><li>Crie uma planilha Google (ex.: <b>Nanolux · Orçamentos</b>).</li><li>Na planilha: <b>Extensões → Apps Script</b>. Cole todo o conteúdo do arquivo <code>backend/Codigo.js</code> do repositório e salve.</li>' +
    '<li><b>Implantar → Nova implantação → App da Web</b>, com “Executar como: Eu” e “Quem pode acessar: Qualquer pessoa”. Autorize.</li>' +
    '<li>Copie a URL que termina em <code>/exec</code> e coloque em <code>config.js</code> (campo <code>apiUrl</code>).</li></ol>' +
    '<div class="inline" style="margin-bottom:18px"><button class="btn ghost small" id="btnCod" type="button">Copiar código do servidor</button><a class="btn ghost small" href="https://sheets.new" target="_blank" rel="noopener">Criar planilha Google</a></div>' +
    '<label class="f" style="margin-bottom:8px">Já implantou? Cole a URL do App da Web para usar neste navegador<div class="inline"><input type="url" id="apiUrl" placeholder="https://script.google.com/macros/s/…/exec"><button class="btn dark small" id="btnApi" type="button">Conectar</button></div></label>' +
    '<p class="muted" style="font-size:12.5px">Para valer para todos os vendedores, a URL também precisa estar no <code>config.js</code>.</p>' +
    '<p>Quer ver funcionando antes? Use o modo demonstração (os dados ficam só neste navegador).</p>' +
    '<button class="btn primary" id="btnDemo">Testar em modo demonstração</button></div></div>';
  NX.$('#btnDemo').onclick = function () { try { localStorage.setItem('nx-demo', '1'); } catch (e) {} location.reload(); };
  NX.$('#btnCod').onclick = function () { var b = this; fetch('backend/Codigo.js').then(function (r) { return r.text(); }).then(function (t) { NX.copiar(t, b); }).catch(function () { NX.toast('Abra o arquivo backend/Codigo.js no GitHub e copie o conteúdo.', true); }); };
  NX.$('#btnApi').onclick = function () { var u = NX.$('#apiUrl').value.trim(); if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)) return NX.toast('A URL deve começar com https://script.google.com/ e terminar em /exec', true); try { localStorage.setItem('nx-api', u); } catch (e) {} location.reload(); };
}
NX.telaLogin = function () {
  document.body.classList.remove('menu');
  NX.$('#root').innerHTML = '<div class="gate"><div class="gate-card"><div class="logo">SOMMAR</div><div class="loading" style="padding:20px 0"><span class="spinner spin-sm"></span> Conectando…</div></div></div>';
  NX.api('status').then(function (r) { form(!r.temUsuarios); }).catch(function (e) {
    NX.$('#root').innerHTML = '<div class="gate"><div class="gate-card"><div class="logo">SOMMAR</div><h1>Não foi possível conectar ao servidor</h1><p>' + NX.esc(e.message) + '</p><p>Confira a URL em <code>config.js</code> e se o App da Web está implantado para “Qualquer pessoa”.</p><button class="btn primary" onclick="location.reload()">Tentar de novo</button></div></div>';
  });
  function form(primeiro) {
    NX.$('#root').innerHTML = (S.demo ? '<div class="demo-band">Modo demonstração — os dados ficam só neste navegador.</div>' : '') +
      '<div class="gate"><div class="gate-card"><div class="hub-logo-wrap">' + (NX.logoHub ? NX.logoHub('HUB') : '<div class="logo">SOMMAR</div>') + '</div>' +
      (primeiro ? '<h1>Primeiro acesso</h1><p>Crie o usuário da <b>Diretoria</b>. Depois, no Painel da Diretoria, você cadastra os vendedores e representantes.</p>'
                : '<h1>Entrar no HUB SOMMAR</h1><p>Plataforma interna da SOMMAR: orçamentos, clientes, materiais e treinamentos.</p>') +
      '<form id="fLogin" autocomplete="on"><label class="f">' + (primeiro ? 'Seu nome' : 'Login <span class="hint">(ou nome, ou e-mail)</span>') + '<input type="text" name="nome" autocomplete="username" required></label>' +
      '<label class="f">Senha' + (primeiro ? ' <span class="hint">(mínimo 4 caracteres)</span>' : '') + '<input type="password" name="pin" minlength="4" autocomplete="' + (primeiro ? 'new' : 'current') + '-password" required></label>' +
      (primeiro ? '<label class="f">Repita a senha<input type="password" name="pin2" required></label>' : '') +
      '<div class="err" id="lErr"></div><button class="btn primary" type="submit">' + (primeiro ? 'Criar e entrar' : 'Entrar') + '</button></form></div></div>';
    NX.$('#fLogin').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, nome = f.nome.value.trim(), pin = f.pin.value.trim(), btn = f.querySelector('button');
      var pin = f.pin.value;
      if (primeiro && pin !== f.pin2.value) { NX.$('#lErr').textContent = 'As senhas não conferem.'; return; }
      btn.disabled = true; NX.$('#lErr').textContent = '';
      NX.api(primeiro ? 'primeiroAcesso' : 'login', primeiro ? { nome: nome, senha: pin } : { login: nome, senha: pin }).then(function (r) {
        S.token = r.token; try { localStorage.setItem('nx-token', r.token); } catch (err) {}
        S.sessaoLogin = r.sessao || null;
        return NX.recarregar();
      }).then(function () { history.replaceState(null, '', '#/hub'); entrar(); })
        .catch(function (err) { btn.disabled = false; NX.$('#lErr').textContent = err.message; });
    });
    setTimeout(function () { var i = NX.$('#fLogin input'); if (i) i.focus(); }, 50);
  }
};

/* ---------- minha senha ---------- */
NX.trocarSenha = function (obrigatoria) {
  NX.modal('<div class="modal-h"><div><h2>Trocar minha senha</h2><p>' + (obrigatoria ? 'Você entrou com uma <b>senha temporária</b>. Crie a sua agora.' : 'Login: <b>' + NX.esc(S.user.login || '') + '</b> · você também pode entrar com o nome ou o e-mail.') + '</p></div>' + (obrigatoria ? '' : '<button class="btn ghost small" data-fechar>Fechar</button>') + '</div>' +
    '<div class="modal-b"><form id="tsF" autocomplete="on"><input type="text" name="username" autocomplete="username" value="' + NX.esc(S.user.login || '') + '" hidden>' +
    '<label class="f">Senha atual' + (obrigatoria ? ' <span class="hint">(a temporária)</span>' : '') + '<input type="password" id="tsA" autocomplete="current-password" required></label>' +
    '<label class="f">Nova senha <span class="hint">(mínimo 4 caracteres)</span><input type="password" id="tsN" minlength="4" autocomplete="new-password" required></label>' +
    '<label class="f">Repita a nova senha<input type="password" id="tsN2" autocomplete="new-password" required></label>' +
    '<div class="err" id="tsE"></div></form></div>' +
    '<div class="modal-f">' + (obrigatoria ? '<button class="btn ghost" data-fechar>Depois</button>' : '<button class="btn ghost" data-fechar>Cancelar</button>') + '<button class="btn primary" id="tsOk" type="button">Salvar nova senha</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '460px';
      setTimeout(function () { NX.$('#tsA', m).focus(); }, 50);
      var ir = function () {
        var a = NX.$('#tsA', m).value, n = NX.$('#tsN', m).value, e = NX.$('#tsE', m), b = NX.$('#tsOk', m);
        if (n.length < 4) { e.textContent = 'A nova senha precisa ter pelo menos 4 caracteres.'; return; }
        if (n !== NX.$('#tsN2', m).value) { e.textContent = 'As senhas novas não conferem.'; return; }
        b.disabled = true; e.textContent = '';
        NX.api('trocarSenha', { atual: a, nova: n }).then(function (r) { S.user = r.usuario; fechar(); NX.toast('Senha trocada'); })
          .catch(function (er) { b.disabled = false; e.textContent = er.message; });
      };
      NX.$('#tsOk', m).onclick = ir;
      NX.$('#tsF', m).addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ir(); } });
    });
};

/* ---------- correções informadas ---------- */
NX.badgeCorrecoes = function () {
  var b = NX.$('#corrBadge'); if (!b) return;
  var n = S.correcoes.filter(function (c) { return c.status !== 'resolvida'; }).length;
  b.textContent = n ? n + ' aberta' + (n === 1 ? '' : 's') : ''; b.hidden = !n;
};
NX.informarCorrecao = function () {
  var pag = ({ inicio: 'Início', proposta: 'Proposta comercial', historico: 'Histórico', simulacoes: 'Simulações taxa', comissoes: 'Comissões', diretoria: 'Diretoria' })[NX.rotaAtual()] || '';
  NX.modal('<div class="modal-h"><div><h2>Correção ou melhoria no sistema</h2><p>Solicitações Sistema SOMMAR · fica registrado para a Diretoria, que pode responder.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="grid"><label class="f">Onde<input type="text" id="cPag" value="' + NX.esc(pag) + '"></label>' +
    '<label class="f">Prioridade<select id="cPri"><option value="normal">Normal</option><option value="alta">Alta (atrapalha o trabalho)</option></select></label>' +
    '<label class="f full"><span>O que precisa ser corrigido? <span style="color:var(--danger)">*</span></span><textarea id="cTxt" rows="5" placeholder="Ex.: na proposta, o campo Versão não muda no histórico quando eu digito V02"></textarea></label></div>' +
    '<div class="err" id="cErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="cOk" type="button" disabled>Enviar</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '620px';
      var t = NX.$('#cTxt', m), b = NX.$('#cOk', m);
      setTimeout(function () { t.focus(); }, 50);
      t.addEventListener('input', function () { b.disabled = t.value.trim().length < 5; });
      b.onclick = function () {
        b.disabled = true;
        NX.api('registrarCorrecao', { texto: t.value.trim(), pagina: NX.$('#cPag', m).value, prioridade: NX.$('#cPri', m).value }).then(function (r) {
          S.correcoes.push(r.correcao); NX.badgeCorrecoes(); fechar(); NX.toast('Correção registrada. Obrigada!');
          if (NX.rotaAtual() === 'diretoria') NX.paginas.diretoria(NX.$('#view'));
        }).catch(function (e) { b.disabled = false; NX.$('#cErr', m).textContent = e.message; });
      };
    });
};

/* ---------- dados derivados ---------- */
NX.agendaTotal = function (fats) {
  var out = [];
  (fats || S.fats).forEach(function (f) { (f.agenda || []).forEach(function (a) { out.push(Object.assign({ fat: f }, a)); }); });
  return out;
};
NX.proximoMes = function () { return C.somaMes(NX.ym(NX.hoje()), 1); };

/* ---------- página inicial ---------- */
NX.paginas.inicio = function (view) {
  var hoje = NX.hoje(), gs = NX.grupos(), d30 = NX.somaDias(hoje, -30), d7 = NX.somaDias(hoje, -7), mes = NX.ym(hoje);
  var criado = function (g) { return String(g.criadoEm || '').slice(0, 10); };
  var total = gs.length, ult30 = gs.filter(function (g) { return criado(g) >= d30; }).length, ult7 = gs.filter(function (g) { return criado(g) >= d7; }).length;
  var doMes = gs.filter(function (g) { return NX.ym(criado(g)) === mes; }).length, fatur = gs.filter(function (g) { return g.faturado; }).length;
  var conv = total ? Math.round(fatur / total * 1000) / 10 : 0;
  var tempos = S.fats.map(function (f) { return NX.dias(String(f.orcCriadoEm || '').slice(0, 10), f.primeiroPagamento); }).filter(function (x) { return x != null && x >= 0; });
  var tmed = tempos.length ? Math.round(tempos.reduce(function (a, b) { return a + b; }, 0) / tempos.length) : null;
  var prox = NX.proximoMes(), ag = NX.agendaTotal();
  var comProx = ag.filter(function (a) { return a.mesComissao === prox; }).reduce(function (s, a) { return s + a.valor; }, 0);
  var comMes = ag.filter(function (a) { return a.mesComissao === mes; }).reduce(function (s, a) { return s + a.valor; }, 0);
  var alertas = [];
  gs.forEach(function (g) {
    var o = g.atual; if (!o || g.faturado || !o.validade) return;
    var dd = NX.dias(hoje, o.validade);
    if (dd >= 0 && dd <= 3) alertas.push({ o: o, d: dd, t: dd === 0 ? 'vence hoje' : dd === 1 ? 'vence amanhã' : 'vence em ' + dd + ' dias' });
    else if (dd < 0 && dd >= -7) alertas.push({ o: o, d: dd, t: 'venceu há ' + (-dd) + (dd === -1 ? ' dia' : ' dias') });
  });
  alertas.sort(function (a, b) { return Math.abs(a.d) - Math.abs(b.d) || a.d - b.d; });
  var nome = (S.user.nome || '').split(' ')[0];
  var h = new Date().getHours(), saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  var tile = function (k, v, s, hero) { return '<div class="tile' + (hero ? ' hero' : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>'; };
  view.innerHTML = '<div class="page">' +
    '<div class="hello"><div><h1>' + saud + ', ' + NX.esc(nome) + '!</h1><p>' + (NX.eDiretor() ? 'Resumo de toda a equipe.' : 'Seu resumo de orçamentos e comissões.') + '</p></div>' +
      '<div class="actions" style="display:flex;gap:10px"><button class="btn ghost" id="hRef">' + IC.sync.replace('<svg', '<svg width="16" height="16" style="stroke:currentColor;fill:none;stroke-width:2"') + ' Atualizar dados</button><button class="btn primary" id="hNovo">+ Novo orçamento</button></div></div>' +
    '<div class="tiles">' +
      tile('Comissão a receber em ' + NX.mesNome(prox).split(' de ')[0], NX.brl(comProx), comMes > 0 ? NX.brl(comMes) + ' a receber neste mês' : 'pago no mês seguinte ao recebimento', true) +
      tile('Total de orçamentos', total, fatur + ' faturado' + (fatur === 1 ? '' : 's')) +
      tile('Últimos 30 dias', ult30) + tile('Este mês', doMes, NX.mesNome(mes).split(' de ')[0]) + tile('Última semana', ult7) +
      tile('Conversão', String(conv).replace('.', ',') + '%', 'faturados ÷ orçamentos') +
      tile('Tempo médio de conversão', tmed == null ? '—' : tmed + (tmed === 1 ? ' dia' : ' dias'), 'da criação ao 1º pagamento') +
    '</div>' +
    NX.cardAlertasNF() +
    '<div class="home-grid"><div class="card alert-card"><h2>' + IC.alerta.replace('<svg', '<svg width="18" height="18" style="stroke:currentColor;fill:none;stroke-width:2"') + ' Alertas de validade</h2>' +
      (alertas.length ? '<p style="margin:-6px 0 12px;color:#8a4600;font-size:13px">Hein! Será que esqueceu de cutucar esses clientes para fazer novas ofertas?</p><div class="alert-list">' + alertas.slice(0, 8).map(function (a) {
        return '<div class="alert-item"><div class="t"><b>' + NX.esc(a.o.cliente || 'Sem nome') + '</b><span>' + NX.esc(a.o.numero || '') + ' · ' + NX.brl(a.o.valorFinal) + ' · ' + a.t + '</span></div>' +
          '<span class="tag ' + (a.d < 0 ? 'vencido' : 'alerta') + '">' + NX.dataBR(a.o.validade) + '</span>' +
          '<button class="btn tiny ghost" data-abrir="' + a.o.id + '">Abrir</button><button class="btn tiny warn" data-atualizar="' + a.o.id + '">Nova oferta</button></div>';
      }).join('') + '</div>' : '<p class="muted" style="margin:0">Nenhum orçamento perto de vencer. Tudo em dia!</p>') +
    '</div><div class="card"><h2>Atalhos</h2><div class="quick">' +
      (NX.pode('proposta') ? '<a class="qbtn" href="#/proposta" data-novo="1">' + IC.proposta + 'Nova proposta<small>Montar orçamento e PDF</small></a>' : '') +
      (NX.pode('historico') ? '<a class="qbtn" href="#/historico">' + IC.historico + 'Histórico<small>Orçamentos feitos</small></a>' : '') +
      (NX.pode('comissoes') ? '<a class="qbtn" href="#/comissoes">' + IC.comissoes + 'Comissões<small>Faturados e previsão</small></a>' : '') +
      (NX.pode('tabelas') ? '<a class="qbtn" href="#/tabelas">' + IC.tabelas + 'Tabelas e comissões<small>Preços, m² mínimo e regras</small></a>' : '') +
      (NX.pode('guia') ? '<a class="qbtn" href="#/guia">' + IC.guia + 'Como montar<small>Passo a passo do orçamento</small></a>' : '') +
      (NX.eDiretor() ? '<a class="qbtn" href="#/diretoria">' + IC.diretoria + 'Diretoria<small>Usuários, textos, materiais</small></a>' : '') +
    '</div></div></div></div>';
  NX.$('#hNovo').onclick = function () { NX.proposta.novo(); };
  NX.$('[data-novo]', view).onclick = function (e) { e.preventDefault(); NX.proposta.novo(); };
  NX.$('#hRef').onclick = function () { var b = this; b.disabled = true; NX.recarregar().then(function () { NX.paginas.inicio(view); NX.toast('Dados atualizados'); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); };
  NX.$$('[data-abrir]', view).forEach(function (b) { b.onclick = function () { NX.proposta.abrir(b.dataset.abrir); }; });
  NX.$$('[data-atualizar]', view).forEach(function (b) { b.onclick = function () { NX.proposta.atualizar(b.dataset.atualizar); }; });
};
})();
