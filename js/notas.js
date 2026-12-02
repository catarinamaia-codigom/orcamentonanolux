/* Sistema Nanolux · SOMMAR — Notas fiscais: solicitar, emitir (anexar PDF), baixar e cobrar o gestor */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, brl = NX.brl;

function fat(id) { return S.fats.filter(function (f) { return f.id === id; })[0] || (S.notas || []).filter(function (f) { return f.id === id; })[0]; }
function redesenhar() {
  NX.badgeNotas();
  var r = NX.rotaAtual();
  if (r === 'hub') return NX.paginas.hub($('#root'));
  if (['notas', 'historico', 'inicio', 'comissoes'].indexOf(r) >= 0 && NX.paginas[r]) NX.paginas[r]($('#view'));
}
function docFmt(d) {
  d = NX.digitos(d);
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  return d;
}
/* cadastro do cliente para a nota: o resumo do servidor (quem emite) ou a plataforma de clientes */
function clienteDaNota(f) {
  if (f.clienteCad) return f.clienteCad;
  var o = S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0], cid = o && o.dados && o.dados.clienteId;
  return cid ? (S.clientes || []).filter(function (c) { return c.id === cid; })[0] || null : null;
}

NX.solicitarNF = function (id) {
  var f = fat(id); if (!f) return;
  var prazo = NX.dataBR(fimDoMes(String(f.faturadoEm).slice(0, 10)));
  NX.modal('<div class="modal-h"><div><h2>Solicitar nota fiscal</h2><p>' + esc(f.cliente || '') + ' · ' + esc(f.numero || '') + ' · ' + brl(f.valorFinal) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><p style="margin:0 0 12px;font-size:13.5px">A nota fica na fila do gestor, com prazo até <b>' + prazo + '</b> (último dia do mês do faturamento). Você recebe um aviso na véspera do prazo se ainda estiver pendente.</p>' +
    '<label class="f">Observação para quem vai emitir <span class="hint">(opcional)</span><textarea id="nfObs" rows="3" placeholder="Ex.: emitir no CNPJ da empresa; enviar para o e-mail financeiro"></textarea></label><div class="err" id="nfErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="nfOk" type="button">Solicitar nota</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '560px';
      $('#nfOk', m).onclick = function () {
        var b = this; b.disabled = true;
        NX.api('solicitarNF', { id: id, obs: $('#nfObs', m).value }).then(function (r) { NX.atualizarFat(r.faturamento); NX.atualizarNota(r.nota); fechar(); NX.toast('Nota fiscal solicitada'); redesenhar(); })
          .catch(function (e) { b.disabled = false; $('#nfErr', m).textContent = e.message; });
      };
    });
};
function fimDoMes(iso) { var p = String(iso || '').split('-'); if (p.length < 2) return ''; var d = new Date(+p[0], +p[1], 0); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
NX.cancelarNF = function (id) {
  if (!confirm('Cancelar a solicitação desta nota fiscal?')) return;
  NX.api('solicitarNF', { id: id, cancelar: true }).then(function (r) { NX.atualizarFat(r.faturamento); NX.atualizarNota(r.nota); NX.toast('Solicitação cancelada'); redesenhar(); }).catch(function (e) { NX.toast(e.message, true); });
};
NX.baixarNF = function (id, b) {
  var t = b ? b.textContent : ''; if (b) { b.disabled = true; b.textContent = 'Baixando…'; }
  NX.api('baixarNF', { id: id }).then(function (r) {
    var bin = atob(r.base64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
    NX.baixarArquivo(u8, r.nome, 'application/pdf'); if (b) { b.disabled = false; b.textContent = t; }
  }).catch(function (e) { if (b) { b.disabled = false; b.textContent = t; } NX.toast(e.message, true); });
};
/* cobrar o gestor: copia a mensagem e abre o grupo (ou conversa) do WhatsApp cadastrado na Diretoria */
NX.cobrarNF = function (id) {
  var f = fat(id); if (!f || !f.nf) return;
  var msg = 'Olá! A nota fiscal do cliente ' + (f.cliente || '') + ' (' + (f.numero || '') + ', ' + brl(f.valorFinal) + ') foi solicitada em ' + NX.dataBR(String(f.nf.solicitadaEm).slice(0, 10)) + ' e vence em ' + NX.dataBR(f.nf.prazo) + '. Pode emitir, por favor?';
  var link = String(S.cfg.whatsappNF || '').trim(), url;
  if (/^https?:\/\//i.test(link)) url = /wa\.me|api\.whatsapp/.test(link) ? link + (link.indexOf('?') >= 0 ? '&' : '?') + 'text=' + encodeURIComponent(msg) : link;
  else if (NX.digitos(link).length >= 10) url = 'https://wa.me/' + NX.digitos(link) + '?text=' + encodeURIComponent(msg);
  var abrir = function () { if (url) window.open(url, '_blank', 'noopener'); else NX.toast('Mensagem copiada. Peça à Diretoria para cadastrar o grupo do WhatsApp das notas em Diretoria → Links.', true); };
  try { navigator.clipboard.writeText(msg).then(function () { if (url) NX.toast('Mensagem copiada: cole no WhatsApp'); abrir(); }, abrir); } catch (e) { abrir(); }
};
NX.emitirNF = function (id) {
  var f = fat(id); if (!f) return;
  var c = clienteDaNota(f) || {}, nf = f.nf || {}, nfse = S.cfg.nfseUrl || 'https://www.nfse.gov.br/EmissorNacional';
  var linha = function (k, v) { return v ? '<div class="kv"><span>' + k + '</span><b class="copy" title="Clique para copiar">' + esc(v) + '</b></div>' : ''; };
  NX.modal('<div class="modal-h"><div><h2>' + (nf.status === 'emitida' ? 'Nota fiscal emitida' : 'Emitir nota fiscal') + '</h2><p>' + esc(f.cliente || '') + ' · ' + esc(f.numero || '') + ' · vendedor(a) ' + esc(f.vendedor || '') + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="nf-grid"><div class="cbox"><h3>Dados para a nota</h3>' +
      (f.doc && f.doc.tomadores ? (function () {
        /* dados do documento de faturamento (editados ao faturar); dividido = uma nota para cada pessoa */
        var dv = f.doc.dividido && f.doc.tomadores[1], pt = dv && NX.partesFat ? NX.partesFat(f) : null;
        return (dv ? '<div class="verdict ok" style="margin:0 0 8px;background:#fff8e6;color:#8a5300">' + NX.IC.alerta + '<span>Faturamento dividido entre 2 pessoas: emita <b>uma nota para cada</b>, com o valor de cada uma.</span></div>' : '') +
          f.doc.tomadores.map(function (t, i) {
            return (dv ? '<div class="sec-t" style="margin:8px 0 2px">Pessoa ' + (i + 1) + ' · ' + brl(pt[i].valor) + '</div>' : '') + linha('Cliente', t.nome) + linha('CPF/CNPJ', docFmt(t.documento) || '-') + linha('E-mail', t.email || '-') + linha('Telefone', t.telefone) +
              (dv ? linha('Pagamento', (f.pagamentos || []).filter(function (p) { return (+p.tomador === 1 ? 1 : 0) === i; }).map(function (p) { return p.forma + ' ' + brl(p.valor) + ' em ' + NX.dataBR(p.data); }).join(' · ')) : '');
          }).join('') + linha('Endereço da aplicação', f.doc.endereco);
      })() : linha('Cliente', c.nome || f.cliente) + linha('CPF/CNPJ', docFmt(c.documento)) + linha('E-mail', c.email) +
      linha('Endereço', [c.endereco, c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep].filter(Boolean).join(' · ') || f.local) + linha('Telefone', c.telefone || f.telefone)) +
      linha('Valor', brl(f.valorFinal)) + linha('Pagamento', (f.pagamentos || []).map(function (p) { return p.forma + ' ' + brl(p.valor) + ' em ' + NX.dataBR(p.data); }).join(' · ')) +
      linha('Faturado em', NX.dataBR(String(f.faturadoEm).slice(0, 10))) + linha('Prazo da nota', nf.prazo ? NX.dataBR(nf.prazo) : '') +
      (nf.obs ? '<p class="nf-obs"><b>Observação de ' + esc(nf.solicitadaPor || '') + ':</b> ' + esc(nf.obs) + '</p>' : '') +
      (!(f.doc ? f.doc.tomadores.every(function (t) { return t.documento; }) : c.documento) ? '<p class="muted" style="font-size:12px;margin:8px 0 0">CPF/CNPJ não informado: complete no faturamento (Ver faturamento → Editar dados do documento) ou no cadastro do cliente.</p>' : '') +
      '<a class="btn ghost small" href="' + esc(nfse) + '" target="_blank" rel="noopener" style="margin-top:10px">Abrir emissor de NFS-e (gov.br) ↗</a></div>' +
    '<div class="cbox"><h3>Registrar a nota</h3><div class="grid" style="grid-template-columns:1fr">' +
      '<label class="f">Número da nota fiscal<input type="text" id="nfNum" value="' + esc(nf.numero || '') + '"></label>' +
      '<label class="f">PDF da nota ' + (nf.arquivoId ? '<span class="hint">(já anexado: ' + esc(nf.nomeArquivo || 'PDF') + ' — envie outro só para trocar)</span>' : '') + '<input type="file" id="nfArq" accept="application/pdf,.pdf"></label>' +
      '<label class="f">Observação <span class="hint">(opcional)</span><input type="text" id="nfObsE" value="' + esc(nf.obsEmissao || '') + '"></label></div>' +
      (nf.status === 'emitida' ? '<p class="muted" style="font-size:12px;margin:8px 0 0">Emitida em ' + NX.dataBR(String(nf.emitidaEm).slice(0, 10)) + ' por ' + esc(nf.emitidaPor || '') + '.</p>' : '') + '</div></div>' +
    '<div class="err" id="nfErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f">' + (nf.arquivoId ? '<button class="btn ghost" id="nfBaixar" type="button" style="margin-right:auto">Baixar PDF</button>' : '') + '<button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="nfSalvar" type="button">' + (nf.status === 'emitida' ? 'Salvar alterações' : 'Registrar nota emitida') + '</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '860px';
      m.addEventListener('click', function (e) { var b = e.target.closest('.copy'); if (b) { try { navigator.clipboard.writeText(b.textContent); NX.toast('Copiado'); } catch (er) {} } });
      var bx = $('#nfBaixar', m); if (bx) bx.onclick = function () { NX.baixarNF(id, bx); };
      $('#nfSalvar', m).onclick = function () {
        var b = this, arq = $('#nfArq', m).files[0], num = $('#nfNum', m).value.trim();
        if (!num) { $('#nfErr', m).textContent = 'Informe o número da nota fiscal.'; return; }
        if (!arq && !nf.arquivoId) { $('#nfErr', m).textContent = 'Anexe o PDF da nota fiscal.'; return; }
        b.disabled = true; $('#nfErr', m).textContent = '';
        var ler = arq ? new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { var u8 = new Uint8Array(r.result), s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); ok(btoa(s)); }; r.onerror = erro; r.readAsArrayBuffer(arq); }) : Promise.resolve(null);
        ler.then(function (b64) {
          if (arq && arq.size > 15 * 1048576) throw new Error('O PDF passa de 15 MB.');
          return NX.api('registrarNF', { id: id, numero: num, base64: b64 || undefined, obsEmissao: $('#nfObsE', m).value });
        }).then(function (r) { NX.atualizarFat(r.faturamento); NX.atualizarNota(r.nota); fechar(); NX.toast('Nota fiscal registrada'); redesenhar(); })
          .catch(function (e) { b.disabled = false; $('#nfErr', m).textContent = e.message; });
      };
    });
};
/* botões de nota fiscal usados nas listas (histórico, início, página de notas) */
NX.botoesNF = function (f, modo) {
  var st = NX.notaStatus(f), meu = f.vendedorId === S.user.id || NX.eDiretor(), h = '';
  if (st.k === 'nao') { if (meu) h += '<button class="btn tiny dark" type="button" data-nfa="pedir" data-nf="' + f.id + '">Solicitar NF</button>'; }
  else if (st.k === 'emitida') { h += '<button class="btn tiny ghost" type="button" data-nfa="baixar" data-nf="' + f.id + '">Baixar NF</button>'; if (NX.podeNotas() && modo !== 'vendedor') h += '<button class="btn tiny ghost" type="button" data-nfa="emitir" data-nf="' + f.id + '">Editar</button>'; }
  else {
    if (NX.podeNotas() && modo !== 'vendedor') h += '<button class="btn tiny primary" type="button" data-nfa="emitir" data-nf="' + f.id + '">Emitir / anexar</button>';
    if (f.vendedorId === S.user.id && !NX.eDiretor()) h += '<button class="btn tiny wa" type="button" data-nfa="cobrar" data-nf="' + f.id + '">Cobrar gestor no WhatsApp</button>';
    if (meu && modo !== 'emissor') h += '<button class="linkbtn" type="button" data-nfa="cancelar" data-nf="' + f.id + '" style="font-size:12px">cancelar</button>';
  }
  return h;
};
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-nfa]'); if (!b) return;
  var id = b.dataset.nf, a = b.dataset.nfa;
  if (a === 'pedir') NX.solicitarNF(id); else if (a === 'emitir') NX.emitirNF(id); else if (a === 'baixar') NX.baixarNF(id, b); else if (a === 'cobrar') NX.cobrarNF(id); else if (a === 'cancelar') NX.cancelarNF(id);
});

