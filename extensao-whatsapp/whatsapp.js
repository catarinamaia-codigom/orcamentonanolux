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

/* quem enviou a mensagem (true = nós). O WhatsApp muda o HTML com frequência, então usamos vários sinais:
   1) o data-id "true_…/false_…"; 2) a classe da bolha (message-out / message-in);
   3) os ícones: tique de envio (msg-check, msg-dblcheck, msg-time) e a "ponta" da bolha (tail-out / tail-in);
   4) a posição: bolha encostada à direita da conversa = nossa. */
var ICONE_NOSSO = '[data-icon="tail-out"], [data-icon^="msg-check"], [data-icon^="msg-dblcheck"], [data-icon="msg-time"], [data-icon*="status-check"], [data-icon*="status-dblcheck"], [data-icon*="status-time"]';
function linhaDe(el) { return el.closest('[role="row"]') || el.closest('[data-id]') || el.closest('.message-in, .message-out') || el; }
function lado(el, id) {
  var p = id ? partesId(id) : null; if (p) return { enviada: p.enviada, como: 'id' };
  if (el.closest('.message-out') || el.querySelector('.message-out')) return { enviada: true, como: 'classe' };
  if (el.closest('.message-in') || el.querySelector('.message-in')) return { enviada: false, como: 'classe' };
  var ln = linhaDe(el);
  if (ln.querySelector(ICONE_NOSSO)) return { enviada: true, como: 'icone' };
  if (ln.querySelector('[data-icon="tail-in"]')) return { enviada: false, como: 'icone' };
  var main = document.querySelector(SEL.conversa), bolha = el.querySelector('[data-pre-plain-text]') || el;
  if (main && bolha.getBoundingClientRect) {
    var a = main.getBoundingClientRect(), b = bolha.getBoundingClientRect();
    if (b.width > 0 && b.width < a.width * 0.9) return { enviada: (b.left - a.left) > (a.right - b.right), como: 'posicao' };
  }
  return { enviada: false, como: 'nenhum' };
}
W.lado = lado;

/* conversa aberta: nome do título e o telefone (do título, das mensagens ou do autor das mensagens) */
var IGNORAR_TITULO = /^(clique|click|toque|tap|online|digitando|typing|gravando|recording|visto por|last seen|dados do contato|contact info|business account|conta comercial|\d+ selecionad|\d+ selected|etiqueta|label)/i;
function tituloConversa() {
  var cands = [];
  ['#main header [data-testid="conversation-info-header-chat-title"]', '#main header span[dir="auto"][title]', '#main header span[title]', '#main header span[dir="auto"]', '#main header div[role="button"] span'].forEach(function (q) {
    document.querySelectorAll(q).forEach(function (el) { cands.push(el); });
  });
  for (var i = 0; i < cands.length; i++) {
    var t = (cands[i].getAttribute('title') || cands[i].textContent || '').trim();
    if (t && t.length <= 80 && !IGNORAR_TITULO.test(t)) return t;
  }
  /* reserva: a conversa marcada na lista da esquerda */
  var sel = document.querySelector('#pane-side [aria-selected="true"] span[title], #pane-side [aria-selected="true"] span[dir="auto"]');
  return sel ? (sel.getAttribute('title') || sel.textContent || '').trim() : '';
}
W.tituloConversa = tituloConversa;
W.conversa = function () {
  var main = document.querySelector(SEL.conversa); if (!main) return null;
  var nome = tituloConversa();
  var tel = telefoneDoTexto(nome), grupo = false;
  if (!tel) {
    var ms = document.querySelectorAll(SEL.mensagem);
    for (var i = ms.length - 1; i >= 0 && i >= ms.length - 60; i--) {
      var p = partesId(ms[i].getAttribute('data-id'));
      if (p && p.grupo) { grupo = true; break; }
      if (p && p.numero) { tel = p.numero; break; }
      /* contato não salvo: o autor da mensagem recebida aparece como "+55 81 99999-9999" */
      if (p && !p.enviada) {
        var pp = ms[i].querySelector('[data-pre-plain-text]'), au = pp && /\]\s*([^:]+):/.exec(pp.getAttribute('data-pre-plain-text') || '');
        var t2 = au && telefoneDoTexto(au[1]); if (t2) { tel = t2; break; }
      }
    }
  }
  if (!nome && !tel) return null;
  return { nome: nome, telefone: tel, grupo: grupo, chave: nome + '|' + tel };
};
/* para o diagnóstico em Ajustes: o que a extensão está conseguindo ler da página */
W.diagnostico = function () {
  var main = document.querySelector(SEL.conversa), ms = document.querySelectorAll(SEL.mensagem), ult = ms.length ? ms[ms.length - 1] : null;
  var pp = ult && ult.querySelector('[data-pre-plain-text]');
  var lidas = [], como = {}; try { lidas = W.lerMensagens(); } catch (e) {}
  lidas.forEach(function (m) { como[m.como + ':' + m.de] = (como[m.como + ':' + m.de] || 0) + 1; });
  var idFmt = ult ? String(ult.getAttribute('data-id') || '').replace(/\d/g, '9').slice(0, 60) : '';
  return { conversaAberta: !!main, titulo: tituloConversa(), mensagens: ms.length, formatoId: idFmt, autor: pp ? pp.getAttribute('data-pre-plain-text') : '', caixa: !!W.caixa(), conversa: W.conversa(),
           lado: como, classesOut: document.querySelectorAll('#main .message-out').length, classesIn: document.querySelectorAll('#main .message-in').length, icones: document.querySelectorAll('#main ' + ICONE_NOSSO.split(', ').join(', #main ')).length, linhas: document.querySelectorAll('#main [role="row"]').length };
};

