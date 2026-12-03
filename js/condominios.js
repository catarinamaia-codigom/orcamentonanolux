/* Sistema Nanolux · SOMMAR — Condomínios: cadastro por nome e endereço, finais de apartamento com a área
   dos cômodos, fotos e os clientes (negócios) ligados a cada condomínio. */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, f2 = NX.f2;

var F = { q: '' }, L = null, VIEW = null;

function lerB64(f) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { var u8 = new Uint8Array(r.result), s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); ok(btoa(s)); }; r.onerror = erro; r.readAsArrayBuffer(f); }); }
function bytesDe(b64) { var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); return u8; }
function num(v) { return +String(v == null ? '' : v).replace(',', '.') || 0; }
function dec(v) { return typeof v === 'number' ? String(v).replace('.', ',') : (v == null ? '' : v); }
function m2(v) { return v ? f2(v) + ' m²' : '—'; }

NX.paginas.condominios = function (view) {
  VIEW = view;
  var q = new URLSearchParams((location.hash.split('?')[1]) || ''), abrirId = q.get('id'), novo = q.get('novo');
  if (abrirId || novo != null) history.replaceState(null, '', '#/condominios');
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Condomínios</h1><div class="sub">Condomínios onde já trabalhamos ou temos clientes: endereço, finais de apartamento com a área de cada cômodo e fotos. Ligue o cliente ao condomínio na aba Contato da ficha do CRM.</div></div>' +
      '<div class="actions"><button class="btn primary" id="cdNovo" type="button">+ Novo condomínio</button></div></div>' +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><label class="f">Buscar<input type="search" id="cdq" placeholder="Nome, endereço, bairro ou cidade" value="' + esc(F.q) + '"></label></div>' +
    '<div class="tiles" id="cdSum" style="margin-bottom:14px"></div><div id="cdLista" class="cd-lista"><p class="muted">Carregando…</p></div></div>';
  $('#cdq').oninput = function () { F.q = this.value; lista(); };
  $('#cdNovo').onclick = function () { editar(null); };
  $('#cdLista').addEventListener('click', function (e) { var b = e.target.closest('[data-cd]'); if (b) editar(porId(b.dataset.cd)); });
  carregar().then(function () {
    lista();
    if (abrirId) { var x = porId(abrirId); if (x) editar(x); else NX.toast('Condomínio não encontrado', true); }
    else if (novo != null) {
      var ja = novo && L.filter(function (y) { return NX.norm(y.nome) === NX.norm(novo); })[0];
      if (ja) { NX.toast('"' + ja.nome + '" já está cadastrado'); editar(ja); } else editar(null, novo);
    }
  }).catch(function (e) { $('#cdLista').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
};
/* a ficha do CRM avisa quando um cliente é ligado ou desligado */
NX.condominiosAtualizar = function () { if (NX.rotaAtual() === 'condominios' && $('#cdLista')) carregar().then(lista).catch(function () {}); };
function carregar() { return NX.api('condominios', {}).then(function (r) { L = r.condominios || []; return r; }); }
function porId(id) { return (L || []).filter(function (x) { return x.id === id; })[0] || null; }
function lista() {
  var box = $('#cdLista'); if (!box || !L) return;
  var q = NX.norm(F.q);
  var l = L.filter(function (x) { return !q || [x.nome, x.endereco, x.bairro, x.cidade].some(function (v) { return NX.norm(v).indexOf(q) >= 0; }); });
  var t = function (k, v, sub) { return '<div class="tile"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + sub + '</div></div>'; };
  $('#cdSum').innerHTML = t('Condomínios', L.length, l.length + ' na busca') + t('Clientes ligados', L.reduce(function (s, x) { return s + (x.clientes || []).length; }, 0), 'em todos') + t('Finais cadastrados', L.reduce(function (s, x) { return s + (x.finais || []).length; }, 0), 'com a área dos cômodos');
  box.innerHTML = l.length ? l.map(function (x) {
    var nf = (x.finais || []).length, nfo = (x.fotos || []).length, nc = (x.clientes || []).length;
    return '<button type="button" class="cd-card" data-cd="' + esc(x.id) + '"><b>🏢 ' + esc(x.nome) + '</b>' +
      '<span class="muted">' + esc([x.endereco, x.bairro, x.cidade].filter(Boolean).join(' · ') || 'Sem endereço') + '</span>' +
      '<span class="cd-chips"><span>' + nf + ' fina' + (nf === 1 ? 'l' : 'is') + '</span><span>' + nfo + ' foto' + (nfo === 1 ? '' : 's') + '</span><span>' + nc + ' cliente' + (nc === 1 ? '' : 's') + '</span></span></button>';
  }).join('') : '<div class="card"><p class="muted">' + (L.length ? 'Nada encontrado nessa busca.' : 'Nenhum condomínio cadastrado ainda. Clique em "+ Novo condomínio".') + '</p></div>';
}

/* ---------- cadastro / edição ---------- */
function editar(x, nomeNovo) {
  var cd = x ? JSON.parse(JSON.stringify(x)) : { nome: nomeNovo || '', finais: [], fotos: [], clientes: [] }, M = null, fechar = null;
  if (!cd.finais.length) cd.finais.push({ final: '', descricao: '', comodos: [{ nome: 'Sala', largura: '', altura: '', area: '' }] });
  var campo = function (id, rot, v, cls, ph) { return '<label class="f' + (cls ? ' ' + cls : '') + '">' + rot + '<input type="text" id="' + id + '" value="' + esc(v || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>'; };
  var htmlFinais = function () {
    return cd.finais.map(function (f, i) {
      var tot = f.comodos.reduce(function (s, c) { return s + (num(c.area) || Math.round(num(c.largura) * num(c.altura) * 100) / 100); }, 0);
      return '<div class="cd-final" data-f="' + i + '"><div class="cd-final-h"><label class="f">Final<input type="text" data-k="final" value="' + esc(f.final) + '" placeholder="Ex.: 01"></label>' +
        '<label class="f" style="flex:1">Descrição<input type="text" data-k="descricao" value="' + esc(f.descricao) + '" placeholder="Ex.: 3 quartos, 98 m², vista para a piscina"></label>' +
        '<span class="cd-tot">Total <b>' + m2(Math.round(tot * 100) / 100) + '</b></span><button type="button" class="btn tiny ghost" data-rmf="' + i + '" title="Tirar este final">✕</button></div>' +
        '<table class="t cd-com"><thead><tr><th>Cômodo</th><th>Largura (m)</th><th>Comprimento (m)</th><th>Área (m²)</th><th></th></tr></thead><tbody>' +
        f.comodos.map(function (c, j) {
          var auto = !num(c.area) && num(c.largura) && num(c.altura) ? Math.round(num(c.largura) * num(c.altura) * 100) / 100 : '';
          return '<tr data-c="' + j + '"><td><input type="text" data-k="nome" value="' + esc(c.nome) + '"></td><td><input type="text" inputmode="decimal" data-k="largura" value="' + esc(dec(c.largura)) + '"></td><td><input type="text" inputmode="decimal" data-k="altura" value="' + esc(dec(c.altura)) + '"></td>' +
            '<td><input type="text" inputmode="decimal" data-k="area" value="' + esc(dec(c.area)) + '" placeholder="' + (auto ? f2(auto) : 'calcula sozinho') + '"></td><td><button type="button" class="btn tiny ghost" data-rmc="' + j + '">✕</button></td></tr>';
        }).join('') + '</tbody></table><button type="button" class="btn tiny ghost" data-addc="' + i + '">+ Cômodo</button></div>';
    }).join('');
  };
  var htmlFotos = function () {
    if (!cd.id) return '<p class="muted" style="font-size:12.5px">Salve o condomínio para anexar fotos.</p>';
    var meu = S.user ? S.user.id : '', dir = NX.eDiretor();
    return (cd.fotos || []).length ? '<div class="cd-fotos">' + cd.fotos.map(function (f) {
      return '<div class="cd-foto"><span>📷 <b>' + esc(f.legenda || f.nome) + '</b>' + (f.final ? ' · final ' + esc(f.final) : '') + '<br><span class="muted">' + esc(f.por || '') + ' · ' + NX.dataBR(new Date(f.em)) + '</span></span>' +
        '<span class="inline" style="gap:6px"><button type="button" class="btn tiny ghost" data-verf="' + esc(f.id) + '">Ver</button>' + (dir || f.porId === meu ? '<button type="button" class="btn tiny ghost" data-rmfoto="' + esc(f.id) + '">Apagar</button>' : '') + '</span></div>';
    }).join('') + '</div>' : '<p class="muted" style="font-size:12.5px">Nenhuma foto ainda.</p>';
  };
  var htmlClientes = function () {
    var l = cd.clientes || [];
    return l.length ? '<div class="cd-clis">' + l.map(function (c) {
      return c.id ? '<button type="button" class="linkbtn" data-cli="' + esc(c.id) + '"><b>' + esc(c.nome) + '</b></button> <span class="muted">' + esc([c.fase, c.final ? 'final ' + c.final : '', c.apto ? 'apto ' + c.apto : '', c.responsavel].filter(Boolean).join(' · ')) + '</span>'
        : '<span class="muted">' + esc(c.nome) + (c.fase ? ' · ' + esc(c.fase) : '') + (c.final ? ' · final ' + esc(c.final) : '') + '</span>';
    }).map(function (h) { return '<div>' + h + '</div>'; }).join('') + '</div>' : '<p class="muted" style="font-size:12.5px">Nenhum cliente ligado. Ligue pela aba Contato da ficha do cliente no CRM.</p>';
  };
  var lerForm = function () {
    if (!M) return;
    ['nome', 'endereco', 'bairro', 'cidade', 'cep', 'construtora', 'administracao', 'contato'].forEach(function (k) { var i = $('#cd_' + k, M); if (i) cd[k] = i.value; });
    var o = $('#cd_obs', M); if (o) cd.obs = o.value;
    $$('.cd-final', M).forEach(function (el) {
      var f = cd.finais[+el.dataset.f]; if (!f) return;
      $$('.cd-final-h [data-k]', el).forEach(function (i) { f[i.dataset.k] = i.value; });
      $$('tr[data-c]', el).forEach(function (tr) { var c = f.comodos[+tr.dataset.c]; $$('[data-k]', tr).forEach(function (i) { c[i.dataset.k] = i.value; }); });
    });
  };
  var redesenharFinais = function () { lerForm(); $('#cdFinais', M).innerHTML = htmlFinais(); };
  fechar = NX.modal('<div class="modal-h"><div><h2>' + (cd.id ? '🏢 ' + esc(cd.nome) : 'Novo condomínio') + '</h2><p>' + (cd.id ? 'Cadastrado por ' + esc(cd.criadoPor || '') + (cd.atualizadoPor ? ' · atualizado por ' + esc(cd.atualizadoPor) + ' em ' + NX.dataBR(new Date(cd.atualizadoEm)) : '') : 'Nome e endereço bastam para começar. Os finais e as fotos podem vir depois.') + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="grid">' +
      campo('cd_nome', 'Nome do condomínio', cd.nome, 'full') + campo('cd_endereco', 'Endereço', cd.endereco, 'full', 'Rua, número') +
      campo('cd_bairro', 'Bairro', cd.bairro) + campo('cd_cidade', 'Cidade', cd.cidade) + campo('cd_cep', 'CEP', cd.cep) + campo('cd_construtora', 'Construtora', cd.construtora) +
      campo('cd_administracao', 'Administração / síndico', cd.administracao) + campo('cd_contato', 'Contato da portaria ou administração', cd.contato) +
      '<label class="f full">Observações<textarea id="cd_obs" rows="3" placeholder="Regras de obra, horários, acesso de material…">' + esc(cd.obs || '') + '</textarea></label>' +
    '</div>' +
    (cd.endereco ? '<p style="font-size:12.5px;margin:6px 0 0"><a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([cd.endereco, cd.bairro, cd.cidade].filter(Boolean).join(', ')) + '" target="_blank" rel="noopener">Ver no mapa ↗</a></p>' : '') +
    '<h3 style="margin-top:16px">Finais de apartamento e cômodos</h3><p class="muted" style="font-size:12.5px;margin-top:-4px">Largura × comprimento calcula a área. Se você já souber a área, escreva direto nela.</p>' +
    '<div id="cdFinais">' + htmlFinais() + '</div><button type="button" class="btn small ghost" id="cdAddF">+ Final de apartamento</button>' +
    '<h3 style="margin-top:16px">Fotos</h3><div id="cdFotos">' + htmlFotos() + '</div>' +
    (cd.id ? '<div class="cd-up"><input type="file" id="cdArq" accept="image/*,application/pdf" multiple><input type="text" id="cdLeg" placeholder="Legenda (ex.: fachada, planta do final 02)"><input type="text" id="cdFin" placeholder="Final (opcional)" style="max-width:120px"><button type="button" class="btn small" id="cdUp">Anexar</button></div>' : '') +
    '<h3 style="margin-top:16px">Clientes e negócios ligados</h3><div id="cdClis">' + htmlClientes() + '</div>' +
    '<div class="err" id="cdE"></div></div>' +
    '<div class="modal-f">' + (cd.id && x && x.podeApagar ? '<button class="btn ghost" id="cdDel" type="button" style="margin-right:auto;color:#b3261e">Apagar condomínio</button>' : '') + '<button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="cdOk" type="button">Salvar</button></div>',
  function (m) {
    M = m; m.style.maxWidth = '900px';
    m.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.addc != null) { lerForm(); cd.finais[+b.dataset.addc].comodos.push({ nome: '', largura: '', altura: '', area: '' }); redesenharFinais(); }
      else if (b.dataset.rmc != null) { lerForm(); var fi = +b.closest('.cd-final').dataset.f; cd.finais[fi].comodos.splice(+b.dataset.rmc, 1); redesenharFinais(); }
      else if (b.dataset.rmf != null) { lerForm(); cd.finais.splice(+b.dataset.rmf, 1); redesenharFinais(); }
      else if (b.dataset.verf) verFoto(cd.id, b.dataset.verf, b);
      else if (b.dataset.rmfoto) {
        if (!confirm('Apagar esta foto?')) return; b.disabled = true;
        NX.api('condApagarFoto', { id: cd.id, fotoId: b.dataset.rmfoto }).then(function (r) { L = r.condominios; var y = porId(cd.id); cd.fotos = y ? y.fotos : []; $('#cdFotos', M).innerHTML = htmlFotos(); lista(); NX.toast('Foto apagada'); }).catch(function (er) { b.disabled = false; NX.toast(er.message, true); });
      }
      else if (b.dataset.cli) { if (fechar) fechar(); NX.crmFicha(b.dataset.cli, 'contato'); }
    });
    m.addEventListener('input', function (e) { if (e.target.closest('tr[data-c]') && /largura|altura|area/.test(e.target.dataset.k || '')) { lerForm(); var el = e.target.closest('.cd-final'), f = cd.finais[+el.dataset.f]; var tot = f.comodos.reduce(function (s, c) { return s + (num(c.area) || Math.round(num(c.largura) * num(c.altura) * 100) / 100); }, 0); $('.cd-tot b', el).textContent = m2(Math.round(tot * 100) / 100); } });
    $('#cdAddF', m).onclick = function () { lerForm(); cd.finais.push({ final: '', descricao: '', comodos: [{ nome: '', largura: '', altura: '', area: '' }] }); redesenharFinais(); };
    $('#cdOk', m).onclick = function () {
      var btn = this; lerForm(); $('#cdE', m).textContent = ''; btn.disabled = true;
      var envio = { id: cd.id, nome: cd.nome, endereco: cd.endereco, bairro: cd.bairro, cidade: cd.cidade, cep: cd.cep, construtora: cd.construtora, administracao: cd.administracao, contato: cd.contato, obs: cd.obs, finais: cd.finais };
      NX.api('salvarCondominio', { condominio: envio }).then(function (r) {
        L = r.condominios; lista(); NX.toast('Condomínio salvo');
        var era = !!cd.id; fechar(); if (!era) editar(porId(r.condominio.id));
      }).catch(function (er) { btn.disabled = false; $('#cdE', m).textContent = er.message; });
    };
    var up = $('#cdUp', m);
    if (up) up.onclick = function () {
      var fs = Array.prototype.slice.call($('#cdArq', m).files || []); if (!fs.length) return NX.toast('Escolha a(s) foto(s)', true);
      var grande = fs.filter(function (f) { return f.size > 20 * 1048576; })[0]; if (grande) return NX.toast(grande.name + ' passa de 20 MB', true);
      up.disabled = true; up.textContent = 'Enviando…';
      var leg = $('#cdLeg', m).value, fin = $('#cdFin', m).value, p = Promise.resolve();
      fs.forEach(function (f) { p = p.then(function () { return lerB64(f); }).then(function (b64) { return NX.api('condFoto', { id: cd.id, base64: b64, nomeArquivo: f.name, tipoArquivo: f.type, legenda: leg, final: fin }); }).then(function (r) { L = r.condominios; }); });
      p.then(function () { var y = porId(cd.id); cd.fotos = y ? y.fotos : []; $('#cdFotos', m).innerHTML = htmlFotos(); $('#cdArq', m).value = ''; $('#cdLeg', m).value = ''; lista(); NX.toast(fs.length === 1 ? 'Foto anexada' : fs.length + ' fotos anexadas'); })
        .catch(function (er) { NX.toast(er.message, true); }).then(function () { up.disabled = false; up.textContent = 'Anexar'; });
    };
    var del = $('#cdDel', m);
    if (del) del.onclick = function () {
      if (!confirm('Apagar o condomínio ' + cd.nome + '? Os clientes ligados perdem o vínculo na lista.')) return; del.disabled = true;
      NX.api('apagarCondominio', { id: cd.id }).then(function (r) { L = r.condominios; lista(); fechar(); NX.toast('Condomínio apagado'); }).catch(function (er) { del.disabled = false; NX.toast(er.message, true); });
    };
  });
}
function verFoto(id, fotoId, btn) {
  btn.disabled = true;
  NX.api('condBaixarFoto', { id: id, fotoId: fotoId }).then(function (r) {
    btn.disabled = false;
    var u8 = bytesDe(r.base64), tipo = r.tipo || 'application/octet-stream', url = URL.createObjectURL(new Blob([u8], { type: tipo }));
    NX.modal('<div class="modal-h"><div><h2>' + esc(r.nome) + '</h2></div><div class="inline" style="gap:8px"><button class="btn small ghost" id="cfB" type="button">Baixar</button><button class="btn ghost small" data-fechar>Fechar</button></div></div>' +
      '<div class="modal-b crm-viewer">' + (/^image\//.test(tipo) ? '<img src="' + url + '" alt="' + esc(r.nome) + '">' : '<iframe src="' + url + '" title="' + esc(r.nome) + '"></iframe>') + '</div>',
      function (m) { m.style.maxWidth = '1100px'; m.style.width = '96vw'; $('#cfB', m).onclick = function () { NX.baixarArquivo(u8, r.nome, tipo); }; });
  }).catch(function (e) { btn.disabled = false; NX.toast(e.message, true); });
}
})();
