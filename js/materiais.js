/* Sistema Nanolux · SOMMAR — biblioteca de materiais: seções com subdivisões (técnicos, vídeos, para postar,
   documentos do faturamento…), arquivos de vários tipos e links, e a página Marketing e materiais */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc;

/* ---------- utilidades compartilhadas ---------- */
NX.matFormato = function (m) { return (m && m.formato) || 'pdf'; };
NX.matEhPdf = function (m) { return NX.matFormato(m) === 'pdf'; };
NX.matTam = function (m) { var b = m && m.tamanho; return !b ? '' : b > 1048576 ? NX.f2(b / 1048576) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
NX.matSelo = function (m) {
  var f = NX.matFormato(m);
  return f === 'pdf' ? 'PDF' : f === 'imagem' ? 'IMG' : f === 'video' ? 'VÍDEO' : f === 'audio' ? 'ÁUDIO' : f === 'link' ? 'LINK' : String(m.ext || 'ARQ').toUpperCase().slice(0, 5);
};
NX.matInfo = function (m) {
  var f = NX.matFormato(m), l = [];
  if (f === 'link') { try { l.push(new URL(m.url).hostname.replace(/^www\./, '')); } catch (e) { l.push('link'); } }
  else { if (m.paginas) l.push(m.paginas + ' página' + (m.paginas === 1 ? '' : 's')); if (f !== 'pdf' && m.ext) l.push('.' + m.ext); if (m.tamanho) l.push(NX.matTam(m)); }
  return l.join(' · ');
};
NX.matSecoes = function (cfg) { var c = cfg || S.cfg; return (c.materiaisSecoes && c.materiaisSecoes.length ? c.materiaisSecoes : C.CONFIG_PADRAO.materiaisSecoes); };
NX.matEspacos = function (cfg) { return ((cfg || S.cfg).materiaisEspacos || []); };
/* <option>s das subdivisões, agrupadas por seção */
NX.matEspOpts = function (sel, cfg, vazio) {
  var esps = NX.matEspacos(cfg), secs = NX.matSecoes(cfg), ids = secs.map(function (x) { return x.id; });
  var grupo = function (nome, l) { return l.length ? '<optgroup label="' + esc(nome) + '">' + l.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('') + '</optgroup>' : ''; };
  return '<option value="">' + esc(vazio || 'Sem subdivisão') + '</option>' + secs.map(function (s) { return grupo(s.nome, esps.filter(function (x) { return x.secao === s.id; })); }).join('') +
    grupo('Outros', esps.filter(function (x) { return ids.indexOf(x.secao) < 0; }));
};
/* materiais agrupados: [{secao, nome, subs: [{esp, nome, itens}], soltos}] (+ "Outros materiais" para os sem subdivisão) */
NX.matGrupos = function (mats, opc) {
  opc = opc || {};
  var esps = NX.matEspacos(), secs = NX.matSecoes(), idsE = esps.map(function (x) { return x.id; }), idsS = secs.map(function (x) { return x.id; }), out = [];
  secs.concat([{ id: '_outros', nome: 'Outros' }]).forEach(function (sc) {
    var subs = esps.filter(function (x) { return sc.id === '_outros' ? idsS.indexOf(x.secao) < 0 : x.secao === sc.id; }).map(function (x) { return { esp: x, nome: x.nome, itens: mats.filter(function (m) { return m.espaco === x.id; }) }; });
    if (!opc.vazios) subs = subs.filter(function (g) { return g.itens.length; });
    if (subs.length) out.push({ secao: sc, nome: sc.nome, subs: subs });
  });
  var soltos = mats.filter(function (m) { return !m.espaco || idsE.indexOf(m.espaco) < 0; });
  if (soltos.length) out.push({ secao: { id: '_soltos', nome: 'Outros materiais' }, nome: 'Outros materiais', subs: [{ esp: null, nome: '', itens: soltos }] });
  return out;
};
NX.b64bytes = function (b64) { var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); return u8; };
/* baixar (ou abrir, se for link) um material da biblioteca */
NX.baixarMaterial = function (id, btn) {
  var m = (S.materiais || []).filter(function (x) { return x.id === id; })[0];
  if (m && NX.matFormato(m) === 'link' && m.url) { window.open(m.url, '_blank', 'noopener'); return Promise.resolve(); }
  var t = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Baixando…'; }
  return NX.api('baixarMaterial', { id: id }).then(function (r) {
    if (r.url) window.open(r.url, '_blank', 'noopener');
    else NX.baixarArquivo(NX.b64bytes(r.base64), String(r.nome || 'material').replace(/[\\/:*?"<>|]+/g, '-') + '.' + (r.ext || 'pdf'), r.mime || 'application/pdf');
    if (btn) { btn.disabled = false; btn.textContent = t; }
  }).catch(function (er) { if (btn) { btn.disabled = false; btn.textContent = t; } NX.toast(er.message, true); });
};

/* ---------- página Marketing e materiais ---------- */
var filtro = 'todas';
NX.paginas.materiais = function (view) {
  if (!NX.pode('materiais')) return NX.ir('inicio');
  var ms = (S.materiais || []).filter(function (m) { return m.ativo !== false; }).sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });
  var mats = ms.filter(function (m) { return m.tipo !== 'capa'; }), capas = ms.filter(function (m) { return m.tipo === 'capa'; });
  var grupos = NX.matGrupos(mats, { vazios: true });
  if (filtro !== 'todas' && !grupos.some(function (g) { return g.secao.id === filtro; })) filtro = 'todas';
  var conta = function (g) { return g.subs.reduce(function (s, x) { return s + x.itens.length; }, 0); };
  var card = function (m) {
    var f = NX.matFormato(m);
    return '<div class="mat-card f-' + esc(f) + '"><div class="mc-ic">' + esc(NX.matSelo(m)) + '</div><div class="mc-t"><b>' + esc(m.nome) + '</b>' + (m.desc ? '<span class="mc-d">' + esc(m.desc) + '</span>' : '') + '<small>' + esc(NX.matInfo(m)) + '</small></div>' +
      '<button class="btn tiny ' + (f === 'link' ? 'ghost' : 'dark') + '" type="button" data-baixar="' + esc(m.id) + '">' + (f === 'link' ? 'Abrir' : 'Baixar') + '</button></div>';
  };
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Marketing e materiais</h1><div class="sub">Materiais técnicos, vídeos e conteúdos para postar, organizados por seção. Clique para baixar (ou abrir, nos links).</div></div>' +
      '<div class="actions"><a class="btn ghost" href="#/hub">' + NX.IC.hub + ' HUB SOMMAR</a>' + (NX.eDiretor() ? '<a class="btn ghost" href="#/diretoria">Gerenciar materiais</a>' : '') + '</div></div>' +
    (grupos.length ? '<div class="chips mat-filtro" id="mkF"><button type="button" class="chip' + (filtro === 'todas' ? ' on' : '') + '" data-sec="todas">Todas</button>' +
      grupos.map(function (g) { var n = conta(g); return '<button type="button" class="chip' + (filtro === g.secao.id ? ' on' : '') + '" data-sec="' + esc(g.secao.id) + '">' + esc(g.nome) + ' <span class="cnt">' + n + '</span></button>'; }).join('') + '</div>' : '') +
    grupos.filter(function (g) { return filtro === 'todas' || g.secao.id === filtro; }).map(function (g) {
      var n = conta(g);
      return '<details class="card fold mk-sec" data-fold="sec-' + esc(g.secao.id) + '" open><summary><h2>' + esc(g.nome) + ' <span class="opt">' + (n ? n + (n === 1 ? ' arquivo' : ' arquivos') : 'em breve') + '</span></h2></summary><div class="fold-b">' +
        g.subs.map(function (x) {
          return '<div class="esp-g' + (x.itens.length ? '' : ' vazio') + '">' + (x.nome ? '<h3>' + esc(x.nome) + (x.itens.length ? '' : ' <span class="tag breve">em breve</span>') + '</h3>' : '') +
            (x.itens.length ? '<div class="mat-grid">' + x.itens.map(card).join('') + '</div>' : '') + '</div>';
        }).join('') + '</div></details>';
    }).join('') +
    (!mats.length && !grupos.length ? '<div class="card"><p class="muted" style="margin:0">Nenhum material publicado ainda.' + (NX.eDiretor() ? ' Envie os arquivos em Painel da Diretoria → Materiais.' : '') + '</p></div>' : '') +
    (capas.length ? '<details class="card fold" data-fold="capas"><summary><h2>Capas <span class="opt">usadas no PDF completo da proposta</span></h2></summary><div class="fold-b"><div class="mat-grid">' + capas.map(card).join('') + '</div></div></details>' : '') +
    '<div class="card soon-card"><h2>Treinamentos e fornecedores validados</h2><p class="muted" style="margin:0">Treinamento comercial e técnico (vídeos, materiais e provas) e a lista de fornecedores validados para reposição — em breve.</p></div></div>';
  NX.dobras(view, 'materiais');
  var f = $('#mkF'); if (f) f.addEventListener('click', function (e) { var b = e.target.closest('[data-sec]'); if (!b) return; filtro = b.dataset.sec; NX.paginas.materiais(view); });
  /* no .page (recriado a cada visita), para não acumular cliques no #view */
  $('.page', view).addEventListener('click', function (e) { var b = e.target.closest('[data-baixar]'); if (b) NX.baixarMaterial(b.dataset.baixar, b); });
};
})();
