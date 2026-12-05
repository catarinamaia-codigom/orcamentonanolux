/* SOMMAR · CRM no WhatsApp — painel lateral, assinatura e toques.
   Lê a página só pelo whatsapp.js (SXW) e fala com o servidor só pelo background.js. */
(function () {
'use strict';
var W = window.SXW;
if (!W || window.__sxIniciado) return;
window.__sxIniciado = true;

/* ---------- utilidades ---------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function brl(v) { return 'R$ ' + (Math.round((+v || 0) * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function m2(v) { return (Math.round((+v || 0) * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' m²'; }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function ler(ch) { return new Promise(function (ok) { chrome.storage.local.get(ch, ok); }); }
function gravar(o) { return new Promise(function (ok) { chrome.storage.local.set(o, ok); }); }
function api(acao, dados) {
  return new Promise(function (ok, erro) {
    chrome.runtime.sendMessage({ tipo: 'api', acao: acao, dados: dados || {} }, function (res) {
      if (chrome.runtime.lastError) return erro(new Error(chrome.runtime.lastError.message));
      if (!res || !res.ok) {
        var m = (res && res.erro) || 'Erro';
        if (/^SESSAO/.test(m)) { E.usuario = null; E.ses = null; E.sesPop = null; if (/senha para iniciar/.test(m)) E.aviso = m.replace(/^SESSAO:\s*/, ''); render(); }
        if (/^PAUSA/.test(m)) { if (E.ses) E.ses.pausada = true; if (!E.sesPop || E.sesPop.tipo !== 'pausa') { E.sesPop = { tipo: 'pausa', min: parseInt(m.replace(/\D+/g, ''), 10) || 30 }; render(); } return erro(new Error('Sessão pausada por inatividade. Digite sua senha para continuar.')); }
        return erro(new Error(m.replace(/^SESSAO:\s*/, '')));
      }
      ok(res.r);
    });
  });
}
function quando(iso) {
  if (!iso) return 'nunca';
  var d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso), dias = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  var h = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  return dias <= 0 ? 'hoje' + (String(iso).length > 10 ? ' às ' + h : '') : dias === 1 ? 'ontem' : 'há ' + dias + ' dias';
}
/* impressão digital de um texto: ignora maiúsculas, acentos, números e a assinatura,
   para achar mensagens iguais ou muito parecidas */
function hashTexto(t) {
  var s = norm(t).replace(/^\*[^*]{1,60}:\*\s*/, '').replace(/\d+/g, '#').replace(/[^a-z#]+/g, ' ').trim().slice(0, 200);
  if (s.length < 12) return '';
  var h = 0x811c9dc5;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}

/* ---------- estado ---------- */
var E = {
  usuario: null, largura: 'media', aberto: true, siteUrl: '', apiUrl: '',
  conversa: null, dados: null, carregando: false, erro: '', telManual: {},
  assinatura: '', assinaturas: [], assinaturaLigada: true, fila: [], ajustes: false,
  lado: 'direita', meuDia: null, agendaAberta: false, aviso: '', notas: {}, perfilTentado: {},
  historico: false, tela: '', midias: null, midiaFiltro: 'todos', midiaQ: '', midiaNova: false, conv: null, convQ: '',
  msgVistas: {}, filaMsg: [], convDesde: 0, rapidaAte: 0,
  calc: null, calcCfg: null, calcRes: null, confirmarParecido: false,
  calcOrc: null, selMsg: null, procura: null, sugestoes: null, enviandoAnexo: false,
  obsAberta: {}, obsNova: '', agAberto: false, agPeriodo: 'hoje', agTipo: '', agSoAtr: false, agDados: null
};
function versaoExt() { try { return chrome.runtime.getManifest().version; } catch (e) { return ''; } }
var HIST = 340, AGW = 300;
function agendaVisivel() { return !!(E.agAberto && E.aberto && E.usuario && !horizontal()); }
function novoCalc() { return { comodos: [{ nome: '', largura: '', altura: '', pecas: '1', m2: '' }], produto: '', valorM2: '', desconto: '', descTipo: 'valor', forma: 'PIX' }; }
var LARG = { compacta: 300, media: 380, larga: 520 };
var ALT = { compacta: 210, media: 290, larga: 420 };
var LADOS = { esquerda: '◧', direita: '◨', cima: '⬒', baixo: '⬓' };
function horizontal() { return E.lado === 'cima' || E.lado === 'baixo'; }

/* ---------- painel (shadow DOM, para o CSS do WhatsApp não interferir) ---------- */
var host = document.createElement('div'); host.id = 'sommar-crm';
var raiz = host.attachShadow({ mode: 'open' });
var hostAg = document.createElement('div'); hostAg.id = 'sommar-agenda';
var raizAg = hostAg.attachShadow({ mode: 'open' });
var estiloGlobal = document.createElement('style');
document.documentElement.appendChild(estiloGlobal);
/* o painel fica em qualquer lado; o WhatsApp encolhe para caber */
function ajustarWhatsApp() {
  var base = 'position:fixed;z-index:2147483000;';
  if (horizontal()) {
    var h = E.aberto ? ALT[E.largura] : 0;
    estiloGlobal.textContent = '#app{height:calc(100vh - ' + h + 'px)!important;' + (E.lado === 'cima' ? 'margin-top:' + h + 'px!important;' : '') + '}';
    host.style.cssText = base + 'left:0;width:100vw;height:' + h + 'px;' + (E.lado === 'cima' ? 'top:0;' : 'bottom:0;');
    hostAg.style.cssText = 'display:none';
  } else {
    var w = E.aberto ? LARG[E.largura] + (E.historico && E.usuario ? HIST : 0) : 0, wa = agendaVisivel() ? AGW : 0;
    estiloGlobal.textContent = '#app{width:calc(100vw - ' + (w + wa) + 'px)!important;margin-left:' + (E.lado === 'esquerda' ? w : wa) + 'px!important;}';
    host.style.cssText = base + 'top:0;height:100vh;width:' + w + 'px;' + (E.lado === 'esquerda' ? 'left:0;' : 'right:0;');
    hostAg.style.cssText = base + 'top:0;height:100vh;width:' + wa + 'px;' + (wa ? '' : 'display:none;') + (E.lado === 'esquerda' ? 'right:0;' : 'left:0;');
  }
}
var CSS = ':host{all:initial}[hidden]{display:none!important}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
  '.p{height:100vh;background:#f3f7f8;border-left:1px solid #dfe8eb;color:#111719;font-size:13px;display:flex;flex-direction:column}' +
  '.top{background:#0f1a1e;color:#fff;padding:10px 12px;display:flex;align-items:center;gap:8px}.top b{font-size:14px;letter-spacing:.04em}.top small{color:#b9c9ce}' +
  '.top .sp{flex:1}.ib{all:unset;cursor:pointer;color:#b9c9ce;font-size:12px;padding:3px 6px;border-radius:6px}.ib:hover,.ib.on{background:#16262c;color:#fff}' +
  '.c{padding:12px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:10px}' +
  '.card{background:#fff;border:1px solid #dfe8eb;border-radius:12px;padding:12px}.card h3{margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#64757d}' +
  '.nome{font-size:16px;font-weight:800;margin:0}.mut{color:#64757d;font-size:12px}' +
  'label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#26343b;margin-bottom:8px}' +
  'input,select,textarea{font:inherit;font-weight:400;border:1px solid #cfdbe0;border-radius:8px;padding:7px 8px;background:#fff;color:#111719;width:100%}textarea{resize:vertical}' +
  '.btn{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;border-radius:8px;padding:7px 12px;font-weight:700;font-size:12.5px;background:#fff;border:1px solid #cfdbe0}.btn:hover{border-color:#079dbb}' +
  '.btn.pri{background:linear-gradient(90deg,#14a8c2,#60c24b);color:#fff;border:0}.btn[disabled]{opacity:.5;pointer-events:none}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
  '.kv{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:12.5px}.kv span{color:#64757d}' +
  '.al{display:flex;align-items:center;gap:8px;background:#102a31;color:#d7eef3;padding:5px 10px;font-size:12px;border-bottom:1px solid #0b1f24;overflow:hidden}.al.gest{background:#0d3a66;color:#e3efff}.al.vazio{color:#8fb1b9}' +
  '.al .sino{all:unset;cursor:pointer;display:inline-flex;gap:3px;align-items:center;font-size:13px}.al .sino b{background:#d32f2f;color:#fff;border-radius:999px;padding:0 6px;font-size:11px}.al .mut2{opacity:.8}' +
  '.al .rol{flex:1;overflow:hidden;white-space:nowrap;cursor:pointer;mask-image:linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent)}.al .rol span{display:inline-block;padding-left:100%;animation:rolar linear infinite}.al .rol:hover span{animation-play-state:paused}' +
  '@keyframes rolar{from{transform:translateX(0)}to{transform:translateX(-100%)}}' +
  '.alL{background:#fff;border-bottom:1px solid #dfe8eb;max-height:240px;overflow-y:auto}.alI{display:flex;gap:8px;padding:8px 10px;border-top:1px solid #eef3f5;font-size:12px}.alI.gest{border-left:3px solid #1c5bb0;background:#f4f8fe}.alI .tx{flex:1;min-width:0}.alI .tx span{display:block;color:#64757d;font-style:italic}' +
  '.alI .bt{display:flex;flex-direction:column;gap:3px}.alI .b{all:unset;cursor:pointer;border:1px solid #cfdbe0;border-radius:6px;padding:2px 6px;font-size:11px;text-align:center;background:#fff}.alI .b:hover{border-color:#079dbb}' +
  '.btn.mini{padding:4px 9px;font-size:11.5px}.btn.crm{background:#0f1a1e;color:#fff;border-color:#0f1a1e;white-space:nowrap}.btn.crm:hover{background:#05728c}' +
  '.asn.on{border-color:#9fd8a8}.sw{all:unset;cursor:pointer;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;background:#fde3e3;color:#b3261e}.sw.on{background:#e2f4df;color:#25692f}' +
  '.asprev{margin-top:8px;padding:6px 8px;border-radius:8px;background:#d9fdd3;font-size:12px;font-weight:700}.asprev span{font-weight:400;color:#54656f}' +
  '.tag{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#e3eefc;color:#1c5bb0}.tag.al{background:#fff1e0;color:#9a4b00}.tag.fat{background:#ece7fb;color:#5435a6}' +
  '.err{color:#b3261e;font-size:12px}.ok{color:#1b7438;font-size:12px}' +
  '.ev{border-left:3px solid #dfe8eb;padding-left:8px;margin-bottom:6px;font-size:12px}' +
  '.orc{border-top:1px solid #eef3f5;padding:6px 0;display:flex;justify-content:space-between;gap:6px;align-items:center}' +
  '.card.atr{border-color:#e57373;border-left:4px solid #d32f2f}.card.cor-verde{border-left:4px solid #3fa34d}.card.cor-amarelo{border-left:4px solid #e3a500}.card.cor-vermelho{border-color:#e57373;border-left:4px solid #d32f2f}.tag.ok{background:#e2f4df;color:#25692f}.red{color:#c62828}.tag.red{background:#fde3e3;color:#b3261e}' +
  '.estr{display:flex;flex:none}.st{all:unset;cursor:pointer;font-size:18px;color:#cfd8dc;padding:0 1px}.st.on{color:#f5a623}' +
  '.funil{display:flex;gap:3px;margin:2px 0 8px}.funil i{flex:1;height:6px;border-radius:3px;background:#e3eaed}.funil i.f{background:#9fd7e3}.funil i.a{background:linear-gradient(90deg,#14a8c2,#60c24b)}' +
  '.chips{display:flex;flex-wrap:wrap;gap:5px}.chip{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid #cfdbe0;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:600;background:#fff}.chip.on{background:#e6f6fa;border-color:#079dbb;color:#05728c}' +
  '.av-c{border-color:#f0c070;background:#fff8e8}.av-c h3{text-transform:none;letter-spacing:0;font-size:14px;color:#8a4f00;margin:0 0 6px}' +
  '.ses-c{border-color:#9fd8a8;background:#f3fbf1}.ses-c h3{text-transform:none;letter-spacing:0;font-size:14px;color:#1d4d22}.ses-c input[type=password],.ses-c textarea{width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cfdbe0;border-radius:8px;font:inherit}.ses-ops{display:flex;flex-direction:column;gap:5px;margin-bottom:8px}.ses-ops label{display:flex;gap:6px;align-items:center;cursor:pointer}' +
  '.prox{display:flex;justify-content:space-between;gap:6px;align-items:center;background:#eef8fb;border:1px solid #c6e8f0;border-radius:8px;padding:7px 9px;margin-bottom:8px;font-weight:600;font-size:12.5px}.px-bts{display:flex;gap:4px;flex-shrink:0}.px-bts .btn{white-space:nowrap}.prox.atr{background:#fff4f4;border-color:#f2b8b5;color:#b3261e}' +
  '.ck{flex-direction:row;align-items:center;gap:6px;font-weight:500;margin:0 0 4px}.ck input{width:auto}.ck.ok span{text-decoration:line-through;color:#64757d}' +
  '.lnk{all:unset;cursor:pointer;color:#5435a6;font-weight:700;font-size:12px}' +
  '.p.h{height:100%;border-left:0;border-top:1px solid #dfe8eb}.p.h .c{flex-direction:row;overflow-x:auto;overflow-y:hidden;align-items:stretch}.p.h .card{min-width:300px;max-width:340px;overflow-y:auto;flex:none}' +
  '.dia{background:#16262c;color:#e3eef1;padding:6px 10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11.5px}.dia .k{background:#21363d;border-radius:999px;padding:2px 8px;white-space:nowrap}.dia .k b{color:#fff}' +
  '.dia .k.cok{background:#1f5c35}.dia .k.cam{background:#7a5200}.dia .k.crd{background:#8c1d1d}.p.h .aviso{min-width:230px;flex:none}.top .ib{padding:3px 5px}.dia .ag{all:unset;cursor:pointer;background:#079dbb;color:#fff;border-radius:999px;padding:2px 9px;font-weight:700}' +
  '.agenda{background:#fff;border-bottom:1px solid #dfe8eb;max-height:220px;overflow-y:auto}.agenda a{display:flex;justify-content:space-between;gap:6px;padding:7px 12px;border-top:1px solid #eef3f5;color:#111719;text-decoration:none;font-size:12.5px}.agenda a:hover{background:#f1fafc}.agenda a.atr b{color:#c62828}' +
  '.aviso{background:#fff8e1;border:1px solid #f3d27a;border-radius:10px;padding:8px 10px;font-size:12px}.aviso input{margin-top:6px;font-size:11.5px}' +
  '.aba.cima,.aba.baixo{writing-mode:horizontal-tb;right:20px}.aba.cima{top:0;border-radius:0 0 8px 8px}.aba.baixo{top:auto;bottom:0;border-radius:8px 8px 0 0}.aba.esquerda{right:auto;left:0;border-radius:0 8px 8px 0}' +
  '.cols{flex:1;min-height:0;display:flex}.cols.inv{flex-direction:row-reverse}.cols>.c{min-width:0}' +
  '.hist{width:' + HIST + 'px;flex:none;display:flex;flex-direction:column;background:#efeae2;border-right:1px solid #dfe8eb;border-left:1px solid #dfe8eb;min-height:0}' +
  '.hh{background:#fff;padding:8px 10px;border-bottom:1px solid #dfe8eb;display:flex;flex-direction:column;gap:6px}.hh b{font-size:13px}.hl{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:4px}' +
  '.bd{align-self:center;font-size:11px;color:#54656f;background:#fff;border-radius:7px;padding:2px 9px;margin:6px 0 2px}' +
  '.bo{max-width:85%;padding:5px 8px 3px;border-radius:8px;background:#fff;font-size:12.5px;line-height:1.35;display:flex;flex-direction:column;word-wrap:break-word;box-shadow:0 1px 1px rgba(0,0,0,.08)}.bo.eu{align-self:flex-end;background:#d9fdd3}.bo.ele{align-self:flex-start}.bo small{font-size:10.5px;color:#0d6b4f;font-weight:700}.bo em{align-self:flex-end;font-style:normal;font-size:10px;color:#667781}.bo i{font-style:normal;color:#54656f;font-size:11.5px}' +
  '.ib.mid{background:#14a8c2;color:#fff;font-weight:800;letter-spacing:.03em}.ib.mid:hover,.ib.mid.on{background:#60c24b}' +
  '.tabs{display:flex;gap:4px;flex-wrap:wrap}.md{border-top:1px solid #eef3f5;padding:7px 0;display:flex;gap:8px;align-items:flex-start}.md .ic{font-size:18px;line-height:1;flex:none;width:22px;text-align:center}.md .tx{flex:1;min-width:0}.md .tx p{margin:2px 0 0;color:#64757d;font-size:12px;white-space:pre-wrap;max-height:48px;overflow:hidden}.md .bt{display:flex;flex-direction:column;gap:4px;flex:none}' +
  '.tag.eq{background:#e6f6fa;color:#05728c}.tag.mi{background:#eef1f3;color:#4a5a61}.x2{all:unset;cursor:pointer;color:#8696a0;font-size:12px;padding:0 3px}.x2:hover{color:#b3261e}' +
  '.dup{background:#fff4e5;border:1px solid #f0b35a;color:#7a4a00;border-radius:10px;padding:8px 10px;font-size:12.5px}.dup.forte{background:#fde3e3;border-color:#e57373;color:#8c1d1d}.dup b{display:block;margin-bottom:3px}' +
  '.cm{display:grid;grid-template-columns:1fr 52px 52px 40px 54px 18px;gap:4px;align-items:center;margin-bottom:4px}.cm input{padding:5px 5px;font-size:12px}.cm .a{font-size:11.5px;text-align:right;color:#26343b;font-weight:700}.cmh{font-size:10.5px;color:#64757d;font-weight:700}' +
  '.res{background:#f6fbf4;border:1px solid #cfe9c6;border-radius:10px;padding:9px 10px;margin-top:8px}.res .kv b{text-align:right}.res.au{background:#fff4f4;border-color:#f2b8b5}' +
  '.tch{display:inline-flex;align-items:baseline;gap:3px;background:#0f1a1e;color:#fff;border-radius:8px;padding:2px 8px;font-size:11.5px;font-weight:700;margin:0 0 6px}.tch b{font-size:14px;color:#8fe07a}' +
  '.funil i{cursor:pointer}.funil i:hover{outline:2px solid #079dbb;outline-offset:1px}' +
  '.hl{background-color:#efeae2;background-image:radial-gradient(rgba(0,0,0,.04) 1px,transparent 1px);background-size:14px 14px}.bo{position:relative;border-radius:7.5px}.bo.eu{border-top-right-radius:0}.bo.ele{border-top-left-radius:0}.bo .tk{font-weight:400;color:#53bdeb;letter-spacing:-3px}' +
  '.oa{all:unset;position:absolute;top:-8px;right:6px;display:none;border:1px solid #9cc7f0;background:#fff;color:#1565c0;border-radius:9px;font-size:10px;padding:0 6px;cursor:pointer;line-height:15px}.bo:hover .oa{display:block}' +
  '.ot{all:unset;cursor:pointer;background:#dcebfb;color:#1565c0;font-size:10.5px;font-weight:600;border-radius:9px;padding:1px 8px;margin:-1px 0 3px}.ot.eu{align-self:flex-end}.ot.ele{align-self:flex-start}' +
  '.ob{max-width:85%;background:#e8f1fd;border-left:3px solid #2f80ed;border-radius:6px;padding:5px 8px;font-size:11.5px;color:#17324d;display:flex;flex-direction:column;gap:5px;margin-bottom:4px}.ob.eu{align-self:flex-end}.ob.ele{align-self:flex-start}.ob b{color:#1565c0}.ob span{color:#64757d;font-size:10.5px}.ob p{margin:2px 0 0;font-style:italic}.bo[data-obsclick]{cursor:pointer}.ob textarea{width:100%;box-sizing:border-box;font:inherit;border:1px solid #9cc7f0;border-radius:6px;padding:4px}.ox{all:unset;cursor:pointer;float:right;color:#7a8fa6;font-size:10.5px}' +
  '.bo i.au{background:#fff3cd;color:#7a5200;border-radius:5px;padding:1px 5px;font-weight:600;align-self:flex-start}' +
  '.hh .row .btn{padding:3px 8px;font-size:11.5px}.bo.sel{outline:2px solid #079dbb}.bo input{width:auto;align-self:flex-start;margin:0 0 2px}' +
  '.ax{display:flex;justify-content:space-between;gap:6px;align-items:center;border-top:1px solid #eef3f5;padding:5px 0;font-size:12.5px}.ax span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.orc .bt{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}.orc .bt .btn{padding:4px 8px;font-size:11.5px}' +
  '.pr{all:unset;box-sizing:border-box;display:block;width:100%;cursor:pointer;border-top:1px solid #eef3f5;padding:6px 2px;font-size:12.5px}.pr:hover{background:#f1fafc}' +
  '.sg{border-top:1px solid #eef3f5;padding:6px 0;font-size:12.5px;white-space:pre-wrap}.diag{font:11px ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all;background:#f6f8f9;border-radius:8px;padding:8px;max-height:220px;overflow:auto}' +
  '.aba{position:fixed;top:45%;right:0;writing-mode:vertical-rl;background:#0f1a1e;color:#fff;padding:10px 6px;border-radius:8px 0 0 8px;cursor:pointer;font-weight:800;font-size:12px;letter-spacing:.08em}';

function render() {
  ajustarWhatsApp();
  if (!E.aberto) { raiz.innerHTML = '<style>' + CSS + '</style><div class="aba ' + E.lado + '" id="abrir" title="Abrir o painel do CRM">SOMMAR</div>'; raiz.getElementById('abrir').onclick = function () { E.aberto = true; gravar({ aberto: true }); render(); }; return; }
  var topo = '<div class="top"><b>SOMMAR</b>' + (E.largura === 'larga' || horizontal() ? '<small>CRM</small>' : '') + '<span class="sp"></span>' +
    (E.usuario ? '<button class="ib' + (E.historico ? ' on' : '') + '" id="hist" title="Histórico da conversa salvo no CRM">💬</button>' + (horizontal() ? '' : '<button class="ib' + (E.agAberto ? ' on' : '') + '" id="agB" title="Agenda do dia ou da semana, do outro lado da tela">📅</button>') : '') +
    ['compacta', 'media', 'larga'].map(function (k) { return '<button class="ib' + (E.largura === k ? ' on' : '') + '" data-larg="' + k + '" title="Tamanho ' + k + '">' + ({ compacta: 'P', media: 'M', larga: 'G' })[k] + '</button>'; }).join('') +
    (E.usuario ? '<button class="ib mid' + (E.tela === 'midias' ? ' on' : '') + '" id="midias" title="Mensagens rápidas, vídeos, fotos e PDFs">MÍDIAS</button><button class="ib" id="atualizar" title="Atualizar (orçamentos novos, agenda, mídias)">↻</button>' : '') +
    (E.usuario ? '<button class="ib' + (E.tela === 'sug' ? ' on' : '') + '" id="sugB" title="Sugestões de melhoria">💡</button>' : '') + (E.usuario ? '<button class="ib" id="sairB" title="Sair (' + esc(E.usuario.nome) + ')">⏻</button>' : '') + '<button class="ib' + (E.ajustes ? ' on' : '') + '" id="aj" title="Ajustes e posição do painel">⚙</button><button class="ib" id="fechar" title="Recolher">✕</button></div>';
  var corpo = E.ajustes ? telaAjustes() : !E.usuario ? telaLogin() : E.sesPop && E.sesPop.tipo === 'pausa' ? telaSessao() : (E.sesPop ? telaSessao() : '') + telaAviso() + (E.tela === 'midias' ? telaMidias() : E.tela === 'calc' ? telaCalc() : E.tela === 'sug' ? telaSug() : telaConversa());
  var hist = E.historico && E.usuario && !E.ajustes ? '<div class="hist" id="histBox">' + telaHist() + '</div>' : '';
  var rolagem = raiz.querySelector('.cols > .c'), topoRol = rolagem ? rolagem.scrollTop : 0;
  raiz.innerHTML = '<style>' + CSS + '</style><div class="p' + (horizontal() ? ' h' : '') + '">' + topo + (E.usuario && !E.ajustes ? barraAlertas() + barraDia() : '') +
    '<div class="cols' + (E.lado === 'esquerda' ? ' inv' : '') + '">' + hist + '<div class="c">' + corpo + '</div></div></div>';
  var rol2 = raiz.querySelector('.cols > .c'); if (rol2 && E.tela === E._telaAnterior) rol2.scrollTop = topoRol; E._telaAnterior = E.tela;
  var hl = raiz.getElementById('histL'); if (hl && !E.convQ) hl.scrollTop = hl.scrollHeight;
  raiz.querySelectorAll('[data-lado]').forEach(function (b) { b.onclick = function () { E.lado = b.dataset.lado; gravar({ lado: E.lado }); render(); }; });
  var ag = raiz.getElementById('agTog'); if (ag) ag.onclick = function () { E.agendaAberta = !E.agendaAberta; render(); };
  var sa = raiz.getElementById('saTog'); if (sa) sa.onclick = function () { E.saAberto = !E.saAberto; E.saFimDia = false; render(); };
  raiz.querySelectorAll('[data-abrirtel]').forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); abrirConversa(a.dataset.abrirtel); }; });
  raiz.querySelectorAll('[data-larg]').forEach(function (b) { b.onclick = function () { E.largura = b.dataset.larg; gravar({ largura: E.largura }); render(); }; });
  raiz.getElementById('fechar').onclick = function () { E.aberto = false; gravar({ aberto: false }); render(); };
  raiz.getElementById('aj').onclick = function () { E.ajustes = !E.ajustes; render(); };
  var bh = raiz.getElementById('hist'); if (bh) bh.onclick = function () { E.historico = !E.historico; gravar({ historico: E.historico }); render(); if (E.historico) { colherMensagens(); subirMensagens(true); } };
  var bm = raiz.getElementById('midias'); if (bm) bm.onclick = function () { E.tela = E.tela === 'midias' ? '' : 'midias'; E.ajustes = false; render(); if (E.tela === 'midias' && !E.midias) carregarMidias(); };
  var ba = raiz.getElementById('atualizar'); if (ba) ba.onclick = function () { atualizarTudo(); };
  var bag = raiz.getElementById('agB'); if (bag) bag.onclick = function () { E.agAberto = !E.agAberto; gravar({ agAberto: E.agAberto }); render(); if (E.agAberto) carregarAgenda(); };
  renderAgenda();
  var bs = raiz.getElementById('sugB'); if (bs) bs.onclick = function () { E.tela = E.tela === 'sug' ? '' : 'sug'; E.ajustes = false; render(); if (E.tela === 'sug') carregarSug(); };
  ligar(); ligarAlertas(); ligarSessao(); ligarAviso();
  if (E.historico) ligarHist();
  if (E.tela === 'midias') ligarMidias();
  if (E.tela === 'calc') ligarCalc();
  if (E.tela === 'sug') ligarSug();
  if (E.ajustes) ligarDiag();
}