/* ---------- alertas do início ---------- */
NX.cardAlertasNF = function () {
  var pend = NX.notasPendentes().slice().sort(function (a, b) { return String(a.nf.prazo).localeCompare(String(b.nf.prazo)); }), cobrar = NX.eDiretor() ? [] : NX.notasParaCobrar();
  if (!pend.length && !cobrar.length) return '';
  var item = function (f, modo) {
    var st = NX.notaStatus(f);
    return '<div class="alert-item"><div class="t"><b>' + esc(f.cliente || '') + '</b><span>' + esc(f.numero || '') + ' · ' + brl(f.valorFinal) + (modo === 'emissor' ? ' · ' + esc(f.vendedor || '') : '') + '</span></div>' +
      '<span class="tag ' + st.cls + '">' + esc(st.t) + '</span>' + NX.botoesNF(f, modo) + '</div>';
  };
  return '<div class="card alert-card nf-card">' +
    (pend.length ? '<h2>' + NX.IC.notas.replace('<svg', '<svg width="18" height="18" style="stroke:currentColor;fill:none;stroke-width:2"') + ' Notas fiscais para emitir <span class="opt">' + pend.length + '</span></h2><div class="alert-list">' + pend.slice(0, 8).map(function (f) { return item(f, 'emissor'); }).join('') + '</div>' : '') +
    (cobrar.length ? '<h2 style="margin-top:' + (pend.length ? '16px' : '0') + '">' + NX.IC.alerta.replace('<svg', '<svg width="18" height="18" style="stroke:currentColor;fill:none;stroke-width:2"') + ' Nota fiscal perto do prazo</h2><p style="margin:-6px 0 12px;color:#8a4600;font-size:13px">A nota ainda não foi emitida. Cobre o gestor.</p><div class="alert-list">' + cobrar.map(function (f) { return item(f, 'vendedor'); }).join('') + '</div>' : '') +
    '</div>';
};