W.rodape = function () { return document.querySelector(SEL.rodape); };
W.caixa = function () { return document.querySelector(SEL.caixa); };
W.botaoEnviar = function () { var b = document.querySelector(SEL.enviar); return b ? (b.closest('button') || b) : null; };
var ultimaTecla = 0;
['keydown', 'input', 'paste'].forEach(function (t) { document.addEventListener(t, function (ev) { var c = W.caixa(); if (c && ev.target && c.contains(ev.target)) ultimaTecla = Date.now(); }, true); });
/* a pessoa está escrevendo? (digitou ou colou algo na caixa nos últimos 8 s) */
W.digitando = function () { return Date.now() - ultimaTecla < 8000; };
function cursorNoFim(c) { c.focus(); var r = document.createRange(); r.selectNodeContents(c); r.collapse(false); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
W.textoCaixa = function () { var c = W.caixa(); return c ? (c.innerText || '').replace(/​/g, '').trim() : ''; };
/* coloca um texto no começo da caixa de mensagem (a assinatura) */
/* põe a assinatura no começo; com quebra, a mensagem continua na linha de baixo (como Shift+Enter) */
function noComeco(c) { var sel = window.getSelection(), r = document.createRange(); r.selectNodeContents(c); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); }
/* põe o cursor logo depois dos primeiros n caracteres do texto da caixa */
function cursorDepois(c, n) {
  var w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), no, falta = n;
  while ((no = w.nextNode())) { var l = no.textContent.replace(/\u200b/g, '').length; if (falta <= l) { var r = document.createRange(); r.setStart(no, Math.min(falta, no.textContent.length)); r.collapse(true); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); return true; } falta -= l; }
  return false;
}
function caixaTexto(c) { return (c.innerText || '').replace(/\u200b/g, ''); }
var espere = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
/* a assinatura já está na primeira linha, sozinha? */
W.assinaturaOk = function (txt) { var c = W.caixa(); if (!c) return false; var t = caixaTexto(c); return t.indexOf(txt) === 0 && /^\r?\n/.test(t.slice(txt.length)); };
/* espera o editor do WhatsApp registrar onde está o cursor. Em computadores mais lentos (ou Chrome mais antigo)
   o editor só "vê" o cursor novo um instante depois; colar antes disso põe o texto no lugar antigo (no fim). */
