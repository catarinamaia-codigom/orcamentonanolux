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
      if (!res || !res.ok) { var m = (res && res.erro) || 'Erro'; if (/^SESSAO/.test(m)) { E.usuario = null; render(); } return erro(new Error(m.replace(/^SESSAO:\s*/, ''))); }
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
  assinatura: '', assinaturas: [], assinaturaLigada: true, fila: [], ajustes: false
};
var LARG = { compacta: 300, media: 380, larga: 520 };

/* ---------- painel (shadow DOM, para o CSS do WhatsApp não interferir) ---------- */
var host = document.createElement('div'); host.id = 'sommar-crm';
var raiz = host.attachShadow({ mode: 'open' });
var estiloGlobal = document.createElement('style');
document.documentElement.appendChild(estiloGlobal);
function ajustarWhatsApp() {
  var w = E.aberto ? LARG[E.largura] : 0;
  estiloGlobal.textContent = '#app{width:calc(100vw - ' + w + 'px)!important;}';
  host.style.cssText = 'position:fixed;top:0;right:0;height:100vh;z-index:2147483000;width:' + (E.aberto ? w : 0) + 'px;';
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
  '.tag{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#e3eefc;color:#1c5bb0}.tag.al{background:#fff1e0;color:#9a4b00}.tag.fat{background:#ece7fb;color:#5435a6}' +
  '.err{color:#b3261e;font-size:12px}.ok{color:#1b7438;font-size:12px}' +
  '.ev{border-left:3px solid #dfe8eb;padding-left:8px;margin-bottom:6px;font-size:12px}' +
  '.orc{border-top:1px solid #eef3f5;padding:6px 0;display:flex;justify-content:space-between;gap:6px;align-items:center}' +
  '.card.atr{border-color:#e57373;border-left:4px solid #d32f2f}.red{color:#c62828}.tag.red{background:#fde3e3;color:#b3261e}' +
  '.estr{display:flex;flex:none}.st{all:unset;cursor:pointer;font-size:18px;color:#cfd8dc;padding:0 1px}.st.on{color:#f5a623}' +
  '.funil{display:flex;gap:3px;margin:2px 0 8px}.funil i{flex:1;height:6px;border-radius:3px;background:#e3eaed}.funil i.f{background:#9fd7e3}.funil i.a{background:linear-gradient(90deg,#14a8c2,#60c24b)}' +
  '.chips{display:flex;flex-wrap:wrap;gap:5px}.chip{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid #cfdbe0;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:600;background:#fff}.chip.on{background:#e6f6fa;border-color:#079dbb;color:#05728c}' +
  '.prox{display:flex;justify-content:space-between;gap:6px;align-items:center;background:#eef8fb;border:1px solid #c6e8f0;border-radius:8px;padding:7px 9px;margin-bottom:8px;font-weight:600;font-size:12.5px}.prox.atr{background:#fff4f4;border-color:#f2b8b5;color:#b3261e}' +
  '.ck{flex-direction:row;align-items:center;gap:6px;font-weight:500;margin:0 0 4px}.ck input{width:auto}.ck.ok span{text-decoration:line-through;color:#64757d}' +
  '.lnk{all:unset;cursor:pointer;color:#5435a6;font-weight:700;font-size:12px}' +
  '.aba{position:fixed;top:45%;right:0;writing-mode:vertical-rl;background:#0f1a1e;color:#fff;padding:10px 6px;border-radius:8px 0 0 8px;cursor:pointer;font-weight:800;font-size:12px;letter-spacing:.08em}';

function render() {
  ajustarWhatsApp();
  if (!E.aberto) { raiz.innerHTML = '<style>' + CSS + '</style><div class="aba" id="abrir" title="Abrir o painel do CRM">SOMMAR</div>'; raiz.getElementById('abrir').onclick = function () { E.aberto = true; gravar({ aberto: true }); render(); }; return; }
  var topo = '<div class="top"><b>SOMMAR</b><small>CRM</small><span class="sp"></span>' +
    ['compacta', 'media', 'larga'].map(function (k) { return '<button class="ib' + (E.largura === k ? ' on' : '') + '" data-larg="' + k + '" title="Largura ' + k + '">' + ({ compacta: 'P', media: 'M', larga: 'G' })[k] + '</button>'; }).join('') +
    '<button class="ib" id="aj" title="Ajustes">⚙</button><button class="ib" id="fechar" title="Recolher">✕</button></div>';
  var corpo = E.ajustes ? telaAjustes() : !E.usuario ? telaLogin() : telaConversa();
  raiz.innerHTML = '<style>' + CSS + '</style><div class="p">' + topo + '<div class="c">' + corpo + '</div></div>';
  raiz.querySelectorAll('[data-larg]').forEach(function (b) { b.onclick = function () { E.largura = b.dataset.larg; gravar({ largura: E.largura }); render(); }; });
  raiz.getElementById('fechar').onclick = function () { E.aberto = false; gravar({ aberto: false }); render(); };
  raiz.getElementById('aj').onclick = function () { E.ajustes = !E.ajustes; render(); };
  ligar();
}

/* ---------- telas ---------- */
function telaAjustes() {
  return '<div class="card"><h3>Ajustes</h3><label>Servidor (URL do App da Web, termina em /exec)<input id="ajApi" value="' + esc(E.apiUrl) + '"></label>' +
    '<label>Site do HUB SOMMAR<input id="ajSite" value="' + esc(E.siteUrl) + '"></label><div class="row"><button class="btn pri" id="ajOk">Salvar</button>' +
    (E.usuario ? '<button class="btn" id="ajSair">Sair (' + esc(E.usuario.nome) + ')</button>' : '') + '</div></div>';
}
function telaLogin() {
  return '<div class="card"><h3>Entrar</h3><p class="mut" style="margin-top:0">Use o mesmo login e senha do HUB SOMMAR.</p>' +
    '<label>Login, nome ou e-mail<input id="lgU" autocomplete="username"></label><label>Senha<input id="lgS" type="password" autocomplete="current-password"></label>' +
    '<button class="btn pri" id="lgOk" style="width:100%">Entrar</button><div class="err" id="lgE">' + esc(E.erro) + '</div></div>';
}
function telaConversa() {
  var c = E.conversa;
  if (!c) return '<div class="card"><p class="mut" style="margin:0">Abra uma conversa para ver o cliente.</p></div>' + cardAssinatura();
  if (c.grupo) return '<div class="card"><p class="nome">' + esc(c.nome) + '</p><p class="mut">Conversa em grupo: o CRM acompanha só conversas individuais.</p></div>' + cardAssinatura();
  var tel = c.telefone || E.telManual[c.nome] || '';
  if (!tel) return '<div class="card"><p class="nome">' + esc(c.nome) + '</p><p class="mut">Não consegui ler o telefone desta conversa. Digite uma vez e eu guardo para este contato.</p>' +
    '<label>Telefone com DDD<input id="tmT" placeholder="81 99999-9999"></label><button class="btn pri" id="tmOk">Usar este telefone</button></div>' + cardAssinatura();
  if (E.carregando && !E.dados) return '<div class="card"><p class="mut" style="margin:0">Procurando ' + esc(c.nome) + '…</p></div>';
  if (E.erro && !E.dados) return '<div class="card"><p class="err">' + esc(E.erro) + '</p><button class="btn" id="tentar">Tentar de novo</button></div>';
  var d = E.dados || {};
  if (!d.cliente) return telaCadastro(c, tel) + cardAssinatura();
  if (d.restrito) return '<div class="card"><p class="nome">' + esc(d.cliente.nome) + '</p><p class="mut">Cliente de ' + esc(d.cliente.outroResponsavel) + '. Só a pessoa responsável e a Diretoria veem os detalhes.</p></div>' + cardAssinatura();
  return telaCliente(d) + cardAssinatura();
}
function telaCadastro(c, tel) {
  var cfg = (E.dados && E.dados.config) || {};
  var nomeSug = /^\+?[\d\s().-]+$/.test(c.nome) ? '' : c.nome;
  return '<div class="card"><h3>Cliente novo</h3><p class="mut" style="margin-top:0">Este número ainda não está no CRM.</p>' +
    '<label>Nome<input id="cdN" value="' + esc(nomeSug) + '"></label><label>Telefone<input id="cdT" value="' + esc(tel) + '"></label>' +
    '<label>Origem<select id="cdO">' + (cfg.origens || ['Direto no WhatsApp']).map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select></label>' +
    '<button class="btn pri" id="cdOk" style="width:100%">Cadastrar no CRM</button><div class="err" id="cdE"></div></div>';
}
function telaCliente(d) {
  var c = d.cliente, n = d.negocio || {}, cfg = d.config, t = d.toques || {}, v = d.vigente, si = d.situacao || {};
  var fases = cfg.fases, sts = (cfg.status[n.fase || fases[1]] || []).slice(); if (n.status && sts.indexOf(n.status) < 0) sts.unshift(n.status);
  var fech = cfg.fasesFechadas || [], escada = fases.filter(function (f) { return fech.indexOf(f) < 0 || f === 'Fechado com sucesso'; }), pos = escada.indexOf(n.fase);
  var estr = ''; for (var i = 1; i <= 3; i++) estr += '<button class="st' + (i <= (n.prioridade || 0) ? ' on' : '') + '" data-star="' + i + '" title="Prioridade ' + i + '">★</button>';
  var prox = n.proximoPasso || n.proximoPassoEm ? (n.proximoTipo && n.proximoTipo !== n.proximoPasso ? esc(n.proximoTipo) + ' · ' : '') + esc(n.proximoPasso || '') + (n.proximoPassoEm ? ' · ' + esc(n.proximoPassoEm.split('-').reverse().slice(0, 2).join('/')) : '') : '';
  var html = '<div class="card' + (si.atrasado ? ' atr' : '') + '"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><p class="nome">' + esc(c.nome) + '</p><span class="estr">' + estr + '</span></div>' +
    '<p class="mut" style="margin:2px 0 6px">' + esc(c.telefone || '') + (c.origem ? ' · ' + esc(c.origem) : '') + '</p>' +
    (si.atrasado ? '<p class="tag red" style="margin:0 4px 6px 0">● Atrasado</p>' : si.parado ? '<p class="tag al" style="margin:0 4px 6px 0">Parado</p>' : '') +
    (t.poucoPersonalizada ? '<p class="tag al" style="margin:0 0 6px">Conversa pouco personalizada</p>' : '') +
    '<div class="funil" title="' + esc(n.fase || 'sem fase') + '">' + escada.map(function (f, k) { return '<i class="' + (k < pos ? 'f' : k === pos ? 'a' : '') + '" title="' + esc(f) + '"></i>'; }).join('') + '</div>' +
    '<div class="kv"><span>Fase</span><b>' + esc(n.fase || 'sem fase') + '</b>' + (n.status ? '<span>Status</span><b>' + esc(n.status) + '</b>' : '') +
    '<span>Responsável</span><b>' + esc(n.responsavel || '—') + '</b>' +
    '<span>Último contato</span><b>' + (si.ultimoContato ? esc(si.ultimoContato.split('-').reverse().join('/')) + ' <span class="mut">(' + esc(quando(si.ultimoContato)) + ')</span>' : 'nunca') + '</b>' +
    '<span>Próxima</span><b class="' + (si.atrasado || !prox ? 'red' : '') + '">' + (prox ? prox + (si.atrasado ? ' (atrasada)' : '') : 'nada agendado') + '</b>' +
    (v ? '<span>Orçamento</span><b>' + brl(v.valorFinal) + (v.area > 0 ? ' · ' + m2(v.area) : '') + (v.status === 'faturado' ? ' <span class="tag fat">faturado</span>' : '') + '</b>' +
      '<span>Cômodos</span><b>' + esc(v.comodos.map(function (x) { return x.nome; }).join(', ') || '—') + '</b>' : '<span>Orçamento</span><b class="mut">nenhum ainda</b>') +
    '</div></div>';
  /* próxima atividade, com tags, datas rápidas e os passos da fase */
  var passos = (cfg.passos || {})[n.fase] || [], feitos = ((n.passos || {})[n.fase]) || {};
  html += '<div class="card"><h3>Próxima atividade</h3>' + (prox ? '<div class="prox' + (si.atrasado ? ' atr' : '') + '"><span>' + prox + '</span><button class="btn" id="pxFeita">✓ Feita</button></div>' : '') +
    '<div class="chips" id="pxTipos">' + (cfg.tiposAtividade || []).map(function (x) { return '<button class="chip' + (x === n.proximoTipo ? ' on' : '') + '" data-tipo="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
    '<label style="margin-top:6px">O que fazer<input id="fPx" value="' + esc(n.proximoPasso || '') + '"></label>' +
    '<div class="row"><input id="fPxD" type="date" value="' + esc(n.proximoPassoEm || '') + '" style="flex:1;width:auto">' + [['Hoje', 0], ['Amanhã', 1], ['+2d', 2], ['+7d', 7]].map(function (x) { return '<button class="chip" data-dias="' + x[1] + '">' + x[0] + '</button>'; }).join('') + '</div>' +
    '<button class="btn pri" id="pxOk" style="width:100%;margin-top:8px">Agendar</button><div class="err" id="pxE"></div>' +
    (passos.length ? '<h3 style="margin-top:12px">Passos de ' + esc(n.fase) + '</h3>' + passos.map(function (p) { return '<label class="ck' + (feitos[p] ? ' ok' : '') + '"><input type="checkbox" data-passo="' + esc(p) + '"' + (feitos[p] ? ' checked' : '') + '> <span>' + esc(p) + '</span></label>'; }).join('') : '') +
    '</div>';
  html += '<div class="card"><h3>Funil</h3><label>Fase<select id="fFase">' + (n.fase ? '' : '<option value="">Sem fase</option>') + fases.map(function (f) { return '<option' + (f === n.fase ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></label>' +
    '<label>Status do lead<select id="fSt">' + sts.map(function (s) { return '<option' + (s === n.status ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
    '<label id="fMotW" hidden><span id="fMotL">Motivo</span><select id="fMot"></select></label>' +
    '<button class="btn pri" id="fOk" style="width:100%">Salvar no CRM</button><div class="err" id="fE"></div></div>';
  html += '<div class="card"><h3>Ligação</h3><div class="row"><select id="liR" style="flex:1;width:auto"><option>Atendeu</option><option>Não atendeu</option><option>Caixa postal</option><option>Pediu para ligar depois</option></select><button class="btn" id="liOk">Registrar</button></div><div class="err" id="liE"></div></div>';
  html += '<div class="card"><h3>Comentário para o CRM</h3><textarea id="cmT" rows="3" placeholder="O que foi conversado, combinado… Use @Nome para marcar alguém."></textarea>' +
    ((d.equipe || []).length ? '<div class="mut" style="margin-top:4px">Marcar: ' + d.equipe.filter(function (u) { return !E.usuario || u.id !== E.usuario.id; }).map(function (u) { return '<button class="lnk" data-men="' + esc(u.nome) + '">@' + esc(u.nome.split(' ')[0]) + '</button>'; }).join(' ') + '</div>' : '') +
    '<div class="row" style="margin-top:6px;justify-content:flex-end"><button class="btn" id="cmOk">Comentar</button></div><div class="err" id="cmE"></div></div>';
  html += '<div class="card"><h3>Orçamentos</h3>' + ((d.orcamentos || []).slice(0, 6).map(function (o) {
    return '<div class="orc"><div><b>' + esc(o.numero) + ' ' + esc(o.versao) + '</b><div class="mut">' + brl(o.valorFinal) + (o.area > 0 ? ' · ' + m2(o.area) : '') + '</div></div><button class="btn" data-orc="' + esc(o.id) + '">Abrir</button></div>';
  }).join('') || '<p class="mut" style="margin:0 0 6px">Nenhum orçamento ainda.</p>') +
    '<div class="row" style="margin-top:8px"><button class="btn" id="novoOrc">+ Novo orçamento</button><button class="btn" id="verCrm">Ficha completa no CRM</button></div>' +
    ((d.anexos || []).length ? '<p class="mut" style="margin:8px 0 0">' + d.anexos.length + ' anexo(s) na ficha do CRM</p>' : '') + '</div>';
  html += '<div class="card"><h3>Linha do tempo</h3>' + ((d.eventos || []).slice(0, 8).map(function (e) {
    return '<div class="ev"><div class="mut">' + esc(quando(e.em)) + ' · ' + esc(e.por || '') + '</div>' + esc(e.texto || '') + '</div>';
  }).join('') || '<p class="mut" style="margin:0">Nada registrado ainda.</p>') + '</div>';
  return html;
}
function cardAssinatura() {
  return '<div class="card"><h3>Assinatura</h3><p class="mut" style="margin-top:0">Vai no começo de cada mensagem, para o cliente saber quem fala. Troque rápido na barra acima da caixa de mensagem.</p>' +
    '<label>Minha assinatura<input id="asN" value="' + esc(E.assinatura) + '" placeholder="Ex.: Nathalie | SOMMAR"></label><div class="row"><button class="btn" id="asOk">Usar esta</button>' +
    '<label style="flex-direction:row;align-items:center;margin:0;gap:6px"><input type="checkbox" id="asLig" style="width:auto"' + (E.assinaturaLigada ? ' checked' : '') + '> assinar mensagens</label></div></div>';
}

/* ---------- ações ---------- */
function $(id) { return raiz.getElementById(id); }
function abrirSite(hash) { if (!E.siteUrl) { E.ajustes = true; render(); return; } window.open(E.siteUrl.replace(/#.*$/, '') + hash, '_blank', 'noopener'); }
function ligar() {
  var b;
  if ((b = $('ajOk'))) b.onclick = function () { E.apiUrl = $('ajApi').value.trim(); E.siteUrl = $('ajSite').value.trim(); gravar({ apiUrl: E.apiUrl, siteUrl: E.siteUrl }); E.ajustes = false; render(); };
  if ((b = $('ajSair'))) b.onclick = function () { gravar({ token: null, usuario: null }); E.usuario = null; E.dados = null; E.ajustes = false; render(); };
  if ((b = $('lgOk'))) {
    var entrar = function () {
      $('lgOk').disabled = true; E.erro = '';
      api('login', { login: $('lgU').value, senha: $('lgS').value }).then(function (r) { E.usuario = r.usuario; E.dados = null; buscar(true); sincronizarAssinaturas(); render(); })
        .catch(function (e) { E.erro = e.message; render(); });
    };
    b.onclick = entrar; $('lgS').onkeydown = function (ev) { if (ev.key === 'Enter') entrar(); };
  }
  if ((b = $('tentar'))) b.onclick = function () { buscar(true); };
  if ((b = $('tmOk'))) b.onclick = function () {
    var t = $('tmT').value.replace(/\D/g, ''); if (t.length < 10) return;
    E.telManual[E.conversa.nome] = t; gravar({ telManual: E.telManual }); buscar(true);
  };
  if ((b = $('cdOk'))) b.onclick = function () {
    var bt = this; bt.disabled = true;
    api('crmCadastrar', { cliente: { nome: $('cdN').value, telefone: $('cdT').value, origem: $('cdO').value } }).then(function (r) { E.dados = r; render(); })
      .catch(function (e) { bt.disabled = false; $('cdE').textContent = e.message; });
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
    $('fOk').onclick = function () {
      var bt = this, req = { clienteId: d.cliente.id, status: $('fSt').value };
      if ($('fFase').value) req.fase = $('fFase').value;
      if (!$('fMotW').hidden) req.motivo = $('fMot').value;
      bt.disabled = true;
      api('crmMudar', req).then(function (r) { E.dados = r; render(); }).catch(function (e) { bt.disabled = false; $('fE').textContent = e.message; });
    };
  }
  if (E.dados && E.dados.cliente && E.dados.config) ligarCliente();
  if ((b = $('cmOk'))) b.onclick = function () {
    var bt = this, txt = $('cmT').value; bt.disabled = true;
    var men = (E.dados.equipe || []).filter(function (u) { return txt.indexOf('@' + u.nome) >= 0 || txt.indexOf('@' + u.nome.split(' ')[0]) >= 0; }).map(function (u) { return u.id; });
    api('crmComentar', { clienteId: E.dados.cliente.id, texto: txt, mencoes: men }).then(function (r) { E.dados = r; render(); }).catch(function (e) { bt.disabled = false; $('cmE').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-orc]').forEach(function (x) { x.onclick = function () { abrirSite('#/proposta?orc=' + encodeURIComponent(x.dataset.orc)); }; });
  if ((b = $('novoOrc'))) b.onclick = function () { abrirSite('#/proposta?cliente=' + encodeURIComponent(E.dados.cliente.id)); };
  if ((b = $('verCrm'))) b.onclick = function () { abrirSite('#/crm?cliente=' + encodeURIComponent(E.dados.cliente.id)); };
  if ((b = $('asOk'))) b.onclick = function () { usarAssinatura($('asN').value); };
  if ((b = $('asLig'))) b.onchange = function () { E.assinaturaLigada = this.checked; gravar({ assinaturaLigada: E.assinaturaLigada }); barraAssinatura(true); };
}

function hojeMais(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function ligarCliente() {
  var d = E.dados, n = d.negocio || {}, cid = d.cliente.id, tipo = n.proximoTipo || '';
  var mudar = function (req, bt, errId) { req.clienteId = cid; if (bt) bt.disabled = true; return api('crmMudar', req).then(function (r) { E.dados = r; render(); }).catch(function (e) { if (bt) bt.disabled = false; var el = $(errId || 'pxE'); if (el) el.textContent = e.message; }); };
  raiz.querySelectorAll('[data-star]').forEach(function (b) { b.onclick = function () { var v = +b.dataset.star; mudar({ prioridade: (n.prioridade || 0) === v ? v - 1 : v }); }; });
  raiz.querySelectorAll('[data-tipo]').forEach(function (b) { b.onclick = function () { tipo = tipo === b.dataset.tipo ? '' : b.dataset.tipo; raiz.querySelectorAll('[data-tipo]').forEach(function (x) { x.classList.toggle('on', x.dataset.tipo === tipo); }); if (!$('fPx').value) $('fPx').value = tipo; }; });
  raiz.querySelectorAll('[data-dias]').forEach(function (b) { b.onclick = function () { $('fPxD').value = hojeMais(+b.dataset.dias); }; });
  var b = $('pxOk'); if (b) b.onclick = function () {
    var t = $('fPx').value.trim(), dt = $('fPxD').value;
    if (!t && !tipo) { $('pxE').textContent = 'Escolha o tipo ou escreva o que fazer.'; return; }
    if (!dt) { $('pxE').textContent = 'Escolha a data.'; return; }
    mudar({ proximoPasso: t || tipo, proximoPassoEm: dt, proximoTipo: tipo }, this);
  };
  if ((b = $('pxFeita'))) b.onclick = function () { mudar({ concluirProxima: true }, this); };
  raiz.querySelectorAll('[data-passo]').forEach(function (cb) { cb.onchange = function () { cb.disabled = true; mudar({ passo: { item: cb.dataset.passo, feito: cb.checked } }); }; });
  if ((b = $('liOk'))) b.onclick = function () {
    var bt = this; bt.disabled = true;
    api('crmLigacao', { clienteId: cid, resultado: $('liR').value }).then(function (r) { E.dados = r; render(); }).catch(function (e) { bt.disabled = false; $('liE').textContent = e.message; });
  };
  raiz.querySelectorAll('[data-men]').forEach(function (x) { x.onclick = function () { var ta = $('cmT'); ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + '@' + x.dataset.men + ' '; ta.focus(); }; });
}

/* ---------- conversa aberta → cliente ---------- */
var seqBusca = 0;
function buscar(forcar) {
  var c = E.conversa; if (!E.usuario || !c || c.grupo) { render(); return; }
  var tel = c.telefone || E.telManual[c.nome] || '';
  if (!tel) { E.dados = null; render(); return; }
  var meu = ++seqBusca; E.carregando = true; E.erro = ''; if (forcar) E.dados = null; render();
  api('crmBuscar', { telefone: tel }).then(function (r) { if (meu !== seqBusca) return; E.carregando = false; E.dados = r; if (r.assinaturas && r.assinaturas.length && !E.assinaturas.length) { E.assinaturas = r.assinaturas; barraAssinatura(true); } render(); })
    .catch(function (e) { if (meu !== seqBusca) return; E.carregando = false; E.erro = e.message; render(); });
}
setInterval(function () {
  var c = W.conversa(), k = c ? c.chave : '';
  if (k !== (E.conversa ? E.conversa.chave : '')) {
    E.conversa = c; E.dados = null;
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
var barra = null;
function barraAssinatura(redesenhar) {
  var rod = W.rodape(); if (!rod) return;
  if (!barra || !barra.isConnected) {
    barra = document.createElement('div'); barra.id = 'sommar-assinatura';
    barra.attachShadow({ mode: 'open' });
    rod.parentNode.insertBefore(barra, rod); redesenhar = true;
  }
  if (!redesenhar) return;
  var ult = E.assinaturas.slice(0, 2);
  barra.shadowRoot.innerHTML = '<style>:host{all:initial}.b{display:flex;gap:6px;align-items:center;padding:4px 12px;background:#f0f2f5;border-top:1px solid #e9edef;font:12px system-ui,Segoe UI,Arial,sans-serif;color:#54656f;flex-wrap:wrap}' +
    '.ch{display:inline-flex;align-items:center;gap:4px;border:1px solid #cfdbe0;border-radius:999px;padding:2px 4px 2px 8px;background:#fff;cursor:pointer}.ch.on{border-color:#079dbb;background:#e6f6fa;color:#05728c;font-weight:700}' +
    '.x{all:unset;cursor:pointer;padding:0 4px;color:#8696a0;font-size:13px}.x:hover{color:#b3261e}.lig{all:unset;cursor:pointer;text-decoration:underline}</style>' +
    '<div class="b"><span>Assinatura:</span>' + (ult.length ? ult.map(function (s, i) {
      var on = E.assinaturaLigada && s === E.assinatura;
      return '<span class="ch' + (on ? ' on' : '') + '" data-i="' + i + '" title="Usar esta assinatura">' + (on ? '✓ ' : '') + esc(s) + '<button class="x" data-x="' + i + '" title="Tirar da lista">✕</button></span>';
    }).join('') : '<span>nenhuma ainda, escreva a sua no painel SOMMAR</span>') +
    '<button class="lig" id="lig">' + (E.assinaturaLigada ? 'não assinar' : 'assinar') + '</button></div>';
  var sr = barra.shadowRoot;
  sr.querySelectorAll('[data-i]').forEach(function (el) { el.onclick = function (ev) { if (ev.target.dataset.x != null) return; E.assinaturaLigada = true; gravar({ assinaturaLigada: true }); usarAssinatura(ult[+el.dataset.i]); }; });
  sr.querySelectorAll('[data-x]').forEach(function (el) { el.onclick = function (ev) {
    ev.stopPropagation(); var s = ult[+el.dataset.x];
    E.assinaturas = E.assinaturas.filter(function (x) { return x !== s; });
    if (E.assinatura === s) E.assinatura = E.assinaturas[0] || '';
    gravar({ assinatura: E.assinatura, assinaturas: E.assinaturas }); sincronizarAssinaturas(); barraAssinatura(true); render();
  }; });
  sr.getElementById('lig').onclick = function () { E.assinaturaLigada = !E.assinaturaLigada; gravar({ assinaturaLigada: E.assinaturaLigada }); barraAssinatura(true); render(); };
}
/* no envio (Enter ou botão), põe a assinatura no começo e envia de novo */
var reenviando = false;
function prefixo() { return '*' + E.assinatura + ':* '; }
function precisaAssinar() {
  if (reenviando || !E.assinaturaLigada || !E.assinatura) return false;
  var t = W.textoCaixa(); return !!t && t.indexOf(prefixo().trim()) !== 0;
}
document.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
  var cx = W.caixa(); if (!cx || !cx.contains(ev.target)) return;
  if (!precisaAssinar()) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  W.prefixar(prefixo());
  setTimeout(function () { reenviando = true; var b = W.botaoEnviar(); if (b) b.click(); reenviando = false; }, 60);
}, true);
document.addEventListener('click', function (ev) {
  var b = W.botaoEnviar(); if (!b || !b.contains(ev.target)) return;
  if (!precisaAssinar()) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  W.prefixar(prefixo());
  setTimeout(function () { reenviando = true; var b2 = W.botaoEnviar(); if (b2) b2.click(); reenviando = false; }, 60);
}, true);

/* ---------- toques: cada mensagem enviada vai para a fila; a fila sobe a cada 30 s ---------- */
W.observarEnvios(function (m) {
  var c = E.conversa, tel = m.numero || (c && (c.telefone || E.telManual[c.nome])) || '';
  if (!tel) return;
  E.fila.push({ telefone: tel, id: m.id, hash: hashTexto(m.texto), rapida: false, em: m.em });
  gravar({ fila: E.fila });
});
function subirFila() {
  if (!E.usuario || !E.fila.length) return;
  var lote = E.fila.slice(0, 200);
  api('crmToques', { itens: lote }).then(function () {
    E.fila = E.fila.slice(lote.length); gravar({ fila: E.fila });
    if (E.dados && E.dados.cliente) buscarSilencioso();
  }).catch(function () { /* fica na fila e tenta de novo */ });
}
function buscarSilencioso() {
  var c = E.conversa, tel = c && (c.telefone || E.telManual[c.nome]); if (!tel) return;
  var foco = raiz.activeElement; if (foco && /INPUT|TEXTAREA|SELECT/.test(foco.tagName)) return; /* não atrapalha quem está digitando no painel */
  api('crmBuscar', { telefone: tel }).then(function (r) { E.dados = r; render(); }).catch(function () {});
}
setInterval(subirFila, 30000);
window.addEventListener('beforeunload', subirFila);

/* ---------- início ---------- */
ler(['usuario', 'token', 'largura', 'aberto', 'apiUrl', 'siteUrl', 'telManual', 'assinatura', 'assinaturas', 'assinaturaLigada', 'fila']).then(function (st) {
  E.usuario = st.token ? st.usuario : null;
  E.largura = LARG[st.largura] ? st.largura : 'media'; E.aberto = st.aberto !== false;
  E.apiUrl = st.apiUrl || SX_CONFIG.apiUrl; E.siteUrl = st.siteUrl || SX_CONFIG.siteUrl;
  if (!st.apiUrl) gravar({ apiUrl: E.apiUrl });
  E.telManual = st.telManual || {}; E.assinatura = st.assinatura || ''; E.assinaturas = st.assinaturas || [];
  E.assinaturaLigada = st.assinaturaLigada !== false; E.fila = st.fila || [];
  document.documentElement.appendChild(host);
  render();
});
})();
