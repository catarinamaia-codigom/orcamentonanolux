/* SOMMAR · CRM no WhatsApp — chamadas ao servidor do HUB (Google Apps Script).
   O content script não chama o servidor direto: pede aqui, e aqui fica o token da sessão. */
'use strict';

function ler(chaves) { return new Promise(function (ok) { chrome.storage.local.get(chaves, ok); }); }
function gravar(obj) { return new Promise(function (ok) { chrome.storage.local.set(obj, ok); }); }

async function api(acao, dados) {
  var st = await ler(['apiUrl', 'token']);
  var url = st.apiUrl || '';
  if (!url) throw new Error('Configure o endereço do servidor (engrenagem do painel).');
  var req = Object.assign({ acao: acao, token: st.token || null }, dados || {});
  /* sem Content-Type: o Apps Script aceita como texto e o navegador não faz pré-verificação */
  var r = await fetch(url, { method: 'POST', body: JSON.stringify(req), redirect: 'follow' });
  if (!r.ok) throw new Error('Servidor respondeu ' + r.status);
  var j = await r.json();
  if (!j || !j.ok) {
    var m = (j && j.erro) || 'Erro desconhecido';
    if (/^SESSAO/.test(m)) { await gravar({ token: null, usuario: null }); throw new Error('SESSAO: ' + m.replace(/^SESSAO:\s*/, '')); }
    throw new Error(m);
  }
  if (acao === 'login') await gravar({ token: j.token, usuario: j.usuario });
  return j;
}

chrome.runtime.onMessage.addListener(function (msg, _sender, responder) {
  if (!msg || msg.tipo !== 'api') return false;
  api(msg.acao, msg.dados).then(function (r) { responder({ ok: true, r: r }); }, function (e) { responder({ ok: false, erro: String(e && e.message || e) }); });
  return true; /* resposta assíncrona */
});

/* notificações do Mac (central de notificações) para alertas e mensagens da Diretoria */
chrome.runtime.onMessage.addListener(function (msg) {
  if (!msg || msg.tipo !== 'notificar') return false;
  try {
    chrome.notifications.create('sx-' + msg.id, { type: 'basic', iconUrl: 'icone128.png', title: String(msg.titulo || 'SOMMAR').slice(0, 120), message: String(msg.texto || '').slice(0, 300), priority: 2 });
  } catch (e) {}
  return false;
});
if (chrome.notifications && chrome.notifications.onClicked) chrome.notifications.onClicked.addListener(function (id) {
  chrome.notifications.clear(id);
  chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }, function (tabs) {
    var t = tabs && tabs[0]; if (!t) return;
    chrome.tabs.update(t.id, { active: true }); chrome.windows.update(t.windowId, { focused: true });
  });
});