function cursorAssentou(ms) {
  return new Promise(function (ok) {
    var feito = false, fim = function () { if (feito) return; feito = true; document.removeEventListener('selectionchange', ev); setTimeout(ok, ms); };
    var ev = function () { fim(); };
    document.addEventListener('selectionchange', ev);
    setTimeout(fim, 250);
  });
}
/* tempo extra para o editor registrar o cursor; se uma vez não deu, a extensão passa a esperar mais neste computador */
var folga = 80;
function normal(t) { return String(t || '').replace(/​/g, '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim(); }
/* a caixa tem exatamente a assinatura + o texto que a pessoa escreveu? */
function so(txt, antes) { var t = normal(caixaTexto(W.caixa() || document.body)); return t.indexOf(txt) === 0 && normal(t.slice(txt.length)) === normal(antes); }
/* tira um trecho que entrou no lugar errado: seleciona exatamente o trecho e apaga */
function apagarTrecho(c, ini, n) {
  var w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), no, pos = 0, r = document.createRange(), ok1 = false, ok2 = false;
  while ((no = w.nextNode())) {
    var l = no.textContent.length;
    if (!ok1 && ini <= pos + l) { r.setStart(no, ini - pos); ok1 = true; }
    if (ok1 && ini + n <= pos + l) { r.setEnd(no, ini + n - pos); ok2 = true; break; }
    pos += l;
  }
  if (!ok2) return Promise.resolve(false);
  var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
  return cursorAssentou(folga).then(function () { document.execCommand('delete'); return espere(60); }).then(function () { return true; });
}
W.assinaturaOk = function (txt) { var c = W.caixa(); if (!c) return false; var t = caixaTexto(c); return t.indexOf(txt) === 0 && /^\r?\n/.test(t.slice(txt.length)); };
/* põe a assinatura sozinha na primeira linha. Devolve true só se a caixa ficar exatamente "assinatura + quebra + texto da pessoa";
   em qualquer outro caso desfaz o que a extensão pôs e devolve false (a mensagem NÃO é enviada torta nem duplicada). */
W.prefixar = function (txt, quebra, tentativa) {
  var c = W.caixa(); if (!c) return Promise.resolve(false);
  var antes = caixaTexto(c), antesN = normal(antes);
  if (antes.indexOf(txt) === 0 && (!quebra || W.assinaturaOk(txt))) return Promise.resolve(true);
  c.focus(); noComeco(c);
  return cursorAssentou(folga).then(function () {
    /* o cursor tem que estar mesmo no começo da caixa */
    var sel = window.getSelection(), r0 = sel.rangeCount ? sel.getRangeAt(0) : null, pre = r0 && document.createRange();
    if (pre) { pre.selectNodeContents(c); pre.setEnd(r0.startContainer, r0.startOffset); }
    if (!pre || pre.toString().replace(/​/g, '') !== '') return false;
    if (antes.indexOf(txt) !== 0) {
      try {
        var dt = new DataTransfer(); dt.setData('text/plain', txt + (quebra ? '\n' : ''));
        c.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      } catch (e) {}
    }
    return espere(60).then(function () {
      var t = caixaTexto(c);
      if (normal(t) === antesN) {
        /* a colagem não fez nada: escreve a assinatura no cursor (que já está no começo) */
        document.execCommand('insertText', false, txt);
        return espere(60).then(function () { return caixaTexto(c); });
      }
      return t;
    }).then(function (t) {
      if (t.indexOf(txt) !== 0) {
        /* entrou no lugar errado: tira só o que a extensão pôs e não envia */
        var i = t.lastIndexOf(txt);
        folga = Math.min(folga * 4, 900);
        return (i > 0 ? apagarTrecho(c, i, txt.length + (t.charAt(i + txt.length) === '\n' ? 1 : 0)) : Promise.resolve(false)).then(function () {
          /* tenta de novo, com mais calma, se a caixa voltou a ser só o texto da pessoa */
          return !tentativa && normal(caixaTexto(c)) === antesN ? W.prefixar(txt, quebra, 1) : false;
        });
      }
      if (!quebra || W.assinaturaOk(txt)) return so(txt, antes);
      /* falta a quebra: Shift+Enter logo depois da assinatura */
      cursorDepois(c, txt.length);
      return cursorAssentou(folga).then(function () {
        var k = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, shiftKey: true, bubbles: true, cancelable: true };
        c.dispatchEvent(new KeyboardEvent('keydown', k)); c.dispatchEvent(new KeyboardEvent('keypress', k)); c.dispatchEvent(new KeyboardEvent('keyup', k));
        return espere(60);
      }).then(function () {
        if (W.assinaturaOk(txt)) return so(txt, antes);
        cursorDepois(c, txt.length);
        return cursorAssentou(folga).then(function () { if (!document.execCommand('insertLineBreak')) document.execCommand('insertParagraph'); return espere(60); })
          .then(function () { return W.assinaturaOk(txt) && so(txt, antes); });
      });
    });
  });
};
W.textoMensagem = function (el) {
  var t = el.querySelector(SEL.textoMensagem);
  return t ? (t.innerText || t.textContent || '').trim() : '';
};