/* ---------- barra de alertas: o que a gestão comentou, análises, marcações e atrasados, com texto que roda ---------- */
var ROT_AL = { recadastro: '🔥 Lead se cadastrou novamente! Quentinho!', cadastro: 'Novo lead do formulário', analise: 'Análise da gestão na sua conversa', obsMsg: 'A gestão comentou uma mensagem', comentario: 'Você foi marcado(a) num comentário', pedidoAcesso: 'Pedido de acesso a cliente', acesso: 'Acesso liberado', kpi: 'Análise estratégica', importacao: 'Histórico importado' };
function listaAlertas() {
  var a = (E.meuDia && E.meuDia.alertas) || {}, l = [];
  ((E.meuDia && E.meuDia.recados) || []).filter(function (r) { return r.tipo !== 'aviso'; }).slice().reverse().forEach(function (r) { l.push({ id: 'rec-' + r.id, rec: r.id, clienteId: r.clienteId || '', tel: r.telefone || '', gestao: true, t: '✉ ' + (r.titulo || 'Mensagem de ' + (r.por || 'Diretoria')) + (r.cliente ? ': ' + r.cliente : ''), s: String(r.texto || (r.imagem ? '📷 imagem' : '')).replace(/\s+/g, ' ') }); });
  (a.mencoes || []).slice().reverse().forEach(function (x) { l.push({ id: x.id, clienteId: x.clienteId, tel: x.telefone, gestao: /analise|obsMsg/.test(x.tipo), t: (ROT_AL[x.tipo] || 'Novidade no CRM') + (x.cliente ? ': ' + x.cliente : ''), s: (x.por ? x.por + ' · ' : '') + String(x.texto || '').replace(/\s+/g, ' ') }); });
  if (a.atrasados) l.push({ id: 'atr', t: a.atrasados + (a.atrasados === 1 ? ' cliente atrasado' : ' clientes atrasados'), s: 'a próxima atividade já passou da data' });
  if (a.parados) l.push({ id: 'par', t: a.parados + (a.parados === 1 ? ' cliente parado' : ' clientes parados'), s: 'sem nada agendado e sem contato recente' });
  return l;
}
function barraAlertas() {
  var l = listaAlertas(), ng = l.filter(function (x) { return x.gestao; }).length;
  if (!l.length) return '<div class="al vazio"><span class="sino">🔔</span><span class="mut2">Sem alertas novos</span></div>';
  var txt = l.map(function (x) { return (x.gestao ? '💬 ' : '• ') + x.t + (x.s ? ' — ' + x.s : ''); }).join('     ·     ');
  var dur = Math.max(14, Math.round(txt.length / 7));
  return '<div class="al' + (ng ? ' gest' : '') + '"><button class="sino" id="alB" title="Ver os alertas">🔔<b>' + l.length + '</b></button>' +
    '<div class="rol" id="alR" title="Clique para ver os alertas"><span style="animation-duration:' + dur + 's">' + esc(txt) + '</span></div></div>' +
    (E.alAberto ? '<div class="alL">' + l.map(function (x) {
      return '<div class="alI' + (x.gestao ? ' gest' : '') + '"><div class="tx"><b>' + esc(x.t) + '</b>' + (x.s ? '<span>' + esc(x.s) + '</span>' : '') + '</div>' +
        (x.rec ? '<div class="bt">' + (x.clienteId ? '<button class="b" data-alcrm="' + esc(x.clienteId) + '">CRM</button>' : '') + '<button class="b" data-alrec="' + esc(x.rec) + '" title="Ver a mensagem no HUB (Threads)">Abrir</button><button class="b" data-alrok="' + esc(x.rec) + '" title="Marcar como lida">✓</button></div>' :
        x.clienteId ? '<div class="bt">' + (x.tel ? '<button class="b" data-alwa="' + esc(x.tel) + '" data-alc="' + esc(x.clienteId) + '">Conversa</button>' : '') + '<button class="b" data-alcrm="' + esc(x.clienteId) + '">CRM</button><button class="b" data-alok="' + esc(x.clienteId) + '" title="Marcar como visto">✓</button></div>' : '') + '</div>';
    }).join('') + '</div>' : '');
}
function ligarAlertas() {
  var tog = function () { E.alAberto = !E.alAberto; render(); };
  var b; if ((b = $('alB'))) b.onclick = tog; if ((b = $('alR'))) b.onclick = tog;
  var visto = function (cid) { api('crmMencaoVista', { clienteId: cid }).then(carregarDia).catch(function () {}); };
  raiz.querySelectorAll('[data-alwa]').forEach(function (x) { x.onclick = function () { visto(x.dataset.alc); abrirConversa(x.dataset.alwa); }; });
  var recVisto = function (id) { if (E.meuDia && E.meuDia.recados) E.meuDia.recados = E.meuDia.recados.filter(function (r) { return r.id !== id; }); render(); api('recadoVisto', { ids: [id] }).catch(function () {}); };
  raiz.querySelectorAll('[data-alrok]').forEach(function (x) { x.onclick = function () { recVisto(x.dataset.alrok); }; });
  raiz.querySelectorAll('[data-alrec]').forEach(function (x) { x.onclick = function () { recVisto(x.dataset.alrec); abrirSite('#/atividades?aba=mensagens'); }; });
  raiz.querySelectorAll('[data-alcrm]').forEach(function (x) { x.onclick = function () { visto(x.dataset.alcrm); abrirSite('#/crm?cliente=' + encodeURIComponent(x.dataset.alcrm) + '&aba=conversa'); }; });
  raiz.querySelectorAll('[data-alok]').forEach(function (x) { x.onclick = function () { x.disabled = true; visto(x.dataset.alok); }; });
}

/* ---------- barra de cima: meu dia, metas e agendados de hoje ---------- */
function corPct(v, meta) { if (!meta) return ''; var p = v / meta; return p >= 1 ? 'cok' : p >= 0.6 ? 'cam' : 'crd'; }
function reais(v) { return 'R$ ' + Math.round(+v || 0).toLocaleString('pt-BR'); }
function barraDia() {
  var d = E.meuDia; if (!d) return '<div class="dia"><span class="k">Carregando seu dia…</span></div>';
  var h = d.hoje, mt = d.meta, ap = (d.semana && d.semana.automaticasPct != null) ? d.semana.automaticasPct : h.automaticasPct;
  var corAp = ap == null ? '' : ap >= d.limites.automaticas ? 'crd' : ap >= d.limites.automaticasAtencao ? 'cam' : 'cok';
  var fatEsp = mt.faturamentoMes * (d.esperado.mesDias ? d.esperado.mesDiasPassados / d.esperado.mesDias : 1);
  var html = '<div class="dia">' + chipSessao() +
    '<span class="k ' + corPct(h.clientes, mt.clientesDia) + '" title="Clientes diferentes com quem você falou hoje">Hoje <b>' + h.clientes + '</b>/' + mt.clientesDia + ' clientes</span>' +
    '<span class="k ' + corPct(h.atividades, mt.atividadesDia) + '" title="Por cliente e por dia: mensagem enviada, ligação, orçamento, medição, visita ou aplicação">Atividades <b>' + h.atividades + '</b>/' + mt.atividadesDia + '</span>' +
    '<span class="k ' + corPct(h.ligacoes, mt.ligacoesDia) + '">Ligações <b>' + h.ligacoes + '</b>/' + mt.ligacoesDia + '</span>' +
    '<span class="k" title="Atividades da semana contra a meta dos dias úteis">Semana <b>' + d.semana.atividades + '</b>/' + (d.metaSemana ? d.metaSemana.atividades : mt.atividadesDia * d.esperado.semanaDias) + '</span>' +
    '<span class="k ' + (d.mes.faturamento >= fatEsp ? 'cok' : 'cam') + '" title="Faturamento do mês contra a meta mensal">Mês <b>' + reais(d.mes.faturamento) + '</b> de ' + reais(mt.faturamentoMes) + '</span>' +
    '<span class="k ' + corAp + '" title="Mensagens da semana que foram resposta rápida ou texto repetido. Vermelho a partir de ' + d.limites.automaticas + '%.">Automáticas <b>' + (ap == null ? '—' : ap + '%') + '</b></span>' +
    (d.agenda.length ? '<button class="ag" id="agTog">' + d.agenda.length + ' agendado(s) hoje' + (d.atrasados ? ' · ' + d.atrasados + ' atrasado(s)' : '') + ' ' + (E.agendaAberta ? '▲' : '▼') + '</button>' : '<span class="k">Nada agendado hoje</span>') +
    ((d.semAgendaHoje || []).length ? '<button class="ag" id="saTog" style="background:#a35a00" title="Clientes que você mexeu hoje e ficaram sem próxima atividade">⚠ ' + d.semAgendaHoje.length + ' sem próxima atividade ' + (E.saAberto ? '▲' : '▼') + '</button>' : '') +
    '</div>';
  if (E.saAberto && (d.semAgendaHoje || []).length) html += '<div class="agenda"><div class="mut" style="padding:4px 2px">' + (E.saFimDia ? '<b>Fim de expediente:</b> ' : '') + 'clientes que você mexeu hoje sem próxima atividade. Abra a conversa, agende e ele sai da lista.</div>' + d.semAgendaHoje.map(function (a) {
    return '<a href="#" data-abrirtel="' + esc(a.telefone || '') + '"><span>' + esc(a.nome) + '</span><b>' + esc(a.fase || '') + (a.atrasada ? ' · vencida ' + esc(a.atrasada.split('-').reverse().slice(0, 2).join('/')) : ' · nada agendado') + '</b></a>';
  }).join('') + '</div>';
  if (E.agendaAberta && d.agenda.length) html += '<div class="agenda">' + d.agenda.map(function (a) {
    return '<a href="#" data-abrirtel="' + esc(a.telefone || '') + '" class="' + (a.atrasado ? 'atr' : '') + '"><span>' + (a.prioridade ? '<span style="color:#f5a623">' + new Array(a.prioridade + 1).join('★') + '</span> ' : '') + esc(a.nome) + '</span><b>' + esc((a.tipo && a.tipo !== a.titulo ? a.tipo + ' · ' : '') + (a.titulo || '')) + (a.atrasado ? ' · ' + esc(a.em.split('-').reverse().slice(0, 2).join('/')) : '') + '</b></a>';
  }).join('') + '</div>';
  return html;
}
function carregarDia() { if (!E.usuario) return; api('crmMeuDia', {}).then(function (r) { E.meuDia = r; avisoFimDia(r); notificarNovos(); if (!temFoco()) render(); }).catch(function () {}); }
/* alertas novos viram notificação do Mac (chrome.notifications, pelo background). Na 1ª vez só guarda o que já existia
   (menos as mensagens e avisos da Diretoria, que notificam mesmo assim). */
