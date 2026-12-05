/* Sistema Nanolux · SOMMAR — barra fixa de alertas: sininho, cores por tipo (gestão × comercial), som e consulta periódica */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, esc = NX.esc;

/* ---------- lista de alertas ---------- */
NX.alertas = function () {
  if (!S.user) return { gestao: [], comercial: [] };
  var me = S.user.id, hoje = NX.hoje(), g = [], c = [];
  (S.atividades || []).forEach(function (a) {
    if (a.excluida) return;
    var men = a.mencoesPendentes && a.mencoesPendentes[me], nova = NX.atividadeNova && NX.atividadeNova(a);
    if (men) g.push({ id: 'men-' + a.id + '-' + men, t: 'Você foi mencionado(a)', s: a.titulo, at: a.id, nivel: 'info' });
    else if (nova && a.status === 'aberta' && a.responsavelId === me && a.ultimaAcao === 'criou') g.push({ id: 'nova-' + a.id, t: 'Nova atividade para você', s: a.titulo + ' · pedida por ' + a.solicitante, at: a.id, nivel: 'info' });
    else if (nova) g.push({ id: 'upd-' + a.id + '-' + a.atualizadoEm, t: { devolver: 'Atividade devolvida para você', concluir: 'Atividade concluída', comentou: 'Novo comentário', entrega: 'Novidade na atividade', reabrir: 'Atividade reaberta', iniciar: 'Atividade iniciada' }[a.ultimaAcao] || 'Atividade atualizada', s: a.titulo + ' · ' + (a.ultimaPor || ''), at: a.id, nivel: 'info' });
    if (a.status !== 'concluida' && a.prazo && a.prazo < hoje && a.responsavelId === me) g.push({ id: 'atr-' + a.id + '-' + hoje, t: 'Atividade atrasada', s: a.titulo + ' · prazo ' + NX.dataBR(a.prazo), at: a.id, nivel: 'alto' });
    else if (a.status === 'devolvida' && a.solicitanteId === me && !nova) g.push({ id: 'dev-' + a.id, t: 'Atividade esperando sua conferência', s: a.titulo, at: a.id, nivel: 'info' });
  });
  /* mensagens da Diretoria (Threads) ainda não lidas */
  (NX.recadosNovos ? NX.recadosNovos() : []).forEach(function (r) { g.unshift({ id: 'rec-' + r.id, t: '✉ ' + (r.titulo || 'Mensagem de ' + r.por), s: (r.cliente ? r.cliente + ' · ' : '') + String(r.texto || (r.imagem ? '📷 imagem' : '')).replace(/\s+/g, ' ').slice(0, 120), rec: r.id, nivel: 'alto' }); });
  var corr = S.correcoes || [];
  if (NX.eDiretor()) { var ab = corr.filter(function (x) { return x.status !== 'resolvida'; }); if (ab.length) g.push({ id: 'corr-' + ab.map(function (x) { return x.id.slice(0, 4); }).join(''), t: ab.length + (ab.length === 1 ? ' solicitação do sistema em aberto' : ' solicitações do sistema em aberto'), s: ab[0].texto.slice(0, 80), href: '#/diretoria', nivel: 'info' }); }
  corr.filter(function (x) { return x.porId === me && x.resposta && !x.vistoEm; }).forEach(function (x) { g.push({ id: 'resp-' + x.id, t: 'Resposta à sua solicitação do sistema', s: x.resposta.slice(0, 90), sol: true, nivel: 'info' }); });
  /* comercial */
  (NX.notasPendentes ? NX.notasPendentes() : []).forEach(function (f) { var st = NX.notaStatus(f); c.push({ id: 'nf-' + f.id, t: 'Nota fiscal para emitir', s: (f.cliente || '') + ' · ' + st.t, href: '#/notas', nivel: st.k === 'atrasada' || st.k === 'vence' ? 'alto' : 'info' }); });
  if (!NX.eDiretor() && NX.notasParaCobrar) NX.notasParaCobrar().forEach(function (f) { c.push({ id: 'nfc-' + f.id + '-' + hoje, t: 'Nota fiscal perto do prazo — cobre o gestor', s: (f.cliente || '') + ' · ' + NX.notaStatus(f).t, href: '#/inicio', nivel: 'alto' }); });
  (NX.simulacoesNovas ? NX.simulacoesNovas() : []).forEach(function (x) { c.push({ id: 'sim-' + x.id + '-' + x.status, t: NX.eDiretor() ? 'Simulação esperando aprovação' : 'Simulação respondida pelo gestor', s: (x.cliente || '') + (x.numero ? ' · ' + x.numero : ''), href: '#/simulacoes', nivel: 'info' }); });
  var crm = S.crmNovidades || {};
  (crm.mencoes || []).forEach(function (x) { c.push({ id: 'crm-men-' + x.id, t: (x.tipo === 'recadastro' ? '🔥 Lead se cadastrou novamente! Quentinho!' : x.tipo === 'cadastro' ? 'Novo lead do formulário' : x.tipo === 'analise' ? 'Sua conversa recebeu análise da gestão' : x.tipo === 'obsMsg' ? 'Observação da gestão na sua conversa' : x.tipo === 'pedidoAcesso' ? 'Pedido de acesso no CRM' : x.tipo === 'acesso' ? 'Resposta ao seu pedido de acesso' : 'Você foi marcado(a) no CRM') + ' · ' + (x.cliente || ''), s: (x.por || '') + ': ' + (x.texto || ''), href: '#/crm?cliente=' + x.clienteId + (x.tipo === 'obsMsg' ? '&aba=conversa' : x.tipo === 'analise' ? '&aba=gestao' : x.tipo === 'pedidoAcesso' ? '&aba=linha' : ''), nivel: 'info' }); });
  if (crm.atrasados) c.push({ id: 'crm-atr-' + hoje + '-' + crm.atrasados, t: crm.atrasados + (crm.atrasados === 1 ? ' cliente atrasado' : ' clientes atrasados') + ' no CRM', s: 'A próxima atividade já passou da data', href: '#/crm?ver=atrasados', nivel: 'alto' });
  if (crm.parados) c.push({ id: 'crm-par-' + hoje + '-' + crm.parados, t: crm.parados + (crm.parados === 1 ? ' cliente parado' : ' clientes parados') + ' no CRM', s: 'Sem atividade agendada e sem contato recente', href: '#/crm?ver=parados', nivel: 'info' });
  var venc = (NX.grupos ? NX.grupos() : []).filter(function (gr) { var o = gr.atual; if (!o || gr.faturado || !o.validade || (!NX.eDiretor() && o.vendedorId !== me)) return false; var d = NX.dias(hoje, o.validade); return d >= 0 && d <= 3; });
  if (venc.length) c.push({ id: 'val-' + hoje + '-' + venc.length, t: venc.length + (venc.length === 1 ? ' orçamento vence' : ' orçamentos vencem') + ' em até 3 dias', s: venc.slice(0, 3).map(function (gr) { return gr.atual.cliente; }).join(', '), href: '#/inicio', nivel: 'info' });
  return { gestao: g, comercial: c };
};

