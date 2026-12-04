/* Sistema Nanolux · SOMMAR — CRM SOMMAR: funil por fase (as do [Nathalie] CRM), status do lead,
   próxima atividade, atrasados e parados, prioridade com estrelas e a ficha do cliente em abas
   (resumo, atividades, linha do tempo, anexos, métricas e análise da gestão).
   Os mesmos dados aparecem na extensão do WhatsApp. */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, brl = NX.brl, f2 = NX.f2;

var ORD = { padrao: 'Padrão', atraso: 'Atrasados há mais tempo', hoje: 'Hoje primeiro', atualizacao: 'Última atualização', criacao: 'Data de criação', valor: 'Maior valor' };
var F = { ordem: (function () { try { return localStorage.getItem('nx_crm_ordem') || 'padrao'; } catch (e) { return 'padrao'; } })(), q: '', resp: '', ver: '', modo: 'kanban', mes: '', dia: '', criadoDe: '', criadoAte: '', atualDe: '', atualAte: '', valorMin: '', valorMax: '', origem: '', semResposta: false };
var D = { cards: [], config: null, semNegocio: 0, carregado: false };
var VER = { '': 'Todos', vermelho: '● Vermelhos (15+ dias sem contato)', amarelo: '● Amarelos (10+ dias sem retorno)', verde: '● Verdes (cliente falou até 7 dias)', atrasados: 'Atrasados', parados: 'Parados', alerta: 'Conversa pouco personalizada', prioridade: 'Leads ★★★★ ou mais', marcado: 'Onde fui marcado(a)' };
var WA = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';

function diasDesde(iso) { if (!iso) return null; return NX.dias(String(iso).slice(0, 10), NX.hoje()); }
function quando(iso) {
  var d = diasDesde(iso); if (d == null) return 'nunca';
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias';
}
function dataCurta(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().slice(0, 2).join('/') : ''; }
function quandoHora(iso) { var d = new Date(iso); return isNaN(d) ? '' : NX.dataBR(d) + ' ' + NX.pad(d.getHours()) + ':' + NX.pad(d.getMinutes()); }
function somarDias(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + NX.pad(d.getMonth() + 1) + '-' + NX.pad(d.getDate()); }
function estrelas(n, editavel) {
  var h = ''; for (var i = 1; i <= 5; i++) h += '<span class="crm-star' + (i <= (n || 0) ? ' on' : '') + '"' + (editavel ? ' data-star="' + i + '" title="Qualidade do lead: ' + i + ' de 5"' : '') + '>★</span>';
  return '<span class="crm-stars">' + h + '</span>';
}
/* touch = mensagem enviada ou ligação tentada; no máximo 1 por dia */
function touchTxt(t, curto) {
  t = t || {}; var n = t.touches || 0, p = [];
  if (t.touchesBase) p.push('base do Asana: ' + t.touchesBase + ' até ' + NX.dataBR(String(t.touchesBaseEm || '').slice(0, 10)));
  var dias = (t.touchesLista || []).map(function (d) { return d.dia.split('-').reverse().slice(0, 2).join('/') + (d.por.length ? ' ' + d.por.join(', ') : '') + (d.ligacao ? ' (ligação)' : d.historico ? ' (histórico)' : ''); });
  var tit = 'Touch = 1 por dia com mensagem enviada ou ligação, não importa quantas mensagens.' + (dias.length ? '\nDias: ' + dias.join(' · ') : '') + (p.length ? '\n' + p.join('') : '');
  return '<span title="' + esc(tit) + '" style="cursor:help"><b>' + n + '</b> touch' + (n === 1 ? '' : 'es') + (!curto && t.touchesBase ? ' <span class="muted">(com Asana)</span>' : '') + '</span>' +

    (t.touchesFase != null ? ' <span class="muted">· <b>' + t.touchesFase + '</b> na fase</span>' : '');
}
/* 1ª resposta ainda pendente (lead novo do CRM; quem veio do Asana não tem esse registro) */
function aguarda1a(c) { var r = c.resposta; return !!(r && !r.respondido && !r.fechado && !r.importado && !r.manual); }
/* 🔥 Cadastrou novamente: frase inteira por quenteDias desde o último recadastro; depois só 🔥 + número de cadastros (o 1º + os de novo) */
function tagTexto(t, n, cfg) {
  if (t !== 'Cadastrou novamente') return '🔥 ' + t;
  var qtd = 1 + ((n && n.recadastros) || []).length, ult = (n && (n.ultimoRecadastro || n.quente)) || '', dias = (cfg && cfg.quenteDias) || 15;
  var quente = ult && (Date.now() - new Date(ult).getTime()) / 864e5 < dias;
  return quente ? '🔥 Cadastrou novamente' + (qtd > 2 ? ' (' + qtd + 'º cadastro)' : '') : '🔥 ' + qtd;
}
NX.crmTagTexto = tagTexto;
function respNome(n) { return n.proximoResponsavel && n.proximoResponsavelId && n.proximoResponsavelId !== n.responsavelId ? n.proximoResponsavel : ''; }
function diasTxt(d) { return d === 0 ? 'hoje' : d === 1 ? '1 dia' : d + ' dias'; }
function fmtMin(m) { if (m == null) return '—'; m = Math.round(m); if (m < 60) return m + ' min'; if (m < 1440) return Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'min' : ''); var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d + 'd' + (h ? ' ' + h + 'h' : ''); }
NX.fmtMin = fmtMin;
function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + NX.pad(d.getMonth() + 1) + '-' + NX.pad(d.getDate()); }
function linkWhats(tel) { var d = NX.digitos(tel); if (d.length === 10 || d.length === 11) d = '55' + d; return d ? 'https://web.whatsapp.com/send?phone=' + d : ''; }
function equipe() { return S.equipe && S.equipe.length ? S.equipe : (S.users || []).map(function (u) { return { id: u.id, nome: u.nome, papel: u.papel }; }); }
function carregar() {
  return NX.api('crmCarregar', {}).then(function (r) { D.cards = r.cards || []; D.config = r.config; D.semNegocio = r.semNegocio || 0; D.funil = r.funil || null; D.carregado = true; });
}

