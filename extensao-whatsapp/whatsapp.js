/* SOMMAR · CRM no WhatsApp — leitura da página do WhatsApp Web.
   Tudo o que depende do HTML do WhatsApp fica SÓ aqui. Quando o WhatsApp mudar a página,
   é este arquivo que se ajusta; o resto da extensão não muda. */
(function () {
'use strict';
var W = window.SXW = {};

var SEL = {
  conversa: '#main',
  cabecalho: '#main header',
  titulo: '#main header span[dir="auto"], #main header span[title]',
  rodape: '#main footer',
  caixa: '#main footer div[contenteditable="true"]',
  enviar: '#main footer button[aria-label="Enviar"], #main footer button[aria-label="Send"], #main footer [data-icon="send"], #main footer [data-icon="wds-ic-send-filled"]',
  mensagem: '#main [data-id]',
  textoMensagem: '[data-pre-plain-text] .selectable-text, .selectable-text, [data-pre-plain-text]'
};
W.SEL = SEL;

function digitos(s) { return String(s || '').replace(/\D/g, ''); }
/* telefone escrito no título (contato não salvo aparece como "+55 81 99999-9999") */
function telefoneDoTexto(s) { var d = digitos(s); return /^\+?[\d\s().-]{10,}$/.test(String(s || '').trim()) && d.length >= 10 && d.length <= 15 ? d : ''; }
/* data-id das mensagens: "true_5581999999999@c.us_3EB0…" (enviada) ou "false_…" (recebida) */
function partesId(id) {
  var m = /^(true|false)_([^_@]+)@(c\.us|lid|g\.us|s\.whatsapp\.net)_(.+)$/.exec(String(id || ''));
  return m ? { enviada: m[1] === 'true', numero: m[3] === 'c.us' || m[3] === 's.whatsapp.net' ? m[2] : '', grupo: m[3] === 'g.us', msg: m[4] } : null;
}
W.partesId = partesId;

/* conversa aberta: nome do título e o telefone (do título ou das mensagens) */
W.conversa = function () {
  var main = document.querySelector(SEL.conversa); if (!main) return null;
  var t = document.querySelector(SEL.titulo), nome = t ? (t.getAttribute('title') || t.textContent || '').trim() : '';
  var tel = telefoneDoTexto(nome), grupo = false;
  if (!tel) {
    var ms = document.querySelectorAll(SEL.mensagem);
    for (var i = ms.length - 1; i >= 0 && i >= ms.length - 40; i--) {
      var p = partesId(ms[i].getAttribute('data-id'));
      if (p && p.grupo) { grupo = true; break; }
      if (p && p.numero) { tel = p.numero; break; }
    }
  }
  return { nome: nome, telefone: tel, grupo: grupo, chave: nome + '|' + tel };
};

W.rodape = function () { return document.querySelector(SEL.rodape); };
W.caixa = function () { return document.querySelector(SEL.caixa); };
W.botaoEnviar = function () { var b = document.querySelector(SEL.enviar); return b ? (b.closest('button') || b) : null; };
W.textoCaixa = function () { var c = W.caixa(); return c ? (c.innerText || '').replace(/​/g, '').trim() : ''; };
/* coloca um texto no começo da caixa de mensagem (a assinatura) */
W.prefixar = function (txt) {
  var c = W.caixa(); if (!c) return false;
  c.focus();
  var sel = window.getSelection(), r = document.createRange();
  r.selectNodeContents(c); r.collapse(true); sel.removeAllRanges(); sel.addRange(r);
  return document.execCommand('insertText', false, txt);
};
W.textoMensagem = function (el) {
  var t = el.querySelector(SEL.textoMensagem);
  return t ? (t.innerText || t.textContent || '').trim() : '';
};

/* a mensagem é de agora? Usa a hora de "[21:05, 02/12/2026] Nome:"; sem ela, só vale se estiver entre as últimas da conversa */
function recente(el) {
  var pp = el.querySelector('[data-pre-plain-text]'), m = pp && /\[(\d{1,2}):(\d{2}),\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\]/.exec(pp.getAttribute('data-pre-plain-text'));
  if (m) {
    var perto = function (d) { return Math.abs(Date.now() - d) < 10 * 60000; };
    /* dia/mês (português) ou mês/dia (WhatsApp em inglês) */
    return perto(new Date(+m[5], +m[4] - 1, +m[3], +m[1], +m[2])) || perto(new Date(+m[5], +m[3] - 1, +m[4], +m[1], +m[2]));
  }
  var todas = document.querySelectorAll(SEL.mensagem);
  for (var i = todas.length - 1; i >= 0 && i >= todas.length - 5; i--) if (todas[i] === el) return true;
  return false;
}
W.recente = recente;

/* avisa cada mensagem ENVIADA que aparecer na conversa depois que a extensão começou a olhar */
W.observarEnvios = function (cb) {
  var vistos = new Set(), pronto = false;
  var marcar = function () { document.querySelectorAll(SEL.mensagem).forEach(function (el) { vistos.add(el.getAttribute('data-id')); }); };
  var olhar = function () {
    document.querySelectorAll(SEL.mensagem).forEach(function (el) {
      var id = el.getAttribute('data-id'); if (!id || vistos.has(id)) return;
      vistos.add(id);
      if (!pronto) return;
      var p = partesId(id); if (!p || !p.enviada || p.grupo) return;
      if (!recente(el)) return; /* mensagem antiga carregada ao rolar a conversa para cima */
      cb({ id: id, numero: p.numero, texto: W.textoMensagem(el), em: new Date().toISOString() });
    });
  };
  /* ao trocar de conversa, as mensagens antigas que aparecem não são envios novos */
  var conversaAtual = '';
  setInterval(function () {
    var c = W.conversa(), k = c ? c.chave : '';
    if (k !== conversaAtual) { conversaAtual = k; pronto = false; marcar(); setTimeout(function () { marcar(); pronto = true; }, 1500); }
  }, 700);
  new MutationObserver(function () { olhar(); }).observe(document.body, { childList: true, subtree: true });
};
})();