function notificarNovos() {
  var l = listaAlertas().filter(function (x) { return x.id !== 'atr' && x.id !== 'par'; });
  ((E.meuDia && E.meuDia.recados) || []).filter(function (r) { return r.tipo === 'aviso'; }).forEach(function (r) { l.push({ id: 'av-' + r.id, rec: r.id, t: '📣 ' + (r.titulo || 'Aviso da Diretoria'), s: r.texto || '' }); });
  ler(['notificados']).then(function (st) {
    var primeira = !Array.isArray(st.notificados), ja = st.notificados || [], novos = l.filter(function (x) { return ja.indexOf(x.id) < 0; });
    if (!novos.length && !primeira) return;
    novos.filter(function (x) { return !primeira || x.rec; }).slice(0, 5).forEach(function (x) {
      try { chrome.runtime.sendMessage({ tipo: 'notificar', id: x.id, titulo: x.t, texto: x.s || '' }, function () { void chrome.runtime.lastError; }); } catch (e) {}
    });
    gravar({ notificados: ja.concat(novos.map(function (x) { return x.id; })).slice(-400) });
  });
}
/* avisos automáticos da Diretoria: cartão no topo do painel até clicar em "Entendi" */
function avisoAtual() { return ((E.meuDia && E.meuDia.recados) || []).filter(function (r) { return r.tipo === 'aviso'; })[0] || null; }
function telaAviso() {
  var r = avisoAtual(); if (!r) return '';
  return '<div class="card av-c"><h3>📣 ' + esc(r.titulo || 'Aviso da Diretoria') + '</h3>' + (r.texto ? '<p style="margin:0 0 8px;white-space:pre-wrap">' + esc(r.texto) + '</p>' : '') +
    (r.imagem ? '<div id="avImg">' + (E.avImg && E.avImg.id === r.id ? '<img src="' + E.avImg.src + '" style="max-width:100%;border-radius:8px">' : '<button class="btn" id="avVer">📷 Ver imagem</button>') + '</div>' : '') +
    (r.link ? '<p style="margin:6px 0"><a href="' + esc(r.link) + '" target="_blank" rel="noopener">Abrir link</a></p>' : '') +
    '<div class="row" style="margin-top:8px"><span class="mut">' + esc(r.por || '') + '</span><span class="sp"></span><button class="btn pri" id="avOk">Entendi</button></div></div>';
}
function ligarAviso() {
  var r = avisoAtual(), b; if (!r) return;
  if ((b = $('avOk'))) b.onclick = function () { E.meuDia.recados = E.meuDia.recados.filter(function (x) { return x.id !== r.id; }); render(); api('recadoVisto', { ids: [r.id] }).catch(function () {}); };
  if ((b = $('avVer'))) b.onclick = function () { b.disabled = true; api('recadoImagem', { id: r.id }).then(function (x) { E.avImg = { id: r.id, src: 'data:' + x.tipo + ';base64,' + x.base64 }; render(); }).catch(function (e) { b.disabled = false; b.textContent = e.message; }); };
}
/* depois do horário de fim de expediente (Diretoria → CRM), abre a lista dos clientes sem próxima atividade uma vez por dia */
function avisoFimDia(r) {
  var l = r.semAgendaHoje || [], hr = r.avisoFimExpediente || '', d = new Date(), p2 = function (x) { return (x < 10 ? '0' : '') + x; };
  var hoje = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), hm = p2(d.getHours()) + ':' + p2(d.getMinutes());
  if (!l.length) { E.saAberto = false; return; }
  if (hr && hm >= hr && E.fimDiaVisto !== hoje) { E.fimDiaVisto = hoje; gravar({ fimDia: hoje }); E.saAberto = true; E.saFimDia = true; }
}
function temFoco() { var f = raiz.activeElement; return !!(f && /INPUT|TEXTAREA|SELECT/.test(f.tagName)); }
/* abre a conversa de um telefone no próprio WhatsApp Web */
function abrirConversa(tel) {
  var d = String(tel || '').replace(/[^0-9]/g, ''); if (!d) return;
  if (d.length === 10 || d.length === 11) d = '55' + d;
  location.href = 'https://web.whatsapp.com/send?phone=' + d;
}
function linkCrm(id) { return (E.siteUrl || '').replace(/#.*$/, '') + '#/crm?cliente=' + encodeURIComponent(id); }
/* põe o link do CRM nas notas do contato (para quem abre pelo celular); se não der, copia o link */
function notaCrm(cliente, manual) {
  if (!cliente || (!manual && E.notas[cliente.id])) return;
  var link = linkCrm(cliente.id), txt = 'CRM SOMMAR: ' + link;
  W.adicionarNota(txt).then(function (ok) {
    if (ok) { E.notas[cliente.id] = true; gravar({ notas: E.notas }); E.aviso = 'Link do CRM salvo nas notas do contato.'; }
    else {
      try { navigator.clipboard.writeText(txt); } catch (e) {}
      E.aviso = 'Não achei o campo de notas deste contato. Copiei o link do CRM: cole nas notas do contato.|' + link;
    }
    render();
  });
}

/* ---------- telas ---------- */
function telaAjustes() {
  return '<div class="card"><h3>Posição do painel</h3><div class="chips">' + Object.keys(LADOS).map(function (k) { return '<button class="chip' + (E.lado === k ? ' on' : '') + '" data-lado="' + k + '">' + LADOS[k] + ' ' + (k === 'cima' ? 'Em cima' : k === 'baixo' ? 'Embaixo' : k === 'esquerda' ? 'À esquerda' : 'À direita') + '</button>'; }).join('') + '</div></div>' +
    '<div class="card"><h3>Ajustes</h3><label>Servidor (URL do App da Web, termina em /exec)<input id="ajApi" value="' + esc(E.apiUrl) + '"></label>' +
    '<label>Site do HUB SOMMAR<input id="ajSite" value="' + esc(E.siteUrl) + '"></label><div class="row"><button class="btn pri" id="ajOk">Salvar</button>' +
    (E.usuario ? '<button class="btn" id="ajSair">Sair (' + esc(E.usuario.nome) + ')</button>' : '') + '</div></div>' +
    '<div class="card"><h3>Diagnóstico</h3><p class="mut" style="margin-top:0">Se o painel não achar o cliente sozinho, abra a conversa, clique em Copiar e mande para o suporte.</p><div class="diag" id="diagT"></div><div class="row" style="margin-top:6px"><button class="btn" id="diagR">Ler de novo</button><button class="btn" id="diagC">Copiar</button><span class="mut">Extensão ' + esc(versaoExt()) + '</span></div></div>';
}
function telaLogin() {
  return '<div class="card"><h3>Entrar</h3><p class="mut" style="margin-top:0">Use o mesmo login e senha do HUB SOMMAR.</p>' +
    '<label>Login, nome ou e-mail<input id="lgU" autocomplete="username"></label><label>Senha<input id="lgS" type="password" autocomplete="current-password"></label>' +
    '<button class="btn pri" id="lgOk" style="width:100%">Entrar</button><div class="err" id="lgE">' + esc(E.erro) + '</div></div>';
}
function telaAviso() {
  if (!E.aviso) return '';
  var p = E.aviso.split('|');
  return '<div class="aviso">' + esc(p[0]) + (p[1] ? '<input readonly value="' + esc(p[1]) + '">' : '') + ' <button class="btn" id="avisoX" style="margin-top:6px;padding:3px 8px">ok</button></div>';
}
function telaConversa() { return telaAviso() + telaConversa0(); }
function telaConversa0() {
  var c = E.conversa;
  if (!c) return '<div class="card"><p class="mut" style="margin:0">Abra uma conversa para ver o cliente.</p></div>' + cardAssinatura();
  if (c.grupo) return '<div class="card"><p class="nome">' + esc(c.nome) + '</p><p class="mut">Conversa em grupo: o CRM acompanha só conversas individuais.</p></div>' + cardAssinatura();
  var tel = c.telefone || E.telManual[c.nome] || '';
  if (!tel) return '<div class="card"><p class="nome">' + esc(c.nome) + '</p>' + '<p class="mut">' + (E.perfilTentado[c.chave] === 'lendo' ? 'Lendo o telefone no perfil do contato…' : 'O WhatsApp não mostra o número nesta conversa. Leio no perfil do contato ou você digita uma vez; eu guardo.') + '</p>' +
    '<button class="btn" id="tmPerfil" style="width:100%;margin-bottom:8px">Ler o telefone no perfil do contato</button><label>Ou digite o telefone com DDD<input id="tmT" placeholder="81 99999-9999"></label><button class="btn pri" id="tmOk">Usar este telefone</button></div>' + cardProcurar() + cardAssinatura();
  if (E.carregando && !E.dados) return '<div class="card"><p class="mut" style="margin:0">Procurando ' + esc(c.nome) + '…</p></div>';
  if (E.erro && !E.dados) return '<div class="card"><p class="err">' + esc(E.erro) + '</p><button class="btn" id="tentar">Tentar de novo</button></div>';
  var d = E.dados || {};
  if (!d.cliente) return telaCadastro(c, tel) + cardProcurar() + cardAssinatura();
  if (d.restrito) return '<div class="dup forte"><b>⚠ Já é cliente de ' + esc(d.cliente.outroResponsavel) + '</b>' + esc(d.cliente.nome) + ' já está no CRM com outra pessoa. Não atenda nem faça orçamento sem combinar com ' + esc(d.cliente.outroResponsavel) + ' ou com a Diretoria.' +
    (d.pedidoAcesso === 'pendente' ? '<p class="mut" style="margin:8px 0 0">✓ Pedido de acesso enviado. Quando a Diretoria liberar, o cliente e o histórico aparecem aqui e no CRM.</p>'
      : '<div style="margin-top:8px"><input id="pedM" placeholder="Motivo (opcional): ex. o cliente me procurou direto"><button class="btn pri" id="pedAc" style="width:100%;margin-top:6px">Pedir acesso à Diretoria</button><div class="err" id="pedE"></div></div>') + '</div>' + cardAssinatura();
  return telaCliente(d);
}
function telaCadastro(c, tel) {
  var cfg = (E.dados && E.dados.config) || {};
  var nomeSug = /^\+?[\d\s().-]+$/.test(c.nome) ? '' : c.nome;
  var par = (E.dados && E.dados.parecidos) || [], outros = par.filter(function (x) { return !x.meu; });
  var avisoDup = par.length ? '<div class="dup' + (outros.length ? ' forte' : '') + '"><b>⚠ Possível cliente repetido</b>' + par.map(function (x) {
    return esc(x.nome) + ' · ' + esc(x.telefone || '') + ' · ' + (x.meu ? 'seu cliente' : 'cliente de <b style="display:inline">' + esc(x.responsavel || 'outra pessoa') + '</b>') + (x.fase ? ' (' + esc(x.fase) + ')' : '');
  }).join('<br>') + (outros.length ? '<br>Confira se é a mesma pessoa antes de atender. Se for, fale com a Diretoria.' : '') + '</div>' : '';
  return avisoDup + '<div class="card"><h3>Cliente novo</h3><p class="mut" style="margin-top:0">Este número ainda não está no CRM.</p>' +
    '<label>Nome<input id="cdN" value="' + esc(nomeSug) + '"></label><label>Telefone<input id="cdT" value="' + esc(tel) + '"></label>' +
    '<label>Origem<select id="cdO">' + (cfg.origens || ['Direto no WhatsApp']).map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select></label>' +
    '<button class="btn pri" id="cdOk" style="width:100%">' + (E.confirmarParecido ? 'Não é a mesma pessoa, cadastrar' : 'Cadastrar no CRM') + '</button><div class="err" id="cdE"></div></div>';
}
/* 🔥 Cadastrou novamente: frase inteira por quenteDias desde o último recadastro; depois só 🔥 + número de cadastros */
function tagTx(t, n, cfg) {
  if (t !== 'Cadastrou novamente') return '🔥 ' + t;
  var qtd = 1 + ((n && n.recadastros) || []).length, ult = (n && (n.ultimoRecadastro || n.quente)) || '', dias = (cfg && cfg.quenteDias) || 15;
  return ult && (Date.now() - new Date(ult).getTime()) / 864e5 < dias ? '🔥 Cadastrou novamente' + (qtd > 2 ? ' (' + qtd + 'º)' : '') : '🔥 ' + qtd;
}
function telaCliente(d) {
  var c = d.cliente, n = d.negocio || {}, cfg = d.config, t = d.toques || {}, v = d.vigente, si = d.situacao || {};
  var fases = cfg.fases, sts = (cfg.status[n.fase || fases[1]] || []).slice(); if (n.status && sts.indexOf(n.status) < 0) sts.unshift(n.status);
  var fech = cfg.fasesFechadas || [], escada = fases.filter(function (f) { return fech.indexOf(f) < 0 || f === 'Fechado com sucesso'; }), pos = escada.indexOf(n.fase);
  var estr = ''; for (var i = 1; i <= 5; i++) estr += '<button class="st' + (i <= (n.prioridade || 0) ? ' on' : '') + '" data-star="' + i + '" title="Qualidade do lead: ' + i + ' de 5">★</button>';
  var prox = n.proximoPasso || n.proximoPassoEm ? (n.proximoTipo && n.proximoTipo !== n.proximoPasso ? esc(n.proximoTipo) + ' · ' : '') + esc(n.proximoPasso || '') + (n.proximoPassoEm ? ' · ' + esc(n.proximoPassoEm.split('-').reverse().slice(0, 2).join('/')) : '') : '';
  var dd = function (x) { return x === 0 ? 'hoje' : x === 1 ? '1 dia' : x + ' dias'; }, dt = function (x) { return esc(x.split('-').reverse().join('/')) + ' <span class="mut">(' + esc(quando(x)) + ')</span>'; };
  var html = '<div class="card' + (si.cor ? ' cor-' + si.cor : si.atrasado ? ' atr' : '') + '"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><p class="nome">' + esc(c.nome) + '</p><span class="estr">' + estr + '</span></div>' + ((n.tags || []).length ? '<p style="margin:0 0 4px">' + n.tags.map(function (t) { return '<span class="tag red" style="margin-right:4px" title="' + esc((1 + (n.recadastros || []).length) + ' cadastro(s) no formulário') + '">' + esc(tagTx(t, n, cfg)) + '</span>'; }).join('') + '</p>' : '') +
    '<div class="row" style="justify-content:space-between;margin:2px 0 6px;flex-wrap:nowrap"><p class="mut" style="margin:0">' + esc(c.telefone || '') + (c.origem ? ' · ' + esc(c.origem) : '') + '</p><button class="btn mini crm" id="abrirCrm" title="Abrir a ficha deste cliente no CRM SOMMAR">↗ Abrir no CRM</button></div>' +
    '<span class="tch" title="' + esc('Touch = 1 por dia com mensagem enviada ou ligação, não importa quantas mensagens.' + ((t.touchesLista || []).length ? '\nDias: ' + t.touchesLista.map(function (d) { return d.dia.split('-').reverse().slice(0, 2).join('/') + (d.por.length ? ' ' + d.por.join(', ') : ''); }).join(' · ') : '') + (t.touchesBase ? '\nBase do Asana: ' + t.touchesBase : '')) + '"><b>' + (t.touches || 0) + '</b> touch' + (t.touches === 1 ? '' : 'es') + '<span style="font-weight:400;color:#b9c9ce">' + (t.touchesFase != null ? '&nbsp;· ' + t.touchesFase + ' na fase atual' : '') + (t.touchesBase ? ' · ' + t.touchesBase + ' do Asana' : '') + '</span></span>' +
    (si.atrasado ? '<p class="tag red" style="margin:0 4px 6px 0">● Atrasado</p>' : '') +
    (si.diasSemRetorno ? '<p class="tag ' + (si.cor === 'vermelho' ? 'red' : si.cor === 'amarelo' ? 'al' : si.cor === 'verde' ? 'ok' : '') + '" style="margin:0 4px 6px 0" title="Dias desde a última vez que o cliente falou">Sem retorno há ' + dd(si.diasSemRetorno) + '</p>' : '') +
    (si.parado ? '<p class="tag al" style="margin:0 4px 6px 0" title="Dias desde a última vez que nós falamos com o cliente">Parado há ' + (si.diasSemContato == null ? 'muito tempo' : dd(si.diasSemContato)) + '</p>' : '') +
    (t.poucoPersonalizada ? '<p class="tag al" style="margin:0 0 6px">Conversa pouco personalizada</p>' : '') +
    '<div class="funil" title="' + esc(n.fase || 'sem fase') + '">' + escada.map(function (f, k) { return '<i class="' + (k < pos ? 'f' : k === pos ? 'a' : '') + '" data-funil="' + esc(f) + '" title="' + esc(f) + ' (clique para mudar)"></i>'; }).join('') + '</div>' +
    '<div class="kv"><span>Fase</span><b>' + esc(n.fase || 'sem fase') + '</b>' + (n.status ? '<span>Status</span><b>' + esc(n.status) + '</b>' : '') +
    '<span>Responsável</span><b>' + esc(n.responsavel || '—') + '</b>' +
    '<span>Touches no mês</span><b>' + (t.touchesMes || 0) + '</b>' +
    (t.atividades != null ? '<span>Atividades</span><b>' + t.atividades + (t.atividadesHoje ? ' <span class="mut">(' + t.atividadesHoje + ' hoje)</span>' : '') + '</b>' : '') +
    '<span>Cliente falou</span><b>' + (si.ultimoCliente ? dt(si.ultimoCliente) : '<span class="mut">sem mensagem salva</span>') + '</b>' +
    '<span>Nós falamos</span><b>' + (si.ultimoContato ? dt(si.ultimoContato) : 'nunca') + '</b>' +
    '<span>Próxima</span><b class="' + (si.atrasado || !prox ? 'red' : '') + '">' + (prox ? prox + (si.atrasado ? ' (atrasada)' : '') : '⚠ nada agendado') + '</b>' +
    (prox && (n.proximoResponsavel || n.proximoPor) ? '<span>Resp. atividade</span><b>' + esc(n.proximoResponsavel || n.responsavel || '—') + (n.proximoPor && n.proximoPorId !== n.proximoResponsavelId ? ' <span class="mut">· agendada por ' + esc(n.proximoPor) + '</span>' : '') + '</b>' : '') +
    (v ? '<span>Orçamento</span><b>' + brl(v.valorFinal) + (v.area > 0 ? ' · ' + m2(v.area) : '') + (v.status === 'faturado' ? ' <span class="tag fat">faturado</span>' : '') + '</b>' +
      '<span>Cômodos</span><b>' + esc(v.comodos.map(function (x) { return x.nome; }).join(', ') || '—') + '</b>' : '<span>Orçamento</span><b class="mut">nenhum ainda</b>') +
    '</div></div>';
  /* próxima atividade, com tags, datas rápidas e os passos da fase */
  html += '<div class="card"><h3>Próxima atividade</h3>' + (prox ? '<div class="prox' + (si.atrasado ? ' atr' : '') + '"><span>' + prox + '</span><span class="px-bts"><select id="pxFp" title="Quem fez (conta nas metas dessa pessoa)" style="width:auto;max-width:120px">' + (cfg.equipe || []).map(function (u) { return '<option value="' + esc(u.id) + '"' + (E.usuario && u.id === E.usuario.id ? ' selected' : '') + '>' + esc(u.nome.split(' ')[0]) + '</option>'; }).join('') + '</select><button class="btn" id="pxFeita">✓ Feita</button><button class="btn ghost" id="pxNao" title="A atividade não aconteceu">✕ Não realizada</button></span></div>' : '') +
    '<div class="chips" id="pxTipos">' + (cfg.tiposAtividade || []).map(function (x) { return '<button class="chip' + (x === n.proximoTipo ? ' on' : '') + '" data-tipo="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
    '<label style="margin-top:6px">O que fazer<input id="fPx" value="' + esc(n.proximoPasso || '') + '"></label>' +
    '<div class="row"><input id="fPxD" type="date" value="' + esc(n.proximoPassoEm || '') + '" style="flex:1;width:auto">' + [['Hoje', 0], ['Amanhã', 1], ['+2d', 2], ['+7d', 7]].map(function (x) { return '<button class="chip" data-dias="' + x[1] + '">' + x[0] + '</button>'; }).join('') + '</div>' +
    ((cfg.equipe || []).length ? '<label style="margin-top:6px">Responsável pela atividade<select id="pxR">' + cfg.equipe.map(function (u) { return '<option value="' + esc(u.id) + '"' + ((n.proximoResponsavelId || n.responsavelId || (E.usuario && E.usuario.id)) === u.id ? ' selected' : '') + '>' + esc(u.nome) + (u.id === n.responsavelId ? ' (dono do cliente)' : '') + '</option>'; }).join('') + '</select></label>' : '') +
    '<button class="btn pri" id="pxOk" style="width:100%;margin-top:8px">Agendar</button><div class="err" id="pxE"></div>' +
    (cfg.mostrarPassos && ((cfg.passos || {})[n.fase] || []).length ? '<h3 style="margin-top:12px">Passos de ' + esc(n.fase) + '</h3>' + cfg.passos[n.fase].map(function (p) { var ok = ((n.passos || {})[n.fase] || {})[p]; return '<label class="ck' + (ok ? ' ok' : '') + '"><input type="checkbox" data-passo="' + esc(p) + '"' + (ok ? ' checked' : '') + '> <span>' + esc(p) + '</span></label>'; }).join('') : '') +
    '</div>';
  html += cardAssinatura();
  html += '<div class="card"><h3>Funil</h3><label>Fase<select id="fFase">' + (n.fase ? '' : '<option value="">Sem fase</option>') + fases.map(function (f) { return '<option' + (f === n.fase ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></label>' +
    '<label>Status do lead<select id="fSt">' + sts.map(function (s) { return '<option' + (s === n.status ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
    '<label id="fMotW" hidden><span id="fMotL">Motivo</span><select id="fMot"></select></label>' +
    '<p class="mut" id="fAuto" style="margin:0">Cada mudança é salva na hora e entra no histórico do CRM.</p><div class="err" id="fE"></div></div>';
  html += '<div class="card"><h3>Ligação</h3><div class="row"><select id="liR" style="flex:1;width:auto"><option>Atendeu</option><option>Não atendeu</option><option>Caixa postal</option><option>Pediu para ligar depois</option></select><button class="btn" id="liOk">Registrar</button></div><div class="err" id="liE"></div></div>';
  html += '<div class="card"><h3>Comentário para o CRM</h3><textarea id="cmT" rows="3" placeholder="O que foi conversado, combinado… Use @Nome para marcar alguém."></textarea>' +
    ((d.equipe || []).length ? '<div class="mut" style="margin-top:4px">Marcar: ' + d.equipe.filter(function (u) { return !E.usuario || u.id !== E.usuario.id; }).map(function (u) { return '<button class="lnk" data-men="' + esc(u.nome) + '">@' + esc(u.nome.split(' ')[0]) + '</button>'; }).join(' ') + '</div>' : '') +
    '<div class="row" style="margin-top:6px;justify-content:flex-end"><button class="btn" id="cmOk">Comentar</button></div><div class="err" id="cmE"></div></div>';
  html += '<div class="card"><h3>Orçamentos</h3>' + ((d.orcamentos || []).slice(0, 6).map(function (o) {
    return '<div class="orc"><div><b>' + esc(o.numero) + ' ' + esc(o.versao) + '</b>' + (o.status === 'faturado' ? ' <span class="tag fat">faturado</span>' : '') + '<div class="mut">' + brl(o.valorFinal) + (o.area > 0 ? ' · ' + m2(o.area) : '') + '</div>' +
      (o.comodos && o.comodos.length ? '<div class="mut">' + esc(o.comodos.map(function (x) { return x.nome + ' ' + String(x.qtd).replace('.', ',') + (x.unidade === 'm²' ? ' m²' : ''); }).join(' · ')) + '</div>' : '') + '</div>' +
      '<div class="bt">' + (o.calc && o.status !== 'faturado' ? '<button class="btn pri" data-orced="' + esc(o.id) + '" title="Mexer nos cômodos e valores e salvar uma nova versão">Editar</button>' : '') +
      '<button class="btn" data-orc="' + esc(o.id) + '" title="Abrir no sistema">Abrir</button><button class="btn" data-orcpdf="' + esc(o.id) + '" title="Abre no sistema e baixa o PDF">PDF</button></div></div>';
  }).join('') || '<p class="mut" style="margin:0 0 6px">Nenhum orçamento ainda.</p>') +
    '<div class="row" style="margin-top:8px"><button class="btn pri" id="abrirCalc">🧮 Calcular orçamento</button><button class="btn" id="novoOrc">+ Novo orçamento</button></div>' +
    '</div>' + cardAnexos(d) +
    /* atalhos que não são do orçamento ficam juntos, logo abaixo dos anexos */
    '<div class="card"><h3>Atalhos</h3><div class="row"><button class="btn" id="verHist">💬 Salvar / ver conversa</button><button class="btn" id="verCrm">Ficha completa no CRM</button><button class="btn" id="notaCrm" title="Escreve o link do CRM nas notas do contato no WhatsApp">Link do CRM nas notas</button></div></div>';
  html += '<div class="card"><h3>Linha do tempo</h3>' + ((d.eventos || []).slice(0, 8).map(function (e) {
    return '<div class="ev"><div class="mut">' + esc(quando(e.em)) + ' · ' + esc(e.por || '') + '</div>' + esc(e.texto || '') + '</div>';
  }).join('') || '<p class="mut" style="margin:0">Nada registrado ainda.</p>') + '</div>';
  return html;
}
function cardAssinatura() {
  var lig = E.assinaturaLigada && !!E.assinatura, lista = E.assinaturas.slice(0, 4);
  return '<div class="card asn' + (lig ? ' on' : '') + '"><div class="row" style="justify-content:space-between"><h3 style="margin:0">✍ Assinatura</h3>' +
    '<button class="sw' + (lig ? ' on' : '') + '" id="asSw" title="Ligar ou desligar a assinatura">' + (lig ? '✓ Ligada' : '✕ Desligada') + '</button></div>' +
    (lista.length ? '<div class="chips" style="margin-top:8px">' + lista.map(function (x, i) {
      var on = lig && x === E.assinatura;
      return '<span class="chip' + (on ? ' on' : '') + '" data-asu="' + i + '" title="Usar esta assinatura">' + (on ? '✓ ' : '') + esc(x) + ' <button class="x2" data-asx="' + i + '" title="Tirar da lista">✕</button></span>';
    }).join('') + '</div>' : '') +
    '<div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="asN" placeholder="Nova: ex. Nathalie | SOMMAR" style="flex:1"><button class="btn" id="asOk">Usar</button></div>' +
    (E.assinatura ? '<div class="asprev" title="Como a mensagem sai">*' + esc(E.assinatura) + ':*<br><span>sua mensagem começa na linha de baixo…</span></div>' : '') + '</div>';
}
function ligarAssinatura() {
  var b;
  if ((b = $('asOk'))) b.onclick = function () { E.assinaturaLigada = true; gravar({ assinaturaLigada: true }); usarAssinatura($('asN').value); };
  if ((b = $('asN'))) b.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); $('asOk').click(); } };
  if ((b = $('asSw'))) b.onclick = function () { if (!E.assinatura) { E.aviso = 'Escreva a sua assinatura primeiro.'; render(); return; } E.assinaturaLigada = !E.assinaturaLigada; gravar({ assinaturaLigada: E.assinaturaLigada }); render(); };
  var lista = E.assinaturas.slice(0, 4);
  raiz.querySelectorAll('[data-asu]').forEach(function (el) { el.onclick = function (ev) { if (ev.target.dataset.asx != null) return; E.assinaturaLigada = true; gravar({ assinaturaLigada: true }); usarAssinatura(lista[+el.dataset.asu]); }; });
  raiz.querySelectorAll('[data-asx]').forEach(function (el) { el.onclick = function (ev) {
    ev.stopPropagation(); var x = lista[+el.dataset.asx];
    E.assinaturas = E.assinaturas.filter(function (y) { return y !== x; });
    if (E.assinatura === x) E.assinatura = E.assinaturas[0] || '';
    gravar({ assinatura: E.assinatura, assinaturas: E.assinaturas }); sincronizarAssinaturas(); render();
  }; });
}

/* ---------- ações ---------- */
function $(id) { return raiz.getElementById(id); }
function abrirSite(hash) { if (!E.siteUrl) { E.ajustes = true; render(); return; } window.open(E.siteUrl.replace(/#.*$/, '') + hash, '_blank', 'noopener'); }
function ligar() {
  var b;
  if ((b = $('sairB'))) b.onclick = function () {
    if (this.dataset.ok !== '1') { this.dataset.ok = '1'; this.textContent = 'Sair?'; this.classList.add('on'); var bb = this; setTimeout(function () { if (bb.isConnected) { bb.dataset.ok = ''; bb.textContent = '⏻'; bb.classList.remove('on'); } }, 4000); return; }
    gravar({ token: null, usuario: null }); E.usuario = null; E.dados = null; E.conv = null; E.ajustes = false; render();
  };
  if ((b = $('pedAc'))) b.onclick = function () {
    var bt = this; bt.disabled = true; bt.textContent = 'Enviando…';
    api('crmPedirAcesso', { clienteId: E.dados.cliente.id, motivo: $('pedM').value }).then(function () { E.dados.pedidoAcesso = 'pendente'; render(); })
      .catch(function (e) { bt.disabled = false; bt.textContent = 'Pedir acesso à Diretoria'; $('pedE').textContent = e.message; });
  };
  if ((b = $('ajOk'))) b.onclick = function () { E.apiUrl = $('ajApi').value.trim(); E.siteUrl = $('ajSite').value.trim(); gravar({ apiUrl: E.apiUrl, siteUrl: E.siteUrl }); E.ajustes = false; render(); };
  if ((b = $('ajSair'))) b.onclick = function () { gravar({ token: null, usuario: null }); E.usuario = null; E.dados = null; E.ajustes = false; render(); };
  if ((b = $('lgOk'))) {
    var entrar = function () {
      $('lgOk').disabled = true; E.erro = '';
      api('login', { login: $('lgU').value, senha: $('lgS').value, origem: 'extensao' }).then(function (r) { E.usuario = r.usuario; receberSessao(r.sessao); if (r.sessao && r.sessao.nova) E.sesPop = { tipo: 'inicio' }; E.dados = null; buscar(true); sincronizarAssinaturas(); render(); carregarDia(); })
        .catch(function (e) { E.erro = e.message; render(); });
    };
    b.onclick = entrar; $('lgS').onkeydown = function (ev) { if (ev.key === 'Enter') entrar(); };
  }
  if ((b = $('tentar'))) b.onclick = function () { buscar(true); };
  if ((b = $('tmOk'))) b.onclick = function () {
    var t = $('tmT').value.replace(/\D/g, ''); if (t.length < 10) return;
    E.telManual[E.conversa.nome] = t; gravar({ telManual: E.telManual }); buscar(true);
  };
  if ((b = $('avisoX'))) b.onclick = function () { E.aviso = ''; render(); };
  if ((b = $('notaCrm'))) b.onclick = function () { notaCrm(E.dados.cliente, true); };
  if ((b = $('tmPerfil'))) b.onclick = function () { lerPerfil(true); };
  if ((b = $('cdOk'))) b.onclick = function () {
    var bt = this; bt.disabled = true;
    api('crmCadastrar', { cliente: { nome: $('cdN').value, telefone: $('cdT').value, origem: $('cdO').value }, confirmarParecido: E.confirmarParecido }).then(function (r) { E.confirmarParecido = false; E.dados = r; render(); carregarDia(); if (r.cliente) notaCrm(r.cliente); })
      .catch(function (e) {
        bt.disabled = false;
        if (/nome parecido/.test(e.message)) { E.confirmarParecido = true; bt.textContent = 'Não é a mesma pessoa, cadastrar'; }
        $('cdE').innerHTML = '<div class="dup forte" style="margin-top:8px">⚠ ' + esc(e.message) + '</div>';
      });
  };
  if ((b = $('fFase'))) {
    var d = E.dados, cfg = d.config, n = d.negocio || {};
    var motivo = function () {
      var f = $('fFase').value, l = f === 'Fechado sem sucesso' ? cfg.motivosPerda : f === 'Lead Futuro [FRIO]' ? cfg.motivosFuturo : null;
      $('fMotW').hidden = !l || f === n.fase; if (!l) return;
      $('fMotL').textContent = f === 'Fechado sem sucesso' ? 'Motivo da perda' : 'Motivo de deixar para o futuro';
      $('fMot').innerHTML = '<option value="">Escolha…</option>' + l.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
    };
    b.onchange = function () { $('fSt').innerHTML = (cfg.status[this.value] || []).map(function (s) { return '<option>' + esc(s) + '</option>'; }).join(''); motivo(); };
    motivo();
    var salvarFase = function () {
      var req = { clienteId: d.cliente.id, status: $('fSt').value };
      if ($('fFase').value) req.fase = $('fFase').value;
      if (!$('fMotW').hidden) { req.motivo = $('fMot').value; if (!req.motivo) { $('fAuto').textContent = 'Escolha o motivo para salvar.'; return; } }
      $('fAuto').textContent = 'Salvando…';
      api('crmMudar', req).then(function (r) { E.dados = r; render(); }).catch(function (e) { $('fAuto').textContent = ''; $('fE').textContent = e.message; });
    };
    var mudouFase = b.onchange;
    b.onchange = function () { mudouFase.call(this); salvarFase(); };
    $('fSt').onchange = salvarFase;
    $('fMot').onchange = salvarFase;
  }
  if (E.dados && E.dados.cliente && E.dados.config) ligarCliente();
  if ((b = $('cmOk'))) b.onclick = function () {
    var bt = this, txt = $('cmT').value; bt.disabled = true;
    var men = (E.dados.equipe || []).filter(function (u) { return txt.indexOf('@' + u.nome) >= 0 || txt.indexOf('@' + u.nome.split(' ')[0]) >= 0; }).map(function (u) { return u.id; });
    api('crmComentar', { clienteId: E.dados.cliente.id, texto: txt, mencoes: men }).then(function (r) { E.dados = r; render(); }).catch(function (e) { bt.disabled = false; $('cmE').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-orc]').forEach(function (x) { x.onclick = function () { abrirSite('#/proposta?orc=' + encodeURIComponent(x.dataset.orc)); }; });
  raiz.querySelectorAll('[data-orcpdf]').forEach(function (x) { x.onclick = function () { abrirSite('#/proposta?orc=' + encodeURIComponent(x.dataset.orcpdf) + '&pdf=1'); }; });
  raiz.querySelectorAll('[data-orced]').forEach(function (x) { x.onclick = function () {
    var o = (E.dados.orcamentos || []).filter(function (y) { return y.id === x.dataset.orced; })[0]; if (!o || !o.calc) return;
    E.calcOrc = o; E.calc = JSON.parse(JSON.stringify(o.calc));
    E.calc.comodos = E.calc.comodos.map(function (c) { return { nome: c.nome, largura: String(c.m2).replace('.', ','), altura: '', pecas: '1' }; });
    E.calc.valorM2 = String(E.calc.valorM2).replace('.', ','); E.calc.desconto = E.calc.desconto ? String(E.calc.desconto).replace('.', ',') : '';
    E.calcRes = null; E.tela = 'calc'; render(); carregarCalcCfg();
  }; });
  ligarAnexos(); ligarProcurar();
  if ((b = $('novoOrc'))) b.onclick = function () { abrirSite('#/proposta?cliente=' + encodeURIComponent(E.dados.cliente.id)); };
  if ((b = $('abrirCalc'))) b.onclick = function () { E.tela = 'calc'; if (!E.calc || E.calcOrc) { E.calc = novoCalc(); E.calcOrc = null; E.calcRes = null; } render(); carregarCalcCfg(); };
  if ((b = $('verHist'))) b.onclick = function () { E.historico = true; gravar({ historico: true }); render(); colherMensagens(); subirMensagens(true); };
  if ((b = $('verCrm'))) b.onclick = function () { abrirSite('#/crm?cliente=' + encodeURIComponent(E.dados.cliente.id)); };
  if ((b = $('abrirCrm'))) b.onclick = function () { abrirSite('#/crm?cliente=' + encodeURIComponent(E.dados.cliente.id)); };
  ligarAssinatura();
}

function hojeMais(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function ligarCliente() {
  var d = E.dados, n = d.negocio || {}, cid = d.cliente.id, tipo = n.proximoTipo || '';
  var mudar = function (req, bt, errId) { req.clienteId = cid; if (bt) bt.disabled = true; return api('crmMudar', req).then(function (r) { E.dados = r; render(); }).catch(function (e) { if (bt) bt.disabled = false; var el = $(errId || 'pxE'); if (el) el.textContent = e.message; }); };
  raiz.querySelectorAll('[data-passo]').forEach(function (cb) { cb.onchange = function () { cb.disabled = true; mudar({ passo: { item: cb.dataset.passo, feito: cb.checked } }); }; });
  raiz.querySelectorAll('[data-funil]').forEach(function (b) { b.onclick = function () {
    var f = b.dataset.funil; if (f === n.fase) return;
    var l = Array.prototype.slice.call(raiz.querySelectorAll('[data-funil]')), k = l.indexOf(b);
    l.forEach(function (x, j) { x.className = j < k ? 'f' : j === k ? 'a' : ''; });
    mudar({ clienteId: cid, fase: f, status: ((d.config.status || {})[f] || [''])[0] }, null, 'fE');
  }; });
  raiz.querySelectorAll('[data-star]').forEach(function (b) { b.onclick = function () { var v = +b.dataset.star; mudar({ prioridade: (n.prioridade || 0) === v ? v - 1 : v }); }; });
  raiz.querySelectorAll('[data-tipo]').forEach(function (b) { b.onclick = function () { tipo = tipo === b.dataset.tipo ? '' : b.dataset.tipo; raiz.querySelectorAll('[data-tipo]').forEach(function (x) { x.classList.toggle('on', x.dataset.tipo === tipo); }); if (!$('fPx').value) $('fPx').value = tipo; }; });
  raiz.querySelectorAll('[data-dias]').forEach(function (b) { b.onclick = function () { $('fPxD').value = hojeMais(+b.dataset.dias); }; });
  var b = $('pxOk'); if (b) b.onclick = function () {
    var t = $('fPx').value.trim(), dt = $('fPxD').value;
    if (!t && !tipo) { $('pxE').textContent = 'Escolha o tipo ou escreva o que fazer.'; return; }
    if (!dt) { $('pxE').textContent = 'Escolha a data.'; return; }
    mudar({ proximoPasso: t || tipo, proximoPassoEm: dt, proximoTipo: tipo, proximoResponsavelId: $('pxR') ? $('pxR').value : '' }, this);
  };
  if ((b = $('pxFeita'))) b.onclick = function () { mudar({ concluirProxima: true, feitaPorId: $('pxFp') ? $('pxFp').value : '' }, this); };
  if ((b = $('pxNao'))) b.onclick = function () { var mo = prompt('Por que não foi realizada? (opcional)'); if (mo === null) return; mudar({ naoRealizada: true, motivo: mo }, this); };
  if ((b = $('liOk'))) b.onclick = function () {
    var bt = this; bt.disabled = true;
    api('crmLigacao', { clienteId: cid, resultado: $('liR').value }).then(function (r) { E.dados = r; render(); }).catch(function (e) { bt.disabled = false; $('liE').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-men]').forEach(function (x) { x.onclick = function () { var ta = $('cmT'); ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + '@' + x.dataset.men + ' '; ta.focus(); }; });
}

/* ---------- conversa aberta → cliente ---------- */
var seqBusca = 0;
function lerPerfil(manual) {
  var c = E.conversa; if (!c || c.grupo) return;
  if (!manual && E.perfilTentado[c.chave]) return;
  /* ler o perfil abre a gaveta do contato e tira o cursor da caixa: no automático, só quando a pessoa não está escrevendo */
  if (!manual && W.digitando && W.digitando()) { E.perfilDepois = c.chave; return; }
  E.perfilDepois = '';
  E.perfilTentado[c.chave] = 'lendo'; render();
  W.lerTelefoneDoPerfil().then(function (tel) {
    E.perfilTentado[c.chave] = 'feito';
    if (E.conversa !== c) return;
    if (tel && tel.length >= 10) { E.telManual[c.nome] = tel; gravar({ telManual: E.telManual }); buscar(true); } else render();
  });
}
function buscar(forcar) {
  var c = E.conversa;
  if (!E.usuario) { if (!temFoco()) render(); return; } /* tela de login não depende da conversa: não apaga o que está sendo digitado */
  if (!c || c.grupo) { render(); return; }
  var tel = c.telefone || E.telManual[c.nome] || '';
  if (!tel) {
    /* sem número na conversa: primeiro tenta pelo nome salvo no WhatsApp; se não achar, lê o perfil do contato */
    E.dados = null; render();
    var meu0 = ++seqBusca;
    api('crmBuscar', { nome: c.nome, porNome: true }).then(function (r) {
      if (meu0 !== seqBusca || E.conversa !== c) return;
      if (r.cliente && !r.restrito && r.cliente.telefone) { E.telManual[c.nome] = String(r.cliente.telefone).replace(/\D/g, ''); gravar({ telManual: E.telManual }); E.dados = r; render(); if (E.historico) carregarConv(); return; }
      lerPerfil(false);
    }).catch(function () { lerPerfil(false); });
    return;
  }
  var meu = ++seqBusca; E.carregando = true; E.erro = ''; if (forcar) E.dados = null; render();
  api('crmBuscar', { telefone: tel, nome: c.nome }).then(function (r) { if (meu !== seqBusca) return; E.carregando = false; E.dados = r; if (E.historico) carregarConv(); if (r.assinaturas && r.assinaturas.length && !E.assinaturas.length) { E.assinaturas = r.assinaturas; barraAssinatura(true); } render(); })
    .catch(function (e) { if (meu !== seqBusca) return; E.carregando = false; E.erro = e.message; render(); });
}
/* a mesma conversa às vezes "pisca" na leitura da página (o cabeçalho muda, mensagens novas entram, o número some por um instante).
   Só troca de conversa quando o nome muda, e só depois de ver a troca em duas leituras seguidas; o número achado fica guardado. */
var trocaVista = '';
function conversaEstavel() {
  var c = W.conversa(), a = E.conversa;
  if (a && c && c.nome === a.nome && c.grupo === a.grupo) {
    if (!c.telefone || c.telefone === a.telefone) { trocaVista = ''; return a; }
    if (!a.telefone) { a.telefone = c.telefone; a.chave = c.chave; trocaVista = ''; if (!E.dados || !E.dados.cliente) buscar(false); return a; }
  }
  var k = c ? c.nome + '|' + (c.grupo ? 'g' : '') : '';
  if (!a && c) { trocaVista = ''; return c; }           /* abriu a primeira conversa */
  if (trocaVista !== k) { trocaVista = k; return a; }   /* espera confirmar na próxima leitura */
  trocaVista = ''; return c;
}
setInterval(function () {
  var c = conversaEstavel(), k = c ? c.chave : '';
  if (E.perfilDepois && E.conversa && E.perfilDepois === E.conversa.chave && !W.digitando()) lerPerfil(false);
  if (k !== (E.conversa ? E.conversa.chave : '')) {
    E.conversa = c; E.dados = null; E.aviso = ''; E.conv = null; E.convQ = ''; E.convDesde = Date.now(); E.calc = null; E.calcRes = null; E.calcOrc = null; E.selMsg = null; E.salvoInfo = null; E.salvoNovas = 0; E.procura = null; E.confirmarParecido = false; if (E.tela === 'calc') E.tela = '';
    /* enquanto o painel está aberto num campo, não troca a tela no meio da digitação */
    buscar(true);
  }
  barraAssinatura(false);
}, 800);

/* ---------- assinatura ---------- */
function usarAssinatura(s) {
  s = String(s || '').trim().slice(0, 60); if (!s) return;
  E.assinatura = s; E.assinaturas = [s].concat(E.assinaturas.filter(function (x) { return x !== s; })).slice(0, 5);
  gravar({ assinatura: s, assinaturas: E.assinaturas }); sincronizarAssinaturas(); barraAssinatura(true); render();
}
function sincronizarAssinaturas() { if (E.usuario) api('crmAssinaturas', { assinaturas: E.assinaturas }).catch(function () {}); }
/* a assinatura agora fica no painel; tira a barra antiga de cima da caixa de mensagem, se ainda existir */
function barraAssinatura() { var v = document.getElementById('sommar-assinatura'); if (v) v.remove(); }
/* no envio (Enter ou botão), põe a assinatura no começo e envia de novo */
var reenviando = false;
/* assinatura em uma linha só; a mensagem começa sempre na linha de baixo */
function prefixo() { return '*' + E.assinatura + ':*'; }
/* põe a assinatura (linha própria, em negrito) e envia; se o WhatsApp não aceitar a quebra, avisa em vez de mandar torto */
function assinarEEnviar() {
  W.prefixar(prefixo(), true).then(function (ok) {
    if (!ok) { E.aviso = 'Não consegui pôr a assinatura numa linha só. Confira a mensagem e envie de novo (Shift+Enter depois da assinatura).'; render(); return; }
    setTimeout(function () { reenviando = true; var b = W.botaoEnviar(); if (b) b.click(); reenviando = false; }, 40);
  });
}
function precisaAssinar() {
  if (reenviando || !E.assinaturaLigada || !E.assinatura) return false;
  var t = W.textoCaixa(); return !!t && (t.indexOf(prefixo().trim()) !== 0 || !W.assinaturaOk(prefixo()));
}
document.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
  var cx = W.caixa(); if (!cx || !cx.contains(ev.target)) return;
  if (!precisaAssinar()) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  assinarEEnviar();
}, true);
document.addEventListener('click', function (ev) {
  var b = W.botaoEnviar(); if (!b || !b.contains(ev.target)) return;
  if (!precisaAssinar()) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  assinarEEnviar();
}, true);

/* ---------- toques: cada mensagem enviada vai para a fila; a fila sobe a cada 30 s ---------- */
W.observarEnvios(function (m) {
  var c = E.conversa, tel = m.numero || (c && (c.telefone || E.telManual[c.nome])) || '';
  if (!tel) return;
  var rapida = E.rapidaAte > Date.now(); if (rapida) E.rapidaAte = 0;
  E.fila.push({ telefone: tel, id: m.id, hash: hashTexto(m.texto), rapida: rapida, em: m.em });
  gravar({ fila: E.fila });
});
function subirFila() {
  if (!E.usuario || !E.fila.length) return;
  var lote = E.fila.slice(0, 200);
  api('crmToques', { itens: lote }).then(function () {
    E.fila = E.fila.slice(lote.length); gravar({ fila: E.fila }); carregarDia();
    if (E.dados && E.dados.cliente) buscarSilencioso();
  }).catch(function () { /* fica na fila e tenta de novo */ });
}
function buscarSilencioso() {
  var c = E.conversa, tel = c && (c.telefone || E.telManual[c.nome]); if (!tel) return;
  var foco = raiz.activeElement; if (foco && /INPUT|TEXTAREA|SELECT/.test(foco.tagName)) return; /* não atrapalha quem está digitando no painel */
  api('crmBuscar', { telefone: tel }).then(function (r) { E.dados = r; render(); }).catch(function () {});
}
setInterval(subirFila, 30000);
setInterval(carregarDia, 120000);
setInterval(function () { if (E.agAberto) carregarAgenda(); }, 180000);
window.addEventListener('beforeunload', subirFila);

/* ---------- início ---------- */
ler(['fimDia', 'agAberto', 'agPeriodo', 'historico', 'lado', 'notas', 'usuario', 'token', 'largura', 'aberto', 'apiUrl', 'siteUrl', 'telManual', 'assinatura', 'assinaturas', 'assinaturaLigada', 'fila']).then(function (st) {
  E.usuario = st.token ? st.usuario : null; E.fimDiaVisto = st.fimDia || '';
  E.largura = LARG[st.largura] ? st.largura : 'media'; E.aberto = st.aberto !== false;
  E.lado = LADOS[st.lado] ? st.lado : 'direita'; E.notas = st.notas || {}; E.historico = !!st.historico; E.agAberto = !!st.agAberto; E.agPeriodo = st.agPeriodo === 'semana' ? 'semana' : 'hoje';
  E.apiUrl = st.apiUrl || SX_CONFIG.apiUrl; E.siteUrl = st.siteUrl || SX_CONFIG.siteUrl;
  if (!st.apiUrl) gravar({ apiUrl: E.apiUrl });
  E.telManual = st.telManual || {}; E.assinatura = st.assinatura || ''; E.assinaturas = st.assinaturas || [];
  E.assinaturaLigada = st.assinaturaLigada !== false; E.fila = st.fila || [];
  document.documentElement.appendChild(host); document.documentElement.appendChild(hostAg);
  render(); carregarDia(); if (E.agAberto) carregarAgenda();
});

/* ---------- atualizar tudo (botão ↻) ---------- */
function atualizarTudo() {
  E.midias = null; E.conv = null;
  subirFila(); subirMensagens(true); carregarDia(); buscar(false);
  if (E.tela === 'midias') carregarMidias();
}

/* ---------- histórico da conversa ---------- */
function telAtual() { var c = E.conversa; return c && !c.grupo ? (c.telefone || E.telManual[c.nome] || '') : ''; }
function telParaSalvar() {
  var t = telAtual(); if (t) return t;
  var d = E.dados; return d && d.cliente && !d.restrito && d.cliente.telefone ? String(d.cliente.telefone).replace(/\D/g, '') : '';
}
function colherMensagens(forcar) {
  var c = E.conversa, tel = telParaSalvar();
  if (!E.usuario || !c || !tel || (!forcar && Date.now() - E.convDesde < 2000)) return 0; /* espera a conversa nova acabar de abrir */
  var agora = W.conversa(); if (agora && agora.chave !== c.chave) return 0;
  var n = 0;
  W.lerMensagens().forEach(function (m) {
    if (E.msgVistas[m.id] && !forcar) return;
    if (E.msgVistas[m.id] && E.filaMsg.some(function (x) { return x.id === m.id; })) return;
    E.msgVistas[m.id] = true; n++;
    E.filaMsg.push({ telefone: tel, id: m.id, de: m.de, em: m.em, autor: m.autor, texto: m.texto, tipo: m.tipo });
  });
  return n;
}
/* botão Salvar conversa: carrega as mensagens antigas rolando para cima, salva tudo e depois só o que é novo */
function salvarConversaToda() {
  var tel = telParaSalvar();
  if (!tel) { E.salvoInfo = { erro: 'Ainda não sei o telefone desta conversa. Ligue a conversa a um cliente primeiro.' }; redesenharHist(); render(); return; }
  E.salvoInfo = { salvando: true, passo: 0 }; redesenharHist();
  colherMensagens(true);
  W.carregarAntigas(25, function (k, fim) { colherMensagens(true); if (!fim) { E.salvoInfo = { salvando: true, passo: k }; redesenharHist(); } })
    .then(function () { colherMensagens(true); E.salvoNovas = 0; subirMensagens(true, true); });
}
var subindoMsg = false;
function subirMensagens(depoisRecarregar, avisar) {
  if (!E.usuario || !E.filaMsg.length || subindoMsg) {
    if (avisar && !subindoMsg) { E.salvoInfo = { em: new Date(), novas: E.salvoNovas || 0 }; redesenharHist(); }
    if (depoisRecarregar) carregarConv(); return;
  }
  var tel = E.filaMsg[0].telefone, lote = E.filaMsg.filter(function (m) { return m.telefone === tel; }).slice(0, 300);
  subindoMsg = true;
  api('crmMensagens', { telefone: tel, itens: lote }).then(function (r) {
    subindoMsg = false; E.salvoNovas = (E.salvoNovas || 0) + ((r && r.novas) || 0);
    var ids = {}; lote.forEach(function (m) { ids[m.id] = true; });
    E.filaMsg = E.filaMsg.filter(function (m) { return !ids[m.id]; });
    E.salvoInfo = { em: new Date(), novas: E.salvoNovas };
    if (E.filaMsg.length) subirMensagens(depoisRecarregar, avisar); else { if (depoisRecarregar) carregarConv(); else redesenharHist(); }
  }).catch(function (e) {
    subindoMsg = false;
    /* mostra o erro (ex.: servidor sem a versão nova do Codigo.js) em vez de falhar calado */
    E.salvoInfo = { erro: /desconhecid|unknown/i.test(e.message) ? 'O servidor ainda não tem a versão nova. Cole o Codigo.js novo no Apps Script e publique.' : e.message };
    redesenharHist();
  });
}
function carregarConv() {
  var d = E.dados; if (!E.historico || !d || !d.cliente || d.restrito) { redesenharHist(); return; }
  var cid = d.cliente.id;
  api('crmConversa', { clienteId: cid, limite: 1500 }).then(function (r) { if (E.dados && E.dados.cliente && E.dados.cliente.id === cid) { E.conv = r.mensagens || []; redesenharHist(); } }).catch(function () {});
}
function redesenharHist() { var box = raiz.getElementById('histBox'); if (!box) return; var q = raiz.getElementById('histQ'), foco = q && raiz.activeElement === q; box.innerHTML = telaHist(); ligarHist(); var hl = raiz.getElementById('histL'); if (hl && !E.convQ) hl.scrollTop = hl.scrollHeight; if (foco) { var q2 = raiz.getElementById('histQ'); q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } }
function bolhas(l, q) {
  var nq = norm(q || ''), dia = '';
  var xs = l.filter(function (m) { return !nq || norm(m.texto).indexOf(nq) >= 0; });
  if (!xs.length) return '<p class="mut" style="text-align:center">' + (nq ? 'Nada encontrado.' : 'Nenhuma mensagem salva ainda.') + '</p>';
  var TIPOS = { imagem: '📷 Foto', video: '🎬 Vídeo', audio: '🎤 Áudio', pdf: '📄 PDF', documento: '📄 Documento', figurinha: 'Figurinha' };
  return xs.map(function (m) {
    var d = String(m.em || '').slice(0, 10), h = '';
    if (d !== dia) { dia = d; h = '<div class="bd">' + (d ? d.split('-').reverse().join('/') : 'sem data') + '</div>'; }
    var sel = E.selMsg && E.selMsg[m.id], lado = m.de === 'eu' ? 'eu' : 'ele', obs = m.obs || [], ab = E.obsAberta[m.id], gestao = E.usuario && E.usuario.papel === 'diretor' && !E.selMsg && m.clienteOk !== false;
    var extra = (gestao ? '<button class="oa" data-obsadd="' + esc(m.id) + '" title="Observação da gestão nesta mensagem">＋ obs.</button>' : '');
    var depois = (obs.length ? '<button class="ot ' + lado + '" data-obst="' + esc(m.id) + '">💬 ' + obs.length + ' obs. da gestão ' + (ab ? '▴' : '▾') + '</button>' : '') +
      (obs.length && ab ? '<div class="ob ' + lado + '">' + obs.map(function (o) { return '<div><b>' + esc(o.por || '') + '</b> <span>' + esc(String(o.em || '').slice(0, 10).split('-').reverse().join('/')) + '</span>' + (gestao ? '<button class="ox" data-obsx="' + esc(o.id) + '" title="Excluir">✕</button>' : '') + '<p>' + esc(o.texto || '').replace(/\n/g, '<br>') + '</p></div>'; }).join('') + '</div>' : '') +
      (E.obsNova === m.id ? '<div class="ob ' + lado + '"><textarea id="obsT" rows="2" placeholder="Observação para o vendedor"></textarea><div class="row" style="justify-content:flex-end;gap:4px"><button class="btn" data-obscancel>Cancelar</button><button class="btn pri" data-obssalvar="' + esc(m.id) + '">Salvar</button></div></div>' : '');
    return h + '<div class="bo ' + lado + (sel ? ' sel' : '') + '"' + (gestao ? ' data-obsclick="' + esc(m.id) + '" title="Clique para comentar esta mensagem (gestão)"' : '') + '"' + (E.selMsg ? ' data-selm="' + esc(m.id) + '" style="cursor:pointer"' : '') + '>' + (E.selMsg ? '<input type="checkbox"' + (sel ? ' checked' : '') + ' tabindex="-1">' : '') + (m.de === 'eu' && m.autor ? '<small>' + esc(m.autor) + '</small>' : '') + (m.tipo && m.tipo !== 'texto' ? '<i' + (m.tipo === 'audio' ? ' class="au"' : '') + '>' + esc(m.tipo === 'audio' ? (lado === 'eu' ? '🎤 Áudio enviado' : '🎤 O cliente enviou um áudio') : (TIPOS[m.tipo] || m.tipo)) + '</i>' : '') +
      '<span>' + esc(m.texto || '').replace(/\n/g, '<br>') + '</span><em>' + esc(String(m.em || '').slice(11, 16)) + (lado === 'eu' ? ' <b class="tk">✓✓</b>' : '') + '</em>' + extra + '</div>' + depois;
  }).join('');
}
function mensagensHist() {
  var por = {}; (E.conv || []).forEach(function (m) { por[m.id] = m; }); E.filaMsg.forEach(function (m) { if (!por[m.id] && m.telefone === telParaSalvar()) por[m.id] = m; });
  return Object.keys(por).map(function (k) { return por[k]; }).sort(function (a, b) { return String(a.em).localeCompare(String(b.em)); });
}
function telaHist() {
  var d = E.dados, c = E.conversa;
  var podeAnexar = d && d.cliente && !d.restrito;
  var cab = '<div class="hh"><div class="row" style="justify-content:space-between"><b>💬 Histórico salvo</b><span class="row" style="gap:4px"><button class="btn pri" id="histSalvar" title="Salva a conversa aberta (rola para cima para pegar as antigas) e depois só o que for novo">💾 Salvar conversa</button><button class="btn" id="histAt" title="Ler as mensagens novas da conversa e atualizar">↻</button>' +
    (podeAnexar ? '<button class="btn' + (E.selMsg ? ' pri' : '') + '" id="histSel" title="Escolher mensagens para anexar no CRM">' + (E.selMsg ? 'Cancelar' : 'Selecionar') + '</button>' : '') + '<button class="x2" id="histX" title="Fechar o histórico">✕</button></span></div>' +
    (E.selMsg ? '<div class="row"><span class="mut" style="flex:1">' + Object.keys(E.selMsg).length + ' selecionada(s). Clique nas mensagens.</span><button class="btn pri" id="histAnx">Anexar ao CRM</button></div>' : '');
  if (!c || c.grupo) return cab + '</div><div class="hl"><p class="mut">Abra a conversa de um cliente.</p></div>';
  /* o que já está no CRM + o que está na tela agora e ainda não subiu */
  var l = mensagensHist();
  var nota = !d || !d.cliente ? 'As mensagens desta tela já ficam guardadas pelo telefone. Cadastre o cliente para ver tudo aqui e no CRM.' : d.restrito ? 'Cliente de outra pessoa: o histórico fica só com ela e a Diretoria.' : l.length + ' mensagens · salvo no CRM (aba Conversa). Salva sozinho a cada 20 s; 💾 Salvar conversa pega também as mensagens antigas.';
  if (d && d.restrito) l = [];
  var si = E.salvoInfo, linhaSalvo = !si ? '' : si.erro ? '<span class="err">⚠ ' + esc(si.erro) + '</span>' : si.salvando ? '<span class="mut">Carregando mensagens antigas… (' + si.passo + ')</span>' :
    !si.em ? '' : '<span class="ok">✓ Salvo às ' + ('0' + si.em.getHours()).slice(-2) + ':' + ('0' + si.em.getMinutes()).slice(-2) + (si.novas ? ' · ' + si.novas + ' mensagem(ns) nova(s)' : ' · tudo já estava salvo') + '</span>';
  cab += linhaSalvo ? '<div style="font-size:11.5px">' + linhaSalvo + '</div>' : '';
  return cab + '<input id="histQ" placeholder="Procurar na conversa" value="' + esc(E.convQ) + '"><span class="mut" style="font-size:11px">' + esc(nota) + '</span></div><div class="hl" id="histL">' + (E.conv == null && d && d.cliente && !d.restrito ? '<p class="mut">Carregando…</p>' : bolhas(l, E.convQ)) + '</div>';
}
function ligarObs() {
  var cid = E.dados && E.dados.cliente && E.dados.cliente.id;
  var manterTopo = function () { var hl = raiz.getElementById('histL'), top = hl ? hl.scrollTop : 0; E.convQ = E.convQ || ''; redesenharHist(); var h2 = raiz.getElementById('histL'); if (h2) h2.scrollTop = top; };
  raiz.querySelectorAll('[data-obst]').forEach(function (b) { b.onclick = function () { E.obsAberta[b.dataset.obst] = !E.obsAberta[b.dataset.obst]; manterTopo(); }; });
  raiz.querySelectorAll('[data-obsclick]').forEach(function (b) { b.onclick = function (ev) { if (ev.target.closest('button') || String(window.getSelection && window.getSelection()) ) return; E.obsNova = E.obsNova === b.dataset.obsclick ? '' : b.dataset.obsclick; manterTopo(); var t = raiz.getElementById('obsT'); if (t) t.focus(); }; });
  raiz.querySelectorAll('[data-obsadd]').forEach(function (b) { b.onclick = function () { E.obsNova = E.obsNova === b.dataset.obsadd ? '' : b.dataset.obsadd; manterTopo(); var t = raiz.getElementById('obsT'); if (t) t.focus(); }; });
  var cc = raiz.querySelector('[data-obscancel]'); if (cc) cc.onclick = function () { E.obsNova = ''; manterTopo(); };
  var sv = raiz.querySelector('[data-obssalvar]');
  if (sv) sv.onclick = function () {
    var t = raiz.getElementById('obsT').value.trim(), id = sv.dataset.obssalvar; if (!t || !cid) return; sv.disabled = true;
    api('crmObsMsg', { clienteId: cid, msgId: id, texto: t }).then(function (r) {
      (E.conv || []).forEach(function (m) { m.obs = r.obs[m.id] || []; }); E.obsNova = ''; E.obsAberta[id] = true; manterTopo();
    }).catch(function (e) { sv.disabled = false; E.salvoInfo = { erro: e.message }; manterTopo(); });
  };
  raiz.querySelectorAll('[data-obsx]').forEach(function (b) { b.onclick = function () {
    b.disabled = true;
    api('crmExcluirEvento', { eventoId: b.dataset.obsx }).then(function () { (E.conv || []).forEach(function (m) { m.obs = (m.obs || []).filter(function (o) { return o.id !== b.dataset.obsx; }); }); manterTopo(); })
      .catch(function (e) { b.disabled = false; E.salvoInfo = { erro: e.message }; manterTopo(); });
  }; });
}
function ligarHist() {
  ligarObs();
  var x = raiz.getElementById('histX'); if (x) x.onclick = function () { E.historico = false; gravar({ historico: false }); render(); };
  var q = raiz.getElementById('histQ'); if (q) q.oninput = function () { E.convQ = q.value; redesenharHist(); };
  var at = raiz.getElementById('histAt'); if (at) at.onclick = function () { at.textContent = '…'; E.convDesde = 0; E.salvoNovas = 0; colherMensagens(true); subirMensagens(true, true); };
  var sv = raiz.getElementById('histSalvar'); if (sv) sv.onclick = function () { sv.disabled = true; salvarConversaToda(); };
  var se = raiz.getElementById('histSel'); if (se) se.onclick = function () { E.selMsg = E.selMsg ? null : {}; redesenharHist(); };
  raiz.querySelectorAll('[data-selm]').forEach(function (el) { el.onclick = function () { var id = el.dataset.selm; if (E.selMsg[id]) delete E.selMsg[id]; else E.selMsg[id] = true; var hl = raiz.getElementById('histL'), top = hl ? hl.scrollTop : 0; redesenharHist(); var hl2 = raiz.getElementById('histL'); if (hl2) hl2.scrollTop = top; }; });
  var ax = raiz.getElementById('histAnx'); if (ax) ax.onclick = function () {
    var ids = E.selMsg || {}, todas = mensagensHist().filter(function (m) { return ids[m.id]; });
    if (!todas.length) return;
    var txt = 'Trecho da conversa no WhatsApp:\n' + todas.map(function (m) { return '[' + String(m.em || '').slice(0, 16).replace('T', ' ').split(' ').map(function (p, i) { return i ? p : p.split('-').reverse().join('/'); }).join(' ') + '] ' + (m.de === 'eu' ? (m.autor || 'Nós') : (E.dados.cliente.nome || 'Cliente')) + ': ' + (m.texto || (m.tipo ? '(' + m.tipo + ')' : '')); }).join('\n');
    ax.disabled = true;
    api('crmComentar', { clienteId: E.dados.cliente.id, texto: txt.slice(0, 5000), mencoes: [] }).then(function (r) { E.dados = r; E.selMsg = null; E.aviso = 'Trecho anexado à linha do tempo do CRM.'; render(); }).catch(function (e) { ax.disabled = false; E.aviso = e.message; render(); });
  };
}
setInterval(function () { colherMensagens(); }, 4000);
setInterval(function () { subirMensagens(E.historico); }, 20000);

/* ---------- MÍDIAS: mensagens rápidas, fotos, vídeos e PDFs ---------- */
var ICONE = { texto: '💬', imagem: '🖼️', video: '🎬', pdf: '📄', audio: '🎤', arquivo: '📎' };
var FILTROS = [['todos', 'Todas'], ['texto', 'Mensagens'], ['imagem', 'Fotos'], ['video', 'Vídeos'], ['pdf', 'PDFs'], ['arquivo', 'Outros']];
function carregarMidias() { api('crmMidias', {}).then(function (r) { E.midias = r; if (E.tela === 'midias' && !temFoco()) render(); }).catch(function (e) { E.midias = { erro: e.message, midias: [] }; if (E.tela === 'midias') render(); }); }
function telaMidias() {
  var r = E.midias;
  var h = '<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Mídias e mensagens rápidas</h3><button class="btn" id="mdVoltar">← Voltar</button></div>' +
    '<p class="mut">Clique em <b>Inserir</b> para pôr o texto na caixa de mensagem, ou em <b>Enviar</b> para anexar o arquivo na conversa aberta. Você confere e envia.</p>' +
    '<div class="tabs">' + FILTROS.map(function (f) { return '<button class="chip' + (E.midiaFiltro === f[0] ? ' on' : '') + '" data-mf="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
    '<input id="mdQ" placeholder="Procurar" value="' + esc(E.midiaQ) + '" style="margin-top:8px"></div>';
  if (!r) return h + '<div class="card"><p class="mut" style="margin:0">Carregando…</p></div>';
  if (r.erro) return h + '<div class="card"><p class="err">' + esc(r.erro) + '</p></div>';
  var nq = norm(E.midiaQ);
  var l = (r.midias || []).filter(function (m) {
    var tp = m.tipo === 'audio' ? 'arquivo' : m.tipo;
    return (E.midiaFiltro === 'todos' || tp === E.midiaFiltro) && (!nq || norm(m.titulo + ' ' + m.texto).indexOf(nq) >= 0);
  });
  var grupo = function (esc0, tit) {
    var xs = l.filter(function (m) { return m.escopo === esc0; }); if (!xs.length) return '';
    return '<div class="card"><h3>' + tit + ' (' + xs.length + ')</h3>' + xs.map(function (m) {
      var pode = m.donoId === E.usuario.id || E.usuario.papel === 'diretor';
      return '<div class="md"><span class="ic">' + (ICONE[m.tipo] || '📎') + '</span><div class="tx"><b>' + esc(m.titulo) + '</b>' + (m.arquivo ? ' <span class="mut">· ' + esc(tam(m.arquivo.tamanho)) + '</span>' : '') + (m.texto ? '<p>' + esc(m.texto) + '</p>' : '') + '</div>' +
        '<div class="bt">' + (m.arquivo ? '<button class="btn pri" data-menv="' + esc(m.id) + '">Enviar</button>' : '') + (m.texto ? '<button class="btn' + (m.arquivo ? '' : ' pri') + '" data-mins="' + esc(m.id) + '">' + (m.arquivo ? 'Texto' : 'Inserir') + '</button>' : '') +
        (pode ? '<button class="x2" data-medit="' + esc(m.id) + '" title="Editar título, texto ou arquivo">✎ editar</button><button class="x2" data-mdel="' + esc(m.id) + '" title="Apagar">🗑 apagar</button>' : '') + '</div></div>' +
        (E.midiaEdit === m.id ? '<div class="card" style="margin:4px 0 8px;background:#f6fbfc"><label>Título<input id="meT" value="' + esc(m.titulo) + '"></label><label>Texto (mensagem rápida ou legenda)<textarea id="meX" rows="4">' + esc(m.texto || '') + '</textarea></label>' +
          '<label>' + (m.arquivo ? 'Trocar o arquivo (opcional)' : 'Anexar um arquivo (opcional)') + '<input id="meF" type="file"></label>' +
          (r.podeEquipe ? '<label>Para quem<select id="meE"><option value="equipe"' + (m.escopo === 'equipe' ? ' selected' : '') + '>Toda a equipe</option><option value="pessoal"' + (m.escopo !== 'equipe' ? ' selected' : '') + '>Só eu</option></select></label>' : '') +
          '<div class="row"><button class="btn pri" id="meOk" data-id="' + esc(m.id) + '">Salvar</button><button class="btn" id="meX0">Cancelar</button></div><div class="err" id="meE0"></div></div>' : '');
    }).join('') + '</div>';
  };
  h += grupo('equipe', 'Da equipe (Diretoria)') + grupo('pessoal', 'Minhas') + (l.length ? '' : '<div class="card"><p class="mut" style="margin:0">Nada aqui ainda.</p></div>');
  h += '<div class="card"><h3>Nova mídia</h3>' + (E.midiaNova ? '<label>Título<input id="mnT" placeholder="Ex.: Apresentação Nanolux, Vídeo da aplicação"></label>' +
    '<label>Texto (mensagem rápida ou legenda)<textarea id="mnX" rows="3"></textarea></label><label>Arquivo (foto, vídeo, PDF, até 25 MB)<input id="mnF" type="file"></label>' +
    (r.podeEquipe ? '<label>Para quem<select id="mnE"><option value="equipe">Toda a equipe</option><option value="pessoal">Só eu</option></select></label>' : '') +
    '<div class="row"><button class="btn pri" id="mnOk">Salvar</button><button class="btn" id="mnX0">Cancelar</button></div><div class="err" id="mnE0"></div>'
    : '<button class="btn" id="mnAbrir" style="width:100%">+ Adicionar mensagem rápida ou arquivo</button>') + '</div>';
  return h;
}
function tam(b) { b = +b || 0; return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
var cacheArq = {};
function arquivoDe(m) {
  if (cacheArq[m.id]) return Promise.resolve(cacheArq[m.id]);
  return api('crmBaixarMidia', { id: m.id }).then(function (r) {
    var bin = atob(r.base64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var f = new File([u8], r.nome, { type: r.mime }); cacheArq[m.id] = f; return f;
  });
}
function lerArquivoB64(f) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = function () { erro(new Error('Não consegui ler o arquivo.')); }; r.readAsDataURL(f); }); }
function ligarMidias() {
  var b, mid = function (id) { return (E.midias.midias || []).filter(function (x) { return x.id === id; })[0]; };
  if ((b = $('mdVoltar'))) b.onclick = function () { E.tela = ''; render(); };
  raiz.querySelectorAll('[data-mf]').forEach(function (x) { x.onclick = function () { E.midiaFiltro = x.dataset.mf; render(); }; });
  if ((b = $('mdQ'))) b.oninput = function () { E.midiaQ = this.value; var pos = this.selectionStart; render(); var q = $('mdQ'); q.focus(); q.setSelectionRange(pos, pos); };
  if ((b = $('mnAbrir'))) b.onclick = function () { E.midiaNova = true; render(); };
  if ((b = $('mnX0'))) b.onclick = function () { E.midiaNova = false; render(); };
  if ((b = $('mnOk'))) b.onclick = function () {
    var bt = this, f = $('mnF').files[0], req = { midia: { titulo: $('mnT').value, texto: $('mnX').value, escopo: $('mnE') ? $('mnE').value : 'pessoal' } };
    if (f && f.size > 25 * 1048576) { $('mnE0').textContent = 'O arquivo passa de 25 MB.'; return; }
    bt.disabled = true;
    (f ? lerArquivoB64(f).then(function (b64) { req.base64 = b64; req.nomeArquivo = f.name; req.tipoArquivo = f.type; }) : Promise.resolve())
      .then(function () { return api('crmSalvarMidia', req); })
      .then(function (r) { E.midias = r; E.midiaNova = false; render(); })
      .catch(function (e) { bt.disabled = false; $('mnE0').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-mins]').forEach(function (x) { x.onclick = function () {
    var m = mid(x.dataset.mins); if (!m) return;
    if (!W.caixa()) { E.aviso = 'Abra uma conversa para inserir a mensagem.'; E.tela = ''; render(); return; }
    W.inserirTexto(m.texto); E.rapidaAte = Date.now() + 10 * 60000; /* a próxima mensagem enviada conta como resposta rápida */
  }; });
  raiz.querySelectorAll('[data-menv]').forEach(function (x) { x.onclick = function () {
    var m = mid(x.dataset.menv); if (!m) return;
    x.disabled = true; x.textContent = '…';
    arquivoDe(m).then(function (f) {
      x.disabled = false; x.textContent = 'Enviar';
      if (W.caixa() && W.colarArquivo(f)) { E.rapidaAte = Date.now() + 10 * 60000; return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      E.aviso = 'Não consegui anexar direto. Baixei o arquivo: arraste-o para a conversa.'; E.tela = ''; render();
    }).catch(function (e) { x.disabled = false; x.textContent = 'Enviar'; E.aviso = e.message; render(); });
  }; });
  raiz.querySelectorAll('[data-medit]').forEach(function (x) { x.onclick = function () { E.midiaEdit = E.midiaEdit === x.dataset.medit ? '' : x.dataset.medit; render(); }; });
  if ((b = $('meX0'))) b.onclick = function () { E.midiaEdit = ''; render(); };
  if ((b = $('meOk'))) b.onclick = function () {
    var bt = this, m = mid(bt.dataset.id), f = $('meF').files[0]; if (!m) return;
    var req = { midia: { id: m.id, titulo: $('meT').value, texto: $('meX').value, atalho: m.atalho || '', escopo: $('meE') ? $('meE').value : m.escopo } };
    if (f && f.size > 25 * 1048576) { $('meE0').textContent = 'O arquivo passa de 25 MB.'; return; }
    bt.disabled = true;
    (f ? lerArquivoB64(f).then(function (b64) { req.base64 = b64; req.nomeArquivo = f.name; req.tipoArquivo = f.type; }) : Promise.resolve())
      .then(function () { return api('crmSalvarMidia', req); })
      .then(function (r) { delete cacheArq[m.id]; E.midias = r; E.midiaEdit = ''; render(); })
      .catch(function (e) { bt.disabled = false; $('meE0').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-mdel]').forEach(function (x) { x.onclick = function () {
    if (x.dataset.ok !== '1') { x.dataset.ok = '1'; x.textContent = 'confirmar?'; return; }
    api('crmApagarMidia', { id: x.dataset.mdel }).then(function (r) { E.midias = r; render(); }).catch(function (e) { E.aviso = e.message; render(); });
  }; });
}

/* ---------- calculadora de orçamento ---------- */
function n2(v) { return parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')) || 0; }
function n2s(v) { return String(v || '').indexOf(',') >= 0 ? n2(v) : parseFloat(v) || 0; }
function m2Comodo(x) { var alt = String(x.altura || '').trim() ? n2s(x.altura) : 1; return Math.round(n2s(x.largura) * alt * Math.max(1, n2s(x.pecas) || 1) * 100) / 100; }
function carregarCalcCfg() {
  if (E.calcCfg) return calcular();
  api('crmCalcConfig', {}).then(function (r) {
    E.calcCfg = r; var k = E.calc; if (k && !k.produto && r.produtos.length) { k.produto = r.produtos[0].id; k.valorM2 = String(r.produtos[0].valor); }
    if (E.tela === 'calc') render(); calcular();
  }).catch(function (e) { E.calcRes = { erro: e.message }; if (E.tela === 'calc') render(); });
}
function telaCalc() {
  var k = E.calc || (E.calc = novoCalc()), cfg = E.calcCfg, d = E.dados || {};
  var h = '<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">🧮 ' + (E.calcOrc ? 'Editar ' + esc(E.calcOrc.numero + ' ' + E.calcOrc.versao) : 'Orçamento' + (d.cliente && !d.restrito ? ' · ' + esc(d.cliente.nome) : '')) + '</h3><button class="btn" id="ccVoltar">← Voltar</button></div>';
  if (!cfg) return h + '<p class="mut">Carregando a tabela de preços…</p></div>';
  h += '<label style="margin-top:8px">Produto<select id="ccP">' + cfg.produtos.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === k.produto ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' +
    '<label>Valor do m² (R$)<input id="ccV" inputmode="decimal" value="' + esc(k.valorM2) + '"></label>' +
    '<h3 style="margin-top:10px">Cômodos</h3><div class="cm cmh"><span>Cômodo</span><span>Larg. (m)</span><span>Alt. (m)</span><span>Peças</span><span style="text-align:right">m²</span><span></span></div>' +
    k.comodos.map(function (x, i) {
      return '<div class="cm" data-cm="' + i + '"><input data-k="nome" value="' + esc(x.nome) + '" placeholder="Sala, quarto…"><input data-k="largura" inputmode="decimal" value="' + esc(x.largura) + '"><input data-k="altura" inputmode="decimal" value="' + esc(x.altura) + '"><input data-k="pecas" inputmode="numeric" value="' + esc(x.pecas) + '">' +
        '<span class="a" data-a="' + i + '">' + m2Comodo(x).toLocaleString('pt-BR') + '</span><button class="x2" data-cmx="' + i + '" title="Tirar">✕</button></div>';
    }).join('') +
    '<div class="row"><button class="btn" id="ccAdd">+ Cômodo</button><span class="mut">Já tem o m²? Ponha na largura e deixe a altura vazia.</span></div>' +
    '<div class="row" style="margin-top:8px"><label style="flex:1;margin:0">Desconto<input id="ccD" inputmode="decimal" value="' + esc(k.desconto) + '"></label><label style="width:80px;margin:0">Tipo<select id="ccDT"><option value="valor"' + (k.descTipo === 'valor' ? ' selected' : '') + '>R$</option><option value="pct"' + (k.descTipo === 'pct' ? ' selected' : '') + '>%</option></select></label></div>' +
    '<label style="margin-top:8px">Pagamento<select id="ccF">' + (cfg.formas || ['PIX']).map(function (f) { return '<option' + (f === k.forma ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></label>' +
    '<div id="ccRes">' + resCalc() + '</div>' +
    (E.calcOrc ? '<button class="btn pri" id="ccCriar" style="width:100%;margin-top:10px">Salvar como nova versão no sistema</button><p class="mut" style="margin:6px 0 0">Abre a plataforma com a ' + esc(E.calcOrc.versao) + ' copiada e estes cômodos e valores. Confira e clique em Salvar; a versão anterior continua no histórico.</p>' :
     d.cliente && !d.restrito ? '<button class="btn pri" id="ccCriar" style="width:100%;margin-top:10px">Criar orçamento no sistema</button><p class="mut" style="margin:6px 0 0">Abre a plataforma já com ' + esc(d.cliente.nome) + ', o telefone e estes cômodos.</p>' : '<p class="mut" style="margin:8px 0 0">Cadastre o cliente para criar o orçamento no sistema.</p>') + '</div>';
  return h;
}
function resCalc() {
  var r = E.calcRes; if (!r) return '';
  if (r.erro) return '<p class="err">' + esc(r.erro) + '</p>';
  var abaixo = r.precisaAutorizacao;
  return '<div class="res' + (abaixo ? ' au' : '') + '"><div class="kv"><span>Área total</span><b>' + m2(r.area) + '</b><span>Total</span><b>' + brl(r.total) + '</b>' + (r.desconto ? '<span>Desconto</span><b>− ' + brl(r.desconto) + '</b>' : '') +
    '<span>Valor final</span><b style="font-size:15px">' + brl(r.valorFinal) + '</b><span>m² efetivo</span><b class="' + (abaixo ? 'red' : '') + '">' + brl(r.m2Efetivo) + (r.refM2 ? ' <span class="mut">(mínimo ' + brl(r.refM2) + ')</span>' : '') + '</b></div>' +
    (abaixo ? '<p class="red" style="margin:6px 0 0;font-weight:700">Abaixo do mínimo: precisa de autorização da Diretoria.</p>' : '') + '</div>';
}
var tCalc = null, seqCalc = 0;
function calcular() {
  clearTimeout(tCalc);
  tCalc = setTimeout(function () {
    var k = E.calc; if (!k || !k.produto) return;
    var meu = ++seqCalc, req = { calc: { produto: k.produto, valorM2: n2s(k.valorM2), desconto: n2s(k.desconto), descTipo: k.descTipo, forma: k.forma, comodos: k.comodos.map(function (x) { return { nome: x.nome, m2: m2Comodo(x) }; }) } };
    api('crmCalcular', req).then(function (r) { if (meu !== seqCalc) return; E.calcRes = r; var box = raiz.getElementById('ccRes'); if (box) box.innerHTML = resCalc(); })
      .catch(function (e) { if (meu === seqCalc) { E.calcRes = { erro: e.message }; var box = raiz.getElementById('ccRes'); if (box) box.innerHTML = resCalc(); } });
  }, 400);
}
function ligarCalc() {
  var k = E.calc, b; if (!k) return;
  if ((b = $('ccVoltar'))) b.onclick = function () { E.tela = ''; if (E.calcOrc) { E.calcOrc = null; E.calc = null; E.calcRes = null; } render(); };
  if ((b = $('ccP'))) b.onchange = function () { k.produto = this.value; var p = (E.calcCfg.produtos || []).filter(function (x) { return x.id === k.produto; })[0]; if (p) { k.valorM2 = String(p.valor); $('ccV').value = k.valorM2; } calcular(); };
  if ((b = $('ccV'))) b.oninput = function () { k.valorM2 = this.value; calcular(); };
  if ((b = $('ccD'))) b.oninput = function () { k.desconto = this.value; calcular(); };
  if ((b = $('ccDT'))) b.onchange = function () { k.descTipo = this.value; calcular(); };
  if ((b = $('ccF'))) b.onchange = function () { k.forma = this.value; calcular(); };
  raiz.querySelectorAll('[data-cm] input').forEach(function (inp) { inp.oninput = function () {
    var i = +inp.closest('[data-cm]').dataset.cm, x = k.comodos[i]; x[inp.dataset.k] = inp.value;
    var a = raiz.querySelector('[data-a="' + i + '"]'); if (a) a.textContent = m2Comodo(x).toLocaleString('pt-BR'); calcular();
  }; });
  raiz.querySelectorAll('[data-cmx]').forEach(function (x) { x.onclick = function () { k.comodos.splice(+x.dataset.cmx, 1); if (!k.comodos.length) k.comodos.push(novoCalc().comodos[0]); render(); calcular(); }; });
  if ((b = $('ccAdd'))) b.onclick = function () { k.comodos.push({ nome: '', largura: '', altura: '', pecas: '1', m2: '' }); render(); var l = raiz.querySelectorAll('[data-cm] input[data-k="nome"]'); if (l.length) l[l.length - 1].focus(); };
  if ((b = $('ccCriar'))) b.onclick = function () {
    var calc = { produto: k.produto, valorM2: n2s(k.valorM2), desconto: n2s(k.desconto), descTipo: k.descTipo, forma: k.forma, comodos: k.comodos.map(function (x) { return { nome: x.nome || 'Cômodo', m2: m2Comodo(x) }; }).filter(function (x) { return x.m2 > 0; }) };
    if (!calc.comodos.length) { var box = raiz.getElementById('ccRes'); if (box) box.innerHTML = '<p class="err">Preencha pelo menos um cômodo com as medidas.</p>'; return; }
    if (E.calcOrc) abrirSite('#/proposta?orc=' + encodeURIComponent(E.calcOrc.id) + '&versao=1&calc=' + encodeURIComponent(JSON.stringify(calc)));
    else abrirSite('#/proposta?cliente=' + encodeURIComponent(E.dados.cliente.id) + '&calc=' + encodeURIComponent(JSON.stringify(calc)));
  };
}

/* ---------- procurar um cliente e ligar a conversa a ele (não precisa digitar de novo) ---------- */
function cardProcurar() {
  var p = E.procura || { q: '', lista: null };
  return '<div class="card"><h3>Já é cliente?</h3><p class="mut" style="margin-top:0">Procure pelo nome ou telefone e ligue esta conversa ao cliente. Da próxima vez ele abre sozinho.</p>' +
    '<input id="prQ" placeholder="Nome ou parte do telefone" value="' + esc(p.q) + '">' +
    '<div id="prL">' + listaProcura(p) + '</div></div>';
}
function listaProcura(p) {
  if (!p || p.lista == null) return '';
  if (!p.lista.length) return '<p class="mut" style="margin:6px 0 0">Nenhum cliente seu com esse nome.</p>';
  return p.lista.map(function (c) { return '<button class="pr" data-prc="' + esc(c.id) + '"><b>' + esc(c.nome) + '</b> <span class="mut">' + esc(c.telefone || '') + (c.fase ? ' · ' + esc(c.fase) : '') + '</span></button>'; }).join('');
}
var tProc = null;
function ligarProcurar() {
  var q = $('prQ'); if (!q) return;
  q.oninput = function () {
    var v = q.value; E.procura = { q: v, lista: E.procura ? E.procura.lista : null };
    clearTimeout(tProc);
    tProc = setTimeout(function () {
      api('crmProcurar', { q: v }).then(function (r) { if (!E.procura || E.procura.q !== v) return; E.procura.lista = r.clientes; var l = $('prL'); if (l) { l.innerHTML = listaProcura(E.procura); ligarProcura2(); } }).catch(function () {});
    }, 350);
  };
  ligarProcura2();
}
function ligarProcura2() {
  raiz.querySelectorAll('[data-prc]').forEach(function (b) { b.onclick = function () {
    var c = (E.procura.lista || []).filter(function (x) { return x.id === b.dataset.prc; })[0], conv = E.conversa; if (!c || !conv) return;
    E.telManual[conv.nome] = String(c.telefone || '').replace(/\D/g, ''); gravar({ telManual: E.telManual }); E.procura = null;
    if (E.telManual[conv.nome].length >= 10) buscar(true);
  }; });
}

/* ---------- anexos do cliente: enviar foto/arquivo e baixar (PDF do orçamento etc.) ---------- */
function cardAnexos(d) {
  var l = d.anexos || [];
  return '<div class="card"><h3>Anexos do cliente (' + l.length + ')</h3>' +
    l.slice(0, 12).map(function (e) { var a = e.arquivo || {}; return '<div class="ax"><span title="' + esc(a.nome || '') + '">' + ({ foto: '🖼️', pdf: '📄' }[a.categoria] || '📎') + ' ' + esc(a.nome || e.texto || 'arquivo') + ' <span class="mut">· ' + esc(quando(e.em)) + '</span></span><button class="btn" data-axb="' + esc(e.id) + '">Baixar</button></div>'; }).join('') +
    '<label style="margin:8px 0 4px">Anexar foto, PDF ou arquivo (até 20 MB)<input type="file" id="axF" multiple></label><input id="axT" placeholder="Descrição (opcional)">' +
    '<div class="err" id="axE"></div>' + (E.enviandoAnexo ? '<p class="mut" style="margin:4px 0 0">Enviando…</p>' : '') + '</div>';
}
function baixarBlob(u8, nome, tipo) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u8], { type: tipo || 'application/octet-stream' })); a.download = nome || 'arquivo'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
function ligarAnexos() {
  raiz.querySelectorAll('[data-axb]').forEach(function (b) { b.onclick = function () {
    b.disabled = true; b.textContent = '…';
    api('crmBaixarAnexo', { eventoId: b.dataset.axb }).then(function (r) {
      var bin = atob(r.base64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      baixarBlob(u8, r.nome, r.tipo); b.disabled = false; b.textContent = 'Baixar';
    }).catch(function (e) { b.disabled = false; b.textContent = 'Baixar'; var el = $('axE'); if (el) el.textContent = e.message; });
  }; });
  var f = $('axF'); if (!f) return;
  f.onchange = function () {
    var arqs = Array.prototype.slice.call(f.files || []), desc = ($('axT') && $('axT').value) || '', cid = E.dados.cliente.id;
    if (!arqs.length) return;
    var grande = arqs.filter(function (x) { return x.size > 20 * 1048576; })[0]; if (grande) { $('axE').textContent = grande.name + ' passa de 20 MB.'; return; }
    E.enviandoAnexo = true; render();
    arqs.reduce(function (p, x) { return p.then(function () { return lerArquivoB64(x).then(function (b64) { return api('crmAnexar', { clienteId: cid, base64: b64, nomeArquivo: x.name, tipoArquivo: x.type, texto: desc }); }).then(function (r) { E.dados = r; }); }); }, Promise.resolve())
      .then(function () { E.enviandoAnexo = false; E.aviso = arqs.length + ' anexo(s) salvo(s) na ficha do CRM.'; render(); })
      .catch(function (e) { E.enviandoAnexo = false; E.aviso = e.message; render(); });
  };
}

/* ---------- sugestões de melhoria ---------- */
function carregarSug() { api('crmSugestoes', {}).then(function (r) { E.sugestoes = r; if (E.tela === 'sug' && !temFoco()) render(); }).catch(function () {}); }
function telaSug() {
  var r = E.sugestoes;
  return '<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">💡 Sugestões de melhoria</h3><button class="btn" id="sgVoltar">← Voltar</button></div>' +
    '<p class="mut">Viu algo que pode melhorar na extensão ou no CRM? Escreva aqui. Vai para as <b>Solicitações Sistema SOMMAR</b> no HUB, junto com os pedidos do site, e a Diretoria responde por lá.</p>' +
    '<textarea id="sgT" rows="4" placeholder="Ex.: queria um botão para…"></textarea><div class="row" style="margin-top:6px;justify-content:flex-end"><button class="btn pri" id="sgOk">Enviar sugestão</button></div><div class="err" id="sgE"></div></div>' +
    '<div class="card"><h3>' + (r && r.podeMarcar ? 'Todas as sugestões' : 'Minhas sugestões') + '</h3>' + (!r ? '<p class="mut">Carregando…</p>' : (r.sugestoes || []).length ? r.sugestoes.map(function (x) {
      return '<div class="sg"><div class="mut">' + esc(quando(x.em)) + ' · ' + esc(x.por) + (x.onde ? ' · ' + esc(x.onde) : '') + ' · <b>' + esc({ nova: 'aberta', vista: 'vista', feita: 'resolvida ✓' }[x.status] || x.status) + '</b>' +
        (r.podeMarcar ? ' · <button class="lnk" data-sgst="' + esc(x.id) + '|vista">vista</button> <button class="lnk" data-sgst="' + esc(x.id) + '|feita">resolvida</button>' : '') + '</div>' + esc(x.texto) +
        (x.resposta ? '<div class="mut" style="margin-top:4px"><b>Resposta:</b> ' + esc(x.resposta) + '</div>' : '') + '</div>';
    }).join('') : '<p class="mut" style="margin:0">Nenhuma ainda.</p>') + '</div>';
}
function ligarSug() {
  var b;
  if ((b = $('sgVoltar'))) b.onclick = function () { E.tela = ''; render(); };
  if ((b = $('sgOk'))) b.onclick = function () {
    var bt = this, t = $('sgT').value.trim(); if (!t) return;
    bt.disabled = true;
    api('crmSugestao', { texto: t, onde: 'extensao', versao: versaoExt() }).then(function () { E.aviso = 'Obrigado! Está nas Solicitações Sistema SOMMAR do HUB.'; carregarSug(); E.tela = ''; render(); }).catch(function (e) { bt.disabled = false; $('sgE').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-sgst]').forEach(function (x) { x.onclick = function () { var p = x.dataset.sgst.split('|'); api('crmSugestoes', { id: p[0], status: p[1] }).then(function (r) { E.sugestoes = r; render(); }).catch(function () {}); }; });
}

/* ---------- sessão de trabalho (vendedores): o HUB e a extensão contam juntos ----------
   Início da sessão com a senha do dia, contador na barra, senha de novo depois de 30 min sem atividade
   e a pergunta quando passam 2 h sem atividade registrada no horário. */
E.sesInteragiu = true;
['click', 'keydown', 'scroll', 'mousemove', 'input'].forEach(function (ev) { document.addEventListener(ev, function () { E.sesInteragiu = true; }, { passive: true, capture: true }); });
function hmSes(min) { min = Math.max(0, Math.round(min || 0)); var h = Math.floor(min / 60), m = min % 60; return h ? h + 'h' + ('0' + m).slice(-2) : m + ' min'; }
function receberSessao(r) {
  if (!r || r.monitorado === false) { E.ses = null; return; }
  E.ses = r;
  if (r.pausada) E.sesPop = { tipo: 'pausa', min: r.inativoMin };
  else if (r.pergunta && !(E.sesPop && E.sesPop.tipo === 'pausa') && E.sesRespondida !== r.pergunta.id) E.sesPop = { tipo: 'pergunta', p: r.pergunta };
}
function chipSessao() {
  var d = E.ses; if (!d) return '';
  var atual = d.atual ? (Date.now() - new Date(d.atual.inicio).getTime()) / 60000 : 0;
  return '<span class="k ses' + (d.pausada ? ' crd' : ' cok') + '" id="sesChip" title="Sessão sem interrupção agora · sessões e horas de hoje (HUB + extensão)">⏱ <b>' + (d.pausada ? 'pausada' : hmSes(atual)) + '</b> · ' + d.sessoesHoje + ' sess' + (d.sessoesHoje === 1 ? 'ão' : 'ões') + ' · ' + hmSes(d.minutosHoje) + '</span>';
}
function pulsoSessao() {
  if (!E.usuario || (E.sesPop && E.sesPop.tipo === 'pausa')) return;
  var ativo = E.sesInteragiu; E.sesInteragiu = false;
  api('sessaoPulso', { ativo: ativo, origem: 'extensao' }).then(function (r) {
    var antes = JSON.stringify([E.sesPop && E.sesPop.tipo, E.ses && E.ses.sessoesHoje]);
    receberSessao(r);
    if (JSON.stringify([E.sesPop && E.sesPop.tipo, E.ses && E.ses.sessoesHoje]) !== antes) render(); else atualizarChip();
  }).catch(function () {});
}
function atualizarChip() { var c = raiz.getElementById('sesChip'); if (c) c.outerHTML = chipSessao(); }
setTimeout(pulsoSessao, 4000);
setInterval(pulsoSessao, 120000);
setInterval(atualizarChip, 30000);
function telaSessao() {
  var p = E.sesPop;
  if (p.tipo === 'inicio') return '<div class="card ses-c"><h3>⏱ Sua sessão está sendo iniciada!</h3><p style="margin:0 0 6px">Na barra de atividades vamos contar o tempo da sua sessão. O HUB SOMMAR e esta extensão contam juntos como trabalho na SOMMAR.</p><p class="mut" style="margin:0 0 8px">Se passar mais de 30 minutos sem nenhuma atividade, vamos pedir sua senha de novo.</p><button class="btn pri" id="sesOk">Começar</button></div>';
  if (p.tipo === 'pausa') return '<div class="card ses-c"><h3>🔒 Sessão pausada</h3><p style="margin:0 0 6px">Ficamos <b>' + hmSes(Math.max(p.min || 0, 30)) + '</b> sem nenhuma atividade sua no HUB SOMMAR ou na extensão (o limite é 30 minutos).</p>' +
    '<p style="margin:0 0 8px">Digite sua senha para reconectar. Medir esse tempo é muito bacana: com ele trazemos o nível de eficiência da equipe e o tempo gasto em média por atividade.</p>' +
    '<input type="password" id="sesS" placeholder="Sua senha"><div class="row" style="margin-top:8px"><button class="btn pri" id="sesR">Reconectar</button></div><div class="err" id="sesE" style="color:#b3261e;font-size:12px;margin-top:4px"></div></div>';
  return '<div class="card ses-c"><h3>💬 Precisou de uma folga hoje ou está com alguma dificuldade?</h3><p style="margin:0 0 8px">Não registramos nenhuma atividade sua há ' + hmSes(p.p.minutos) + ' no horário de trabalho. Conta para a gente para podermos te ajudar.</p>' +
    '<div class="ses-ops"><label><input type="radio" name="sesT" value="folga"> Precisei de uma folga</label><label><input type="radio" name="sesT" value="dificuldade"> Estou com alguma dificuldade</label><label><input type="radio" name="sesT" value="outra"> Estava em outra tarefa</label></div>' +
    '<textarea id="sesTx" rows="3" placeholder="Conte em poucas palavras"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="sesAOk">Enviar</button></div><div class="err" id="sesE" style="color:#b3261e;font-size:12px;margin-top:4px"></div></div>';
}
function ligarSessao() {
  var b;
  if ((b = $('sesOk'))) b.onclick = function () { E.sesPop = null; render(); };
  if ((b = $('sesR'))) {
    var ir = function () {
      var bt = $('sesR'); bt.disabled = true;
      api('sessaoReconectar', { senha: $('sesS').value, origem: 'extensao' }).then(function (r) { E.sesPop = null; E.sesInteragiu = true; receberSessao(r); E.aviso = 'Sessão reconectada. Bom trabalho!'; render(); buscar(true); carregarDia(); })
        .catch(function (e) { bt.disabled = false; var er = $('sesE'); if (er) er.textContent = e.message; });
    };
    b.onclick = ir; $('sesS').onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ir(); } };
    setTimeout(function () { var i = $('sesS'); if (i) i.focus(); }, 30);
  }
  if ((b = $('sesAOk'))) b.onclick = function () {
    var t = raiz.querySelector('[name=sesT]:checked'), bt = this, p = E.sesPop.p;
    if (!t) { $('sesE').textContent = 'Escolha uma opção.'; return; }
    bt.disabled = true;
    api('sessaoResposta', { id: p.id, tipo: t.value, texto: $('sesTx').value }).then(function () { E.sesRespondida = p.id; E.sesPop = null; E.aviso = 'Obrigado por contar! A gestão vai acompanhar.'; render(); })
      .catch(function (e) { bt.disabled = false; $('sesE').textContent = e.message; });
  };
}

/* ---------- diagnóstico (Ajustes) ---------- */
function ligarDiag() {
  var t = $('diagT'); if (!t) return;
  var mostrar = function () { var d = {}; try { d = W.diagnostico(); } catch (e) { d = { erro: e.message }; } d.versao = versaoExt(); d.telGuardado = E.conversa ? (E.telManual[E.conversa.nome] || '') : ''; t.textContent = JSON.stringify(d, null, 1); };
  mostrar();
  $('diagR').onclick = mostrar;
  $('diagC').onclick = function () { try { navigator.clipboard.writeText(t.textContent); this.textContent = 'Copiado'; } catch (e) {} };
}

/* ---------- agenda: do outro lado da tela, as atividades do dia ou da semana ---------- */
var CSS_AG = ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
  '.a{height:100vh;background:#f3f7f8;border-right:1px solid #dfe8eb;border-left:1px solid #dfe8eb;color:#111719;font-size:12.5px;display:flex;flex-direction:column}' +
  '.t{background:#0f1a1e;color:#fff;padding:9px 10px;display:flex;align-items:center;gap:6px}.t b{flex:1;font-size:13px}' +
  '.ib{all:unset;cursor:pointer;color:#b9c9ce;font-size:12px;padding:3px 7px;border-radius:6px}.ib:hover,.ib.on{background:#21363d;color:#fff}' +
  '.m{padding:8px 10px;font-size:12px;border-bottom:1px solid #dfe8eb}.m.pouco{background:#fde3e3;color:#8c1d1d}.m.ok{background:#e3f4e5;color:#1b5e20}.m.muito{background:#fff4d6;color:#7a5200}' +
  '.f{display:flex;flex-wrap:wrap;gap:4px;padding:8px 10px;border-bottom:1px solid #dfe8eb;background:#fff}.ch{all:unset;cursor:pointer;border:1px solid #cfdbe0;border-radius:999px;padding:2px 8px;font-size:11.5px;background:#fff}.ch.on{background:#e6f6fa;border-color:#079dbb;color:#05728c;font-weight:700}' +
  '.l{flex:1;overflow-y:auto}.d{padding:6px 10px 3px;font-size:11px;font-weight:800;color:#64757d;text-transform:uppercase;letter-spacing:.04em}' +
  '.i{background:#fff;border-top:1px solid #eef3f5;padding:7px 10px;display:flex;gap:6px;align-items:flex-start}.i.atr{border-left:3px solid #d32f2f}.i .x{flex:1;min-width:0;cursor:pointer}.i .x:hover b{color:#05728c}.i .s{color:#64757d;font-size:11.5px}.i .r{color:#c62828;font-size:11px;font-weight:700}' +
  '.bt{display:flex;flex-direction:column;gap:3px}.b{all:unset;cursor:pointer;border:1px solid #cfdbe0;border-radius:6px;padding:2px 6px;font-size:11px;text-align:center;background:#fff}.b:hover{border-color:#079dbb}.v{padding:14px 10px;color:#64757d}';
function carregarAgenda() {
  if (!E.usuario) return;
  api('crmMeuDia', { periodo: E.agPeriodo }).then(function (r) { E.agDados = r; renderAgenda(); }).catch(function (e) { E.agDados = { erro: e.message }; renderAgenda(); });
}
function hojeISOext() { return hojeMais(0); }
function renderAgenda() {
  if (!agendaVisivel()) { raizAg.innerHTML = ''; return; }
  var d = E.agDados, hoje = hojeISOext();
  var topo = '<div class="t"><b>📅 Agenda</b><button class="ib' + (E.agPeriodo === 'hoje' ? ' on' : '') + '" data-agp="hoje">Hoje</button><button class="ib' + (E.agPeriodo === 'semana' ? ' on' : '') + '" data-agp="semana">Semana</button><button class="ib" id="agAt" title="Atualizar">↻</button><button class="ib" id="agX" title="Fechar a agenda">✕</button></div>';
  if (!d) { raizAg.innerHTML = '<style>' + CSS_AG + '</style><div class="a">' + topo + '<div class="v">Carregando…</div></div>'; ligarAg(); return; }
  if (d.erro) { raizAg.innerHTML = '<style>' + CSS_AG + '</style><div class="a">' + topo + '<div class="v">' + esc(d.erro) + '</div></div>'; ligarAg(); return; }
  /* quantas atividades estão planejadas para hoje contra a meta de clientes por dia */
  var hojeQtd = (d.planejadasHoje || 0) + (d.atrasados || 0), meta = (d.meta && d.meta.clientesDia) || 0, pct = meta ? hojeQtd / meta : 1;
  var cls = !meta ? '' : pct < 0.6 ? 'pouco' : pct > 1.3 ? 'muito' : 'ok';
  var msg = 'Hoje: <b>' + (d.planejadasHoje || 0) + '</b> planejada(s)' + (d.atrasados ? ' + <b>' + d.atrasados + '</b> atrasada(s)' : '') + (meta ? ' · meta ' + meta + ' clientes/dia → ' + (cls === 'pouco' ? '<b>pouco</b>: agende mais ' + Math.max(0, Math.ceil(meta * 0.6) - hojeQtd) : cls === 'muito' ? '<b>muito</b>: reorganize ou peça ajuda' : '<b>bom</b>') : '');
  var tipos = []; (d.agenda || []).forEach(function (a) { if (a.tipo && tipos.indexOf(a.tipo) < 0) tipos.push(a.tipo); });
  var l = (d.agenda || []).filter(function (a) { return (!E.agTipo || a.tipo === E.agTipo) && (!E.agSoAtr || a.atrasado); });
  var porDia = {}, dias = [];
  l.forEach(function (a) { var k = a.atrasado ? 'atrasadas' : a.em; if (!porDia[k]) { porDia[k] = []; dias.push(k); } porDia[k].push(a); });
  dias.sort(function (a, b) { return a === 'atrasadas' ? -1 : b === 'atrasadas' ? 1 : a.localeCompare(b); });
  var nomeDia = function (k) { if (k === 'atrasadas') return 'Atrasadas'; if (k === hoje) return 'Hoje'; if (k === hojeMais(1)) return 'Amanhã'; var x = new Date(k + 'T12:00:00'); return x.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }); };
  var html = '<div class="a">' + topo + '<div class="m ' + cls + '">' + msg + '</div>' +
    '<div class="f"><button class="ch' + (!E.agTipo ? ' on' : '') + '" data-agt="">Todas</button>' + tipos.map(function (t) { return '<button class="ch' + (E.agTipo === t ? ' on' : '') + '" data-agt="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') +
    '<button class="ch' + (E.agSoAtr ? ' on' : '') + '" id="agAtr">Só atrasadas</button></div><div class="l">' +
    (dias.length ? dias.map(function (k) {
      return '<div class="d">' + esc(nomeDia(k)) + ' · ' + porDia[k].length + '</div>' + porDia[k].map(function (a) {
        return '<div class="i' + (a.atrasado ? ' atr' : '') + '"><div class="x" data-agabrir="' + esc(a.telefone || '') + '" title="Abrir a conversa no WhatsApp"><b>' + (a.quente ? '🔥 ' : '') + (a.prioridade ? '<span style="color:#f5a623">' + new Array(a.prioridade + 1).join('★') + '</span> ' : '') + esc(a.nome) + '</b>' +
          '<div class="s">' + esc((a.tipo && a.tipo !== a.titulo ? a.tipo + ' · ' : '') + (a.titulo || '')) + '</div>' + (a.atrasado ? '<div class="r">desde ' + esc(String(a.em).split('-').reverse().slice(0, 2).join('/')) + '</div>' : '') + '</div>' +
          '<div class="bt"><button class="b" data-agfeita="' + esc(a.clienteId) + '" title="Marcar como feita">✓</button>' + (a.em !== hoje ? '<button class="b" data-aghoje="' + esc(a.clienteId) + '" title="Jogar para hoje">Hoje</button>' : '') + '</div></div>';
      }).join('');
    }).join('') : '<div class="v">Nada ' + (E.agPeriodo === 'semana' ? 'nesta semana' : 'para hoje') + (E.agTipo || E.agSoAtr ? ' com este filtro' : '') + '.</div>') + '</div></div>';
  raizAg.innerHTML = '<style>' + CSS_AG + '</style>' + html;
  ligarAg();
}
function ligarAg() {
  var g = function (id) { return raizAg.getElementById(id); };
  raizAg.querySelectorAll('[data-agp]').forEach(function (b) { b.onclick = function () { E.agPeriodo = b.dataset.agp; gravar({ agPeriodo: E.agPeriodo }); E.agDados = null; renderAgenda(); carregarAgenda(); }; });
  if (g('agX')) g('agX').onclick = function () { E.agAberto = false; gravar({ agAberto: false }); render(); };
  if (g('agAt')) g('agAt').onclick = function () { carregarAgenda(); };
  if (g('agAtr')) g('agAtr').onclick = function () { E.agSoAtr = !E.agSoAtr; renderAgenda(); };
  raizAg.querySelectorAll('[data-agt]').forEach(function (b) { b.onclick = function () { E.agTipo = b.dataset.agt; renderAgenda(); }; });
  raizAg.querySelectorAll('[data-agabrir]').forEach(function (b) { b.onclick = function () { abrirConversa(b.dataset.agabrir); }; });
  var agir = function (cid, req, bt) { bt.disabled = true; bt.textContent = '…'; req.clienteId = cid; api('crmMudar', req).then(function () { carregarAgenda(); carregarDia(); if (E.dados && E.dados.cliente && E.dados.cliente.id === cid) buscarSilencioso(); }).catch(function (e) { bt.textContent = '!'; bt.title = e.message; }); };
  raizAg.querySelectorAll('[data-agfeita]').forEach(function (b) { b.onclick = function () { agir(b.dataset.agfeita, { concluirProxima: true }, b); }; });
  raizAg.querySelectorAll('[data-aghoje]').forEach(function (b) { b.onclick = function () { agir(b.dataset.aghoje, { proximoPassoEm: hojeISOext() }, b); }; });
}
})();