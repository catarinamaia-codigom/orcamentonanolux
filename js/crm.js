/* Sistema Nanolux · SOMMAR — CRM SOMMAR: funil por fase (as do [Nathalie] CRM), status do lead,
   linha do tempo, toques e o alerta de conversa pouco personalizada. Os mesmos dados aparecem
   na extensão do WhatsApp. */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, brl = NX.brl, f2 = NX.f2;

var F = { q: '', resp: '', alerta: false };
var D = { cards: [], config: null, semNegocio: 0, carregado: false };

function diasDesde(iso) { if (!iso) return null; return NX.dias(String(iso).slice(0, 10), NX.hoje()); }
function quando(iso) {
  var d = diasDesde(iso); if (d == null) return 'nunca';
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias';
}
function quandoHora(iso) { var d = new Date(iso); return isNaN(d) ? '' : NX.dataBR(d) + ' ' + NX.pad(d.getHours()) + ':' + NX.pad(d.getMinutes()); }
function carregar() {
  return NX.api('crmCarregar', {}).then(function (r) { D.cards = r.cards || []; D.config = r.config; D.semNegocio = r.semNegocio || 0; D.carregado = true; });
}

NX.paginas.crm = function (view) {
  var dir = NX.eDiretor();
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>CRM SOMMAR</h1><div class="sub">Funil por fase, status do lead, última conversa e toques. Tudo o que é feito pela extensão do WhatsApp aparece aqui.</div></div>' +
    '<div class="actions"><button class="btn ghost" id="crmRef" type="button">Atualizar</button><button class="btn primary" id="crmNovo" type="button">+ Novo cliente</button></div></div>' +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="grid" style="grid-template-columns:2fr ' + (dir ? '1fr ' : '') + '1fr"><label class="f">Buscar<input type="search" id="crmQ" placeholder="Nome ou telefone" value="' + esc(F.q) + '"></label>' +
      (dir ? '<label class="f">Responsável<select id="crmResp"><option value="">Todos</option></select></label>' : '') +
      '<label class="f">Mostrar<select id="crmAl"><option value="">Todos</option><option value="1">Só com alerta</option></select></label></div><div id="crmAviso"></div></div>' +
    '<div class="tiles" id="crmSum"></div><div class="crm-board" id="crmBoard"><div class="muted" style="padding:18px">Carregando o CRM…</div></div></div>';
  $('#crmQ').oninput = function () { F.q = this.value; quadro(); };
  $('#crmAl').value = F.alerta ? '1' : '';
  $('#crmAl').onchange = function () { F.alerta = this.value === '1'; quadro(); };
  $('#crmNovo').onclick = function () { novoCliente(); };
  $('#crmRef').onclick = function () { var b = this; b.disabled = true; carregar().then(function () { b.disabled = false; quadro(); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); };
  $('#crmBoard').addEventListener('click', function (e) { var c = e.target.closest('[data-cli]'); if (c) ficha(c.dataset.cli); });
  carregar().then(function () {
    if (dir) {
      var nomes = {}; D.cards.forEach(function (c) { if (c.negocio.responsavelId) nomes[c.negocio.responsavelId] = c.negocio.responsavel; });
      $('#crmResp').innerHTML = '<option value="">Todos</option>' + Object.keys(nomes).map(function (id) { return '<option value="' + esc(id) + '">' + esc(nomes[id]) + '</option>'; }).join('');
      $('#crmResp').value = F.resp; $('#crmResp').onchange = function () { F.resp = this.value; quadro(); };
    }
    quadro();
    var q = new URLSearchParams((location.hash.split('?')[1]) || '');
    if (q.get('cliente')) { history.replaceState(null, '', '#/crm'); ficha(q.get('cliente')); }
  }).catch(function (e) { $('#crmBoard').innerHTML = '<p class="err" style="padding:18px">' + esc(e.message) + '</p>'; });
};

function filtrados() {
  var q = NX.norm(F.q), dq = NX.digitos(F.q);
  return D.cards.filter(function (c) {
    if (F.resp && c.negocio.responsavelId !== F.resp) return false;
    if (F.alerta && !(c.toques && c.toques.poucoPersonalizada)) return false;
    if (q && !(NX.norm(c.cliente.nome).indexOf(q) >= 0 || (dq.length >= 3 && NX.digitos(c.cliente.telefone).indexOf(dq) >= 0))) return false;
    return true;
  });
}
function quadro() {
  if (!D.carregado) return;
  var lista = filtrados(), cfg = D.config, dir = NX.eDiretor();
  var alertas = lista.filter(function (c) { return c.toques && c.toques.poucoPersonalizada; }).length;
  var parados = lista.filter(function (c) { var d = diasDesde(c.toques && c.toques.ultimoDia); return ['Fechado com sucesso', 'Fechado sem sucesso', 'Lead Futuro [FRIO]', 'Parcerias'].indexOf(c.negocio.fase) < 0 && (d == null || d > 7); }).length;
  var emNeg = lista.filter(function (c) { return c.negocio.fase === 'Negociação'; });
  var t = function (k, v, s) { return '<div class="tile"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>'; };
  $('#crmSum').innerHTML = t('Clientes no funil', lista.length, 'no filtro') + t('Em negociação', emNeg.length, brl(emNeg.reduce(function (s, c) { return s + ((c.orcamento && +c.orcamento.valorFinal) || 0); }, 0)) + ' orçado') +
    t('Sem toque há 7+ dias', parados, 'fora das fases fechadas') + t('Conversa pouco personalizada', alertas, 'últimos 14 dias');
  $('#crmAviso').innerHTML = dir && D.semNegocio ? '<div class="inline" style="gap:10px;margin-top:10px;flex-wrap:wrap"><span class="tag alerta">' + D.semNegocio + ' cliente(s) cadastrados ainda sem fase no funil</span><button class="btn tiny ghost" id="crmCriar" type="button">Colocar todos em ' + esc(cfg.fases[1] || 'LEAD INBOUND') + '</button></div>' : '';
  var bc = $('#crmCriar');
  if (bc) bc.onclick = function () {
    if (!confirm('Criar a fase inicial para ' + D.semNegocio + ' cliente(s) que ainda não estão no funil?')) return;
    bc.disabled = true;
    NX.api('crmCriarNegocios', {}).then(function (r) { NX.toast(r.criados + ' cliente(s) entraram no funil'); return carregar(); }).then(quadro).catch(function (e) { bc.disabled = false; NX.toast(e.message, true); });
  };
  $('#crmBoard').innerHTML = cfg.fases.map(function (fase) {
    var cs = lista.filter(function (c) { return c.negocio.fase === fase; }).sort(function (a, b) { return String((b.toques && b.toques.ultimoDia) || b.negocio.atualizadoEm).localeCompare(String((a.toques && a.toques.ultimoDia) || a.negocio.atualizadoEm)); });
    var soma = cs.reduce(function (s, c) { return s + ((c.orcamento && +c.orcamento.valorFinal) || 0); }, 0);
    return '<section class="crm-col"><header><b>' + esc(fase) + '</b><span>' + cs.length + (soma ? ' · ' + brl(soma) : '') + '</span></header><div class="crm-cards">' +
      (cs.length ? cs.slice(0, 200).map(cartao).join('') + (cs.length > 200 ? '<p class="muted" style="font-size:12px;margin:6px">+' + (cs.length - 200) + ' (use a busca)</p>' : '') : '<p class="muted" style="font-size:12px;margin:6px">Nenhum cliente</p>') + '</div></section>';
  }).join('');
}
function cartao(c) {
  var t = c.toques || {}, o = c.orcamento;
  return '<button type="button" class="crm-card" data-cli="' + esc(c.cliente.id) + '"><b>' + esc(c.cliente.nome) + '</b>' +
    (c.negocio.status ? '<span class="crm-st">' + esc(c.negocio.status) + '</span>' : '') +
    '<span class="crm-ln">' + (o ? brl(o.valorFinal) + (o.area > 0 ? ' · ' + f2(o.area) + ' m²' : '') : '<span class="muted">sem orçamento</span>') + '</span>' +
    '<span class="crm-ln muted">Último toque ' + quando(t.ultimoDia) + (NX.eDiretor() && c.negocio.responsavel ? ' · ' + esc(c.negocio.responsavel) : '') + '</span>' +
    (t.poucoPersonalizada ? '<span class="tag alerta">Conversa pouco personalizada</span>' : '') + '</button>';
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
        NX.api('crmCadastrar', { cliente: { nome: $('#ncN', m).value, telefone: $('#ncT', m).value, origem: $('#ncO', m).value }, origemTela: 'site' }).then(function (r) {
          if (r.cliente && !(S.clientes || []).some(function (x) { return x.id === r.cliente.id; })) S.clientes.push(r.cliente);
          fechar(); NX.toast('Cliente no CRM'); return carregar().then(function () { quadro(); ficha(r.cliente.id); });
        }).catch(function (e) { b.disabled = false; $('#ncE', m).textContent = e.message; });
      };
    });
}