/* ================= quadro ================= */
NX.paginas.crm = function (view) {
  var dir = NX.eDiretor();
  var q = new URLSearchParams((location.hash.split('?')[1]) || '');
  if (q.get('ver') && VER[q.get('ver')] != null) F.ver = q.get('ver');
  view.innerHTML = '<div class="crm-orbs" aria-hidden="true"><i></i><i></i><i></i></div><div class="page crm-glass"><div class="page-head"><div><h1>CRM SOMMAR</h1><div class="sub">Funil por fase, próxima atividade, atrasados e parados. Tudo o que é feito pela extensão do WhatsApp aparece aqui.</div></div>' +
    '<div class="actions"><div class="seg" id="crmModo"><button type="button" data-modo="kanban">▦ Kanban</button><button type="button" data-modo="calendario">📅 Calendário</button></div><button class="btn ghost" id="crmLeads" type="button" title="Traz agora os leads novos da planilha do formulário (o sistema também confere sozinho a cada minuto)">Atualizar leads formulário</button><button class="btn ghost" id="crmRef" type="button">Atualizar</button><button class="btn primary" id="crmNovo" type="button">+ Novo cliente</button></div></div>' +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="grid" style="grid-template-columns:2fr ' + (dir ? '1fr ' : '') + '1fr"><label class="f">Buscar<input type="search" id="crmQ" placeholder="Nome ou telefone" value="' + esc(F.q) + '"></label>' +
      (dir ? '<label class="f">Responsável<select id="crmResp"><option value="">Todos</option></select></label>' : '') +
      '<label class="f">Mostrar<select id="crmVer">' + Object.keys(VER).map(function (k) { return '<option value="' + k + '">' + VER[k] + '</option>'; }).join('') + '</select></label></div>' +
      '<details class="crm-filtros"' + (temFiltros() ? ' open' : '') + '><summary>Mais filtros' + (temFiltros() ? ' <span class="tag alerta">ativos</span>' : '') + '</summary><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-top:8px">' +
        '<label class="f">Cadastro de<input type="date" data-filtro="criadoDe" value="' + esc(F.criadoDe) + '"></label><label class="f">Cadastro até<input type="date" data-filtro="criadoAte" value="' + esc(F.criadoAte) + '"></label>' +
        '<label class="f">Atualizado de<input type="date" data-filtro="atualDe" value="' + esc(F.atualDe) + '"></label><label class="f">Atualizado até<input type="date" data-filtro="atualAte" value="' + esc(F.atualAte) + '"></label>' +
        '<label class="f">Valor de (R$)<input type="number" min="0" data-filtro="valorMin" value="' + esc(F.valorMin) + '"></label><label class="f">Valor até (R$)<input type="number" min="0" data-filtro="valorMax" value="' + esc(F.valorMax) + '"></label>' +
        '<label class="f">Origem<select data-filtro="origem"><option value="">Todas</option></select></label>' +
        '<label class="f" style="flex-direction:row;align-items:center;gap:6px;margin-top:20px"><input type="checkbox" data-filtro="semResposta"' + (F.semResposta ? ' checked' : '') + ' style="width:auto"> Lead ainda sem resposta</label>' +
        '<div class="f"><span>&nbsp;</span><button class="btn small ghost" id="crmLimpar" type="button">Limpar filtros</button></div></div></details>' +
      '<div id="crmAviso"></div><div id="crmFimDia"></div></div>' +
    '<div class="tiles" id="crmSum"></div><div class="crm-cores" id="crmCores"></div><div id="crmFunil"></div><div class="crm-ordem" id="crmOrdem"></div><div class="crm-board" id="crmBoard"><div class="muted" style="padding:18px">Carregando o CRM…</div></div></div>';
  $('#crmQ').oninput = function () { F.q = this.value; quadro(); };
  $$('#crmModo [data-modo]').forEach(function (b) { b.classList.toggle('on', b.dataset.modo === F.modo); b.onclick = function () { F.modo = b.dataset.modo; $$('#crmModo [data-modo]').forEach(function (x) { x.classList.toggle('on', x === b); }); quadro(); }; });
  $$('[data-filtro]').forEach(function (i) { i.onchange = i.oninput = function () { F[i.dataset.filtro] = i.type === 'checkbox' ? i.checked : i.value; quadro(); }; });
  $('#crmLimpar').onclick = function () { ['criadoDe', 'criadoAte', 'atualDe', 'atualAte', 'valorMin', 'valorMax', 'origem'].forEach(function (k) { F[k] = ''; }); F.semResposta = false; NX.paginas.crm(view); };
  $('#crmVer').value = F.ver;
  $('#crmVer').onchange = function () { F.ver = this.value; quadro(); };
  $('#crmNovo').onclick = function () { novoCliente(); };
  $('#crmLeads').onclick = function () { atualizarLeads(this); };
  $('#crmRef').onclick = function () { var b = this; b.disabled = true; carregar().then(function () { b.disabled = false; quadro(); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); };
  $('#crmCores').addEventListener('click', function (e) { var t = e.target.closest('[data-ver]'); if (!t) return; F.ver = F.ver === t.dataset.ver ? '' : t.dataset.ver; $('#crmVer').value = F.ver; quadro(); });
  $('#crmSum').addEventListener('click', function (e) { var t = e.target.closest('[data-ver]'); if (!t) return; F.ver = F.ver === t.dataset.ver ? '' : t.dataset.ver; $('#crmVer').value = F.ver; quadro(); });
  $('#crmBoard').addEventListener('click', function (e) {
    if (e.target.closest('a[href]')) return;
    var ac = e.target.closest('[data-acao]');
    if (ac) { e.stopPropagation(); return acaoRapida(ac.dataset.acao, ac.dataset.id, ac); }
    var dd = e.target.closest('[data-cdia]'); if (dd) { F.dia = dd.dataset.cdia; return quadro(); }
    var nav = e.target.closest('[data-cmes]'); if (nav) { F.mes = nav.dataset.cmes; return quadro(); }
    var st = e.target.closest('[data-star]'), card = e.target.closest('[data-cli]');
    if (st && card) { e.stopPropagation(); var c = D.cards.filter(function (x) { return x.cliente.id === card.dataset.cli; })[0], v = +st.dataset.star; return mudarPrioridade(card.dataset.cli, c && c.negocio.prioridade === v ? v - 1 : v); }
    if (card) ficha(card.dataset.cli);
  });
  carregar().then(function () {
    var og = $('[data-filtro="origem"]'); if (og && D.config) { og.innerHTML = '<option value="">Todas</option>' + (D.config.origens || []).map(function (o) { return '<option' + (o === F.origem ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }
    if (dir) {
      var nomes = {}; D.cards.forEach(function (c) { if (c.negocio.responsavelId) nomes[c.negocio.responsavelId] = c.negocio.responsavel; });
      $('#crmResp').innerHTML = '<option value="">Todos</option>' + Object.keys(nomes).map(function (id) { return '<option value="' + esc(id) + '">' + esc(nomes[id]) + '</option>'; }).join('');
      $('#crmResp').value = F.resp; $('#crmResp').onchange = function () { F.resp = this.value; quadro(); };
    }
    quadro();
    if (q.get('cliente')) { history.replaceState(null, '', '#/crm'); ficha(q.get('cliente'), q.get('aba') || ''); }
    else if (q.get('ver')) history.replaceState(null, '', '#/crm');
  }).catch(function (e) { $('#crmBoard').innerHTML = '<p class="err" style="padding:18px">' + esc(e.message) + '</p>'; });
};
/* ações rápidas no cartão e na lista do dia: atividade feita, jogar para hoje */
function acaoRapida(acao, cid, btn) {
  var req = { clienteId: cid, origemTela: 'site' };
  if (acao === 'hoje') req.proximoPassoEm = hojeISO();
  else if (acao === 'feita') req.concluirProxima = true;
  else return;
  if (btn) btn.disabled = true;
  NX.api('crmMudar', req).then(function () { NX.toast(acao === 'hoje' ? 'Atividade passada para hoje' : 'Atividade feita. Agende a próxima na ficha.'); return carregar(); }).then(quadro).catch(function (e) { if (btn) btn.disabled = false; NX.toast(e.message, true); });
}
function temFiltros() { return !!(F.criadoDe || F.criadoAte || F.atualDe || F.atualAte || F.valorMin || F.valorMax || F.origem || F.semResposta); }
function mudarPrioridade(cid, v) {
  return NX.api('crmMudar', { clienteId: cid, prioridade: v, origemTela: 'site' }).then(function () { var c = D.cards.filter(function (x) { return x.cliente.id === cid; })[0]; if (c) c.negocio.prioridade = v; quadro(); }).catch(function (e) { NX.toast(e.message, true); });
}

function filtrados() {
  var q = NX.norm(F.q), dq = NX.digitos(F.q);
  return D.cards.filter(function (c) {
    var s = c.situacao || {};
    if (F.resp && c.negocio.responsavelId !== F.resp) return false;
    if (F.ver === 'alerta' && !(c.toques && c.toques.poucoPersonalizada)) return false;
    if (F.ver === 'atrasados' && !s.atrasado) return false;
    if (F.ver === 'parados' && !s.parado) return false;
    if ((F.ver === 'vermelho' || F.ver === 'amarelo' || F.ver === 'verde') && s.cor !== F.ver) return false;
    if (F.ver === 'prioridade' && (c.negocio.prioridade || 0) < 4) return false;
    if (F.ver === 'marcado' && !c.mencionado) return false;
    var criado = String(c.cliente.criadoEm || c.negocio.criadoEm || '').slice(0, 10), atual = String(c.negocio.atualizadoEm || '').slice(0, 10), valor = (c.orcamento && +c.orcamento.valorFinal) || 0;
    if (F.criadoDe && (!criado || criado < F.criadoDe)) return false;
    if (F.criadoAte && (!criado || criado > F.criadoAte)) return false;
    if (F.atualDe && (!atual || atual < F.atualDe)) return false;
    if (F.atualAte && (!atual || atual > F.atualAte)) return false;
    if (F.valorMin !== '' && F.valorMin != null && valor < +F.valorMin) return false;
    if (F.valorMax !== '' && F.valorMax != null && F.valorMax !== '' && valor > +F.valorMax) return false;
    if (F.origem && c.cliente.origem !== F.origem) return false;
    if (F.semResposta && !aguarda1a(c)) return false;
    if (q && !(NX.norm(c.cliente.nome).indexOf(q) >= 0 || (dq.length >= 3 && NX.digitos(c.cliente.telefone).indexOf(dq) >= 0))) return false;
    return true;
  });
}
/* ---------- fim de expediente: clientes mexidos hoje que ficaram sem próxima atividade ---------- */
function semAgendaHoje() {
  var hj = hojeISO(), eu = S.user && S.user.id, dir = NX.eDiretor(), fech = (D.config && D.config.fasesFechadas) || [];
  return D.cards.filter(function (c) {
    var n = c.negocio, t = c.toques || {};
    if (fech.indexOf(n.fase) >= 0 || t.ultimoDia !== hj) return false;
    if (dir ? (F.resp && n.responsavelId !== F.resp) : (n.responsavelId !== eu && n.proximoResponsavelId !== eu)) return false;
    return !n.proximoPassoEm || n.proximoPassoEm < hj;
  });
}
var LAT = { aberta: false };
function lateralSemAgenda() {
  var el = $('#crmLat');
  if (!LAT.aberta) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('aside'); el.id = 'crmLat'; el.className = 'crm-lat'; document.body.appendChild(el); }
  el.hidden = false;
  var l = semAgendaHoje();
  el.innerHTML = '<div class="crm-lat-h"><b>Sem próxima atividade</b><button type="button" class="iconbtn" id="crmLatX" title="Fechar">✕</button></div>' +
    '<p class="muted" style="margin:0 0 8px;font-size:12.5px">Clientes que tiveram movimento hoje e ficaram sem nada agendado (ou com a atividade vencida). Clique, agende a próxima e ele sai da lista.</p>' +
    (l.length ? l.map(function (c) { var n = c.negocio; return '<button type="button" class="crm-lat-i" data-latcli="' + esc(c.cliente.id) + '"><b>' + esc(c.cliente.nome) + '</b><span>' + esc(n.fase || '') + (n.status ? ' · ' + esc(n.status) : '') + (n.proximoPassoEm ? ' · <span class="crm-red">vencida ' + dataCurta(n.proximoPassoEm) + '</span>' : ' · ⚠ nada agendado') + '</span></button>'; }).join('') : '<p class="crm-ok-msg">✓ Todos os clientes de hoje estão com a próxima atividade agendada.</p>');
  $('#crmLatX').onclick = function () { LAT.aberta = false; lateralSemAgenda(); };
  $$('[data-latcli]', el).forEach(function (b) { b.onclick = function () { ficha(b.dataset.latcli, 'atividades'); }; });
}
function avisoFimDia() {
  var box = $('#crmFimDia'); if (!box) return;
  var l = semAgendaHoje(), hr = (D.config && D.config.avisoFimExpediente) || '', agora = new Date(), hm = NX.pad(agora.getHours()) + ':' + NX.pad(agora.getMinutes());
  box.innerHTML = l.length ? '<div class="inline" style="gap:10px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn tiny ghost crm-semag-b" id="crmSemAg">⚠ ' + l.length + ' cliente(s) mexido(s) hoje sem próxima atividade</button></div>' : '';
  var b = $('#crmSemAg'); if (b) b.onclick = function () { LAT.aberta = true; lateralSemAgenda(); };
  if (LAT.aberta) lateralSemAgenda();
  /* depois do horário do aviso, avisa uma vez por dia */
  var chave = 'nx_fimdia_' + hojeISO(), visto = false; try { visto = localStorage.getItem(chave) === '1'; } catch (e) {}
  if (hr && hm >= hr && l.length && !visto && NX.rotaAtual() === 'crm') {
    try { localStorage.setItem(chave, '1'); } catch (e) {}
    var fechar = NX.modal('<div class="modal-h"><div><h2>Fim de expediente</h2><p>' + l.length + ' cliente(s) que você mexeu hoje estão sem próxima atividade agendada. Agende antes de sair para nenhum ficar parado.</p></div><button class="iconbtn" data-fechar type="button">✕</button></div>' +
      '<div class="modal-f"><button class="btn ghost" data-fechar type="button">Depois</button><button class="btn primary" id="crmFimVer" type="button">Ver a lista</button></div>', function (m) {
        $('#crmFimVer', m).onclick = function () { fechar(); LAT.aberta = true; lateralSemAgenda(); };
      });
  }
}
NX.crmSemAgendaHoje = semAgendaHoje;
window.addEventListener('hashchange', function () { if (NX.rotaAtual() !== 'crm' && LAT.aberta) { LAT.aberta = false; lateralSemAgenda(); } });
function quadro() {
  if (!D.carregado) return;
  setTimeout(avisoFimDia, 0);
  var lista = filtrados(), cfg = D.config, dir = NX.eDiretor();
  var base = D.cards.filter(function (c) { return !F.resp || c.negocio.responsavelId === F.resp; });
  var n = function (f) { return base.filter(f).length; };
  var emNeg = lista.filter(function (c) { return c.negocio.fase === 'Negociação'; });
  var t = function (k, v, s, ver, cls) { return '<button type="button" class="tile crm-tile' + (cls ? ' ' + cls : '') + (ver && F.ver === ver ? ' on' : '') + '"' + (ver ? ' data-ver="' + ver + '"' : '') + '><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></button>'; };
  $('#crmSum').innerHTML = t('Clientes no funil', lista.length, F.ver ? VER[F.ver] : 'todos') +
    t('Em negociação', emNeg.length, brl(emNeg.reduce(function (s, c) { return s + ((c.orcamento && +c.orcamento.valorFinal) || (c.negocio.asana && +c.negocio.asana.orcamento) || 0); }, 0)) + ' orçado') +
    t('Atrasados', n(function (c) { return c.situacao && c.situacao.atrasado; }), 'próxima atividade vencida', 'atrasados', 'red') +
    t('Parados', n(function (c) { return c.situacao && c.situacao.parado; }), 'nada agendado e nós sem falar há ' + (cfg.diasParado || 7) + '+ dias', 'parados', 'amber') +
    t('Pouco personalizada', n(function (c) { return c.toques && c.toques.poucoPersonalizada; }), 'últimos 14 dias', 'alerta');
  var L = cfg.cores || { verde: 7, amarelo: 10, vermelho: 15 }, nc = function (k) { return n(function (c) { return c.situacao && c.situacao.cor === k; }); };
  var cb = function (k, txt) { return '<button type="button" class="crm-cor ' + k + (F.ver === k ? ' on' : '') + '" data-ver="' + k + '"><i></i><b>' + nc(k) + '</b> ' + txt + '</button>'; };
  $('#crmCores').innerHTML = cb('vermelho', 'mais de ' + L.vermelho + ' dias sem contato nosso e nada agendado') + cb('amarelo', 'mais de ' + L.amarelo + ' dias sem retorno do cliente') + cb('verde', 'cliente falou nos últimos ' + L.verde + ' dias');
  $('#crmAviso').innerHTML = dir && D.semNegocio ? '<div class="inline" style="gap:10px;margin-top:10px;flex-wrap:wrap"><span class="tag alerta">' + D.semNegocio + ' cliente(s) cadastrados ainda sem fase no funil</span><button class="btn tiny ghost" id="crmCriar" type="button">Colocar todos em ' + esc(cfg.faseInicial || cfg.fases[1] || 'LEAD INBOUND') + '</button></div>' : '';
  if (dir) $('#crmAviso').innerHTML += '<div class="inline" style="gap:10px;margin-top:10px"><button class="btn tiny ghost" id="crmLeadsCfg" type="button">Leads do formulário: ajustes</button><button class="btn tiny ghost" id="crmAsana" type="button">Importar do Asana</button><button class="btn tiny ghost" id="crmLigOrc" type="button">Ligar orçamentos aos clientes</button></div>';
  var ba = $('#crmAsana'); if (ba) ba.onclick = importarAsana;
  var blc = $('#crmLeadsCfg'); if (blc) blc.onclick = ajustesLeads;
  var bl = $('#crmLigOrc'); if (bl) bl.onclick = ligarOrcamentos;
  var bc = $('#crmCriar');
  if (bc) bc.onclick = function () {
    if (!confirm('Criar a fase inicial para ' + D.semNegocio + ' cliente(s) que ainda não estão no funil?')) return;
    bc.disabled = true;
    NX.api('crmCriarNegocios', {}).then(function (r) { NX.toast(r.criados + ' cliente(s) entraram no funil'); return carregar(); }).then(quadro).catch(function (e) { bc.disabled = false; NX.toast(e.message, true); });
  };
  /* ordem dos cards em cada coluna (escolhida em cima do quadro) */
  var hj = hojeISO(), px = function (c) { return c.negocio.proximoPassoEm || ''; };
  var porData = function (fa, desc) { return function (a, b) { var x = fa(a), y = fa(b); if (!x !== !y) return x ? -1 : 1; return desc ? String(y).localeCompare(String(x)) : String(x).localeCompare(String(y)); }; };
  var ORDENS = {
    atraso: function (a, b) { var sa = (a.situacao || {}).atrasado, sb = (b.situacao || {}).atrasado; if (!!sa !== !!sb) return sa ? -1 : 1; return porData(px)(a, b); },
    hoje: function (a, b) { var r = function (c) { var d = px(c); return d === hj ? 0 : d && d < hj ? 1 : d ? 2 : 3; }; return r(a) - r(b) || porData(px)(a, b); },
    atualizacao: porData(function (c) { return c.negocio.atualizadoEm; }, true),
    criacao: porData(function (c) { return c.cliente.criadoEm || c.negocio.criadoEm; }, true),
    valor: function (a, b) { var v = function (c) { return (c.orcamento && +c.orcamento.valorFinal) || (c.negocio.asana && +c.negocio.asana.orcamento) || 0; }; return v(b) - v(a); }
  };
  $('#crmOrdem').innerHTML = F.modo === 'calendario' ? '' : '<span class="muted">Ordenar:</span>' + Object.keys(ORD).map(function (k) { return '<button type="button" class="crm-chip' + (F.ordem === k ? ' on' : '') + '" data-ordem="' + k + '">' + ORD[k] + '</button>'; }).join('');
  NX.$$('[data-ordem]').forEach(function (b) { b.onclick = function () { F.ordem = b.dataset.ordem; try { localStorage.setItem('nx_crm_ordem', F.ordem); } catch (e) {} quadro(); }; });
  /* padrão: atrasados primeiro, depois mais estrelas, depois contato mais recente */
  var ordem = ORDENS[F.ordem] || function (a, b) {
    var sa = a.situacao || {}, sb = b.situacao || {};
    if (!!sb.atrasado !== !!sa.atrasado) return sb.atrasado ? 1 : -1;
    if ((b.negocio.prioridade || 0) !== (a.negocio.prioridade || 0)) return (b.negocio.prioridade || 0) - (a.negocio.prioridade || 0);
    return String(sb.ultimoContato || '').localeCompare(String(sa.ultimoContato || ''));
  };
  $('#crmFunil').innerHTML = funilHtml();
  $('#crmBoard').classList.toggle('crm-cal-modo', F.modo === 'calendario');
  if (F.modo === 'calendario') { $('#crmBoard').innerHTML = calendario(lista); return; }
  $('#crmBoard').innerHTML = cfg.fases.map(function (fase) {
    var cs = lista.filter(function (c) { return c.negocio.fase === fase; }).sort(ordem);
    var soma = cs.reduce(function (s, c) { return s + ((c.orcamento && +c.orcamento.valorFinal) || (c.negocio.asana && +c.negocio.asana.orcamento) || 0); }, 0);
    var fz = (D.funil && D.funil.fases && D.funil.fases[fase]) || {};
    var atr = cs.filter(function (c) { return c.situacao && c.situacao.atrasado; }).length;
    return '<section class="crm-col"><header><b>' + esc(fase) + ' <i class="crm-qtd">' + cs.length + '</i></b><span class="crm-col-v">' + (soma ? brl(soma) : '<span class="muted">R$ 0</span>') + '</span><span>' + [fz.chanceGanho != null ? fz.chanceGanho + '% fecham' : '', fz.diasMediana != null ? '~' + Math.round(fz.diasMediana) + ' dias na fase' : '', atr ? '<em class="crm-red">' + atr + ' atrasado' + (atr > 1 ? 's' : '') + '</em>' : ''].filter(Boolean).join(' · ') + '</span></header><div class="crm-cards">' +
      (cs.length ? cs.slice(0, 200).map(cartao).join('') + (cs.length > 200 ? '<p class="muted" style="font-size:12px;margin:6px">+' + (cs.length - 200) + ' (use a busca)</p>' : '') : '<p class="muted" style="font-size:12px;margin:6px">Nenhum cliente</p>') + '</div></section>';
  }).join('');
}
/* Diretoria: liga aos clientes do CRM os orçamentos feitos antes do CRM (pela tarefa do Asana ou pelo telefone). Prévia primeiro. */
function ligarOrcamentos() {
  var VIA = { asana: 'tarefa do Asana', telefone: 'telefone' };
  NX.modal('<div class="modal-h"><div><h2>Ligar orçamentos aos clientes</h2><p>Orçamentos feitos antes do CRM passam a aparecer na ficha e no negócio do cliente. Liga pela tarefa do Asana do orçamento ou, sem ela, pelo telefone. A prévia não grava nada.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="inline" style="justify-content:flex-end;gap:8px"><button class="btn small" id="loPrev" type="button">Ver prévia</button><button class="btn small primary" id="loGo" type="button" disabled>Ligar</button></div>' +
    '<div id="loOut" style="margin-top:12px"></div><div class="err" id="loErr"></div></div>', function (m) {
    m.style.maxWidth = '980px';
    function rodar(simular) {
      $('#loErr', m).textContent = ''; $('#loPrev', m).disabled = $('#loGo', m).disabled = true;
      $('#loOut', m).innerHTML = '<p class="muted">' + (simular ? 'Conferindo…' : 'Ligando…') + '</p>';
      NX.api('crmLigarOrcamentos', { simular: simular }).then(function (r) {
        $('#loOut', m).innerHTML = '<p><b>' + r.itens.length + '</b> orçamento(s) para ligar' + (r.semPar.length ? ' · ' + r.semPar.length + ' sem cliente no CRM' : '') +
          (simular ? ' · <span class="tag alerta">prévia, nada gravado</span>' : ' · <span class="tag faturado">ligados</span>') + '</p>' +
          (r.itens.length ? '<div class="tbl-wrap"><table class="t"><thead><tr><th>Orçamento</th><th>Cliente no CRM</th><th>Por</th><th>Fase</th><th>Responsável</th></tr></thead><tbody>' + r.itens.map(function (x) {
            return '<tr><td>' + esc(x.orcamento) + '<div class="muted" style="font-size:12px">' + esc(x.numero || '') + ' · ' + brl(x.valor) + ' · ' + esc(x.vendedor) + '</div></td><td>' + esc(x.cliente) + (x.nomeDiferente ? ' <span class="tag alerta">nome diferente</span>' : '') + '</td><td>' + esc(VIA[x.via] || x.via) + '</td><td>' + esc(x.fase || '—') + '</td><td>' + esc(x.responsavel || '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '') +
          (r.semPar.length ? '<h3 style="margin-top:14px">Sem cliente no CRM</h3><p class="muted">Ficam como estão. Cadastre o cliente (ou importe a tarefa do Asana) e rode de novo.</p><ul>' + r.semPar.map(function (x) { return '<li>' + esc(x.cliente) + ' · ' + esc(x.telefone || 'sem telefone') + ' <span class="muted">(' + esc(x.numero || '') + ', ' + esc(x.vendedor) + ')</span></li>'; }).join('') + '</ul>' : '');
        $('#loPrev', m).disabled = false; $('#loGo', m).disabled = !simular || !r.itens.length;
        if (!simular) carregar().then(quadro);
      }).catch(function (e) { $('#loErr', m).textContent = e.message; $('#loOut', m).innerHTML = ''; $('#loPrev', m).disabled = false; });
    }
    $('#loPrev', m).onclick = function () { rodar(true); };
    $('#loGo', m).onclick = function () { rodar(false); };
    rodar(true);
  });
}
/* Diretoria: traz do Asana as tarefas de um responsável, uma fase por vez. Primeiro a prévia
   (nada é gravado), depois a importação. Rodar de novo não duplica. */
var ASANA_ORDEM = ['Negociação', 'Aguardando Medida', 'Em qualificação', 'LEAD INBOUND', 'Leads Formulário', 'Agenda Aplicação', 'Lead Futuro [FRIO]', 'Fechado com sucesso', 'Fechado sem sucesso', 'Parcerias'];
function importarAsana() {
  var ACAO = { criar: 'Novo', mesclar: 'Juntar com cliente existente', atualizar: 'Já importado (atualiza)' };
  NX.modal('<div class="modal-h"><div><h2>Importar do Asana</h2><p>Uma fase por vez. A prévia não grava nada. Clientes com o mesmo telefone são juntados, e o histórico entra com as datas e autores do Asana.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="grid"><label class="f">Responsável no Asana<input type="text" id="aResp" value="Nathalie"></label>' +
    '<label class="f">Fase<select id="aFase">' + ASANA_ORDEM.map(function (f) { return '<option>' + esc(f) + '</option>'; }).join('') + '</select></label>' +
    '<label class="f full">Planilha do painel (opcional: se preencher, usa a planilha em vez da API do Asana)<input type="url" id="aPlan" placeholder="https://docs.google.com/spreadsheets/d/…"></label></div>' +
    '<div class="inline" style="justify-content:flex-end;gap:8px;margin-top:10px"><button class="btn small" id="aPrev" type="button">Ver prévia</button><button class="btn small primary" id="aGo" type="button" disabled>Importar esta fase</button></div>' +
    '<div id="aOut" style="margin-top:12px"></div><div class="err" id="aErr"></div></div>', function (m) {
    var prevOk = '';
    function rodar(simular) {
      var fase = $('#aFase', m).value, itens = [], lidas = 0, fonte = '';
      $('#aErr', m).textContent = ''; $('#aPrev', m).disabled = $('#aGo', m).disabled = true;
      $('#aOut', m).innerHTML = '<p class="muted">' + (simular ? 'Lendo o Asana…' : 'Importando…') + '</p>';
      var passo = function (offset) {
        return NX.api('crmImportarAsana', { fase: fase, responsavel: $('#aResp', m).value, planilha: $('#aPlan', m).value, simular: simular, offset: offset, limite: 25 }).then(function (r) {
          itens = itens.concat(r.itens); lidas += r.lidas || 0; fonte = r.fonte;
          $('#aOut', m).innerHTML = '<p class="muted">' + itens.length + ' tarefa(s) até agora…</p>';
          return r.proximo ? passo(r.proximo) : null;
        });
      };
      passo('').then(function () {
        var n = function (a) { return itens.filter(function (x) { return x.acao === a; }).length; };
        var ev = itens.reduce(function (s, x) { return s + x.eventos; }, 0);
        $('#aOut', m).innerHTML = '<p><b>' + esc(fase) + '</b> · ' + itens.length + ' tarefa(s) · ' + n('criar') + ' novo(s), ' + n('mesclar') + ' juntado(s), ' + n('atualizar') + ' já importado(s) · ' + ev + ' evento(s) de histórico' +
          (simular ? ' · <span class="tag alerta">prévia, nada gravado</span>' : ' · <span class="tag faturado">importado</span>') + ' <span class="muted">(fonte: ' + esc(fonte) + ')</span></p>' +
          (itens.length ? '<div class="tbl-wrap"><table class="t"><thead><tr><th>Cliente</th><th>Telefone</th><th>O que acontece</th><th class="right">Histórico</th><th>Atenção</th></tr></thead><tbody>' + itens.map(function (x) {
            return '<tr><td>' + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.nome) + '</a>' : esc(x.nome)) + (x.dados && x.dados.orcamento ? '<div class="muted" style="font-size:12px">' + brl(x.dados.orcamento) + (x.dados.area ? ' · ' + f2(x.dados.area) + ' m²' : '') + '</div>' : '') + '</td>' +
              '<td class="nowrap">' + esc(x.telefone || '—') + '</td><td>' + esc(ACAO[x.acao] || x.acao) + (x.clienteExistente ? '<div class="muted" style="font-size:12px">' + esc(x.clienteExistente) + '</div>' : '') + '</td>' +
              '<td class="right">' + x.eventos + '</td><td style="font-size:12.5px">' + (x.avisos.length ? '<span class="crm-red">' + x.avisos.map(esc).join('<br>') + '</span>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<p class="muted">Nenhuma tarefa desse responsável nessa fase.</p>');
        prevOk = simular ? fase : '';
        $('#aPrev', m).disabled = false; $('#aGo', m).disabled = !prevOk || !itens.length;
        if (!simular) carregar().then(quadro);
      }).catch(function (e) { $('#aErr', m).textContent = e.message; $('#aOut', m).innerHTML = ''; $('#aPrev', m).disabled = false; });
    }
    $('#aFase', m).onchange = function () { prevOk = ''; $('#aGo', m).disabled = true; $('#aOut', m).innerHTML = ''; };
    $('#aPrev', m).onclick = function () { rodar(true); };
    $('#aGo', m).onclick = function () { if (prevOk && confirm('Importar ' + prevOk + ' para o CRM?')) rodar(false); };
  });
}

/* bolinha com as iniciais do responsável (como no Asana) */
function avatar(nome) {
  nome = String(nome || '').trim(); if (!nome) return '';
  var p = nome.replace(/([a-z])([A-Z])/g, '$1 $2').split(/\s+/), ini = (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : (p[0][1] || ''))).toUpperCase();
  var h = 0; for (var i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) % 360;
  return '<span class="crm-av" title="' + esc(nome) + '" style="background:hsl(' + h + ',55%,48%)">' + esc(ini) + '</span>';
}
/* faixa de conversão do funil, em cima do quadro */
function funilHtml() {
  var f = D.funil; if (!f || F.modo === 'calendario') return '';
  var dias = function (d) { return d == null ? '—' : Math.round(d) + ' dias'; }, pct = function (p) { return p == null ? '—' : p + '%'; };
  var t = function (k, v, s, tip) { return '<div class="crm-fk" title="' + esc(tip) + '"><span>' + k + '</span><b>' + v + '</b><small>' + s + '</small></div>'; };
  return '<details class="crm-conversao" open><summary>Conversão do funil <span class="muted">· clientes que estão no quadro</span></summary><div class="crm-fks">' +
    t('Taxa de ganho', pct(f.taxaGanho), f.ganhos + ' ganhos · ' + f.perdidos + ' perdidos', 'Fechados com sucesso ÷ (sucesso + sem sucesso)') +
    t('Lead → venda', f.leadParaVenda == null ? '—' : String(f.leadParaVenda).replace('.', ',') + '%', 'dos leads viraram venda', 'Vendas ÷ todos os leads que entraram no funil') +
    t('Ticket médio', f.ticketMedio ? brl(f.ticketMedio) : '—', 'das vendas fechadas', 'Média do orçamento dos negócios fechados com sucesso') +
    t('Ciclo de venda', dias(f.cicloMediana), 'mediana do cadastro ao fechamento', 'Dias entre o cadastro do lead e a entrada em Fechado com sucesso') +
    t('Pipeline aberto', brl(f.pipelineAberto || 0), 'orçado nas fases abertas', 'Soma dos orçamentos das fases da escada ainda não fechadas') +
    t('Previsão ponderada', brl(f.pipelinePonderado || 0), 'todo o pipeline aberto', 'Cada orçamento × % de negócios daquela fase que já fecharam com sucesso') +
    (f.previsao ? t('Previsão da semana', brl(f.previsao.semana), f.previsao.qtdSemana + ' negócio(s) com fechamento previsto', 'Negócios com previsão de fechamento nesta semana: orçamento × chance da fase') +
      t('Previsão do mês', brl(f.previsao.mes), f.previsao.qtdMes + ' negócio(s)', 'Negócios com previsão de fechamento neste mês: orçamento × chance da fase') +
      t('Previsão do trimestre', brl(f.previsao.trimestre), f.previsao.qtdTrimestre + ' negócio(s)' + (f.previsao.semData ? ' · ' + f.previsao.semData + ' sem data' : ''), 'Negócios com previsão de fechamento neste trimestre. Negócios sem a data não entram: preencha "Previsão de fechamento" na ficha.') : '') +
    '</div><div class="crm-conv-f">' + f.conversao.map(function (x) {
      return '<div class="crm-cv' + (x.pct != null && x.pct < 40 ? ' baixo' : '') + '" title="Imediata: ' + x.avancaram + ' de ' + x.chegaram + ' passaram para ' + esc(x.para) + '. Total: ' + (x.ganharam || 0) + ' de ' + x.chegaram + ' chegaram a Fechado com sucesso."><small>' + esc(x.de) + ' →</small><b>' + pct(x.pct) + '</b><small class="crm-cv-t">total ' + pct(x.total) + '</small><i style="width:' + (x.pct || 0) + '%"></i></div>';
    }).join('') + '</div><p class="muted" style="font-size:12px;margin:6px 2px 0">Número grande: conversão imediata (para a fase seguinte). "Total": desta fase até Fechado com sucesso.</p></details>';
}
/* ---------- leads do formulário (planilha Leads Facebook) ---------- */
function resumoLeads(r) {
  var p = [];
  if (r.novos.length) p.push(r.novos.length + ' novo(s)');
  if (r.novamente.length) p.push('🔥 ' + r.novamente.length + ' cadastrou(aram) novamente');
  if (r.repetidos.length) p.push(r.repetidos.length + ' repetido(s) em menos de 2 dias');
  if (r.semTelefone.length) p.push(r.semTelefone.length + ' sem telefone');
  return p.length ? p.join(' · ') : 'Nenhum lead novo na planilha';
}
function atualizarLeads(b) {
  b.disabled = true; var t0 = b.textContent; b.textContent = 'Buscando leads…';
  NX.api('crmLeadsAtualizar', {}).then(function (r) { b.disabled = false; b.textContent = t0; NX.toast(resumoLeads(r)); return carregar().then(quadro); })
    .catch(function (e) { b.disabled = false; b.textContent = t0; NX.toast(e.message, true); });
}
function ajustesLeads() {
  NX.api('crmLeadsConfig', {}).then(function (r) {
    var c = r.config, ult = c.ultimoResultado;
    NX.modal('<div class="modal-h"><div><h2>Leads do formulário</h2><p>Cada lead novo da planilha vira cliente na fase Leads Formulário, com nome, telefone e a descrição (onde o sol incomoda, data, campanha e ads). Quem se cadastrar de novo 2 dias ou mais depois ganha a tag "Cadastrou novamente", um aviso e sobe na fila.</p></div><button class="iconbtn" data-fechar type="button">✕</button></div>' +
      '<div class="modal-b"><div class="grid" style="grid-template-columns:1fr 1fr;gap:12px">' +
      '<label class="f full">Planilha<input type="text" id="lpP" value="' + esc('https://docs.google.com/spreadsheets/d/' + c.planilha) + '"></label>' +
      '<label class="f">Trazer leads cadastrados a partir de<input type="date" id="lpD" value="' + esc(c.desde || new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10)) + '"></label>' +
      '<label class="f">Responsável pelos leads novos<select id="lpR"><option value="">Automático (1º vendedor)</option>' + r.equipe.map(function (u) { return '<option value="' + esc(u.id) + '"' + (u.id === c.responsavelId ? ' selected' : '') + '>' + esc(u.nome) + '</option>'; }).join('') + '</select></label>' +
      '<label class="chk full"><input type="checkbox" id="lpA"' + (c.ativo ? ' checked' : '') + '> Conferir a planilha sozinho a cada minuto</label></div>' +
      '<p class="muted" style="font-size:12.5px;margin-top:10px">' + (c.ultimaVez ? 'Última conferência: ' + esc(NX.dataBR(c.ultimaVez.slice(0, 10))) + ' ' + esc(new Date(c.ultimaVez).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })) + (ult ? ' · ' + ult.novos + ' novo(s), ' + ult.novamente + ' de novo · por ' + esc(ult.por) : '') : 'Ainda não conferiu nenhuma vez.') + '</p>' +
      '<div id="lpPrev"></div></div>' +
      '<div class="modal-f" style="gap:8px;flex-wrap:wrap"><button class="btn ghost" id="lpG" type="button" title="Liga a conferência automática no Apps Script (uma vez)">Ligar conferência automática</button><button class="btn ghost" id="lpS" type="button">Prévia (não grava)</button><button class="btn primary" id="lpOk" type="button">Salvar e trazer agora</button></div>', function (m, fechar) {
    var salvar = function () { return NX.api('crmLeadsConfig', { planilha: $('#lpP', m).value, desde: $('#lpD', m).value, responsavelId: $('#lpR', m).value, ativo: $('#lpA', m).checked }); };
    $('#lpS', m).onclick = function () {
      var b = this; b.disabled = true;
      salvar().then(function () { return NX.api('crmLeadsAtualizar', { simular: true }); }).then(function (x) {
        b.disabled = false;
        var l = function (t, arr) { return arr.length ? '<p style="margin:8px 0 2px"><b>' + t + '</b></p><ul style="margin:0;padding-left:18px;font-size:12.5px">' + arr.slice(0, 40).map(function (i) { return '<li>' + esc(i.nome || '—') + ' · ' + esc(i.telefone) + ' · ' + esc(NX.dataBR(i.em.slice(0, 10))) + (i.cliente ? ' (já é ' + esc(i.cliente) + ')' : '') + '</li>'; }).join('') + (arr.length > 40 ? '<li>… e mais ' + (arr.length - 40) + '</li>' : '') + '</ul>' : ''; };
        $('#lpPrev', m).innerHTML = '<div class="card" style="padding:12px;margin-top:10px"><b>' + esc(resumoLeads(x)) + '</b> <span class="muted">· ' + x.total + ' lead(s) desde ' + esc(NX.dataBR(x.desde)) + ' · responsável: ' + esc(x.responsavel || '—') + '</span>' + l('Novos clientes', x.novos) + l('🔥 Cadastraram novamente', x.novamente) + '</div>';
      }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); });
    };
    $('#lpOk', m).onclick = function () { var b = this; b.disabled = true; salvar().then(function () { return NX.api('crmLeadsAtualizar', {}); }).then(function (x) { NX.toast(resumoLeads(x)); fechar(); return carregar().then(quadro); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); };
    $('#lpG', m).onclick = function () { var b = this; b.disabled = true; NX.api('crmLeadsGatilho', {}).then(function () { b.textContent = '✓ Conferência automática ligada'; NX.toast('Pronto: a planilha será conferida a cada minuto'); }).catch(function (e) { b.disabled = false; NX.toast('O Apps Script ainda não tem permissão para gatilhos. Abra o editor, escolha a função instalarGatilhoLeads e clique em Executar uma vez. (' + e.message + ')', true); }); };
    });
  }).catch(function (e) { NX.toast(e.message, true); });
}
function tagsHtml(n, cfg) { cfg = cfg || D.config; return (n && n.tags || []).map(function (t) { var tx = tagTexto(t, n, cfg); return '<span class="crm-tagq" title="' + esc(t + ': ' + (1 + (n.recadastros || []).length) + ' cadastro(s) no formulário' + (n.ultimoRecadastro ? ', o último em ' + NX.dataBR(String(n.ultimoRecadastro).slice(0, 10)) : '')) + '">' + esc(tx) + '</span>'; }).join(''); }
function cartao(c) {
  var t = c.toques || {}, o = c.orcamento, s = c.situacao || {}, n = c.negocio, wa = linkWhats(c.cliente.telefone);
  var prox = n.proximoPassoEm ? (n.proximoTipo ? esc(n.proximoTipo) + ' · ' : '') + dataCurta(n.proximoPassoEm) : '';
  return '<div role="button" tabindex="0" class="crm-card' + (s.cor ? ' cor-' + s.cor : '') + '" data-cli="' + esc(c.cliente.id) + '">' +
    '<div class="crm-card-h"><b>' + esc(c.cliente.nome) + '</b>' + estrelas(n.prioridade, true) + '</div>' + (n.tags && n.tags.length ? '<div>' + tagsHtml(n) + '</div>' : '') +
    (n.status ? '<span class="crm-st">' + esc(n.status) + '</span>' : '') +
    '<span class="crm-ln">' + (o ? brl(o.valorFinal) + (o.area > 0 ? ' · ' + f2(o.area) + ' m²' : '') : (n.asana && n.asana.orcamento ? brl(n.asana.orcamento) + (n.asana.area > 0 ? ' · ' + f2(n.asana.area) + ' m²' : '') + ' <span class="muted">· Asana</span>' : '<span class="muted">sem orçamento</span>')) + '</span>' +
    '<span class="crm-ln muted" title="Última mensagem do cliente salva pela extensão">Cliente falou: ' + (s.ultimoCliente ? dataCurta(s.ultimoCliente) + ' (' + quando(s.ultimoCliente) + ')' : 'sem mensagem salva') + '</span>' +
    '<span class="crm-ln muted" title="Última mensagem nossa, ligação ou touch do Asana">Nós falamos: ' + (s.ultimoContato ? dataCurta(s.ultimoContato) + ' (' + quando(s.ultimoContato) + ')' : 'nunca') + '</span>' +
    '<span class="crm-ln crm-touch" title="Touch = mensagem enviada ou ligação tentada, no máximo 1 por dia. Total e na fase atual.">' + touchTxt(t, true) + '</span>' +
    '<span class="crm-ln' + (s.atrasado ? ' crm-red' : '') + '">' + (s.atrasado ? '● Atrasado: ' + prox : prox ? 'Próxima: ' + prox + (respNome(n) ? ' <span class="muted">· ' + esc(respNome(n)) + '</span>' : '') : '<span class="crm-semag" title="Cliente sem próxima atividade agendada">⚠ Nada agendado</span>') + '</span>' +
    (s.diasSemRetorno ? '<span class="tag crm-tag-ret ' + (s.cor || '') + '" title="Dias desde a última vez que o cliente falou">Sem retorno há ' + diasTxt(s.diasSemRetorno) + '</span>' : '') +
    (s.parado ? '<span class="tag crm-tag-parado" title="Dias desde a última vez que nós falamos com o cliente' + (s.semContatoRegistrado ? ' (nenhum contato registrado: conta desde a entrada do lead)' : '') + '">Parado há ' + (s.diasSemContato == null ? 'muito tempo' : diasTxt(s.diasSemContato)) + '</span>' : '') +
    (t.poucoPersonalizada ? '<span class="tag alerta">Conversa pouco personalizada</span>' : '') +
    (c.mencionado ? '<span class="tag crm-tag-men">@ você foi marcado(a)</span>' : '') +
    (aguarda1a(c) ? '<span class="tag crm-tag-atr" title="Lead novo: tempo desde o cadastro até a nossa 1ª mensagem ou ligação">Aguardando 1ª resposta há ' + fmtMin(c.resposta.minutos) + ' (' + fmtMin(c.resposta.minutosUteis) + ' úteis)</span>' : '') +
    (s.atrasado ? '<button type="button" class="btn tiny ghost crm-hoje" data-acao="hoje" data-id="' + esc(c.cliente.id) + '">→ Jogar para hoje</button>' : '') +
    '<div class="crm-card-f"><span class="crm-card-q">' + avatar(n.responsavel) + (n.proximoPassoEm ? '<span class="crm-due' + (s.atrasado ? ' atr' : n.proximoPassoEm === hojeISO() ? ' hoje' : '') + '" title="Próxima atividade">' + (n.proximoPassoEm === hojeISO() ? 'Hoje' : dataCurta(n.proximoPassoEm)) + '</span>' : '') + '</span>' + (wa ? '<a class="crm-wa" href="' + wa + '" target="_blank" rel="noopener" title="Abrir a conversa no WhatsApp">' + WA + '</a>' : '') + '</div></div>';
}

function novoCliente() {
  NX.modal('<div class="modal-h"><div><h2>Novo cliente no CRM</h2><p>Basta nome e telefone. O cliente entra na fase ' + esc((D.config && D.config.fases[1]) || 'LEAD INBOUND') + ' e aparece também em Clientes e na proposta.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="grid"><label class="f full">Nome<input type="text" id="ncN" autocomplete="off"></label><label class="f">Telefone com DDD<input type="tel" id="ncT" placeholder="81 99999-9999"></label>' +
    '<label class="f">Origem<select id="ncO">' + ((D.config && D.config.origens) || ['Direto no WhatsApp']).map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select></label></div><div class="err" id="ncE"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="ncOk" type="button">Cadastrar</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '520px'; setTimeout(function () { $('#ncN', m).focus(); }, 50);
      $('#ncOk', m).onclick = function () {
        var b = this; b.disabled = true; $('#ncE', m).textContent = '';
        NX.api('crmCadastrar', { cliente: { nome: $('#ncN', m).value, telefone: $('#ncT', m).value, origem: $('#ncO', m).value }, origemTela: 'site', confirmarParecido: b.dataset.confirmar === '1' }).then(function (r) {
          if (r.cliente && !(S.clientes || []).some(function (x) { return x.id === r.cliente.id; })) S.clientes.push(r.cliente);
          fechar(); NX.toast('Cliente no CRM'); return carregar().then(function () { quadro(); ficha(r.cliente.id); });
        }).catch(function (e) {
          b.disabled = false; $('#ncE', m).innerHTML = '<div class="crm-dup">⚠ ' + esc(e.message) + '</div>';
          if (/nome parecido/.test(e.message)) { b.dataset.confirmar = '1'; b.textContent = 'Não é a mesma pessoa, cadastrar'; }
        });
      };
      $('#ncN', m).oninput = $('#ncT', m).oninput = function () { var b = $('#ncOk', m); delete b.dataset.confirmar; b.textContent = 'Cadastrar'; };
    });
}

/* ================= ficha do cliente (abas) ================= */
var ABAS = [['resumo', 'Resumo'], ['contato', 'Contato'], ['conversa', 'Conversa'], ['atividades', 'Atividades'], ['linha', 'Linha do tempo'], ['anexos', 'Anexos'], ['metricas', 'Métricas'], ['gestao', 'Análise da gestão']];
var TIPO_EV = { recadastro: '🔥 Cadastrou novamente', importacao: '📥 Histórico importado', duplicidade: '⚠ Possível duplicidade', comentario: '', fase: '', status: 'Atualização', cadastro: 'Cadastro', ligacao: 'Ligação', atividade: 'Atividade feita', anexo: 'Anexo', analise: 'Análise da gestão', bsc: 'BSC', historico: 'Asana', pedidoAcesso: 'Pedido de acesso', acesso: 'Acesso', obsMsg: '' };
var RES_LIG = ['Atendeu', 'Não atendeu', 'Caixa postal', 'Pediu para ligar depois'];

function ficha(clienteId, aba) {
  var R = null, CONV = null, CONDS = null, A = aba || 'resumo', M = null, fecharM = null;
  var buscar = function () { return NX.api('crmBuscar', { clienteId: clienteId, eventos: 200 }).then(function (r) { R = r; return r; }); };
  var chamar = function (acao, dados, msg) {
    dados.clienteId = clienteId; dados.origemTela = 'site'; dados.eventos = 200;
    return NX.api(acao, dados).then(function (r) { if (r.cliente) R = r; if (msg) NX.toast(msg); desenhar(); atualizarQuadro(); return r; });
  };
  var atualizarQuadro = function () { if (NX.rotaAtual() === 'crm') carregar().then(quadro).catch(function () {}); };
  buscar().then(function (r) {
    if (!r.cliente || r.restrito) return NX.toast(r.restrito ? 'Cliente de ' + r.cliente.outroResponsavel : 'Cliente não encontrado', true);
    if ((r.mencoesPendentes || []).length) NX.api('crmMencaoVista', { clienteId: clienteId }).then(function () { if (S.crmNovidades) { S.crmNovidades.mencoes = (S.crmNovidades.mencoes || []).filter(function (x) { return x.clienteId !== clienteId; }); if (NX.atualizarBarra) NX.atualizarBarra(); } }).catch(function () {});
    fecharM = NX.modal('<div id="crmFicha"></div>', function (m) { M = m; m.style.maxWidth = '1040px'; m.classList.add('crm-modal'); });
    desenhar();
  }).catch(function (e) { NX.toast(e.message, true); });

  function desenhar() {
    var r = R, c = r.cliente, n = r.negocio || {}, cfg = r.config, s = r.situacao || {}, v = r.vigente, wa = linkWhats(c.telefone), dir = NX.eDiretor();
    var cont = $('#crmFicha', M); if (!cont) return;
    M.style.maxWidth = A === 'gestao' ? '1320px' : '1040px';
    cont.innerHTML = '<div class="modal-h crm-fh"><div style="min-width:0"><div class="inline" style="gap:10px;flex-wrap:wrap"><h2 style="margin:0">' + esc(c.nome) + '</h2>' + estrelas(n.prioridade, true) + tagsHtml(n, cfg) +
        (s.atrasado ? '<span class="tag crm-tag-atr">Atrasado</span>' : s.parado ? '<span class="tag crm-tag-parado">Parado</span>' : '') + '</div>' +
        '<p>' + esc(c.telefone || 'sem telefone') + (c.origem ? ' · ' + esc(c.origem) : '') + '</p></div>' +
        '<div class="inline" style="gap:8px">' + (wa ? '<a class="btn small crm-wa-btn" href="' + wa + '" target="_blank" rel="noopener">' + WA + ' Abrir no WhatsApp</a>' : '') + '<button class="btn ghost small" id="fxF" type="button">Fechar</button></div></div>' +
      '<div class="crm-funil">' + funil(cfg, n.fase) + '</div>' +
      '<div class="crm-info">' +
        info('Responsável', dir ? '<select id="fResp" class="crm-inl">' + equipe().map(function (u) { return '<option value="' + esc(u.id) + '"' + (u.id === n.responsavelId ? ' selected' : '') + '>' + esc(u.nome) + '</option>'; }).join('') + '</select>' : esc(n.responsavel || c.vendedor || '—')) +
        info('Cliente', esc(c.nome) + (c.cidade ? ' · ' + esc(c.cidade) : '')) +
        info('1ª resposta', !r.resposta ? '—' : r.resposta.respondido ? (r.resposta.antesDoCadastro ? 'antes do cadastro' : fmtMin(r.resposta.minutos) + ' <span class="muted">(' + fmtMin(r.resposta.minutosUteis) + ' em horário comercial) · ' + (r.resposta.via === 'ligacao' ? 'ligação' : 'mensagem') + (r.resposta.por ? ' · ' + esc(r.resposta.por) : '') + '</span>') :
          r.resposta.importado ? '<span class="muted">não medida (lead veio do Asana)</span>' : r.resposta.manual ? '<span class="muted">não medida (cliente cadastrado à mão)</span>' : r.resposta.fechado ? '<span class="muted">sem resposta registrada</span>' : '<span class="crm-red">aguardando há ' + fmtMin(r.resposta.minutos) + ' (' + fmtMin(r.resposta.minutosUteis) + ' úteis)</span>') +
        info('Touches', touchTxt(r.toques) + (r.toques && r.toques.touchesMes != null ? ' <span class="muted">· ' + r.toques.touchesMes + ' este mês</span>' : '')) +
        (r.toques && r.toques.atividades != null ? info('Atividades', '<span title="Por cliente e por dia: 1 por conversa (mensagens e/ou ligação), 1 por orçamento feito e 1 por visita, medição, reunião ou aplicação feita. Mudar fase ou agendar não conta." style="cursor:help"><b>' + r.toques.atividades + '</b> <span class="muted">· ' + (r.toques.atividadesHoje || 0) + ' hoje</span></span>') : '') +
        info('Cliente falou', s.ultimoCliente ? NX.dataBR(s.ultimoCliente) + ' <span class="muted">(' + quando(s.ultimoCliente) + ')</span>' : '<span class="muted">sem mensagem dele salva</span>') +
        info('Nós falamos', s.ultimoContato ? NX.dataBR(s.ultimoContato) + ' <span class="muted">(' + quando(s.ultimoContato) + ')</span>' : 'nunca') +
        info('Próxima atividade', n.proximoPassoEm || n.proximoPasso ? '<span class="' + (s.atrasado ? 'crm-red' : '') + '">' + (n.proximoTipo && n.proximoTipo !== n.proximoPasso ? esc(n.proximoTipo) + ' · ' : '') + esc(n.proximoPasso || '') + (n.proximoPassoEm ? ' · ' + NX.dataBR(n.proximoPassoEm) : '') + (s.atrasado ? ' (atrasada)' : '') + '</span>' + (n.proximoResponsavel || n.proximoPor ? ' <span class="muted">· ' + (n.proximoResponsavel ? 'resp. ' + esc(n.proximoResponsavel) : '') + (n.proximoPor && n.proximoPorId !== n.proximoResponsavelId ? ' · agendada por ' + esc(n.proximoPor) : '') + '</span>' : '') : '<span class="crm-red">⚠ nada agendado</span>') +
        info('Previsão de fechamento', '<input type="date" id="fPrev" class="crm-inl" value="' + esc(n.previsaoFechamento || '') + '" title="Data em que o negócio deve fechar: entra na previsão ponderada da semana, do mês e do trimestre">') +
        info('Orçamento', v ? brl(v.valorFinal) + (v.comodos.length ? ' <span class="muted">· ' + esc(v.comodos.map(function (x) { return x.nome; }).join(', ')) + '</span>' : '') : n.asana && n.asana.orcamento ? brl(n.asana.orcamento) + ' <span class="muted">· no Asana</span>' : '<span class="muted">nenhum</span>') +
      '</div>' +
      '<div class="crm-abas">' + ABAS.map(function (a) {
        var k = a[0] === 'anexos' ? (r.anexos || []).length : a[0] === 'gestao' ? (r.analises || []).length : a[0] === 'conversa' ? ((r.gestao || {}).obs || 0) : 0;
        return '<button type="button" class="' + (A === a[0] ? 'on' : '') + '" data-aba="' + a[0] + '">' + a[1] + (k ? ' <span class="crm-n">' + k + '</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="modal-b crm-aba">' + ({ resumo: abaResumo, contato: abaContato, conversa: abaConversa, atividades: abaAtividades, linha: abaLinha, anexos: abaAnexos, metricas: abaMetricas, gestao: abaGestao })[A](r) + '<div class="err" id="fErr"></div></div>';
    ligar(cont);
  }
  function info(k, v) { return '<div><span>' + k + '</span><b>' + v + '</b></div>'; }
  function funil(cfg, fase) {
    var fech = cfg.fasesFechadas || [], escada = cfg.fases.filter(function (f) { return fech.indexOf(f) < 0 || f === 'Fechado com sucesso'; });
    var i = escada.indexOf(fase);
    return '<ol class="crm-steps">' + escada.map(function (f, k) { return '<li class="' + (k < i ? 'feito' : k === i ? 'atual' : '') + '" data-fase="' + esc(f) + '" title="' + esc(f) + '"><span>' + esc(f) + '</span></li>'; }).join('') + '</ol>' +
      (i < 0 ? '<span class="tag ' + (fase === 'Fechado sem sucesso' ? 'crm-tag-atr' : 'alerta') + '" style="margin-left:8px">' + esc(fase || 'Sem fase') + '</span>' : '');
  }

  /* ---------- Resumo: fase, status, comentário com @, pedidos rápidos e orçamentos ---------- */
  function avisosGestao(r) {
    var g = r.gestao || {}, h = '';
    if (g.obs) h += '<button type="button" class="crm-gav obs" data-irpara="conversa">💬 <b>' + g.obs + ' comentário' + (g.obs === 1 ? '' : 's') + ' da gestão na conversa</b><span>' + (g.ultimaObs ? 'último ' + quando(g.ultimaObs) + ' · ' : '') + 'ver na aba Conversa →</span></button>';
    if (g.analises) h += '<button type="button" class="crm-gav an" data-irpara="gestao">📝 <b>' + g.analises + ' análise' + (g.analises === 1 ? '' : 's') + ' da gestão</b><span>' + (g.ultimaAnalise ? 'última ' + quando(g.ultimaAnalise) + ' · ' : '') + 'ver na aba Análise da gestão →</span></button>';
    return h ? '<div class="crm-gavs">' + h + '</div>' : '';
  }
  function comentariosResumo(r) {
    var me = S.user ? S.user.id : '', l = r.comentarios || [];
    if (!l.length) return '<p class="muted" style="font-size:12.5px">Nenhum comentário ainda.</p>';
    var pend = l.filter(function (e) { return e.porId !== me && !(e.lidoPor || {})[me]; }).length;
    return (pend ? '<p class="crm-lerpend">👉 ' + pend + ' comentário' + (pend === 1 ? '' : 's') + ' para você ler. Clique no ✓ para dizer que leu.</p>' : '') +
      '<div class="crm-coms">' + l.map(function (e) {
        var lido = e.lidoPor || {}, meu = e.porId === me, li = !!lido[me], quem = Object.keys(lido).filter(function (k) { return k !== e.porId; }).map(function (k) { return lido[k].nome; });
        var txt = esc(e.texto || '').replace(/(^|\s)@([A-Za-zÀ-ÿ][\wÀ-ÿ.]*(?:\s[A-ZÀ-Ý][\wÀ-ÿ]*)?)/g, '$1<b class="men">@$2</b>');
        return '<div class="crm-com' + (!meu && !li ? ' pend' : '') + '"><div class="crm-com-h"><b>' + esc(e.por || '') + '</b><span class="muted">' + quandoHora(e.em) + '</span>' +
          (meu ? '' : '<button type="button" class="crm-li' + (li ? ' on' : '') + '" data-lido="' + esc(e.id) + '"' + (li ? ' disabled title="Você já leu"' : ' title="Clique para dizer que leu"') + '>' + (li ? '✓ Lido' : '✓ Li') + '</button>') + '</div>' +
          '<div class="crm-com-t">' + txt + '</div>' + (quem.length ? '<div class="crm-com-l">✓ lido por ' + esc(quem.join(', ')) + '</div>' : (meu ? '<div class="crm-com-l muted">ainda ninguém confirmou a leitura</div>' : '')) + '</div>';
      }).join('') + '</div>';
  }
  function abaResumo(r) {
    var n = r.negocio || {}, cfg = r.config, t = r.toques || {}, c = r.cliente || {};
    return avisosGestao(r) + (t.poucoPersonalizada ? '<p class="tag alerta" style="margin:0 0 10px">Conversa pouco personalizada: nos últimos 14 dias, a maior parte das mensagens foi resposta rápida ou texto repetido.</p>' : '') +
      '<div class="crm-2col"><div>' +
      '<h3>Fase e status</h3><div class="grid"><label class="f">Fase do funil<select id="fFase">' + (n.fase ? '' : '<option value="">Sem fase</option>') + cfg.fases.map(function (f) { return '<option' + (f === n.fase ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Status do lead<select id="fSt">' + stOpts(cfg, n.fase || cfg.fases[1], n.status) + '</select></label>' +
      '<label class="f full" id="fMotW" hidden><span id="fMotL">Motivo</span><select id="fMot"></select></label></div>' +
      '<p class="muted" style="font-size:12px;margin:6px 0 0" id="fAuto">Cada mudança de fase ou status é salva na hora e entra na linha do tempo.</p>' +
      '<h3>Comentário</h3><div class="ac-wrap"><textarea id="fCom" rows="3" style="width:100%" placeholder="O que aconteceu, o que foi combinado… Use @ para marcar alguém."></textarea><div class="ac-list" id="fComSug" hidden></div></div>' +
      '<div class="inline" style="justify-content:flex-end;margin-top:6px"><button class="btn small" id="fComOk" type="button">Comentar</button></div>' +
      '<h3>Comentários trocados</h3>' + comentariosResumo(r) +
      '</div><div>' +
      '<h3>Descrição do cliente</h3><textarea id="fDesc" class="crm-desc" rows="5" placeholder="Anotações gerais sobre o cliente: perfil, o que ele quer, combinados… Salva sozinho.">' + esc(c.descricao || '') + '</textarea>' +
      '<p class="muted crm-desc-st" id="fDescSt">' + (c.descricaoEm ? 'Salvo ' + quandoHora(c.descricaoEm) + (c.descricaoPor ? ' por ' + esc(c.descricaoPor) : '') : 'Escreva e clique fora: salva na hora.') + '</p>' +
      '<h3>Pedir para alguém</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">Vira uma atividade no BSC, com o cliente junto.</p><div class="crm-pedidos">' +
        '<button class="btn small ghost" type="button" data-pedido="orcamento">Solicitar orçamento</button><button class="btn small ghost" type="button" data-pedido="aprovacao">Solicitar aprovação</button>' +
        '<button class="btn small ghost" type="button" data-pedido="nf">Solicitar nota fiscal</button><button class="btn small ghost" type="button" data-pedido="outra">Outra atividade</button></div>' +
      '<h3>Orçamentos</h3>' + (r.orcamentos && r.orcamentos.length ? '<div class="tbl-wrap"><table class="t"><thead><tr><th>Número</th><th class="right">Valor</th><th></th></tr></thead><tbody>' + r.orcamentos.slice(0, 8).map(function (o) {
        return '<tr><td class="nowrap">' + esc(o.numero) + ' <span class="vtag">' + esc(o.versao) + '</span> <span class="tag ' + (o.status === 'faturado' ? 'faturado' : o.status === 'pdf' ? 'pdf' : 'rascunho') + '">' + esc(o.status === 'faturado' ? 'Faturado' : o.status === 'pdf' ? 'PDF' : 'Rascunho') + '</span><div class="muted" style="font-size:12px">' + esc(o.comodos.map(function (x) { return x.nome; }).join(', ')) + '</div></td><td class="right nowrap">' + brl(o.valorFinal) + '</td><td><button class="btn tiny ghost" type="button" data-orc="' + esc(o.id) + '">Abrir</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="muted">Nenhum orçamento ainda.</p>') +
      (NX.pode('proposta') ? '<div class="inline" style="margin-top:8px"><button class="btn small ghost" id="fNovoOrc" type="button">+ Novo orçamento</button></div>' : '') +
      dadosAsana(n.asana) +
      '</div></div>';
  }
  /* ---------- Contato: nome, telefone, endereço e condomínio (cadastrado ou não) ---------- */
  function abaContato(r) {
    var c = r.cliente || {}, cd = r.condominio, wa = linkWhats(c.telefone), mapa = [c.endereco, c.bairro, c.cidade].filter(Boolean).join(', ');
    var CS = (CONDS && CONDS.lista) || [];
    if (!CONDS) { CONDS = { carregando: true }; NX.api('condominios', {}).then(function (x) { CONDS = { lista: x.condominios || [] }; if (A === 'contato') desenhar(); }).catch(function () { CONDS = { lista: [] }; }); }
    var nomeCond = cd ? cd.nome : (c.condominio || ''), achado = !cd && nomeCond ? CS.filter(function (x) { return NX.norm(x.nome) === NX.norm(nomeCond); })[0] : null;
    return '<div class="crm-2col"><div>' +
      '<h3>Contato</h3><div class="crm-ct">' +
        '<div><span>Nome</span><b>' + esc(c.nome) + '</b></div>' +
        '<div><span>Telefone</span><b>' + (c.telefone ? '<a href="tel:+' + esc(NX.digitos(c.telefone)) + '">' + esc(c.telefone) + '</a>' + (wa ? ' · <a href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : '') : '—') + '</b></div>' +
        '<div><span>E-mail</span><b>' + (c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '—') + '</b></div>' +
        '<div><span>Endereço</span><b>' + (mapa ? '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapa) + '" target="_blank" rel="noopener">' + esc(mapa) + '</a>' : '—') + '</b></div>' +
        '<div><span>Condomínio</span><b>' + (cd ? '<a href="#/condominios?id=' + esc(cd.id) + '" data-fechar>🏢 ' + esc(cd.nome) + '</a> <span class="tag valido">cadastrado</span>' + (c.final ? ' <span class="muted">· final ' + esc(c.final) + '</span>' : '') + (c.apto ? ' <span class="muted">· apto ' + esc(c.apto) + '</span>' : '')
          : nomeCond ? esc(nomeCond) + ' <span class="tag alerta">não cadastrado</span>' + (achado ? ' <span class="muted">(existe "' + esc(achado.nome) + '": escolha abaixo)</span>' : '') : '—') + '</b></div>' +
      '</div>' +
      (cd && cd.finais && cd.finais.length ? '<p class="muted" style="font-size:12.5px">Finais cadastrados neste condomínio: ' + esc(cd.finais.join(', ')) + '</p>' : '') +
      '</div><div>' +
      '<h3>Editar</h3><div class="grid">' +
        '<label class="f full">Nome<input type="text" id="ctN" value="' + esc(c.nome || '') + '"></label>' +
        '<label class="f">Telefone<input type="tel" id="ctT" value="' + esc(c.telefone || '') + '"></label><label class="f">E-mail<input type="text" inputmode="email" id="ctE" value="' + esc(c.email || '') + '"></label>' +
        '<label class="f full">Endereço<input type="text" id="ctEnd" value="' + esc(c.endereco || '') + '" placeholder="Rua, número"></label>' +
        '<label class="f">Bairro<input type="text" id="ctB" value="' + esc(c.bairro || '') + '"></label><label class="f">Cidade<input type="text" id="ctC" value="' + esc(c.cidade || '') + '"></label>' +
        '<label class="f full">Condomínio<select id="ctCd"><option value="">' + (CONDS && CONDS.carregando ? 'Carregando…' : '— não ligado / não cadastrado —') + '</option>' + CS.map(function (x) { return '<option value="' + esc(x.id) + '"' + (cd && cd.id === x.id ? ' selected' : '') + '>' + esc(x.nome) + (x.bairro ? ' · ' + esc(x.bairro) : '') + '</option>'; }).join('') + '</select></label>' +
        '<label class="f full" id="ctCnW"' + (cd ? ' hidden' : '') + '>Nome do condomínio (se ainda não estiver cadastrado)<input type="text" id="ctCn" value="' + esc(cd ? '' : (c.condominio || '')) + '"></label>' +
        '<label class="f">Final do apartamento<input type="text" id="ctF" value="' + esc(c.final || '') + '" placeholder="Ex.: 01, 02"></label><label class="f">Apartamento<input type="text" id="ctA" value="' + esc(c.apto || '') + '" placeholder="Ex.: 1201"></label>' +
      '</div><div class="inline" style="justify-content:space-between;margin-top:8px;flex-wrap:wrap;gap:8px"><a class="btn small ghost" href="#/condominios?novo=' + encodeURIComponent(c.condominio || '') + '" data-fechar>+ Cadastrar condomínio</a><button class="btn small primary" id="ctOk" type="button">Salvar contato</button></div>' +
      '</div></div>';
  }
  /* o que veio do Asana na importação: valores, campos personalizados e a descrição da tarefa */
  function dadosAsana(a) {
    if (!a) return '';
    var lin = [['Orçamento total', a.orcamento != null ? brl(a.orcamento) : ''], ['Área', a.area != null ? esc(String(a.area).replace('.', ',')) + ' m²' : ''], ['Valor do m²', a.valorM2 != null ? brl(a.valorM2) : ''],
      ['Origem', esc(a.origem || '')], ['Classificação', esc(a.classificacao || '')], ['Conta', esc(a.conta || '')], ['Próximos passos', esc(a.proximos || '')], ['Data da aplicação', esc(a.dataAplicacao || '')]];
    var usados = ['Orçamento total', 'Área [m2]', 'Valor do m2', 'Origem do Lead', 'Classificação', 'Nome da conta', 'Próximos passos (Vendas)', 'Data da aplicação', 'Telefone [M]'];
    Object.keys(a.campos || {}).forEach(function (k) { if (usados.indexOf(k) < 0) lin.push([esc(k), esc(a.campos[k])]); });
    lin = lin.filter(function (x) { return x[1]; });
    return '<h3>Do Asana</h3><div class="crm-asana">' + (lin.length ? '<table class="t"><tbody>' + lin.map(function (x) { return '<tr><td class="muted nowrap">' + x[0] + '</td><td>' + x[1] + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
      (a.notas ? '<details class="fold"><summary>Descrição da tarefa</summary><div style="white-space:pre-wrap;font-size:13px">' + esc(a.notas) + '</div></details>' : '') +
      (a.url ? '<p style="margin:6px 0 0"><a href="' + esc(a.url) + '" target="_blank" rel="noopener">Abrir a tarefa no Asana</a></p>' : '') + '</div>';
  }
  function stOpts(cfg, fase, atual) { var l = (cfg.status[fase] || []).slice(); if (atual && l.indexOf(atual) < 0) l.unshift(atual); return l.map(function (x) { return '<option' + (x === atual ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }

  /* ---------- Atividades: próxima atividade com tags, checklist da fase, ligação ---------- */
  function abaAtividades(r) {
    var n = r.negocio || {}, cfg = r.config, s = r.situacao || {};
    var tipos = cfg.tiposAtividade || [];
    return '<div class="crm-2col"><div>' +
      '<h3>Próxima atividade</h3>' + (n.proximoPasso || n.proximoPassoEm ? '<div class="crm-prox' + (s.atrasado ? ' atrasado' : '') + '"><div><b>' + (n.proximoTipo && n.proximoTipo !== n.proximoPasso ? esc(n.proximoTipo) + ' · ' : '') + esc(n.proximoPasso || '(sem título)') + '</b><div class="muted">' + (n.proximoPassoEm ? NX.dataBR(n.proximoPassoEm) + (s.atrasado ? ' · atrasada' : '') : 'sem data') + '</div></div><select id="fFeitaP" title="Quem fez a atividade (conta nas metas dessa pessoa)" style="max-width:150px">' + equipe().map(function (u) { return '<option value="' + esc(u.id) + '"' + (u.id === (S.user && S.user.id) ? ' selected' : '') + '>Feita por ' + esc(u.nome) + '</option>'; }).join('') + '</select><button class="btn small primary" id="fFeita" type="button">✓ Feita</button><button class="btn small ghost crm-nao" id="fNao" type="button" title="A atividade não aconteceu (ex.: cliente não atendeu a visita)">✕ Não realizada</button></div>' : '<p class="crm-red" style="margin:0 0 8px">Nada agendado. Cliente sem próxima atividade fica parado.</p>') +
      '<div class="crm-tags" id="fTipos">' + tipos.map(function (t) { return '<button type="button" class="crm-chip' + (t === n.proximoTipo ? ' on' : '') + '" data-tipo="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
      '<div class="grid" style="margin-top:8px"><label class="f full">O que fazer<input type="text" id="fPx" value="' + esc(n.proximoPasso || '') + '" placeholder="Ex.: ligar para combinar a medição"></label>' +
      '<label class="f">Data<input type="date" id="fPxD" value="' + esc(n.proximoPassoEm || '') + '"></label><div class="f"><span>&nbsp;</span><div class="crm-tags">' +
        [['Hoje', 0], ['Amanhã', 1], ['+2 dias', 2], ['+1 semana', 7]].map(function (d) { return '<button type="button" class="crm-chip" data-dias="' + d[1] + '">' + d[0] + '</button>'; }).join('') + '</div></div></div>' +
      '<div class="inline" style="justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap"><label class="f" style="margin:0;min-width:180px">Responsável pela atividade<select id="fPxR">' + equipe().map(function (u) { var sel = (n.proximoResponsavelId || n.responsavelId) === u.id; return '<option value="' + esc(u.id) + '"' + (sel ? ' selected' : '') + '>' + esc(u.nome) + (u.id === n.responsavelId ? ' (dono do cliente)' : '') + '</option>'; }).join('') + '</select></label><button class="btn small primary" id="fPxOk" type="button">Agendar</button></div>' +
      '<h3>Registrar ligação</h3><div class="grid"><label class="f">Resultado<select id="lgR">' + RES_LIG.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></label><label class="f">Minutos<input type="number" id="lgM" min="0" max="600" placeholder="opcional"></label>' +
      '<label class="f full">Anotação<input type="text" id="lgT" placeholder="O que foi falado"></label></div><div class="inline" style="justify-content:flex-end;margin-top:6px"><button class="btn small" id="lgOk" type="button">Registrar ligação</button></div>' +
      '</div><div>' +
      (cfg.mostrarPassos && ((cfg.passos || {})[n.fase] || []).length ? '<h3>Passos de ' + esc(n.fase) + '</h3><div class="crm-check">' + cfg.passos[n.fase].map(function (p) {
        var f = ((n.passos || {})[n.fase] || {})[p];
        return '<label class="crm-ck' + (f ? ' feito' : '') + '"><input type="checkbox" data-passo="' + esc(p) + '"' + (f ? ' checked' : '') + '><span>' + esc(p) + (f ? '<small>' + esc(f.por || '') + ' · ' + dataCurta(f.em) + '</small>' : '') + '</span></label>';
      }).join('') + '</div>' : '') +
      '<h3>Atividades feitas</h3>' + ((r.atividades || []).length ? '<div class="crm-tl">' + r.atividades.map(evento).join('') + '</div>' : '<p class="muted">Nenhuma ainda.</p>') +
      '</div></div>';
  }

  /* ---------- Linha do tempo ---------- */
  /* ---------- Conversa: mensagens trocadas, salvas pela extensão ---------- */
  function abaConversa(r) {
    if (!CONV || CONV.clienteId !== r.cliente.id) {
      CONV = { clienteId: r.cliente.id, carregando: true, mensagens: [] };
      NX.api('crmConversa', { clienteId: r.cliente.id, limite: 2000 }).then(function (x) { CONV = { clienteId: r.cliente.id, mensagens: x.mensagens || [], total: x.total }; if (A === 'conversa') desenhar(); })
        .catch(function (e) { CONV = { clienteId: r.cliente.id, erro: e.message, mensagens: [] }; if (A === 'conversa') desenhar(); });
    }
    if (CONV.carregando) return '<p class="muted">Carregando a conversa…</p>';
    if (CONV.erro) return '<p class="err">' + esc(CONV.erro) + '</p>';
    var IM = IMP && IMP.clienteId === r.cliente.id ? IMP : null, ci = r.cliente.conversaImportada;
    return '<details class="crm-imp" id="cvImp"' + (IM ? ' open' : '') + '><summary>📥 Importar histórico exportado do WhatsApp (.txt)' + (ci ? ' <span class="muted">· já importado até ' + NX.dataBR(String(ci.ate).slice(0, 10)) + '</span>' : '') + '</summary>' +
        '<p class="muted">No WhatsApp: abra a conversa › ⋮ (ou o nome do contato) › Mais › <b>Exportar conversa</b> › <b>Sem mídia</b>. Se vier um .zip, abra e use o arquivo <b>_chat.txt</b>. ' +
        'As mensagens entram aqui na ordem certa e a extensão continua salvando só o que for novo daquele ponto para frente, sem repetir.</p>' +
        '<label class="btn small ghost crm-imp-arq">Escolher o arquivo .txt<input type="file" id="cvArq" accept=".txt,text/plain" hidden></label>' +
        (IM ? impPrevia(IM) : '') + '</details>' +
      '<div class="crm-conv-h"><input type="search" id="cvQ" placeholder="Procurar na conversa" value="' + esc(CONV.q || '') + '"><span class="muted">' + CONV.mensagens.length + ' mensagens salvas · a extensão salva o que aparece na tela do WhatsApp</span></div>' +
      '<div class="crm-conv" id="cvL">' + bolhas(CONV.mensagens, CONV.q) + '</div>';
  }
  function impPrevia(IM) {
    if (IM.erro) return '<p class="err">' + esc(IM.erro) + '</p>';
    var ms = IM.msgs, nos = ms.filter(function (m) { return IM.nos[m.remetente]; }).length;
    return '<div class="crm-imp-p"><p><b>' + esc(IM.arquivo) + '</b>: ' + ms.length + ' mensagens de ' + NX.dataBR(ms[0].em.slice(0, 10)) + ' a ' + NX.dataBR(ms[ms.length - 1].em.slice(0, 10)) +
      (IM.ignoradas ? ' <span class="muted">· ' + IM.ignoradas + ' avisos automáticos do WhatsApp ignorados</span>' : '') + '</p>' +
      '<p class="muted" style="margin:6px 0 4px">Marque quem é a SOMMAR (verde). O resto é o cliente.</p><div class="inline" style="gap:12px;flex-wrap:wrap">' +
      IM.remetentes.map(function (x) { return '<label class="crm-imp-r"><input type="checkbox" data-impnos="' + esc(x.nome) + '"' + (IM.nos[x.nome] ? ' checked' : '') + '> ' + esc(x.nome) + ' <span class="muted">(' + x.n + ')</span></label>'; }).join('') + '</div>' +
      '<p class="muted" style="margin:8px 0">' + nos + ' nossas · ' + (ms.length - nos) + ' do cliente</p>' +
      (IM.feito ? '<p class="crm-ok">✓ ' + IM.feito + '</p>' : '<button type="button" class="btn small primary" id="cvImpOk"' + (IM.enviando ? ' disabled' : '') + '>' + (IM.enviando ? 'Importando… ' + IM.enviando : 'Importar ' + ms.length + ' mensagens') + '</button> <button type="button" class="btn small ghost" id="cvImpX">Cancelar</button>') + '</div>';
  }
  function abaLinha(r) {
    return '<div class="crm-tl crm-tl-full">' + ((r.eventos || []).map(evento).join('') || '<p class="muted">Nada registrado ainda.</p>') + '</div>';
  }
  function evento(e) {
    var tipo = e.tipo === 'atividade' && e.naoRealizada ? '✕ Atividade não realizada' : TIPO_EV[e.tipo] != null ? TIPO_EV[e.tipo] : e.tipo;
    if (e.naoRealizada) e = Object.assign({}, e, { texto: String(e.texto || '').replace(/^Não realizada · /, '') });
    var txt = esc(e.texto || '').replace(/(^|\s)@([A-Za-zÀ-ÿ][\wÀ-ÿ.]*(?:\s[A-ZÀ-Ý][\wÀ-ÿ]*)?)/g, '$1<b class="men">@$2</b>');
    return '<div class="crm-ev crm-ev-' + esc(e.tipo) + '"><span class="muted">' + quandoHora(e.em) + ' · ' + esc(e.por || '') + '</span><div>' + (tipo ? '<b>' + esc(tipo) + ':</b> ' : '') + txt + '</div>' +
      (e.tipo === 'pedidoAcesso' ? (e.resolvido ? '<div class="muted" style="font-size:12px">' + (e.resolvido === 'liberado' ? '✓ Liberado' : '✕ Negado') + ' por ' + esc(e.resolvidoPor || '') + '</div>' : NX.eDiretor() ? '<div class="inline" style="gap:6px;margin-top:4px"><button type="button" class="btn tiny primary" data-lib="' + esc(e.id) + '">Liberar acesso</button><button type="button" class="btn tiny ghost" data-neg="' + esc(e.id) + '">Negar</button></div>' : '<div class="muted" style="font-size:12px">Aguardando a Diretoria</div>') : '') +
      (e.tipo === 'analise' ? '<div class="crm-an">' + (e.bem ? '<p><b>Foi bem:</b> ' + esc(e.bem) + '</p>' : '') + (e.melhorar ? '<p><b>Melhorar:</b> ' + esc(e.melhorar) + '</p>' : '') + '</div>' : '') +
      (e.mensagem && e.mensagem.texto ? '<blockquote>' + esc(e.mensagem.texto) + '</blockquote>' : '') +
      (e.tipo !== 'bsc' && e.tipo !== 'analise' ? '<button type="button" class="crm-bsc-btn" data-bsc="' + esc(e.id) + '" title="Transformar em atividade do BSC">→ Atividade BSC</button>' : '') +
      (NX.eDiretor() ? '<button type="button" class="crm-bsc-btn crm-evx" data-evx="' + esc(e.id) + '" title="Excluir este registro (só gestores)">Excluir</button>' : '') + '</div>';
  }

  /* ---------- Anexos ---------- */
  function abaAnexos(r) {
    var l = r.anexos || [];
    var grupo = function (cat, titulo) {
      var xs = l.filter(function (e) { return (e.arquivo && e.arquivo.categoria) === cat; });
      return xs.length ? '<h3>' + titulo + ' (' + xs.length + ')</h3><div class="crm-anexos">' + xs.map(function (e) {
        var a = e.arquivo;
        return '<div class="crm-anx"><div class="crm-anx-ic">' + (cat === 'foto' ? '🖼' : cat === 'pdf' ? 'PDF' : '📎') + '</div><div class="crm-anx-t"><b title="' + esc(a.nome) + '">' + esc(a.nome) + '</b><span class="muted">' + esc(e.por || '') + ' · ' + dataCurta(e.em) + ' · ' + Math.max(1, Math.round(a.tamanho / 1024)) + ' KB</span></div>' +
          '<div class="inline" style="gap:4px">' + (cat !== 'arquivo' ? '<button class="btn tiny ghost" type="button" data-anxver="' + esc(e.id) + '">Ver</button>' : '') + '<button class="btn tiny ghost" type="button" data-anxbaixar="' + esc(e.id) + '">Baixar</button></div></div>';
      }).join('') + '</div>' : '';
    };
    return '<div class="crm-up"><label class="btn small primary" style="cursor:pointer">+ Enviar PDF ou foto<input type="file" id="fArq" accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx" multiple hidden></label><input type="text" id="fArqT" placeholder="Descrição (opcional)" style="flex:1;min-width:160px"><span class="muted" style="font-size:12px">Até 20 MB por arquivo. Fica no Drive da conta do HUB.</span></div>' +
      (l.length ? grupo('pdf', 'PDFs') + grupo('foto', 'Fotos') + grupo('arquivo', 'Outros arquivos') : '<p class="muted" style="margin-top:12px">Nenhum anexo ainda.</p>');
  }

  /* ---------- Métricas ---------- */
  function abaMetricas(r) {
    var m = r.metricas || {}, t = function (k, v, s, cls) { return '<div class="tile' + (cls ? ' ' + cls : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + (s || '') + '</div></div>'; };
    var q = m.qualidade, qc = q == null ? '' : q >= 75 ? 'ok' : q >= 50 ? 'amber' : 'red';
    var pc = { ok: 'ok', amber: 'amber', red: 'red' }[m.proporcaoCor] || '', bR = m.bancoRapport || {}, PL = m.proporcaoLimites || {};
    var partes = (m.qualidadePartes || []).map(function (p) { return '<li>' + esc(p.nome) + ': <b>' + p.nota + '</b>/100 <span class="muted">(peso ' + p.peso + (p.perde ? ', tira ' + p.perde + ' pontos' : '') + ')</span></li>'; }).join('');
    return '<div class="tiles crm-met">' +
      t('Qualidade do atendimento', q == null ? '—' : q + '/100', m.qualidadeTexto + (m.qualidadePesa ? ' · mais pesa: ' + esc(m.qualidadePesa) : ''), qc) +
      t('Mensagens SOMMAR ÷ cliente', m.proporcao == null ? (m.mensagensNossas ? 'só nós' : '—') : String(m.proporcao).replace('.', ','), (m.mensagensNossas || 0) + ' nossas · ' + (m.mensagensCliente || 0) + ' do cliente · verde até ' + String(PL.verde).replace('.', ',') + ', vermelho a partir de ' + String(PL.vermelho).replace('.', ','), pc) +
      t('Rapport', m.rapport == null ? '—' : m.rapport + '%', 'nossas mensagens que usam palavras do cliente', m.rapport != null && m.rapport < 30 ? 'red' : m.rapport != null && m.rapport >= 60 ? 'ok' : '') +
      t('Tempo de resposta ao cliente', m.respostaMedianaMin == null ? '—' : fmtMin(m.respostaMedianaMin), 'mediana em horário comercial · ideal até ' + ((m.respostaLimites || {}).ideal || 5) + ' min', m.respostaMedianaMin == null ? '' : m.respostaMedianaMin <= (m.respostaLimites || {}).ideal ? 'ok' : m.respostaMedianaMin >= (m.respostaLimites || {}).ruim ? 'red' : 'amber') +
      t('Touches', m.touches || 0, (m.touchesFase != null ? m.touchesFase + ' na fase atual · ' : '') + '1 por dia com mensagem enviada ou ligação' + (m.touchesBase ? ' (' + m.touchesBase + ' do Asana)' : ''), 'crm-touch-t') +
      t('Mensagens enviadas', Math.max(m.mensagens || 0, m.mensagensNossas || 0), (m.rapidas || 0) + ' rápidas · ' + (m.repetidas || 0) + ' repetidas') +
      t('Personalização', m.personalizacao == null ? '—' : m.personalizacao + '%', 'mensagens com diálogo real (conectivos, pergunta ou palavra do cliente)', m.personalizacao != null && m.personalizacao < 40 ? 'red' : '') +
      t('Ligações', m.ligacoes || 0, (m.ligacoesAtendidas || 0) + ' atendidas') +
      t('Tempo médio entre atividades', m.tempoMedioDias == null ? '—' : String(m.tempoMedioDias).replace('.', ',') + ' dias', (m.diasComAtividade || 0) + ' dias com atividade', m.tempoMedioDias > 7 ? 'red' : '') +
      t('Atividades feitas', m.atividadesFeitas || 0, (m.atividadesAuto ? m.atividadesAuto + ' concluída(s) pelo sistema · ' : '') + (m.atividadesNaoRealizadas || 0) + ' não realizada(s)') +
      t('Atividades atrasadas', m.atividadesAtrasadas || 0, 'passaram da data sem ser concluídas', m.atividadesAtrasadas ? 'red' : '') +
      t('No funil há', m.diasNoFunil == null ? '—' : m.diasNoFunil + ' dias', 'nesta fase há ' + (m.diasNaFase == null ? '—' : m.diasNaFase + ' dias')) +
      t('Nota da gestão', m.notaGestao == null ? '—' : String(m.notaGestao).replace('.', ',') + '/5', (m.analises || 0) + ' análise(s)') +
      '</div>' + (partes ? '<div class="card" style="padding:10px 14px;margin-top:10px"><b>Como saiu a nota de qualidade</b><ul style="margin:6px 0 0;padding-left:18px;font-size:13px">' + partes + '</ul><p class="muted" style="font-size:12px;margin:6px 0 0">Os pesos e o tempo ideal de resposta são definidos pela Diretoria (Diretoria → CRM). O que ainda não tem dado fica de fora.</p></div>' : '') +
      '<div class="card" style="padding:10px 14px;margin-top:10px"><b>Banco de rapport</b> <span class="muted" style="font-size:12px">· o que o cliente contou, tirado das mensagens dele</span>' +
      '<p style="margin:6px 0 2px;font-size:13px"><span class="muted">Problema:</span> ' + ((bR.problema || []).length ? bR.problema.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join(' ') : '<span class="muted">ainda não falou</span>') + '</p>' +
      '<p style="margin:2px 0;font-size:13px"><span class="muted">Local:</span> ' + ((bR.local || []).length ? bR.local.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join(' ') : '<span class="muted">ainda não falou</span>') + '</p>' +
      '<p style="margin:2px 0;font-size:13px"><span class="muted">Palavras que ele mais usa:</span> ' + ((bR.palavras || []).length ? esc(bR.palavras.join(', ')) : '—') + '</p></div>';
  }

  /* ---------- Análise da gestão ---------- */
  function abaGestao(r) {
    var m = r.metricas || {}, s = r.situacao || {}, n = r.negocio || {}, pts = [];
    if (s.atrasado) pts.push(['red', 'A próxima atividade está atrasada.']);
    if (s.parado) pts.push(['red', 'Cliente parado: nada agendado e nós sem falar com ele há ' + (s.diasSemContato == null ? 'muito tempo' : diasTxt(s.diasSemContato)) + '.']);
    if (s.diasSemRetorno != null && s.diasSemRetorno > ((r.config && r.config.cores && r.config.cores.amarelo) || 10)) pts.push(['amber', 'O cliente não responde há ' + diasTxt(s.diasSemRetorno) + '.']);
    if (!n.proximoPassoEm && !s.parado) pts.push(['amber', 'Sem data para a próxima atividade.']);
    if (m.personalizacao != null && m.personalizacao < 60) pts.push(['amber', 'Só ' + m.personalizacao + '% das mensagens foram escritas para o cliente. Personalize mais.']);
    if (m.tempoMedioDias != null && m.tempoMedioDias > 5) pts.push(['amber', 'Em média ' + String(m.tempoMedioDias).replace('.', ',') + ' dias entre atividades.']);
    if (!m.ligacoes && (m.toques || 0) >= 3) pts.push(['amber', 'Nenhuma ligação registrada até agora.']);
    if ((r.orcamentos || []).length && n.fase === 'Negociação' && !m.ligacoes) pts.push(['amber', 'Orçamento enviado sem ligação de explicação registrada.']);
    if (m.personalizacao != null && m.personalizacao >= 80) pts.push(['ok', 'Conversa bem personalizada.']);
    if (m.tempoMedioDias != null && m.tempoMedioDias <= 3) pts.push(['ok', 'Boa regularidade de contato.']);
    var l = r.analises || [];
    return '<div class="crm-gest"><div class="crm-2col crm-2col-v"><div><h3>Diagnóstico automático</h3>' + (pts.length ? '<ul class="crm-diag">' + pts.map(function (p) { return '<li class="' + p[0] + '">' + esc(p[1]) + '</li>'; }).join('') + '</ul>' : '<p class="muted">Sem pontos de atenção agora.</p>') +
      (NX.eDiretor() ? '<h3>Nova análise</h3><div class="crm-nota" id="anNota">' + [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" data-nota="' + i + '">★</button>'; }).join('') + '<span class="muted" id="anNotaT">Nota do atendimento</span></div>' +
        '<label class="f full">O que foi bem<textarea id="anBem" rows="2"></textarea></label><label class="f full">O que melhorar<textarea id="anMel" rows="3" placeholder="Ex.: ligar depois de enviar o orçamento; usar o nome do cliente"></textarea></label>' +
        '<div class="inline" style="justify-content:flex-end;margin-top:6px"><button class="btn small primary" id="anOk" type="button">Salvar análise</button></div><p class="muted" style="font-size:12px">O responsável pelo cliente recebe um alerta com a análise.</p>' : '<p class="muted" style="font-size:12.5px">A gestão registra aqui as análises deste atendimento. Você recebe um alerta quando sair uma nova.</p>') +
      '</div><div><h3>Análises da gestão</h3>' + (l.length ? l.map(function (e) {
        return '<div class="crm-anal"><div class="inline" style="justify-content:space-between"><b class="crm-an-st">' + new Array((e.nota || 0) + 1).join('★') + '<span class="muted">' + new Array(6 - (e.nota || 0)).join('★') + '</span></b><span class="muted" style="font-size:12px">' + esc(e.por || '') + ' · ' + quandoHora(e.em) + '</span></div>' +
          (e.bem ? '<p><b>Foi bem:</b> ' + esc(e.bem) + '</p>' : '') + (e.melhorar ? '<p><b>Melhorar:</b> ' + esc(e.melhorar) + '</p>' : '') + '</div>';
      }).join('') : '<p class="muted">Nenhuma análise ainda.</p>') + '</div></div>' + kpiPainel(r) + '</div>';
  }
  /* análise estratégica (KPI) do vendedor, com os campos que existiam no Asana */
  function kpiPainel(r) {
    var defs = (r.config && r.config.kpi) || [], k = (r.negocio || {}).kpi || {}, cp = k.campos || {}, dir = NX.eDiretor();
    var mes = new Date(); mes = mes.getFullYear() + '-' + NX.pad(mes.getMonth() + 1);
    return '<div class="crm-kpi"><h3>Análise estratégica (KPI) do vendedor</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Os campos do CRM do Asana para refletir sobre o atendimento. Ao salvar, a gestão recebe uma atividade para revisar e levar o negócio à reunião mensal.</p>' +
      (k.doAsana ? '<p class="tag alerta" style="margin:0 0 8px">Preenchido com o que estava no Asana. Revise e salve.</p>' : k.em ? '<p class="muted" style="font-size:12px;margin:0 0 8px">Última: ' + esc(k.por || '') + ' · ' + quandoHora(k.em) + '</p>' : '') +
      defs.map(function (d, i) {
        var v = cp[d.k];
        if (d.multi) { v = v || []; return '<div class="crm-kpi-f"><b>' + esc(d.k) + '</b><div class="crm-kpi-ch">' + d.o.concat(v.filter(function (x) { return d.o.indexOf(x) < 0; })).map(function (o) { return '<button type="button" class="crm-chip' + (v.indexOf(o) >= 0 ? ' on' : '') + '" data-kpim="' + i + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div></div>'; }
        return '<label class="crm-kpi-f"><b>' + esc(d.k) + '</b><select data-kpis="' + i + '"><option value="">—</option>' + d.o.concat(v && d.o.indexOf(v) < 0 ? [v] : []).map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
      }).join('') +
      '<label class="f full"><b>Reflexão: o que aprendi e o que farei diferente</b><textarea id="kpiR" rows="3">' + esc(k.reflexao || '') + '</textarea></label>' +
      '<label class="f full"><b>Próximo passo estratégico</b><input type="text" id="kpiP" value="' + esc(k.proximo || '') + '"></label>' +
      '<div class="inline" style="justify-content:flex-end;margin-top:8px"><button class="btn small primary" id="kpiOk" type="button">Salvar análise estratégica</button></div>' +
      (dir ? '<div class="crm-kpi-reu"><b>Reunião mensal</b><input type="month" id="kpiM" value="' + esc(k.reuniao || mes) + '"><button class="btn small" id="kpiMOk" type="button">' + (k.reuniao ? 'Trocar o mês' : 'Levar para a reunião') + '</button>' + (k.reuniao ? '<span class="tag faturado">Na reunião de ' + esc(k.reuniao.split('-').reverse().join('/')) + '</span>' : '') + '</div>' : (k.reuniao ? '<p class="tag faturado">Na reunião mensal de ' + esc(k.reuniao.split('-').reverse().join('/')) + '</p>' : '')) +
      '</div>';
  }

  /* ---------- eventos da ficha ---------- */
  function ligar(m) {
    var r = R, c = r.cliente, n = r.negocio || {}, cfg = r.config;
    var erro = function (e) { var el = $('#fErr', m); if (el) el.textContent = e.message; };
    var trava = function (b, p) { b.disabled = true; return p.catch(function (e) { b.disabled = false; erro(e); }); };
    $('#fxF', m).onclick = function () { fecharM(); };
    $$('[data-aba]', m).forEach(function (b) { b.onclick = function () { A = b.dataset.aba; desenhar(); }; });
    $$('.crm-fh [data-star]', m).forEach(function (b) { b.onclick = function () { var v = +b.dataset.star; chamar('crmMudar', { prioridade: (n.prioridade || 0) === v ? v - 1 : v }); }; });
    var rs = $('#fResp', m); if (rs) rs.onchange = function () { chamar('crmMudar', { responsavelId: rs.value }, 'Responsável alterado'); };
    /* clicar numa etapa do funil: a cor muda na hora e a fase já é salva (vai para a linha do tempo) */
    $$('.crm-steps [data-fase]', m).forEach(function (li) { li.onclick = function () {
      var f = li.dataset.fase; if (f === n.fase) return;
      var lis = $$('.crm-steps li', m), k = lis.indexOf(li);
      lis.forEach(function (x, j) { x.className = j < k ? 'feito' : j === k ? 'atual' : ''; });
      chamar('crmMudar', { fase: f, status: (cfg.status[f] || [''])[0] }, 'Fase: ' + f + ' · salvo').catch(function (e) { NX.toast(e.message, true); desenhar(); });
    }; });
    /* resumo */
    var ff = $('#fFase', m);
    if (ff) {
      var motivo = function () {
        var f = ff.value, w = $('#fMotW', m), l = f === 'Fechado sem sucesso' ? cfg.motivosPerda : f === 'Lead Futuro [FRIO]' ? cfg.motivosFuturo : null;
        w.hidden = !l || f === n.fase; if (!l) return;
        $('#fMotL', m).textContent = f === 'Fechado sem sucesso' ? 'Motivo da perda' : 'Motivo de deixar para o futuro';
        $('#fMot', m).innerHTML = '<option value="">Escolha…</option>' + l.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
      };
      var salvarFase = function (msg) {
        var req = { status: $('#fSt', m).value };
        if (ff.value) req.fase = ff.value;
        if (!$('#fMotW', m).hidden) { req.motivo = $('#fMot', m).value; if (!req.motivo) return; }
        $('#fAuto', m).textContent = 'Salvando…';
        chamar('crmMudar', req, msg || 'Salvo no CRM').catch(function (e) { erro(e); var a = $('#fAuto', m); if (a) a.textContent = ''; });
      };
      ff.onchange = function () { $('#fSt', m).innerHTML = stOpts(cfg, this.value, ''); motivo(); if ($('#fMotW', m).hidden) salvarFase('Fase: ' + ff.value + ' · salvo'); else $('#fAuto', m).textContent = 'Escolha o motivo para salvar.'; };
      motivo();
      $('#fSt', m).onchange = function () { salvarFase('Status salvo'); };
      $('#fMot', m).onchange = function () { salvarFase('Fase e motivo salvos'); };
      var ta = $('#fCom', m); if (NX.mencoes) NX.mencoes(ta, $('#fComSug', m));
      $('#fComOk', m).onclick = function () { trava(this, chamar('crmComentar', { texto: ta.value, mencoes: NX.mencoesDe ? NX.mencoesDe(ta) : [] }, 'Comentário salvo')); };
      $$('[data-pedido]', m).forEach(function (b) { b.onclick = function () { paraBsc(b.dataset.pedido, null); }; });
      $$('[data-orc]', m).forEach(function (b) { b.onclick = function () { fecharM(); NX.proposta.abrir(b.dataset.orc); }; });
      var no = $('#fNovoOrc', m);
      if (no) no.onclick = function () { if (!(S.clientes || []).some(function (x) { return x.id === c.id; })) S.clientes.push(c); fecharM(); NX.proposta.novoParaCliente(c.id); };
    }
    /* atividades */
    var tipo = n.proximoTipo || '';
    $$('[data-tipo]', m).forEach(function (b) { b.onclick = function () { tipo = tipo === b.dataset.tipo ? '' : b.dataset.tipo; $$('[data-tipo]', m).forEach(function (x) { x.classList.toggle('on', x.dataset.tipo === tipo); }); var px = $('#fPx', m); if (px && !px.value) px.value = tipo; }; });
    $$('[data-dias]', m).forEach(function (b) { b.onclick = function () { $('#fPxD', m).value = somarDias(+b.dataset.dias); }; });
    var pxOk = $('#fPxOk', m);
    if (pxOk) pxOk.onclick = function () {
      var t = $('#fPx', m).value.trim(), d = $('#fPxD', m).value;
      if (!t && !tipo) return erro(new Error('Escolha o tipo ou escreva o que fazer.'));
      if (!d) return erro(new Error('Escolha a data da próxima atividade.'));
      var pr = $('#fPxR', m);
      trava(this, chamar('crmMudar', { proximoPasso: t || tipo, proximoPassoEm: d, proximoTipo: tipo, proximoResponsavelId: pr ? pr.value : '' }, 'Próxima atividade agendada'));
    };
    var fe = $('#fFeita', m); if (fe) fe.onclick = function () { var fp = $('#fFeitaP', m); trava(this, chamar('crmMudar', { concluirProxima: true, feitaPorId: fp ? fp.value : '' }, 'Atividade feita. Agende a próxima.')); };
    var fpv = $('#fPrev', m); if (fpv) fpv.onchange = function () { chamar('crmMudar', { previsaoFechamento: fpv.value }, fpv.value ? 'Previsão de fechamento salva' : 'Previsão de fechamento apagada').catch(erro); };
    var fn = $('#fNao', m); if (fn) fn.onclick = function () {
      if (fn.dataset.ok !== '1') { fn.dataset.ok = '1'; fn.insertAdjacentHTML('afterend', '<input type="text" id="fNaoM" class="crm-nao-m" placeholder="Por quê? (opcional)">'); fn.textContent = 'Confirmar: não realizada'; var mi = $('#fNaoM', m); if (mi) mi.focus(); return; }
      var mo = $('#fNaoM', m); trava(this, chamar('crmMudar', { naoRealizada: true, motivo: mo ? mo.value : '' }, 'Marcada como não realizada. Agende a próxima.'));
    };
    /* avisos da gestão levam para a aba certa */
    $$('[data-irpara]', m).forEach(function (b) { b.onclick = function () { A = b.dataset.irpara; desenhar(); }; });
    /* ✓ li o comentário */
    $$('[data-lido]', m).forEach(function (b) { b.onclick = function () { trava(this, chamar('crmLido', { eventoId: b.dataset.lido }, 'Leitura confirmada')); }; });
    /* descrição do cliente: salva sozinha */
    var dsc = $('#fDesc', m);
    if (dsc) {
      var orig = dsc.value, salvarDesc = function () {
        if (dsc.value === orig) return; var v = dsc.value; orig = v; $('#fDescSt', m).textContent = 'Salvando…';
        NX.api('crmDescricao', { clienteId: clienteId, texto: v }).then(function (x) { R.cliente.descricao = v; R.cliente.descricaoEm = x.descricaoEm; R.cliente.descricaoPor = x.descricaoPor; var st = $('#fDescSt', m); if (st) st.textContent = '✓ Salvo ' + quandoHora(x.descricaoEm); })
          .catch(function (e) { orig = ''; var st = $('#fDescSt', m); if (st) st.textContent = e.message; });
      };
      var tmr = null; dsc.oninput = function () { clearTimeout(tmr); tmr = setTimeout(salvarDesc, 1500); }; dsc.onblur = salvarDesc;
    }
    /* contato */
    var cdS = $('#ctCd', m); if (cdS) cdS.onchange = function () { $('#ctCnW', m).hidden = !!cdS.value; };
    var cto = $('#ctOk', m);
    if (cto) cto.onclick = function () {
      var g = function (id) { return $(id, m).value; };
      trava(this, chamar('crmSalvarContato', { contato: { nome: g('#ctN'), telefone: g('#ctT'), email: g('#ctE'), endereco: g('#ctEnd'), bairro: g('#ctB'), cidade: g('#ctC'), condominioId: g('#ctCd'), condominio: g('#ctCn'), final: g('#ctF'), apto: g('#ctA') } }, 'Contato salvo').then(function () { CONDS = null; if (NX.condominiosAtualizar) NX.condominiosAtualizar(); }));
    };
    if (A === 'conversa') {
      var cl = $('#cvL', m), redes = function () { var top = cl.scrollTop; cl.innerHTML = bolhas(CONV.mensagens, CONV.q); cl.scrollTop = top; ligarObs(cl, r.cliente.id, CONV.mensagens, redes); };
      var cq = $('#cvQ', m); if (cq) cq.oninput = function () { CONV.q = cq.value; redes(); };
      if (cl) { ligarObs(cl, r.cliente.id, CONV.mensagens, redes); if (!CONV.q) cl.scrollTop = cl.scrollHeight; }
      var fi = $('#cvArq', m);
      if (fi) fi.onchange = function () {
        var f = fi.files[0]; if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          var p = lerConversaTxt(String(rd.result || ''));
          IMP = p.msgs.length ? { clienteId: r.cliente.id, arquivo: f.name, msgs: p.msgs, remetentes: p.remetentes, nos: p.nos, ignoradas: p.ignoradas }
            : { clienteId: r.cliente.id, erro: 'Não achei mensagens nesse arquivo. Use o _chat.txt exportado pelo WhatsApp ("Exportar conversa").' };
          desenhar();
        };
        rd.readAsText(f, 'utf-8');
      };
      $$('[data-impnos]', m).forEach(function (cb) { cb.onchange = function () { IMP.nos[cb.dataset.impnos] = cb.checked; desenhar(); }; });
      var ix = $('#cvImpX', m); if (ix) ix.onclick = function () { IMP = null; desenhar(); };
      var io = $('#cvImpOk', m);
      if (io) io.onclick = function () {
        var IM = IMP, cid = r.cliente.id, itens = impItens(IM, cid), lotes = [];
        for (var i = 0; i < itens.length; i += 300) lotes.push(itens.slice(i, i + 300));
        var novas = 0, rep = 0, k = 0;
        var prox = function () {
          if (k >= lotes.length) {
            IM.enviando = ''; IM.feito = novas + ' mensagens importadas' + (rep ? ' (' + rep + ' já estavam salvas)' : '') + '.';
            CONV = null; NX.toast('Histórico importado'); buscar().then(function () { desenhar(); atualizarQuadro(); }); return;
          }
          IM.enviando = (k + 1) + '/' + lotes.length; desenhar();
          NX.api('crmImportarConversa', { clienteId: cid, itens: lotes[k], ultimoLote: k === lotes.length - 1, total: itens.length, periodo: { de: itens[0].em, ate: itens[itens.length - 1].em } })
            .then(function (x) { novas += x.novas || 0; rep += x.repetidas || 0; k++; prox(); })
            .catch(function (e) { IM.enviando = ''; IM.erro = e.message; desenhar(); });
        };
        prox();
      };
    }
    $$('[data-passo]', m).forEach(function (cb) { cb.onchange = function () { cb.disabled = true; chamar('crmMudar', { passo: { item: cb.dataset.passo, feito: cb.checked } }).catch(function (e) { cb.disabled = false; erro(e); }); }; });
    $$('[data-agendar]', m).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); $('#fPx', m).value = b.dataset.agendar; if (!$('#fPxD', m).value) $('#fPxD', m).value = somarDias(1); $('#fPx', m).focus(); }; });
    var lg = $('#lgOk', m); if (lg) lg.onclick = function () { trava(this, chamar('crmLigacao', { resultado: $('#lgR', m).value, minutos: $('#lgM', m).value, texto: $('#lgT', m).value }, 'Ligação registrada')); };
    /* linha do tempo → BSC */
    $$('[data-evx]', m).forEach(function (b) { b.onclick = function () { if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmar exclusão'; return; } chamar('crmExcluirEvento', { eventoId: b.dataset.evx }, 'Registro excluído'); }; });
    $$('[data-lib]', m).forEach(function (b) { b.onclick = function () { trava(this, chamar('crmLiberarAcesso', { eventoId: b.dataset.lib, liberar: true }, 'Acesso liberado')); }; });
    $$('[data-neg]', m).forEach(function (b) { b.onclick = function () { trava(this, chamar('crmLiberarAcesso', { eventoId: b.dataset.neg, liberar: false }, 'Pedido negado')); }; });
    $$('[data-bsc]', m).forEach(function (b) { b.onclick = function () { var e = (R.eventos || []).concat(R.atividades || []).filter(function (x) { return x.id === b.dataset.bsc; })[0]; paraBsc('evento', e); }; });
    /* anexos */
    var fa = $('#fArq', m);
    if (fa) fa.onchange = function () {
      var arqs = Array.prototype.slice.call(fa.files), desc = $('#fArqT', m).value; if (!arqs.length) return;
      NX.toast('Enviando ' + arqs.length + ' arquivo(s)…');
      arqs.reduce(function (p, f) {
        return p.then(function () {
          if (f.size > 20 * 1048576) throw new Error(f.name + ' passa de 20 MB.');
          return lerB64(f).then(function (b64) { return NX.api('crmAnexar', { clienteId: c.id, base64: b64, nomeArquivo: f.name, tipoArquivo: f.type, texto: desc, origemTela: 'site', eventos: 200 }); }).then(function (r2) { R = r2; });
        });
      }, Promise.resolve()).then(function () { NX.toast('Anexo salvo'); desenhar(); atualizarQuadro(); }).catch(function (e) { NX.toast(e.message, true); desenhar(); });
    };
    $$('[data-anxver],[data-anxbaixar]', m).forEach(function (b) { b.onclick = function () { abrirAnexo(b.dataset.anxver || b.dataset.anxbaixar, !!b.dataset.anxbaixar, b); }; });
    /* análise */
    var nota = 0;
    $$('[data-nota]', m).forEach(function (b) { b.onclick = function () { nota = +b.dataset.nota; $$('[data-nota]', m).forEach(function (x) { x.classList.toggle('on', +x.dataset.nota <= nota); }); $('#anNotaT', m).textContent = ['', 'Ruim', 'Fraco', 'Regular', 'Bom', 'Excelente'][nota]; }; });
    $$('[data-kpim]', m).forEach(function (b) { b.onclick = function () { b.classList.toggle('on'); }; });
    var ko = $('#kpiOk', m);
    if (ko) ko.onclick = function () {
      var defs = (r.config && r.config.kpi) || [], campos = {};
      defs.forEach(function (d, i) {
        if (d.multi) { var l = $$('[data-kpim="' + i + '"].on', m).map(function (x) { return x.dataset.v; }); if (l.length) campos[d.k] = l; }
        else { var s = $('[data-kpis="' + i + '"]', m); if (s && s.value) campos[d.k] = s.value; }
      });
      trava(this, chamar('crmKpi', { campos: campos, reflexao: $('#kpiR', m).value, proximo: $('#kpiP', m).value }, NX.eDiretor() ? 'Análise estratégica salva' : 'Análise salva. A gestão recebeu uma atividade para revisar.'));
    };
    var km = $('#kpiMOk', m); if (km) km.onclick = function () { trava(this, chamar('crmKpi', { reuniao: $('#kpiM', m).value }, 'Negócio ligado à reunião mensal')); };
    var an = $('#anOk', m); if (an) an.onclick = function () { trava(this, chamar('crmAnalise', { nota: nota, bem: $('#anBem', m).value, melhorar: $('#anMel', m).value }, 'Análise salva')); };
  }

  /* comentário, etapa ou pedido → atividade no BSC */
  function paraBsc(tipo, ev) {
    var c = R.cliente, n = R.negocio || {};
    var pre = {
      orcamento: { t: 'Orçamento para ' + c.nome, bsc: 'vendas', d: 'Montar orçamento para o cliente.' },
      aprovacao: { t: 'Aprovação: ' + c.nome, bsc: 'vendas', d: 'Aprovar condição (desconto, prazo ou forma de pagamento) para o cliente.' },
      nf: { t: 'Nota fiscal: ' + c.nome, bsc: 'financeiro', d: 'Emitir a nota fiscal do cliente.' },
      outra: { t: '', bsc: 'vendas', d: '' },
      evento: { t: ev ? (TIPO_EV[ev.tipo] ? TIPO_EV[ev.tipo] + ': ' : '') + String(ev.texto || '').slice(0, 100) : '', bsc: 'vendas', d: ev ? (ev.por + ' em ' + quandoHora(ev.em) + ':\n' + (ev.texto || '')) : '' }
    }[tipo];
    var dir = NX.eDiretor(), resp = equipe().filter(function (u) { return dir || u.papel === 'diretor'; }), BSC = NX.BSC || {};
    NX.modal('<div class="modal-h"><div><h2>Atividade no BSC</h2><p>Cliente ' + esc(c.nome) + (n.fase ? ' · ' + esc(n.fase) : '') + '. A atividade aparece em Atividades e BSC e fica registrada na linha do tempo do cliente.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
      '<div class="modal-b"><div class="grid"><label class="f full">O que precisa ser feito?<input type="text" id="bT" maxlength="160" value="' + esc(pre.t) + '"></label>' +
      '<label class="f full">Detalhes<textarea id="bD" rows="4">' + esc(pre.d) + '</textarea></label>' +
      '<label class="f">Perspectiva do BSC<select id="bB">' + Object.keys(BSC).map(function (k) { return '<option value="' + k + '"' + (k === pre.bsc ? ' selected' : '') + '>' + esc(BSC[k].nome) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Para quem<select id="bR"><option value="">Escolha…</option>' + resp.map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(u.nome) + (u.papel === 'diretor' ? ' (gestor)' : '') + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Prazo<input type="date" id="bP"></label><label class="f">Prioridade<select id="bPr"><option value="baixa">Baixa</option><option value="normal" selected>Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option></select></label>' +
      '</div><div class="err" id="bE"></div></div><div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="bOk" type="button">Enviar atividade</button></div>',
      function (mm, fechar) {
        mm.style.maxWidth = '640px';
        if (resp.length === 1) $('#bR', mm).value = resp[0].id;
        $('#bOk', mm).onclick = function () {
          var b = this; b.disabled = true;
          NX.api('crmParaBsc', { clienteId: c.id, eventoId: ev ? ev.id : '', tipoPedido: tipo, eventos: 200, atividade: { titulo: $('#bT', mm).value, descricao: $('#bD', mm).value, bsc: $('#bB', mm).value, responsavelId: $('#bR', mm).value, prazo: $('#bP', mm).value, prioridade: $('#bPr', mm).value } })
            .then(function (r) { R = r; if (r.atividade) { S.atividades = (S.atividades || []).concat([r.atividade]); if (NX.atualizarBarra) NX.atualizarBarra(); } fechar(); NX.toast('Atividade enviada para ' + (r.atividade ? r.atividade.responsavel : '')); desenhar(); })
            .catch(function (e) { b.disabled = false; $('#bE', mm).textContent = e.message; });
        };
      });
  }
}
function lerB64(f) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { var u8 = new Uint8Array(r.result), s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); ok(btoa(s)); }; r.onerror = erro; r.readAsArrayBuffer(f); }); }
function bytesDe(b64) { var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); return u8; }
/* ver o PDF ou a foto dentro do HUB, ou baixar */
function abrirAnexo(id, baixar, btn) {
  if (btn) btn.disabled = true;
  NX.api('crmBaixarAnexo', { eventoId: id }).then(function (r) {
    if (btn) btn.disabled = false;
    var u8 = bytesDe(r.base64), tipo = r.tipo || 'application/octet-stream';
    if (baixar) return NX.baixarArquivo(u8, r.nome, tipo);
    var url = URL.createObjectURL(new Blob([u8], { type: tipo }));
    NX.modal('<div class="modal-h"><div><h2>' + esc(r.nome) + '</h2></div><div class="inline" style="gap:8px"><button class="btn small ghost" id="axB" type="button">Baixar</button><button class="btn ghost small" data-fechar>Fechar</button></div></div>' +
      '<div class="modal-b crm-viewer">' + (/^image\//.test(tipo) ? '<img src="' + url + '" alt="' + esc(r.nome) + '">' : '<iframe src="' + url + '" title="' + esc(r.nome) + '"></iframe>') + '</div>',
      function (m) { m.style.maxWidth = '1100px'; m.style.width = '96vw'; $('#axB', m).onclick = function () { NX.baixarArquivo(u8, r.nome, tipo); }; });
  }).catch(function (e) { if (btn) btn.disabled = false; NX.toast(e.message, true); });
}
NX.crmFicha = ficha;
/* bolhas da conversa (no site e igual na extensão) */
/* ---------- leitura do .txt exportado do WhatsApp (iPhone "[dd/mm/aaaa, hh:mm:ss] Nome: texto" e Android "dd/mm/aaaa hh:mm - Nome: texto") ---------- */
var IMP = null;
var WA_IOS = /^\u200e?\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}),? (\d{1,2}):(\d{2})(?::(\d{2}))?\] ([^:]{1,80}?): ?([\s\S]*)$/;
var WA_AND = /^\u200e?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),? (\d{1,2}):(\d{2})(?::(\d{2}))? - ([^:]{1,80}?): ?([\s\S]*)$/;
var WA_SIS = /seguro da Meta|foi iniciada em um anúncio|IA está aprendendo|criptografia de ponta|end-to-end encrypted|mudou para|alterou o código de segurança|security code changed/i;
function lerConversaTxt(txt) {
  var linhas = txt.replace(/^\ufeff/, '').split(/\r?\n/), msgs = [], at = null, ign = 0;
  var fecha = function () {
    if (!at) return;
    var t = at.texto.replace(/\s+$/, ''), tipo = 'texto', arq = /\u200e?<(?:anexado|attached): ([^>]+)>/i.exec(t);
    if (arq) {
      var nome = arq[1].toUpperCase(); t = t.replace(arq[0], '').trim();
      tipo = /\.(OPUS|M4A|AAC|OGG|MP3)$|AUDIO/.test(nome) ? 'audio' : /\.(MP4|MOV|3GP)$|VIDEO/.test(nome) ? 'video' : /\.(JPE?G|PNG|HEIC|GIF)$|PHOTO|IMG/.test(nome) ? 'imagem' : /\.WEBP$|STICKER/.test(nome) ? 'figurinha' : /\.PDF$/.test(nome) ? 'pdf' : 'documento';
    } else if (/^\u200e?(imagem|vídeo|áudio|figurinha|documento) ocultad[oa]$|^<m[íi]dia oculta>$|^<media omitted>$/i.test(t.trim())) { tipo = 'midia'; t = ''; }
    if (!arq && tipo === 'texto' && (!t.replace(/[\u200e\s]/g, '') || (/^\u200e/.test(t) && WA_SIS.test(t)))) { ign++; at = null; return; }
    t = t.replace(/\u200e/g, '');
    /* assinatura da SOMMAR na 1ª linha ("*_Nathalie | SOMMAR:_*"): vira o autor */
    var autor = at.remetente, sg = /^\s*[*_]{1,3}([^*_\n|]{1,40})\|\s*SOMMAR:?\s*[*_]{0,3}\s*(?:\n|$)/i.exec(t);
    if (sg) { autor = sg[1].trim(); t = t.slice(sg[0].length).trim(); }
    msgs.push({ em: at.em, remetente: at.remetente, autor: autor, texto: t, tipo: tipo });
    at = null;
  };
  linhas.forEach(function (l) {
    var m = WA_IOS.exec(l) || WA_AND.exec(l);
    if (m) {
      fecha();
      var a = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      at = { em: a + '-' + NX.pad(+m[2]) + '-' + NX.pad(+m[1]) + 'T' + NX.pad(+m[4]) + ':' + m[5] + ':' + (m[6] || '00'), remetente: m[7].replace(/^[~\u200e\u202f\u00a0\s]+/, '').trim(), texto: m[8] };
    } else if (at) at.texto += '\n' + l;
    else if (l.trim()) ign++;
  });
  fecha();
  var cont = {}; msgs.forEach(function (x) { cont[x.remetente] = (cont[x.remetente] || 0) + 1; });
  var rem = Object.keys(cont).map(function (k) { return { nome: k, n: cont[k] }; }), nos = {};
  rem.forEach(function (x) { if (/sommar/i.test(x.nome)) nos[x.nome] = true; });
  return { msgs: msgs, remetentes: rem, nos: nos, ignoradas: ign };
}
/* id fixo por mensagem: importar o mesmo arquivo de novo não duplica */
function impItens(IM, cid) {
  var vistos = {};
  return IM.msgs.map(function (m) {
    var de = IM.nos[m.remetente] ? 'eu' : 'cliente', base = de + m.em + m.texto + m.tipo, h = 0;
    for (var i = 0; i < base.length; i++) h = (h * 31 + base.charCodeAt(i)) | 0;
    var id = 'imp_' + cid.slice(0, 8) + '_' + m.em.replace(/\D/g, '') + '_' + (h >>> 0).toString(36);
    vistos[id] = (vistos[id] || 0) + 1; if (vistos[id] > 1) id += '_' + vistos[id];
    return { id: id, em: m.em, de: de, autor: de === 'eu' ? m.autor : m.remetente, texto: m.texto, tipo: m.tipo === 'midia' ? 'documento' : m.tipo };
  });
}
NX.lerConversaTxt = lerConversaTxt;
function bolhas(l, q) {
  var nq = q ? NX.norm(q) : '', dia = '';
  var xs = (l || []).filter(function (m) { return !nq || NX.norm(m.texto || '').indexOf(nq) >= 0; });
  if (!xs.length) return '<p class="muted" style="padding:12px">' + (nq ? 'Nada encontrado.' : 'Nenhuma mensagem salva ainda. Abra a conversa deste cliente no WhatsApp com a extensão ligada.') + '</p>';
  return xs.map(function (m) {
    var d = String(m.em || '').slice(0, 10), h = '';
    if (d !== dia) { dia = d; h = '<div class="crm-conv-dia">' + (d ? NX.dataBR(d) : 'sem data') + '</div>'; }
    var tipo = m.tipo && m.tipo !== 'texto' ? '<span class="crm-conv-tipo' + (m.tipo === 'audio' ? ' audio' : '') + '">' + esc(m.tipo === 'audio' ? (m.de === 'eu' ? '🎤 Áudio enviado' : '🎤 O cliente enviou um áudio') : ({ imagem: '📷 Foto', video: '🎬 Vídeo', pdf: '📄 PDF', documento: '📄 Documento', figurinha: 'Figurinha' }[m.tipo] || m.tipo)) + '</span>' : '';
    var lado = m.de === 'eu' ? 'eu' : 'ele', obs = m.obs || [], ab = OBS.aberta[m.id], dir = NX.eDiretor();
    return h + '<div class="crm-bolha ' + lado + '"' + (dir ? ' data-obsclick="' + esc(m.id) + '" title="Clique para comentar esta mensagem"' : '') + '>' + (m.de === 'eu' && m.autor ? '<small>' + esc(m.autor) + '</small>' : '') + tipo + '<span>' + esc(m.texto || '').replace(/\n/g, '<br>') + '</span><em>' + String(m.em || '').slice(11, 16) + (m.de === 'eu' ? ' <b class="crm-tk">✓✓</b>' : '') + '</em>' +
      (dir ? '<button type="button" class="crm-obs-add" data-obsadd="' + esc(m.id) + '" title="Observação da gestão nesta mensagem">＋ obs.</button>' : '') + '</div>' +
      (obs.length ? '<button type="button" class="crm-obs-tag ' + lado + '" data-obst="' + esc(m.id) + '">💬 ' + obs.length + ' obs. da gestão ' + (ab ? '▴' : '▾') + '</button>' : '') +
      (obs.length && ab ? '<div class="crm-obs ' + lado + '">' + obs.map(function (o) { return '<div><b>' + esc(o.por || '') + '</b> · ' + NX.dataBR(String(o.em || '').slice(0, 10)) + (dir ? '<button type="button" class="crm-obs-x" data-obsx="' + esc(o.id) + '" title="Excluir">✕</button>' : '') + '<p>' + esc(o.texto || '').replace(/\n/g, '<br>') + '</p></div>'; }).join('') + '</div>' : '') +
      (OBS.nova === m.id ? '<div class="crm-obs ' + lado + ' nova"><textarea id="obsT" rows="2" placeholder="Observação para o vendedor (fica recolhida embaixo da mensagem)"></textarea><div class="inline" style="gap:6px;justify-content:flex-end"><button type="button" class="btn tiny ghost" data-obscancel>Cancelar</button><button type="button" class="btn tiny primary" data-obssalvar="' + esc(m.id) + '">Salvar</button></div></div>' : '');
  }).join('');
}
var OBS = { aberta: {}, nova: '' };
/* liga os botões das observações da gestão numa lista de bolhas; ao mudar, chama redesenhar() */
function ligarObs(box, clienteId, mensagens, redesenhar) {
  $$('[data-obst]', box).forEach(function (b) { b.onclick = function () { var id = b.dataset.obst; OBS.aberta[id] = !OBS.aberta[id]; redesenhar(); }; });
  $$('[data-obsclick]', box).forEach(function (b) { b.onclick = function (ev) { if (ev.target.closest('button') || String(window.getSelection())) return; OBS.nova = OBS.nova === b.dataset.obsclick ? '' : b.dataset.obsclick; redesenhar(); var t = $('#obsT', box); if (t) t.focus(); }; });
  $$('[data-obsadd]', box).forEach(function (b) { b.onclick = function () { OBS.nova = OBS.nova === b.dataset.obsadd ? '' : b.dataset.obsadd; redesenhar(); var t = $('#obsT', box); if (t) t.focus(); }; });
  var cc = $('[data-obscancel]', box); if (cc) cc.onclick = function () { OBS.nova = ''; redesenhar(); };
  var sv = $('[data-obssalvar]', box);
  if (sv) sv.onclick = function () {
    var t = $('#obsT', box).value.trim(), id = sv.dataset.obssalvar; if (!t) return; sv.disabled = true;
    NX.api('crmObsMsg', { clienteId: clienteId, msgId: id, texto: t }).then(function (r) {
      mensagens.forEach(function (m) { m.obs = r.obs[m.id] || []; }); OBS.nova = ''; OBS.aberta[id] = true; redesenhar(); NX.toast('Observação salva. O vendedor recebe um alerta.');
    }).catch(function (e) { sv.disabled = false; NX.toast(e.message, true); });
  };
  $$('[data-obsx]', box).forEach(function (b) { b.onclick = function () {
    b.disabled = true;
    NX.api('crmExcluirEvento', { eventoId: b.dataset.obsx }).then(function () { mensagens.forEach(function (m) { m.obs = (m.obs || []).filter(function (o) { return o.id !== b.dataset.obsx; }); }); redesenhar(); })
      .catch(function (e) { b.disabled = false; NX.toast(e.message, true); });
  }; });
}
NX.crmBolhas = bolhas;
/* ================= calendário: atividades por dia + lista do dia ao lado ================= */
var DSEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
function calendario(lista) {
  var hoje = hojeISO();
  if (!F.mes) F.mes = hoje.slice(0, 7);
  if (!F.dia) F.dia = hoje;
  var y = +F.mes.slice(0, 4), mo = +F.mes.slice(5, 7), ini = new Date(y, mo - 1, 1), dow = (ini.getDay() + 6) % 7, nd = new Date(y, mo, 0).getDate();
  var porDia = {};
  lista.forEach(function (c) { var d = c.negocio.proximoPassoEm; if (d && (D.config.fasesFechadas || []).indexOf(c.negocio.fase) < 0) (porDia[d] = porDia[d] || []).push(c); });
  var atrasados = lista.filter(function (c) { return c.situacao && c.situacao.atrasado; });
  var mesAnt = new Date(y, mo - 2, 1), mesProx = new Date(y, mo, 1), fmtMes = function (d) { return d.getFullYear() + '-' + NX.pad(d.getMonth() + 1); };
  var nomeMes = ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  var cel = '';
  for (var i = 0; i < dow; i++) cel += '<div class="crm-cd vazio"></div>';
  for (var d = 1; d <= nd; d++) {
    var iso = F.mes + '-' + NX.pad(d), cs = porDia[iso] || [], at = iso < hoje;
    cel += '<button type="button" class="crm-cd' + (iso === hoje ? ' hoje' : '') + (iso === F.dia ? ' sel' : '') + '" data-cdia="' + iso + '"><span class="n">' + d + '</span>' +
      cs.slice(0, 3).map(function (c) { return '<span class="crm-cchip' + (at ? ' atr' : '') + '">' + esc((c.negocio.proximoTipo ? c.negocio.proximoTipo.split(' ')[0] + ' · ' : '') + c.cliente.nome) + '</span>'; }).join('') +
      (cs.length > 3 ? '<span class="crm-cmais">+' + (cs.length - 3) + '</span>' : '') + '</button>';
  }
  var doDia = (porDia[F.dia] || []).slice(), comAtr = F.dia === hoje ? atrasados.filter(function (c) { return doDia.indexOf(c) < 0; }) : [];
  var ord = function (a, b) { return (b.negocio.prioridade || 0) - (a.negocio.prioridade || 0) || String(a.cliente.nome).localeCompare(String(b.cliente.nome)); };
  doDia.sort(ord); comAtr.sort(ord);
  var item = function (c, k) {
    var n = c.negocio, wa = linkWhats(c.cliente.telefone), tel = NX.digitos(c.cliente.telefone);
    return '<div class="crm-li' + (c.situacao && c.situacao.atrasado ? ' atr' : '') + '" data-cli="' + esc(c.cliente.id) + '"><span class="crm-li-n">' + (k + 1) + '</span><div class="crm-li-t"><b>' + esc(c.cliente.nome) + '</b> ' + estrelas(n.prioridade, false) +
      '<div class="muted">' + esc((n.proximoTipo && n.proximoTipo !== n.proximoPasso ? n.proximoTipo + ' · ' : '') + (n.proximoPasso || 'sem título')) + (c.situacao && c.situacao.atrasado ? ' · <span class="crm-red">atrasada (' + dataCurta(n.proximoPassoEm) + ')</span>' : '') + '</div>' +
      '<div class="muted">' + esc(c.cliente.telefone || '') + ' · ' + esc(n.fase || '') + '</div></div>' +
      '<div class="crm-li-b">' + (wa ? '<a class="btn tiny crm-wa-btn" href="' + wa + '" target="_blank" rel="noopener" title="Abrir no WhatsApp">' + WA + '</a>' : '') + (tel ? '<a class="btn tiny ghost" href="tel:+' + (tel.length <= 11 ? '55' + tel : tel) + '" title="Ligar">📞</a>' : '') +
      '<button type="button" class="btn tiny ghost" data-acao="feita" data-id="' + esc(c.cliente.id) + '" title="Marcar a atividade como feita">✓</button>' +
      (n.proximoPassoEm !== hoje ? '<button type="button" class="btn tiny ghost" data-acao="hoje" data-id="' + esc(c.cliente.id) + '" title="Jogar para hoje">→ Hoje</button>' : '') + '</div></div>';
  };
  var todos = doDia.concat(comAtr);
  return '<div class="crm-cal"><div class="crm-cal-g"><div class="crm-cal-h"><button type="button" class="btn small ghost" data-cmes="' + fmtMes(mesAnt) + '">‹</button><b>' + esc(nomeMes) + '</b><button type="button" class="btn small ghost" data-cmes="' + fmtMes(mesProx) + '">›</button><button type="button" class="btn small ghost" data-cmes="' + hoje.slice(0, 7) + '" data-cdia="' + hoje + '">Hoje</button></div>' +
    '<div class="crm-cal-s">' + DSEM.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="crm-cal-d">' + cel + '</div></div>' +
    '<aside class="crm-cal-l"><h3>' + (F.dia === hoje ? 'Hoje' : NX.dataBR(F.dia)) + ' · ' + todos.length + ' atividade(s)</h3>' + (comAtr.length ? '<p class="muted" style="margin:0 0 6px;font-size:12px">Inclui ' + comAtr.length + ' atrasada(s).</p>' : '') +
    (todos.length ? todos.map(item).join('') : '<p class="muted">Nada agendado neste dia.</p>') + '</aside></div>';
}
/* ================= Diretoria → CRM: status e passos de cada fase ================= */
var DIAS_NOME = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
NX.crmEditor = function (el) {
  if (!el || !NX.eDiretor()) return;
  NX.api('crmCfgEditar', {}).then(function (r) { desenharEd(el, r); }).catch(function (e) { el.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
};
function desenharEd(el, r) {
  var h = r.horario || { inicio: '08:00', fim: '18:00', dias: [1, 2, 3, 4, 5] };
  el.innerHTML = '<p class="muted" style="margin-top:0">Uma linha por item. O status aparece na escolha "Status do lead"; os passos formam o checklist da fase (ligue abaixo para mostrar na ficha e na extensão).</p>' +
    '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">' +
      '<label class="f">Horário comercial: início<input type="time" id="edHi" value="' + esc(h.inicio) + '"></label><label class="f">Fim<input type="time" id="edHf" value="' + esc(h.fim) + '"></label>' +
      '<label class="f">Cliente parado após (dias sem contato nosso)<input type="number" min="1" max="90" id="edPar" value="' + esc(r.diasParado) + '"></label>' +
      '<label class="f">Aviso de fim de expediente às<input type="time" id="edFim" value="' + esc(r.avisoFimExpediente || '') + '"></label></div>' +
    '<h4 style="margin:12px 0 4px">Etiquetas e cores do cartão</h4><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">' +
      '<label class="f">Verde: cliente falou até (dias)<input type="number" min="1" id="edCv" value="' + esc((r.cores || {}).verde) + '"></label>' +
      '<label class="f">Amarelo: sem retorno há mais de (dias)<input type="number" min="1" id="edCa" value="' + esc((r.cores || {}).amarelo) + '"></label>' +
      '<label class="f">Vermelho: sem contato nosso há mais de (dias)<input type="number" min="1" id="edCr" value="' + esc((r.cores || {}).vermelho) + '"></label>' +
      '<label class="f">🔥 Cadastrou novamente: frase inteira por (dias)<input type="number" min="1" id="edQd" value="' + esc(r.quenteDias) + '"></label></div>' +
    '<h4 style="margin:12px 0 4px">Métricas do cliente</h4><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">' +
      '<label class="f">Mensagens SOMMAR ÷ cliente: verde até<input type="number" step="0.1" min="0" id="edPv" value="' + esc((r.proporcao || {}).verde) + '"></label>' +
      '<label class="f">Vermelho a partir de<input type="number" step="0.1" min="0" id="edPr" value="' + esc((r.proporcao || {}).vermelho) + '"></label>' +
      '<label class="f">Resposta ao cliente: ideal até (min)<input type="number" min="0" id="edRi" value="' + esc((r.qualidade || {}).respIdealMin) + '"></label>' +
      '<label class="f">Ruim a partir de (min)<input type="number" min="1" id="edRr" value="' + esc((r.qualidade || {}).respRuimMin) + '"></label></div>' +
    '<p class="muted" style="margin:10px 0 4px;font-size:12.5px">Pesos da nota de qualidade do atendimento (a nota é a média ponderada; peso 0 tira a parte da conta):</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">' +
      [['pers', 'Personalização'], ['regular', 'Regularidade'], ['nota', 'Nota da gestão'], ['resposta', 'Tempo de resposta']].map(function (x) { return '<label class="f">' + x[1] + '<input type="number" min="0" max="100" data-edq="' + x[0] + '" value="' + esc((r.qualidade || {})[x[0]]) + '"></label>'; }).join('') + '</div>' +
    '<div class="inline" style="gap:10px;flex-wrap:wrap;margin:6px 0 10px"><span class="muted">Dias úteis:</span>' + DIAS_NOME.map(function (d, i) { return '<label class="chk"><input type="checkbox" data-eddia="' + i + '"' + ((h.dias || []).indexOf(i) >= 0 ? ' checked' : '') + '> ' + d + '</label>'; }).join('') + '</div>' +
    '<label class="f">Tipos de próxima atividade (um por linha)<textarea id="edTipos" rows="3">' + esc((r.tiposAtividade || []).join('\n')) + '</textarea></label>' +
    '<label class="chk" style="margin:10px 0"><input type="checkbox" id="edMostrar"' + (r.mostrarPassos ? ' checked' : '') + '> Mostrar o checklist de passos na ficha do CRM e na extensão</label>' +
    '<div class="crm-ed">' + r.fases.map(function (f) {
      return '<div class="crm-ed-f"><h4>' + esc(f) + '</h4><label class="f">Status do lead<textarea rows="4" data-edst="' + esc(f) + '">' + esc(((r.status || {})[f] || []).join('\n')) + '</textarea></label>' +
        '<label class="f">Passos (checklist)<textarea rows="4" data-edps="' + esc(f) + '">' + esc(((r.passos || {})[f] || []).join('\n')) + '</textarea></label></div>';
    }).join('') + '</div>' +
    '<div class="inline" style="justify-content:flex-end;margin-top:10px"><span class="muted" id="edMsg"></span><button class="btn primary small" id="edSalvar" type="button">Salvar CRM</button></div>';
  var linhas = function (t) { return String(t || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
  $('#edSalvar', el).onclick = function () {
    var q = { respIdealMin: $('#edRi', el).value, respRuimMin: $('#edRr', el).value }; $$('[data-edq]', el).forEach(function (i) { q[i.dataset.edq] = i.value; });
    var b = this, cfg = { status: {}, passos: {}, mostrarPassos: $('#edMostrar', el).checked, tiposAtividade: linhas($('#edTipos', el).value), diasParado: $('#edPar', el).value,
      avisoFimExpediente: $('#edFim', el).value, quenteDias: $('#edQd', el).value, cores: { verde: $('#edCv', el).value, amarelo: $('#edCa', el).value, vermelho: $('#edCr', el).value },
      proporcao: { verde: $('#edPv', el).value, vermelho: $('#edPr', el).value }, qualidade: q,
      horario: { inicio: $('#edHi', el).value, fim: $('#edHf', el).value, dias: $$('[data-eddia]', el).filter(function (c) { return c.checked; }).map(function (c) { return +c.dataset.eddia; }) } };
    $$('[data-edst]', el).forEach(function (t) { cfg.status[t.dataset.edst] = linhas(t.value); });
    $$('[data-edps]', el).forEach(function (t) { cfg.passos[t.dataset.edps] = linhas(t.value); });
    b.disabled = true;
    NX.api('crmSalvarCfg', { cfg: cfg }).then(function (r2) { NX.toast('CRM salvo'); D.carregado = false; desenharEd(el, r2); }).catch(function (e) { b.disabled = false; $('#edMsg', el).textContent = e.message; });
  };
}
/* sugestões de melhoria e dúvidas (do botão 💡 do site e da extensão) */
NX.sugestoesDir = function (el, cont) {
  if (!el) return;
  var desenhar = function (r) {
    var l = r.sugestoes || [], novas = l.filter(function (x) { return x.status === 'nova'; }).length;
    if (cont) cont.textContent = novas ? novas + ' nova(s)' : '';
    el.innerHTML = l.length ? '<div class="tbl-wrap"><table class="t"><thead><tr><th>Quando</th><th>Quem</th><th>Onde</th><th>Sugestão ou dúvida</th><th>Situação</th></tr></thead><tbody>' + l.map(function (x) {
      return '<tr><td class="nowrap">' + esc(NX.dataBR(String(x.em).slice(0, 10))) + '</td><td>' + esc(x.por) + '</td><td>' + esc(x.onde || '') + '</td><td style="white-space:pre-wrap">' + (x.tipo === 'duvida' ? '<span class="tag alerta">dúvida</span> ' : '') + esc(x.texto) + '</td>' +
        '<td class="nowrap"><select data-sgst="' + esc(x.id) + '">' + [['nova', 'Nova'], ['vista', 'Vista'], ['feita', 'Feita']].map(function (o) { return '<option value="' + o[0] + '"' + (x.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="muted">Nenhuma sugestão ainda.</p>';
    $$('[data-sgst]', el).forEach(function (s) { s.onchange = function () { NX.api('crmSugestoes', { id: s.dataset.sgst, status: s.value }).then(desenhar).catch(function (e) { NX.toast(e.message, true); }); }; });
  };
  NX.api('crmSugestoes', {}).then(desenhar).catch(function (e) { el.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
};
})();