/* ---------- barra ---------- */
var aberto = false;
function chaveVistos() { return 'nx-alertas-' + (S.user ? S.user.id : '') + (S.demo ? '-demo' : ''); }
function vistos() { try { return JSON.parse(localStorage.getItem(chaveVistos()) || '[]'); } catch (e) { return []; } }
function guardarVistos(ids) { try { localStorage.setItem(chaveVistos(), JSON.stringify(ids.slice(-300))); } catch (e) {} }
var SINO = '<svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
NX.montarBarra = function () {
  if (!S.user) return;
  var b = $('#nxBarra');
  if (!b) {
    b = document.createElement('div'); b.id = 'nxBarra'; b.className = 'nx-barra';
    document.body.appendChild(b);
    b.addEventListener('click', clique);
    document.addEventListener('click', function (e) { if (aberto && !e.target.closest('#nxBarra')) { aberto = false; NX.atualizarBarra(); } });
  }
  document.body.classList.add('tem-barra');
  NX.atualizarBarra();
};
NX.desmontarBarra = function () { var b = $('#nxBarra'); if (b) b.parentNode.removeChild(b); document.body.classList.remove('tem-barra'); aberto = false; };
NX.atualizarBarra = function () {
  var b = $('#nxBarra'); if (!b || !S.user) return;
  var al = NX.alertas(), todos = al.gestao.concat(al.comercial), ja = vistos(), novos = todos.filter(function (x) { return ja.indexOf(x.id) < 0; });
  var ng = al.gestao.length, nc = al.comercial.length, alto = todos.some(function (x) { return x.nivel === 'alto'; });
  var item = function (x, tipo) { return '<button type="button" class="nb-it ' + tipo + (ja.indexOf(x.id) < 0 ? ' novo' : '') + (x.nivel === 'alto' ? ' alto' : '') + '" data-al="' + esc(x.id) + '"><b>' + esc(x.t) + '</b><span>' + esc(x.s || '') + '</span></button>'; };
  b.innerHTML = '<div class="nb-in"><a class="nb-marca" href="#/hub">SOMMAR <span>HUB</span></a><div class="nb-dir">' + (NX.verComo() ? '<button type="button" class="nb-vc on" data-vc="sair" title="Você está vendo o sistema como outra pessoa (só leitura)">👁 Vendo como ' + esc(NX.verComo().nome) + ' · <u>Voltar a ser eu</u></button>' : NX.eDiretor() ? '<button type="button" class="nb-vc" data-vc="abrir" title="Ver o sistema como um funcionário vê">👁 Ver como</button>' : '') + '<span class="nb-esc" title="Tamanho da letra e dos cards"><button type="button" data-esc="-1" aria-label="Diminuir">A−</button><b>' + Math.round(NX.escala() * 100) + '%</b><button type="button" data-esc="1" aria-label="Aumentar">A+</button></span>' +
      (NX.chipSessao ? NX.chipSessao() : '') +
      '<button type="button" class="nb-pill g' + (ng ? '' : ' zero') + '" data-ab="g" title="Atividades e solicitações (gestão)"><i></i>Gestão <b>' + ng + '</b></button>' +
      '<button type="button" class="nb-pill c' + (nc ? '' : ' zero') + '" data-ab="c" title="Alertas do sistema comercial"><i></i>Comercial <b>' + nc + '</b></button>' +
      '<button type="button" class="nb-sino' + (novos.length ? ' toca' : '') + (alto ? ' alto' : '') + '" data-ab="t" title="Alertas">' + SINO + (novos.length ? '<span class="nb-n">' + novos.length + '</span>' : '') + '</button></div></div>' +
    (aberto ? '<div class="nb-painel"><div class="nb-sec g"><h4>Gestão · atividades e solicitações</h4>' + (ng ? al.gestao.map(function (x) { return item(x, 'g'); }).join('') : '<p>Nada pendente.</p>') +
      '<a class="nb-link" href="#/atividades">Ver atividades e BSC →</a></div><div class="nb-sec c"><h4>Comercial · sistema de orçamentos</h4>' + (nc ? al.comercial.map(function (x) { return item(x, 'c'); }).join('') : '<p>Nada pendente.</p>') + '</div>' +
      (novos.length ? '<button type="button" class="nb-lidos" data-ab="lidos">Marcar todos como vistos</button>' : '') + notifLinha() + '</div>' : '');
  /* som quando chega alerta novo (só depois que a pessoa já usou a página) */
  if (NX.notificarAlertas && !NX.verComo()) { NX.notificarAlertas(novos.map(function (x) { return Object.assign({}, x, { clique: function () { abrirAlerta(x); } }); }), !NX._notifJaRodou); NX._notifJaRodou = true; }
  var assinatura = novos.map(function (x) { return x.id; }).sort().join('|');
  if (novos.length && assinatura !== NX._ultimoSom) { NX._ultimoSom = assinatura; if (NX._jaTocou) tocar(); NX._jaTocou = true; }
  if (NX.badgeCorrecoes) NX.badgeCorrecoes();
};
function notifLinha() {
  var st = NX.notifEstado ? NX.notifEstado() : 'indisponivel';
  if (st === 'granted') return '<p class="nb-notif ok">🔔 Notificações do Mac ligadas</p>';
  if (st === 'denied') return '<p class="nb-notif">🔕 As notificações estão bloqueadas neste navegador. Clique no cadeado ao lado do endereço do site → Notificações → Permitir.</p>';
  if (st === 'default') return '<button type="button" class="nb-lidos nb-notif-b" data-ab="notif">🔔 Ativar notificações do Mac</button>';
  return '';
}
function clique(e) {
  e.stopPropagation();
  var vc = e.target.closest('[data-vc]');
  if (vc) {
    if (vc.dataset.vc === 'sair') return NX.sairVerComo();
    var us = (S.users || []).filter(function (x) { return x.ativo !== false && x.id !== S.user.id; });
    return NX.modal('<div class="modal-h"><div><h2>Ver o sistema como…</h2><p>Você vê exatamente o que a pessoa vê (páginas, clientes, CRM e alertas). É só leitura: nada pode ser alterado nesse modo.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
      '<div class="modal-b"><div class="nb-vc-l">' + (us.length ? us.map(function (x) { return '<button type="button" class="btn" data-vcu="' + esc(x.id) + '"><b>' + esc(x.nome) + '</b><small>' + esc(NX.papelRotulo(x)) + '</small></button>'; }).join('') : '<p class="muted">Nenhum outro usuário ativo.</p>') + '</div></div>',
      function (m) { m.style.maxWidth = '520px'; NX.$$('[data-vcu]', m).forEach(function (b) { b.onclick = function () { var u = us.filter(function (x) { return x.id === b.dataset.vcu; })[0]; if (u) NX.entrarVerComo(u); }; }); });
  }
  var es = e.target.closest('[data-esc]'); if (es) { NX.escala(+es.dataset.esc); return NX.atualizarBarra(); }
  var b = e.target.closest('[data-ab],[data-al]'); if (!b) return;
  if (NX.verComo() && b.dataset.ab === 'lidos') return;
  desbloquearSom();
  if (b.dataset.ab === 'notif') { NX.pedirNotificacoes(); return; }
  if (b.dataset.ab === 'lidos') { var al = NX.alertas(); guardarVistos(vistos().concat(al.gestao.concat(al.comercial).map(function (x) { return x.id; }))); return NX.atualizarBarra(); }
  if (b.dataset.ab) { aberto = !aberto; return NX.atualizarBarra(); }
  var id = b.dataset.al, al2 = NX.alertas(), x = al2.gestao.concat(al2.comercial).filter(function (y) { return y.id === id; })[0];
  abrirAlerta(x || { id: id });
}
function abrirAlerta(x) {
  guardarVistos(vistos().concat([x.id])); aberto = false; NX.atualizarBarra();
  if (x.rec) { NX.marcarRecadoVisto([x.rec]); location.hash = '#/atividades?aba=mensagens'; return; }
  if (x.at && NX.threadsAbaSet) NX.threadsAbaSet('bsc');
  if (x.at) { if (NX.rotaAtual() !== 'atividades') NX.ir('atividades'); setTimeout(function () { NX.abrirAtividade(x.at); }, 120); }
  else if (x.sol) NX.solicitacoes();
  else if (x.href) location.hash = x.href;
}
/* ---------- som (WebAudio, sem arquivo) ---------- */
var ctx = null;
function desbloquearSom() { try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) {} }
document.addEventListener('pointerdown', desbloquearSom, { once: true });
function tocar() {
  try {
    if (!ctx || ctx.state !== 'running') return;
    [[880, 0], [1320, 0.13]].forEach(function (n) {
      var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + n[1];
      o.type = 'sine'; o.frequency.value = n[0]; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.4);
    });
  } catch (e) {}
}
NX.tocarAlerta = tocar;
/* ---------- consulta periódica (a cada 90 s, com a página visível) ---------- */
var timer = null;
NX.iniciarNovidades = function () {
  clearInterval(timer);
  setTimeout(function () { if (S.user && S.token) NX.buscarNovidades(); }, 1500);
  /* com a aba escondida também consulta (mais devagar), para a notificação do Mac chegar mesmo com outro site aberto */
  var oculto = 0;
  timer = setInterval(function () {
    if (!S.user || !S.token) return;
    if (document.visibilityState === 'visible') { oculto = 0; NX.buscarNovidades(); }
    else if (++oculto % 2 === 0) NX.buscarNovidades();
  }, 90000);
};
NX.buscarNovidades = function () {
  return NX.api('novidades', {}).then(function (r) {
    S.atividades = r.atividades || []; S.correcoes = r.correcoes || []; S.notas = r.notas || S.notas;
    if (Array.isArray(r.simulacoes)) S.simulacoes = r.simulacoes;
    if (r.crm) S.crmNovidades = r.crm;
    if (Array.isArray(r.recados)) S.recados = r.recados;
    S.avisos = r.avisos || [];
    if (S.avisos.length && NX.mostrarAvisos) NX.mostrarAvisos(S.avisos);
    if (NX.threadsRedesenhar) NX.threadsRedesenhar();
    (r.nfs || []).forEach(function (n) { var f = S.fats.filter(function (x) { return x.id === n.id; })[0]; if (f) f.nf = n.nf; });
    NX.atualizarBarra(); if (NX.badgeNotas) NX.badgeNotas(); if (NX.badgeSimulacoes) NX.badgeSimulacoes();
    if (NX.rotaAtual() === 'atividades' && !document.querySelector('.modal-bg') && (!NX.threadsAba || NX.threadsAba() === 'bsc')) NX.paginas.atividades($('#view'));
  }).catch(function () {});
};
})();