/* ficha do cliente: fase, status, próximo passo, comentário, orçamentos e linha do tempo */
function ficha(clienteId) {
  NX.api('crmBuscar', { clienteId: clienteId, eventos: 60 }).then(function (r) {
    if (!r.cliente || r.restrito) return NX.toast('Cliente não encontrado', true);
    var c = r.cliente, n = r.negocio || {}, cfg = r.config, t = r.toques || {};
    var stOpts = function (fase, atual) { var l = (cfg.status[fase] || []).slice(); if (atual && l.indexOf(atual) < 0) l.unshift(atual); return l.map(function (s) { return '<option' + (s === atual ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join(''); };
    NX.modal('<div class="modal-h"><div><h2>' + esc(c.nome) + '</h2><p>' + esc(c.telefone || 'sem telefone') + (c.origem ? ' · ' + esc(c.origem) : '') + ' · última conversa ' + quando(t.ultimaConversaEm || t.ultimoDia) + (t.ultimoPor ? ' (' + esc(t.ultimoPor) + ')' : '') + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
      '<div class="modal-b">' + (t.poucoPersonalizada ? '<p class="tag alerta" style="margin:0 0 10px">Conversa pouco personalizada: nos últimos 14 dias, a maior parte das mensagens foi resposta rápida ou texto repetido.</p>' : '') +
      '<div class="grid"><label class="f">Fase do funil<select id="fFase">' + (n.fase ? '' : '<option value="">Sem fase</option>') + cfg.fases.map(function (f) { return '<option' + (f === n.fase ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Status do lead<select id="fSt">' + stOpts(n.fase || cfg.fases[1], n.status) + '</select></label>' +
      '<label class="f full" id="fMotW" hidden><span id="fMotL">Motivo</span><select id="fMot"></select></label>' +
      '<label class="f">Próximo passo<input type="text" id="fPx" value="' + esc(n.proximoPasso || '') + '" placeholder="Ex.: ligar para combinar a medição"></label><label class="f">Data<input type="date" id="fPxD" value="' + esc(n.proximoPassoEm || '') + '"></label></div>' +
      '<div class="inline" style="justify-content:flex-end;margin-top:8px"><button class="btn primary small" id="fSalvar" type="button">Salvar fase e status</button></div>' +
      '<h3 style="margin:18px 0 6px">Comentário</h3><textarea id="fCom" rows="3" style="width:100%" placeholder="O que aconteceu, o que foi combinado…"></textarea><div class="inline" style="justify-content:flex-end;margin-top:6px"><button class="btn small" id="fComOk" type="button">Comentar</button></div>' +
      '<h3 style="margin:18px 0 6px">Orçamentos</h3>' + (r.orcamentos && r.orcamentos.length ? '<div class="tbl-wrap"><table class="t"><thead><tr><th>Número</th><th>Situação</th><th class="right">Valor</th><th>Cômodos</th><th></th></tr></thead><tbody>' + r.orcamentos.map(function (o) {
        return '<tr><td class="nowrap">' + esc(o.numero) + ' <span class="vtag">' + esc(o.versao) + '</span></td><td><span class="tag ' + (o.status === 'faturado' ? 'faturado' : o.status === 'pdf' ? 'pdf' : 'rascunho') + '">' + esc(o.status === 'faturado' ? 'Faturado' : o.status === 'pdf' ? 'PDF baixado' : 'Rascunho') + '</span></td><td class="right nowrap">' + brl(o.valorFinal) + '</td><td>' + esc(o.comodos.map(function (x) { return x.nome; }).join(', ')) + '</td><td><button class="btn tiny ghost" type="button" data-orc="' + esc(o.id) + '">Abrir</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="muted">Nenhum orçamento ainda.</p>') +
      (NX.pode('proposta') ? '<div class="inline" style="margin-top:8px"><button class="btn small ghost" id="fNovoOrc" type="button">+ Novo orçamento para este cliente</button></div>' : '') +
      '<h3 style="margin:18px 0 6px">Linha do tempo</h3><div class="crm-tl">' + ((r.eventos || []).map(function (e) {
        return '<div class="crm-ev"><span class="muted">' + quandoHora(e.em) + ' · ' + esc(e.por || '') + '</span><div>' + (e.tipo === 'comentario' ? '' : '<b>' + esc(e.tipo === 'fase' ? 'Fase' : e.tipo === 'status' ? 'Atualização' : 'Cadastro') + ':</b> ') + esc(e.texto || '') + '</div>' +
          (e.mensagem && e.mensagem.texto ? '<blockquote>' + esc(e.mensagem.texto) + '</blockquote>' : '') + '</div>';
      }).join('') || '<p class="muted">Nada registrado ainda.</p>') + '</div><div class="err" id="fErr"></div></div>',
      function (m, fechar) {
        m.style.maxWidth = '760px';
        var motivo = function () {
          var f = $('#fFase', m).value, w = $('#fMotW', m), l = f === 'Fechado sem sucesso' ? cfg.motivosPerda : f === 'Lead Futuro [FRIO]' ? cfg.motivosFuturo : null;
          w.hidden = !l || f === n.fase; if (!l) return;
          $('#fMotL', m).textContent = f === 'Fechado sem sucesso' ? 'Motivo da perda' : 'Motivo de deixar para o futuro';
          $('#fMot', m).innerHTML = '<option value="">Escolha…</option>' + l.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
        };
        $('#fFase', m).onchange = function () { $('#fSt', m).innerHTML = stOpts(this.value, ''); motivo(); };
        motivo();
        var depois = function () { fechar(); carregar().then(function () { quadro(); ficha(c.id); }); };
        $('#fSalvar', m).onclick = function () {
          var b = this, req = { clienteId: c.id, status: $('#fSt', m).value, proximoPasso: $('#fPx', m).value, proximoPassoEm: $('#fPxD', m).value, origemTela: 'site' };
          if ($('#fFase', m).value) req.fase = $('#fFase', m).value;
          if (!$('#fMotW', m).hidden) req.motivo = $('#fMot', m).value;
          b.disabled = true;
          NX.api('crmMudar', req).then(function () { NX.toast('CRM atualizado'); depois(); }).catch(function (e) { b.disabled = false; $('#fErr', m).textContent = e.message; });
        };
        $('#fComOk', m).onclick = function () {
          var b = this; b.disabled = true;
          NX.api('crmComentar', { clienteId: c.id, texto: $('#fCom', m).value, origemTela: 'site' }).then(function () { NX.toast('Comentário salvo'); depois(); }).catch(function (e) { b.disabled = false; $('#fErr', m).textContent = e.message; });
        };
        $$('[data-orc]', m).forEach(function (b) { b.onclick = function () { fechar(); NX.proposta.abrir(b.dataset.orc); }; });
        var no = $('#fNovoOrc', m);
        if (no) no.onclick = function () {
          if (!(S.clientes || []).some(function (x) { return x.id === c.id; })) S.clientes.push(c);
          fechar(); NX.proposta.novoParaCliente(c.id);
        };
      });
  }).catch(function (e) { NX.toast(e.message, true); });
}
NX.crmFicha = ficha;
})();