/* a mensagem é de agora? Usa a hora de "[21:05, 02/12/2026] Nome:"; sem ela, só vale se estiver entre as últimas da conversa */
function recente(el) {
  var pp = el.hasAttribute('data-pre-plain-text') ? el : el.querySelector('[data-pre-plain-text]'), m = pp && /\[(\d{1,2}):(\d{2}),\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\]/.exec(pp.getAttribute('data-pre-plain-text'));
  if (m) {
    var perto = function (d) { return Math.abs(Date.now() - d) < 10 * 60000; };
    /* dia/mês (português) ou mês/dia (WhatsApp em inglês) */
    return perto(new Date(+m[5], +m[4] - 1, +m[3], +m[1], +m[2])) || perto(new Date(+m[5], +m[3] - 1, +m[4], +m[1], +m[2]));
  }
  var todas = blocosMensagem();
  for (var i = todas.length - 1; i >= 0 && i >= todas.length - 5; i--) if (todas[i].el === el) return true;
  return false;
}
W.recente = recente;

/* avisa cada mensagem ENVIADA que aparecer na conversa depois que a extensão começou a olhar */
/* blocos de mensagem da conversa aberta, com uma chave estável para cada um */
function blocosMensagem() {
  var main = document.querySelector(SEL.conversa); if (!main) return [];
  var els = Array.prototype.slice.call(main.querySelectorAll('[data-id]')).filter(function (el) { return el.querySelector('[data-pre-plain-text], .selectable-text, img, [data-icon]') && !(el.parentElement && el.parentElement.closest('[data-id]')); });
  if (els.length) return els.map(function (el) { return { el: el, id: el.getAttribute('data-id') }; });
  return Array.prototype.slice.call(main.querySelectorAll('[data-pre-plain-text]')).map(function (el) { return { el: el, id: 'pp_' + hashCurto(el.getAttribute('data-pre-plain-text') + '|' + W.textoMensagem(el)) }; });
}
W.observarEnvios = function (cb) {
  var vistos = new Set(), pronto = false;
  var marcar = function () { blocosMensagem().forEach(function (b) { vistos.add(b.id); }); };
  var olhar = function () {
    blocosMensagem().forEach(function (b) {
      var el = b.el, id = b.id; if (!id || vistos.has(id)) return;
      vistos.add(id);
      if (!pronto) return;
      var p = partesId(id); if (p && p.grupo) return;
      if (!lado(el, id).enviada) return;
      if (!recente(el)) return; /* mensagem antiga carregada ao rolar a conversa para cima */
      cb({ id: id, numero: p ? p.numero : '', texto: W.textoMensagem(el), em: new Date().toISOString() });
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

/* ---------- dados do contato (gaveta que abre ao clicar no nome da conversa) ----------
   Quando o WhatsApp não mostra o número na conversa (contato salvo com nome ou id "@lid"),
   abrimos a gaveta do contato, lemos o telefone e fechamos. Tudo por código, sem IA. */
var RE_TEL = /\+?\d{2}[\s().-]*\d{2}[\s().-]*\d{4,5}[\s.-]*\d{4}/;
function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function fora(el) { return !el.closest('#main') && !el.closest('#sommar-crm') && !el.closest('#side') && !el.closest('#pane-side'); }
function textosTel() {
  var out = new Map();
  document.querySelectorAll('span, div[role="button"] > span, a').forEach(function (el) {
    if (el.children.length > 2 || !fora(el) || !el.getClientRects().length) return;
    var t = (el.textContent || '').trim(); if (t.length > 40) return;
    var m = RE_TEL.exec(t); if (m) out.set(el, m[0]);
  });
  return out;
}
function cabecalhoClicavel() {
  var t = document.querySelector(SEL.titulo); if (!t) return document.querySelector(SEL.cabecalho);
  return t.closest('[role="button"]') || t.closest('header > div') || t;
}
/* botões de fechar/voltar que estão na tela agora (fora da conversa e fora do painel da extensão) */
var SEL_FECHAR = '[aria-label="Fechar"], [aria-label="Close"], [aria-label="Voltar"], [aria-label="Back"], [data-icon="x"], [data-icon="close"], [data-icon="x-alt"], [data-icon="back"], [data-icon="arrow-back"], [data-icon="ic-close"], [data-icon="close-refreshed"], [data-icon="wds-ic-close"]';
function botoesFechar() { return Array.prototype.filter.call(document.querySelectorAll(SEL_FECHAR), function (b) { return !b.closest('#main') && !b.closest('#sommar-crm') && !b.closest('#side') && !b.closest('#pane-side') && b.getClientRects().length; }); }
/* fecha a gaveta do contato que a extensão abriu: só clica num botão que apareceu junto com a gaveta.
   Nunca manda Esc para a página: no WhatsApp o Esc fecha a conversa inteira. */
function fecharGaveta(perto, antes) {
  var novos = botoesFechar().filter(function (b) { return !antes || antes.indexOf(b) < 0; });
  if (perto && novos.length > 1) {
    var el = perto, achou = null;
    for (var i = 0; el && i < 14 && !achou; i++, el = el.parentElement) achou = novos.filter(function (b) { return el.contains(b); })[0] || null;
    if (achou) novos = [achou];
  }
  if (!novos.length) return false;
  (novos[0].closest('button, [role="button"]') || novos[0]).click();
  return true;
}
W.abrirGaveta = function () {
  var antes = textosTel(), fechar = botoesFechar(), alvo = cabecalhoClicavel(); if (!alvo) return Promise.resolve(null);
  alvo.click();
  var t0 = Date.now();
  return (function procurar() {
    return espera(200).then(function () {
      var novos = []; textosTel().forEach(function (v, el) { if (!antes.has(el)) novos.push([el, v]); });
      if (novos.length) return { el: novos[0][0], telefone: digitos(novos[0][1]), fechar: fechar };
      if (Date.now() - t0 > 3000) return { el: null, telefone: '', fechar: fechar };
      return procurar();
    });
  })();
};
W.lerTelefoneDoPerfil = function () {
  var c0 = W.caixa(), tinhaFoco = !!c0 && c0.contains(document.activeElement);
  return W.abrirGaveta().then(function (g) {
    if (!g) return '';
    fecharGaveta(g.el, g.fechar);
    /* devolve o cursor para a caixa de mensagem, se estava lá */
    var c = W.caixa(); if (tinhaFoco && c) setTimeout(function () { cursorNoFim(c); }, 150);
    return g.telefone;
  });
};
/* notas do contato (WhatsApp Business): escreve o texto (o link do CRM) e salva.
   Se não achar o campo de notas, devolve false e a extensão copia o link. */
function porTexto(re, raiz) {
  var l = (raiz || document).querySelectorAll('button, [role="button"], div[tabindex], span');
  for (var i = 0; i < l.length; i++) { var t = (l[i].textContent || '').trim(); if (t.length < 40 && re.test(t) && fora(l[i])) return l[i].closest('button, [role="button"], div[tabindex]') || l[i]; }
  return null;
}
W.adicionarNota = function (texto) {
  return W.abrirGaveta().then(function (g) {
    var perto = g && g.el;
    var botao = porTexto(/^(adicionar nota|notas?|add note|notes?)$/i);
    if (!botao) { fecharGaveta(perto, g && g.fechar); return false; }
    botao.click();
    return espera(700).then(function () {
      var campos = Array.prototype.slice.call(document.querySelectorAll('div[contenteditable="true"], textarea')).filter(function (el) { return fora(el); });
      var campo = campos[campos.length - 1];
      if (!campo) return false;
      campo.focus();
      var atual = campo.value != null ? campo.value : campo.innerText || '';
      if (atual.indexOf(texto) >= 0) return true;
      if (campo.tagName === 'TEXTAREA') { campo.value = (atual ? atual + '\n' : '') + texto; campo.dispatchEvent(new Event('input', { bubbles: true })); }
      else { var r = document.createRange(); r.selectNodeContents(campo); r.collapse(false); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('insertText', false, (atual.trim() ? '\n' : '') + texto); }
      return espera(300).then(function () {
        var salvar = porTexto(/^(salvar|save|concluir|ok)$/i);
        if (salvar) salvar.click();
        return espera(500).then(function () { fecharGaveta(perto, g && g.fechar); return !!salvar; });
      });
    });
  }).catch(function () { return false; });
};
/* ---------- histórico: lê as mensagens que estão na tela da conversa aberta ----------
   Cada mensagem tem um id fixo do WhatsApp (data-id), então ler de novo não duplica. */
function quandoDe(pp) {
  var m = /\[(\d{1,2}):(\d{2}),\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\]\s*([^:]*):?/.exec(pp || '');
  if (!m) return null;
  var dd = +m[3], mm = +m[4];
  /* WhatsApp em inglês escreve mês/dia; se o "mês" passa de 12, inverte */
  if (mm > 12) { var x = dd; dd = mm; mm = x; }
  var p2 = function (n) { return ('0' + n).slice(-2); };
  return { em: m[5] + '-' + p2(mm) + '-' + p2(dd) + 'T' + p2(+m[1]) + ':' + m[2], autor: (m[6] || '').trim() };
}
function tipoMidia(el) {
  if (el.querySelector('[data-icon*="audio"], [data-icon*="ptt"], [data-icon*="voice"], [data-icon="mic"], audio, [aria-label*="mensagem de voz" i], [aria-label*="voice message" i], [aria-label*="áudio" i], [aria-label*="audio" i]')) return 'audio';
  if (el.querySelector('[data-icon*="video"], video, [data-icon="media-play"]')) return 'video';
  if (el.querySelector('[data-icon*="doc"], [data-icon*="pdf"], [title$=".pdf"], [title*=".pdf"]')) return (el.textContent || '').toLowerCase().indexOf('.pdf') >= 0 ? 'pdf' : 'documento';
  if (el.querySelector('[data-icon*="sticker"]')) return 'figurinha';
  if (el.querySelector('img[src^="blob:"], img[src^="data:image"]:not([data-plain-text])')) return 'imagem';
  return 'texto';
}
function hashCurto(t) { var h = 0x811c9dc5; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
W.lerMensagens = function () {
  var main = document.querySelector(SEL.conversa); if (!main) return [];
  var vistos = {}, out = [], ultimo = '';
  /* cada mensagem: o elemento com data-id; se o WhatsApp não usar data-id, o bloco com data-pre-plain-text */
  var els = Array.prototype.slice.call(main.querySelectorAll('[data-id]')).filter(function (el) { return el.querySelector('[data-pre-plain-text], .selectable-text, img, [data-icon]'); });
  var semId = !els.length;
  if (semId) {
    /* sem data-id: blocos com data-pre-plain-text e, para áudio (que não tem esse atributo), a bolha inteira */
    els = Array.prototype.slice.call(main.querySelectorAll('[data-pre-plain-text], .message-in, .message-out')).filter(function (el) {
      if (el.hasAttribute('data-pre-plain-text')) return true;
      return !el.querySelector('[data-pre-plain-text]') && tipoMidia(el) === 'audio';
    });
  }
  els.forEach(function (el) {
    var id = semId ? '' : el.getAttribute('data-id'), p = id ? partesId(id) : null;
    if (p && p.grupo) return;
    if (id && el.parentElement && el.parentElement.closest('[data-id="' + id.replace(/"/g, '') + '"]')) return;
    var ppEl = el.hasAttribute('data-pre-plain-text') ? el : el.querySelector('[data-pre-plain-text]'), pp = ppEl ? ppEl.getAttribute('data-pre-plain-text') : '';
    var q = pp ? quandoDe(pp) : null;
    var texto = W.textoMensagem(el), tipo = tipoMidia(el);
    if (!texto && tipo === 'texto') return; /* avisos do sistema, mensagens apagadas etc. */
    /* quem enviou: pelo id; sem id, pela classe da bolha (message-out = nossa) */
    var ld = lado(el, id), enviada = ld.enviada;
    if (!q && tipo === 'audio') {
      /* áudio sem data-pre-plain-text: usa a hora que aparece na bolha (a última hh:mm) e o dia da mensagem anterior */
      var hs = Array.prototype.slice.call(el.querySelectorAll('span, div')).filter(function (x) { return !x.children.length && /^\s*\d{1,2}:\d{2}\s*$/.test(x.textContent || ''); }), hh = hs.length ? hs[hs.length - 1].textContent.trim() : '';
      if (hh && ultimo) q = { em: ultimo.slice(0, 11) + ('0' + hh).slice(-5), autor: '' };
      if (!id) id = 'pp_' + hashCurto('audio|' + (q ? q.em : ultimo) + '|' + (enviada ? 1 : 0) + '|' + String(el.textContent || '').trim());
    }
    if (!id) id = 'pp_' + hashCurto(pp + '|' + texto + '|' + tipo);
    if (vistos[id]) return; vistos[id] = true;
    if (q) ultimo = q.em;
    out.push({ id: id, de: enviada ? 'eu' : 'cliente', como: ld.como, numero: p ? p.numero : '', em: q ? q.em : ultimo, aproximado: !q, autor: q ? q.autor : '', texto: texto.slice(0, 4000), tipo: tipo });
  });
  return out;
};
/* rola a conversa para cima para o WhatsApp carregar as mensagens antigas; chama cb a cada passo */
function rolavel() {
  var main = document.querySelector(SEL.conversa); if (!main) return null;
  var l = main.querySelectorAll('div');
  for (var i = 0; i < l.length; i++) { var el = l[i], st = getComputedStyle(el); if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 20) return el; }
  return null;
}
W.carregarAntigas = function (passos, cb) {
  var sc = rolavel(); if (!sc) { cb(0, true); return Promise.resolve(0); }
  var n = 0, ultimaAltura = -1, iguais = 0;
  return (function passo() {
    if (n >= passos) return Promise.resolve(n);
    sc.scrollTop = 0; n++;
    return espera(1300).then(function () {
      cb(n, false);
      if (sc.scrollHeight === ultimaAltura) { if (++iguais >= 2) return n; } else iguais = 0;
      ultimaAltura = sc.scrollHeight;
      return passo();
    });
  })().then(function (k) { sc.scrollTop = sc.scrollHeight; cb(k, true); return k; });
};

/* ---------- mídias e respostas rápidas ---------- */
W.inserirTexto = function (txt) {
  var c = W.caixa(); if (!c) return false;
  c.focus();
  var sel = window.getSelection();
  if (!sel.rangeCount || !c.contains(sel.anchorNode)) { var r = document.createRange(); r.selectNodeContents(c); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
  return document.execCommand('insertText', false, txt);
};
/* cola um arquivo na caixa de mensagem: o WhatsApp abre a prévia e a pessoa só clica em enviar */
W.colarArquivo = function (file) {
  var c = W.caixa(); if (!c || typeof DataTransfer === 'undefined') return false;
  try {
    var dt = new DataTransfer(); dt.items.add(file);
    c.focus();
    var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    if (!ev.clipboardData) { ev = new Event('paste', { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'clipboardData', { value: dt }); }
    c.dispatchEvent(ev);
    return true;
  } catch (e) { return false; }
};
})();