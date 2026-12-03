/* Sistema Nanolux · SOMMAR — sessão de trabalho (vendedores): aviso de início, contador na barra,
   pedido de senha depois de 30 min sem atividade e a pergunta quando passam 2 h sem atividade registrada.
   O HUB e a extensão do WhatsApp contam juntos: qualquer um dos dois com uso mantém a sessão. */
(function () {
'use strict';
var NX = window.NX, S = NX.S, $ = NX.$, esc = NX.esc;
var SES = { dados: null, interagiu: true, timer: null, tique: null, pausaAberta: false, perguntaAberta: '' };
var PULSO_MS = 120000;

function monitorado() { return !!S.user && S.user.papel === 'vendedor' && !NX.verComo(); }
function hm(min) { min = Math.max(0, Math.round(min || 0)); var h = Math.floor(min / 60), m = min % 60; return h ? h + 'h' + ('0' + m).slice(-2) : m + ' min'; }
/* minutos da sessão atual (sem interrupção) */
function minutosAtual() { var d = SES.dados; return d && d.atual ? (Date.now() - new Date(d.atual.inicio).getTime()) / 60000 : 0; }

/* qualquer uso da página conta como atividade */
['click', 'keydown', 'scroll', 'mousemove', 'touchstart', 'input'].forEach(function (ev) {
  document.addEventListener(ev, function () { SES.interagiu = true; }, { passive: true, capture: true });
});

NX.chipSessao = function () {
  if (!monitorado() || !SES.dados) return '';
  var d = SES.dados;
  return '<span class="nb-ses' + (d.pausada ? ' off' : '') + '" id="nbSes" title="Sessão sem interrupção agora · sessões e horas de hoje (HUB + extensão)">⏱ <b>' + (d.pausada ? 'pausada' : hm(minutosAtual())) + '</b> · ' + d.sessoesHoje + ' sess' + (d.sessoesHoje === 1 ? 'ão' : 'ões') + ' hoje · ' + hm(d.minutosHoje) + '</span>';
};
function chip() { var c = $('#nbSes'); if (c) c.outerHTML = NX.chipSessao(); else if (NX.atualizarBarra) NX.atualizarBarra(); }

function receber(r) {
  if (!r || r.monitorado === false) return;
  SES.dados = r; chip();
  if (r.pausada) NX.sessaoPausa(r.inativoMin);
  if (r.pergunta) perguntar(r.pergunta);
}
function pulso() {
  if (!monitorado() || SES.pausaAberta) return;
  var ativo = SES.interagiu; SES.interagiu = false;
  NX.api('sessaoPulso', { ativo: ativo, origem: 'site' }).then(receber).catch(function () {});
}
/* chamado ao entrar no HUB (inicio = resposta do login, quando a senha acabou de ser digitada) */
NX.sessaoIniciar = function (inicio) {
  clearInterval(SES.timer); clearInterval(SES.tique); SES.dados = null;
  if (!monitorado()) return;
  if (inicio) { SES.dados = inicio; if (inicio.nova) boasVindas(); }
  SES.interagiu = true; pulso();
  SES.timer = setInterval(pulso, PULSO_MS);
  SES.tique = setInterval(chip, 30000);
};
NX.sessaoParar = function () { clearInterval(SES.timer); clearInterval(SES.tique); SES.dados = null; fechar('nxSesPop'); SES.pausaAberta = false; };
NX.sessaoEncerrar = function () { if (monitorado()) NX.api('sessaoEncerrar', {}).catch(function () {}); };

function fechar(id) { var x = document.getElementById(id); if (x) x.parentNode.removeChild(x); }
function popup(id, html) {
  fechar(id);
  var bg = document.createElement('div'); bg.id = id; bg.className = 'ses-bg';
  bg.innerHTML = '<div class="ses-card" role="dialog" aria-modal="true">' + html + '</div>';
  document.body.appendChild(bg);
  return bg;
}
function boasVindas() {
  var bg = popup('nxSesPop', '<div class="ses-ic">⏱</div><h2>Sua sessão está sendo iniciada!</h2>' +
    '<p>Na barra de cima vamos contar o tempo da sua sessão. O HUB SOMMAR e a extensão do WhatsApp contam juntos como trabalho na SOMMAR.</p>' +
    '<p class="muted">Se passar mais de 30 minutos sem nenhuma atividade, vamos pedir sua senha de novo para reconectar.</p>' +
    '<button class="btn primary" type="button" id="sesOk">Começar</button>');
  $('#sesOk', bg).onclick = function () { fechar('nxSesPop'); };
}
/* mais de 30 min sem atividade: pede a senha. depois = o que fazer ao reconectar (ex.: recarregar o HUB) */
NX.sessaoPausa = function (min, depois) {
  if (SES.pausaAberta) { if (depois) SES.depois = depois; return; }
  SES.pausaAberta = true; SES.depois = depois || null;
  if (SES.dados) { SES.dados.pausada = true; chip(); }
  var bg = popup('nxSesPop', '<div class="ses-ic">🔒</div><h2>Sessão pausada</h2>' +
    '<p>Ficamos <b>' + hm(Math.max(min || 0, 30)) + '</b> sem nenhuma atividade sua no HUB SOMMAR ou na extensão (o limite é 30 minutos).</p>' +
    '<p>Digite sua senha para reconectar. Medir esse tempo é muito bacana: com ele trazemos o nível de eficiência da equipe e o tempo gasto em média por atividade.</p>' +
    '<form id="sesF"><label class="f">Senha<input type="password" id="sesS" autocomplete="current-password" required></label><div class="err" id="sesE"></div>' +
    '<div class="inline" style="justify-content:space-between;gap:8px;margin-top:6px"><button class="btn ghost" type="button" id="sesSair">Sair da conta</button><button class="btn primary" type="submit">Reconectar</button></div></form>');
  setTimeout(function () { var i = $('#sesS', bg); if (i) i.focus(); }, 50);
  $('#sesSair', bg).onclick = function () { NX.sessaoParar(); NX.sair(); };
  $('#sesF', bg).onsubmit = function (e) {
    e.preventDefault(); var btn = this.querySelector('[type=submit]'); btn.disabled = true; $('#sesE', bg).textContent = '';
    NX.api('sessaoReconectar', { senha: $('#sesS', bg).value, origem: 'site' }).then(function (r) {
      SES.pausaAberta = false; fechar('nxSesPop'); SES.interagiu = true; receber(r);
      NX.toast('Sessão reconectada. Bom trabalho!');
      var dp = SES.depois; SES.depois = null; if (dp) dp();
    }).catch(function (er) { btn.disabled = false; $('#sesE', bg).textContent = er.message; });
  };
};
/* 2 h sem atividade registrada no horário: pergunta (a resposta vai para as métricas do gestor) */
function perguntar(p) {
  if (SES.perguntaAberta === p.id || SES.pausaAberta) return;
  /* espera o aviso de início (ou outro aviso) ser fechado */
  if (document.getElementById('nxSesPop')) { setTimeout(function () { perguntar(p); }, 1500); return; }
  SES.perguntaAberta = p.id;
  var bg = popup('nxSesAus', '<div class="ses-ic">💬</div><h2>Precisou de uma folga hoje ou está com alguma dificuldade?</h2>' +
    '<p>Não registramos nenhuma atividade sua há ' + hm(p.minutos) + ' no horário de trabalho. Conta para a gente para podermos te ajudar.</p>' +
    '<div class="ses-ops"><label><input type="radio" name="sesT" value="folga"> Precisei de uma folga</label><label><input type="radio" name="sesT" value="dificuldade"> Estou com alguma dificuldade</label><label><input type="radio" name="sesT" value="outra"> Estava em outra tarefa</label></div>' +
    '<textarea id="sesTx" rows="3" placeholder="Conte em poucas palavras (ex.: visita a cliente, problema no WhatsApp, consulta médica…)"></textarea><div class="err" id="sesAE"></div>' +
    '<div class="inline" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" type="button" id="sesAOk">Enviar</button></div>');
  $('#sesAOk', bg).onclick = function () {
    var t = bg.querySelector('[name=sesT]:checked'), btn = this;
    if (!t) { $('#sesAE', bg).textContent = 'Escolha uma opção.'; return; }
    btn.disabled = true;
    NX.api('sessaoResposta', { id: p.id, tipo: t.value, texto: $('#sesTx', bg).value }).then(function () { fechar('nxSesAus'); SES.perguntaAberta = ''; NX.toast('Obrigado por contar! A gestão vai acompanhar.'); })
      .catch(function (er) { btn.disabled = false; $('#sesAE', bg).textContent = er.message; });
  };
}
NX.sessaoHm = hm;
NX.sessaoPulsoAgora = function () { SES.interagiu = true; pulso(); };
})();