/* ---------- página de notas fiscais (quem emite) ---------- */
var FN = { st: 'pendentes', q: '' };
NX.paginas.notas = function (view) {
  if (!NX.podeNotas()) return NX.ir('inicio');
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Notas fiscais</h1><div class="sub">Notas solicitadas pelos vendedores. Prazo: até o último dia do mês do faturamento.</div></div>' +
      '<div class="actions"><a class="btn ghost" href="' + esc(S.cfg.nfseUrl || 'https://www.nfse.gov.br/EmissorNacional') + '" target="_blank" rel="noopener">Emissor de NFS-e (gov.br) ↗</a></div></div>' +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="inline" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><div class="chips" id="nfF" style="gap:8px">' +
      [['pendentes', 'Para emitir'], ['atrasadas', 'Atrasadas'], ['emitidas', 'Emitidas'], ['todas', 'Todas']].map(function (x) { return '<button type="button" class="chip' + (FN.st === x[0] ? ' on' : '') + '" data-st="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '</div><input type="search" id="nfQ" placeholder="Buscar cliente, nº ou vendedor" value="' + esc(FN.q) + '" style="max-width:320px"></div></div>' +
    '<div class="card" style="padding:0;overflow:hidden"><div class="tbl-wrap" id="nfTab"></div></div></div>';
  $('#nfF').addEventListener('click', function (e) { var b = e.target.closest('[data-st]'); if (!b) return; FN.st = b.dataset.st; NX.paginas.notas(view); });
  $('#nfQ').oninput = function () { FN.q = this.value; tabela(); };
  tabela();
};
function tabela() {
  var q = NX.norm(FN.q), l = NX.listaNotas().filter(function (f) {
    var st = NX.notaStatus(f).k;
    if (FN.st === 'pendentes' && st === 'emitida') return false;
    if (FN.st === 'atrasadas' && st !== 'atrasada') return false;
    if (FN.st === 'emitidas' && st !== 'emitida') return false;
    return !q || NX.norm([f.cliente, f.numero, f.vendedor, f.nf.numero].join(' ')).indexOf(q) >= 0;
  }).sort(function (a, b) { return String(a.nf.prazo).localeCompare(String(b.nf.prazo)); });
  $('#nfTab').innerHTML = l.length ? '<table class="t"><thead><tr><th>Situação</th><th>Cliente</th><th>Orçamento</th><th>Vendedor(a)</th><th class="right">Valor</th><th>Faturado</th><th>Solicitada</th><th></th></tr></thead><tbody>' + l.map(function (f) {
    var st = NX.notaStatus(f);
    return '<tr><td><span class="tag ' + st.cls + '">' + esc(st.t) + '</span>' + (f.nf.prazo && st.k !== 'emitida' ? '<div class="muted" style="font-size:12px">prazo ' + NX.dataBR(f.nf.prazo) + '</div>' : '') + '</td>' +
      '<td><b>' + esc(f.cliente || '') + '</b>' + (f.nf.obs ? '<div class="muted" style="font-size:12px" title="' + esc(f.nf.obs) + '">obs.: ' + esc(f.nf.obs.slice(0, 60)) + (f.nf.obs.length > 60 ? '…' : '') + '</div>' : '') + '</td>' +
      '<td class="nowrap">' + esc(f.numero || '') + '</td><td>' + esc(f.vendedor || '') + '</td><td class="right nowrap">' + brl(f.valorFinal) + '</td>' +
      '<td class="nowrap">' + NX.dataBR(String(f.faturadoEm).slice(0, 10)) + '</td><td class="nowrap">' + NX.dataBR(String(f.nf.solicitadaEm).slice(0, 10)) + '<div class="muted" style="font-size:12px">' + esc(f.nf.solicitadaPor || '') + '</div></td>' +
      '<td class="nowrap"><span class="acts">' + NX.botoesNF(f, 'emissor') + '</span></td></tr>';
  }).join('') + '</tbody></table>' : '<p class="muted" style="padding:18px;margin:0">' + (FN.st === 'pendentes' ? 'Nenhuma nota para emitir. Tudo em dia!' : 'Nenhuma nota neste filtro.') + '</p>';
}
})();
