/* Sistema Nanolux · SOMMAR — PDF de faturamento em A4, no formato de uma nota fiscal (canhoto, emitente,
   tomador, discriminação dos itens, totais, pagamentos e informações complementares), com anexos da biblioteca */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, num = NX.num, f2 = NX.f2, brl = NX.brl;

var A4 = [595.28, 841.89], M = 26, W = A4[0] - 2 * M, BAIXO = A4[1] - 40;
var COR = { tinta: [17, 23, 25], fraco: [100, 117, 125], linha: [150, 168, 175], faixa: [236, 243, 245], teal: [7, 142, 173], tealC: [228, 244, 248] };

NX.numeroFat = function (f, o) {
  o = o || S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0];
  var v = o ? NX.versao(o) : f.versao ? 'V' + NX.pad(f.versao) : '';
  return 'FAT-' + String(f.numero || '').replace(/^ORC-?/i, '') + (v ? '-' + String(v).replace(/\s+/g, '') : '');
};
function docFmt(d) { d = NX.digitos(d); return d.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d; }
function clienteDo(f, o) {
  var d = (o && o.dados) || {}, cs = S.clientes || [];
  var c = d.clienteId ? cs.filter(function (x) { return x.id === d.clienteId; })[0] : null;
  if (!c) { var n = NX.norm(f.cliente), t = NX.digitos(f.telefone).slice(-8); c = cs.filter(function (x) { return NX.norm(x.nome) === n && (!t || NX.digitos(x.telefone).slice(-8) === t); })[0]; }
  return c || { nome: f.cliente, telefone: f.telefone };
}
NX.clienteDoFat = clienteDo;
NX.docFmt = docFmt;
/* ---------- dados do documento (tomadores, endereço da aplicação, projeto) ---------- */
NX.docFatPadrao = function (o, f) {
  if (f && f.doc && f.doc.tomadores) return JSON.parse(JSON.stringify(f.doc));
  var d = (o && o.dados) || {}, base = f || { cliente: o && o.cliente, telefone: o && o.telefone, orcamentoId: o && o.id }, cli = clienteDo(base, o);
  var endCli = cli.endereco ? [cli.endereco, cli.bairro, [cli.cidade, cli.uf].filter(Boolean).join('/'), cli.cep ? 'CEP ' + cli.cep : ''].filter(Boolean).join(', ') : '';
  return { tomadores: [{ nome: cli.nome || base.cliente || '', documento: cli.documento || '', telefone: cli.telefone || base.telefone || '', email: cli.email || '' }],
    endereco: endCli || d.local || (o && o.local) || (f && f.local) || '', projeto: d.projeto || (o && o.projeto) || (f && f.projeto) || '', contato: cli.contato || '', dividido: false };
};
function campoDoc(t, i, k, rot, op) {
  op = op || {};
  return '<label class="f' + (op.full ? ' full' : '') + '"><span>' + rot + (op.req ? ' <span style="color:var(--danger)">*</span>' : ' <span class="hint">(opcional)</span>') + '</span>' +
    '<input type="' + (op.tipo || 'text') + '"' + (op.im ? ' inputmode="' + op.im + '"' : '') + ' data-dt="' + k + '" data-ti="' + i + '" value="' + esc(t[k] || '') + '"' + (op.ph ? ' placeholder="' + esc(op.ph) + '"' : '') + '></label>';
}
NX.docFatHTML = function (doc, op) {
  op = op || {};
  var pessoa = function (t, i) {
    return '<div class="df-pessoa" data-pessoa="' + i + '"><div class="df-h"><b>' + (doc.dividido ? 'Pessoa ' + (i + 1) : 'Cliente (tomador)') + '</b>' +
      (i === 1 ? '<button class="linkbtn" type="button" data-df="tirar">remover pessoa 2</button>' : '') + '</div><div class="grid">' +
      campoDoc(t, i, 'nome', 'Nome / razão social', { req: 1, full: 1 }) + campoDoc(t, i, 'telefone', 'Telefone', { req: 1, tipo: 'tel', im: 'tel', ph: '(81) 9 9999-9999' }) +
      campoDoc(t, i, 'documento', 'CPF / CNPJ', { im: 'numeric' }) + campoDoc(t, i, 'email', 'E-mail', { im: 'email', full: 1 }) + '</div></div>';
  };
  return '<div class="cbox doc-fat" id="dfBox"><h3>Dados do documento de faturamento</h3><p class="muted df-sub">Vão no PDF. Edite aqui se o cadastro do cliente estiver incompleto. Campos opcionais em branco aparecem como “-”.</p>' +
    doc.tomadores.map(pessoa).join('') +
    (doc.dividido ? '' : '<button class="btn add tiny" type="button" data-df="dividir" title="O projeto será faturado para 2 pessoas: cada uma recebe o seu documento, com os pagamentos dela">+ Dividir entre 2 pessoas</button>') +
    '<div class="grid" style="margin-top:10px"><label class="f full"><span>Endereço completo da aplicação <span style="color:var(--danger)">*</span></span><textarea data-dd="endereco" rows="2" placeholder="Rua, número, complemento, bairro, cidade/UF, CEP">' + esc(doc.endereco || '') + '</textarea></label>' +
    '<label class="f"><span>Projeto <span class="hint">(opcional)</span></span><input type="text" data-dd="projeto" value="' + esc(doc.projeto || '') + '"></label>' +
    '<label class="f"><span>Contato no local <span class="hint">(opcional)</span></span><input type="text" data-dd="contato" value="' + esc(doc.contato || '') + '"></label></div>' +
    (op.cadastro ? '<label class="chk" style="margin-top:8px"><input type="checkbox" id="dfCad" checked> Completar o cadastro do cliente com estes dados <span class="hint">(só o que estiver em branco lá)</span></label>' : '') +
    '<div class="err" id="dfErr" style="margin-top:6px"></div></div>';
};
/* lê o formulário para o objeto doc (mantém a divisão) */
NX.docFatLer = function (m, doc) {
  $$('[data-dt]', m).forEach(function (i) { var t = doc.tomadores[+i.dataset.ti]; if (t) t[i.dataset.dt] = i.value; });
  $$('[data-dd]', m).forEach(function (i) { doc[i.dataset.dd] = i.value; });
  return doc;
};
NX.docFatErro = function (doc, pags) {
  var e = '';
  doc.tomadores.forEach(function (t, i) {
    var q = doc.dividido ? ' da pessoa ' + (i + 1) : ' do cliente', dg = NX.digitos(t.documento);
    if (!e && !String(t.nome || '').trim()) e = 'Informe o nome' + q + '.';
    if (!e && NX.digitos(t.telefone).length < 8) e = 'Informe o telefone' + q + ' (obrigatório).';
    if (!e && dg && dg.length !== 11 && dg.length !== 14) e = 'CPF/CNPJ' + q + ' incompleto (ou deixe em branco).';
    if (!e && t.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(t.email).trim())) e = 'E-mail' + q + ' inválido (ou deixe em branco).';
  });
  if (!e && !String(doc.endereco || '').trim()) e = 'Informe o endereço completo da aplicação.';
  if (!e && doc.dividido && pags && !(pags.some(function (p) { return +p.tomador !== 1; }) && pags.some(function (p) { return +p.tomador === 1; }))) e = 'Faturamento dividido: em “Pago por”, escolha os pagamentos da pessoa 1 e os da pessoa 2.';
  return e;
};
NX.docFatLimpo = function (doc) {
  return { tomadores: doc.tomadores.map(function (t) { return { nome: String(t.nome || '').trim(), documento: NX.digitos(t.documento), telefone: String(t.telefone || '').trim(), email: String(t.email || '').trim() }; }),
    dividido: doc.tomadores.length === 2, endereco: String(doc.endereco || '').trim(), projeto: String(doc.projeto || '').trim(), contato: String(doc.contato || '').trim() };
};
/* valor e % de cada pessoa num faturamento dividido */
NX.partesFat = function (f) {
  var tot = num(f.valorFinal), ps = [0, 0];
  (f.pagamentos || []).forEach(function (p) { ps[+p.tomador === 1 ? 1 : 0] += num(p.valor); });
  return ps.map(function (v) { v = Math.round(v * 100) / 100; return { valor: v, pct: tot > 0 ? v / tot * 100 : 0 }; });
};
/* completa o cadastro do cliente só nos campos vazios */
NX.completarCliente = function (o, doc) {
  var c = clienteDo({ cliente: o.cliente, telefone: o.telefone, orcamentoId: o.id }, o), t = doc.tomadores[0];
  if (!c || !c.id) return Promise.resolve();
  var novo = JSON.parse(JSON.stringify(c)), mudou = false;
  [['documento', NX.digitos(t.documento)], ['email', t.email], ['telefone', t.telefone], ['endereco', doc.endereco], ['contato', doc.contato]].forEach(function (x) {
    if (x[1] && !String(novo[x[0]] || '').trim()) { novo[x[0]] = x[1]; mudou = true; }
  });
  if (!mudou) return Promise.resolve();
  return NX.api('salvarCliente', { cliente: novo }).then(function (r) { if (r && r.cliente && NX.upsertCliente) NX.upsertCliente(r.cliente); }).catch(function () {});
};
/* quem aparece como responsável: a Diretoria aparece como "Aprovação Direção SOMMAR" */
NX.responsavelFat = function (f) {
  var u = NX.usuarioPorId ? NX.usuarioPorId(f.vendedorId) : null, papel = f.vendedorPapel || (u && u.papel) || '';
  return papel === 'diretor' ? 'Aprovação Direção SOMMAR' : (f.vendedor || '-');
};

/* anexos sugeridos: PDFs ativos da seção "Documentos do faturamento" */
NX.anexosFatPadrao = function () {
  var esps = (S.cfg.materiaisEspacos || []).filter(function (x) { return x.secao === 'faturamento'; }).map(function (x) { return x.id; });
  return (S.materiais || []).filter(function (m) { return m.ativo !== false && m.tipo !== 'capa' && NX.matEhPdf(m) && esps.indexOf(m.espaco) >= 0; }).map(function (m) { return m.id; });
};
NX.anexosFatHTML = function (sel) {
  var pdfs = (S.materiais || []).filter(function (m) { return m.ativo !== false && m.tipo !== 'capa' && NX.matEhPdf(m); }).sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });
  if (!pdfs.length) return '<p class="muted" style="margin:0;font-size:12.5px">Nenhum PDF na biblioteca ainda.' + (NX.eDiretor() ? ' Envie em Diretoria → Materiais (seção “Documentos do faturamento”).' : '') + '</p>';
  var gs = NX.matGrupos(pdfs).sort(function (a, b) { return (b.secao.id === 'faturamento' ? 1 : 0) - (a.secao.id === 'faturamento' ? 1 : 0); });
  return gs.map(function (g) {
    return '<div class="anx-g"><div class="anx-gh">' + esc(g.nome) + (g.secao.id === 'faturamento' ? ' <span class="tag ok">sugerido</span>' : '') + '</div>' + g.subs.map(function (x) {
      return x.itens.map(function (m) { return '<label class="anx-it"><input type="checkbox" data-anx="' + esc(m.id) + '"' + (sel.indexOf(m.id) >= 0 ? ' checked' : '') + '><span>' + esc(m.nome) + (x.nome ? ' <small class="muted">· ' + esc(x.nome) + '</small>' : '') + '</span><small>' + esc(NX.matInfo(m)) + '</small></label>'; }).join('');
    }).join('') + '</div>';
  }).join('');
};

/* ---------- desenho ---------- */
function novoDoc() {
  var jsPDF = window.jspdf.jsPDF, pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  pdf.addFileToVFS('NX-Regular.ttf', NX_FONT.r); pdf.addFont('NX-Regular.ttf', 'NX', 'normal');
  pdf.addFileToVFS('NX-Bold.ttf', NX_FONT.b); pdf.addFont('NX-Bold.ttf', 'NX', 'bold');
  pdf.setFont('NX', 'normal'); pdf.setLineHeightFactor(1.18);
  return pdf;
}
/* desenha a logo da SOMMAR (imagem embutida em assets.js); sem a imagem, o nome em texto */
function logo(pdf, x, y, h) {
  var L = window.NX_IMG && NX_IMG.logoSommar;
  if (L) { try { var pr = pdf.getImageProperties(L); pdf.addImage(L, 'PNG', x, y, h * pr.width / pr.height, h, 'logoSommar', 'FAST'); return; } catch (e) {} }
  pdf.setFont('NX', 'bold'); pdf.setFontSize(22); pdf.setTextColor.apply(pdf, COR.teal); pdf.text('SOMMAR', x, y + h * 0.8);
}
/* um documento por tomador: t = 0 ou 1 quando o faturamento é dividido entre 2 pessoas */
function gerar(f, o, anexosNomes, t, pdf0) {
  var d = (o && o.dados) || {}, emp = S.cfg.empresa || C.CONFIG_PADRAO.empresa, doc = NX.docFatPadrao(o, f), div = !!(doc.dividido && doc.tomadores[1]);
  t = div ? (+t === 1 ? 1 : 0) : 0;
  var pdf = pdf0 || novoDoc(), pag0 = pdf0 ? pdf.getNumberOfPages() + 1 : 1;
  if (pdf0) pdf.addPage('a4', 'portrait');
  var tom = doc.tomadores[t], nfat = NX.numeroFat(f, o) + (div ? '-' + 'AB'.charAt(t) : ''), partes = div ? NX.partesFat(f) : null;
  var tipos = S.cfg.tipos || C.CONFIG_PADRAO.tipos, tipo = f.tipo || d.tipo || 'final', tdef = tipos[tipo] || tipos.final;
  var fonte = function (b, tm, c) { pdf.setFont('NX', b ? 'bold' : 'normal'); pdf.setFontSize(tm); pdf.setTextColor.apply(pdf, c || COR.tinta); };
  var caixa = function (x, y, w, h, fundo) { pdf.setDrawColor.apply(pdf, COR.linha); pdf.setLineWidth(0.6); if (fundo) { pdf.setFillColor.apply(pdf, fundo); pdf.rect(x, y, w, h, 'FD'); } else pdf.rect(x, y, w, h, 'S'); };
  /* campo de nota: rótulo pequeno em cima, valor embaixo (quebra em até "linhas" linhas); vazio = "-" */
  var campo = function (x, y, w, h, rot, val, op) {
    op = op || {}; caixa(x, y, w, h, op.fundo);
    fonte(false, 5.8, COR.fraco); pdf.text(String(rot).toUpperCase(), x + 4, y + 8);
    fonte(!!op.b, op.t || 8.6, op.cor); var l = pdf.splitTextToSize(String(val == null || String(val).trim() === '' ? (op.branco ? ' ' : '-') : val), w - 8).slice(0, op.linhas || 1);
    pdf.text(l, op.dir ? x + w - 4 : x + 4, y + 8 + (op.t || 8.6) + 2.5, op.dir ? { align: 'right' } : undefined);
  };
  var faixa = function (y, tx) { caixa(M, y, W, 13, COR.faixa); fonte(true, 7, COR.tinta); pdf.text(tx.toUpperCase(), M + 5, y + 9.2); return y + 13; };
  var y = M;

  /* canhoto */
  campo(M, y, W - 120, 22, 'Recebemos de ' + emp.razao + ' os serviços e produtos constantes deste documento indicado ao lado', '', { t: 6, branco: 1 });
  campo(M + W - 120, y, 120, 44, 'Documento de faturamento', nfat, { b: true, t: 8, linhas: 2 });
  campo(M, y + 22, 110, 22, 'Data de recebimento', '', { branco: 1 });
  campo(M + 110, y + 22, W - 230, 22, 'Identificação e assinatura do recebedor', '', { branco: 1 });
  y += 44 + 5;
  pdf.setLineDashPattern([3, 2], 0); pdf.setDrawColor.apply(pdf, COR.linha); pdf.line(M, y, M + W, y); pdf.setLineDashPattern([], 0);
  y += 6;

  /* emitente + identificação do documento */
  var hE = 86, wD = 178;
  caixa(M, y, W - wD, hE);
  logo(pdf, M + 10, y + 8, 28);
  fonte(true, 9.2); pdf.text(emp.razao || '', M + 10, y + 49);
  fonte(false, 7.6, COR.fraco);
  var lE = [[emp.cnpj ? 'CNPJ ' + emp.cnpj : '', emp.telefone].filter(Boolean).join('   •   '), [emp.email, emp.site].filter(Boolean).join('   •   '), emp.endereco || ''].filter(Boolean);
  pdf.text(lE, M + 10, y + 60);
  caixa(M + W - wD, y, wD, hE, COR.tealC);
  fonte(true, 11, COR.teal); pdf.text(['DOCUMENTO DE', 'FATURAMENTO'], M + W - wD / 2, y + 20, { align: 'center' });
  fonte(false, 6.5, COR.fraco); pdf.text('NÚMERO', M + W - wD / 2, y + 47, { align: 'center' });
  fonte(true, 9.5); pdf.text(nfat, M + W - wD / 2, y + 58, { align: 'center' });
  fonte(false, 7.2, COR.fraco); pdf.text('Emitido em ' + NX.dataBR(NX.hoje()) + (div ? ' · pessoa ' + (t + 1) + ' de 2' : ''), M + W - wD / 2, y + 74, { align: 'center' });
  y += hE;
  var cw = [W * 0.37, W * 0.27, W * 0.18, W * 0.18];
  campo(M, y, cw[0], 26, 'Natureza da operação', tipo === 'kit' ? 'Venda de Nanolux a aplicador certificado' : tipo === 'estoque' ? 'Estoque aprovisionado + aplicação' : 'Prestação de serviço: aplicação Nanolux', { t: 8 });
  campo(M + cw[0], y, cw[1], 26, 'Orçamento de referência', (f.numero || '') + ' ' + (o ? NX.versao(o) : ''));
  campo(M + cw[0] + cw[1], y, cw[2], 26, 'Data do faturamento', NX.dataBR(String(f.faturadoEm).slice(0, 10)));
  campo(M + cw[0] + cw[1] + cw[2], y, cw[3], 26, 'Emissão do orçamento', o ? NX.dataBR(o.emissao) : '');
  y += 26 + 8;

  /* tomador */
  y = faixa(y, 'Tomador do serviço / destinatário' + (div ? ' · pessoa ' + (t + 1) + ' de 2' : ''));
  campo(M, y, W * 0.62, 26, 'Nome / razão social', tom.nome || f.cliente, { b: true });
  campo(M + W * 0.62, y, W * 0.38, 26, 'CPF / CNPJ', docFmt(tom.documento)); y += 26;
  campo(M, y, W * 0.30, 26, 'Telefone', tom.telefone);
  campo(M + W * 0.30, y, W * 0.70, 26, 'E-mail', tom.email); y += 26 + 8;

  /* projeto e local da aplicação */
  y = faixa(y, 'Projeto e local da aplicação');
  var endL = pdf.splitTextToSize(String(doc.endereco || '-'), W - 8).length > 1 ? 2 : 1;
  campo(M, y, W, endL > 1 ? 35 : 26, 'Endereço completo da aplicação', doc.endereco, { linhas: 2 }); y += endL > 1 ? 35 : 26;
  campo(M, y, W * 0.40, 26, 'Projeto', doc.projeto);
  campo(M + W * 0.40, y, W * 0.27, 26, 'Contato no local', doc.contato);
  campo(M + W * 0.67, y, W * 0.33, 26, NX.responsavelFat(f) === 'Aprovação Direção SOMMAR' ? 'Responsável' : 'Vendedor(a) responsável', NX.responsavelFat(f)); y += 26 + 8;

  /* discriminação */
  var cols = [{ t: 'Item', w: 26 }, { t: 'Discriminação dos serviços e produtos', w: W - 26 - 50 - 52 - 70 - 78 }, { t: 'Qtd.', w: 50, r: 1 }, { t: 'Un.', w: 52 }, { t: 'Valor unit.', w: 70, r: 1 }, { t: 'Valor total', w: 78, r: 1 }];
  var cabec = function () {
    var x = M; caixa(M, y, W, 14, COR.faixa);
    fonte(true, 6.4, COR.tinta);
    cols.forEach(function (c) { pdf.text(c.t.toUpperCase(), c.r ? x + c.w - 4 : x + 4, y + 9.4, c.r ? { align: 'right' } : undefined); x += c.w; });
    y += 14;
  };
  var novaPagina = function () {
    pdf.addPage('a4', 'portrait'); y = M;
    fonte(true, 9, COR.teal); pdf.text('SOMMAR · DOCUMENTO DE FATURAMENTO ' + nfat, M, y + 10);
    fonte(false, 7.5, COR.fraco); pdf.text((tom.nome || f.cliente || '') + ' · continuação', M + W, y + 10, { align: 'right' }); y += 20;
  };
  var garantir = function (h, comCabec) { if (y + h > BAIXO) { novaPagina(); if (comCabec) cabec(); } };
  y = faixa(y, 'Discriminação dos serviços e produtos' + (tdef.usaArea !== false && f.area ? ' · área total ' + f2(f.area) + ' m²' : ''));
  cabec();
  var itens = (d.itens || []).filter(function (it) { return num(it.qtd) > 0 || num(it.valor) > 0; }), ps = S.cfg.produtos || {};
  var eProd = function (it) { var p = ps[it.preset] || {}; return p.parte === 'produto' || it.parte === 'produto'; };
  var grupos = tipo === 'estoque' && itens.some(eProd) ? [{ t: 'Produto Nanolux · pago antecipadamente (regras de importação)', l: itens.filter(eProd) }, { t: 'Aplicação e taxas', l: itens.filter(function (it) { return !eProd(it); }) }] : [{ t: '', l: itens }];
  var n = 0;
  grupos.forEach(function (g) {
    if (!g.l.length) return;
    if (g.t) { garantir(13, true); caixa(M, y, W, 12, [247, 250, 251]); fonte(true, 6.8, COR.teal); pdf.text(g.t.toUpperCase(), M + 30, y + 8.4); y += 12; }
    g.l.forEach(function (it) {
      n++;
      var q = num(it.qtd), v = num(it.valor), wD2 = cols[1].w - 8;
      fonte(true, 8); var tit = pdf.splitTextToSize((it.nome || 'Item') + (it.area ? ' — ' + it.area : ''), wD2);
      fonte(false, 6.8); var ds = it.desc ? pdf.splitTextToSize(String(it.desc), wD2).slice(0, 4) : [];
      var h = Math.max(16, 6 + tit.length * 9.6 + ds.length * 8.2 + 3);
      garantir(h, true);
      var x = M; pdf.setDrawColor.apply(pdf, COR.linha); pdf.setLineWidth(0.6); pdf.rect(M, y, W, h, 'S');
      cols.forEach(function (c, i) { if (i) pdf.line(x, y, x, y + h); x += c.w; });
      fonte(false, 8); pdf.text(NX.pad(n), M + 4, y + 10.5);
      fonte(true, 8); pdf.text(tit, M + cols[0].w + 4, y + 10.5);
      if (ds.length) { fonte(false, 6.8, COR.fraco); pdf.text(ds, M + cols[0].w + 4, y + 10.5 + tit.length * 9.6); }
      fonte(false, 8); x = M + cols[0].w + cols[1].w;
      pdf.text(f2(q).replace(/,00$/, ''), x + cols[2].w - 4, y + 10.5, { align: 'right' }); x += cols[2].w;
      pdf.text(pdf.splitTextToSize(String(it.unidade || ''), cols[3].w - 6)[0] || '', x + 4, y + 10.5); x += cols[3].w;
      pdf.text(f2(v), x + cols[4].w - 4, y + 10.5, { align: 'right' }); x += cols[4].w;
      fonte(true, 8); pdf.text(f2(Math.round(q * v * 100) / 100), x + cols[5].w - 4, y + 10.5, { align: 'right' });
      y += h;
    });
  });
  y += 8;

  /* totais */
  garantir(44);
  y = faixa(y, 'Cálculo do valor');
  var tw = W / 4;
  campo(M, y, tw, 30, 'Valor dos itens', brl(f.total), { dir: 1 });
  campo(M + tw, y, tw, 30, f.desconto > 0 ? (f.nomeDesconto || 'Desconto') : 'Desconto', f.desconto > 0 ? '− ' + brl(f.desconto) : brl(0), { dir: 1 });
  if (div) {
    campo(M + 2 * tw, y, tw, 30, 'Valor total do projeto', brl(f.valorFinal), { dir: 1 });
    campo(M + 3 * tw, y, tw, 30, 'Valor deste documento · ' + f2(partes[t].pct).replace(/,00$/, '') + '%', brl(partes[t].valor), { dir: 1, b: true, t: 11, cor: COR.teal, fundo: COR.tealC });
  } else {
    campo(M + 2 * tw, y, tw, 30, tdef.usaArea !== false && f.area ? 'Área total' : 'Itens', tdef.usaArea !== false && f.area ? f2(f.area) + ' m²' : String(n), { dir: 1 });
    campo(M + 3 * tw, y, tw, 30, 'Valor total do faturamento', brl(f.valorFinal), { dir: 1, b: true, t: 11, cor: COR.teal, fundo: COR.tealC });
  }
  y += 30 + 8;

  /* pagamentos */
  var pags = (f.pagamentos || []).filter(function (p) { return !div || (+p.tomador === 1 ? 1 : 0) === t; });
  garantir(30 + pags.length * 15);
  y = faixa(y, 'Condições de pagamento');
  var pc = [{ t: 'Parcela', w: 60 }, { t: 'Forma de pagamento', w: W - 60 - 120 - 110 }, { t: 'Vencimento / data', w: 120 }, { t: 'Valor', w: 110, r: 1 }];
  var x0 = M; caixa(M, y, W, 13, [247, 250, 251]); fonte(true, 6.4);
  pc.forEach(function (c) { pdf.text(c.t.toUpperCase(), c.r ? x0 + c.w - 4 : x0 + 4, y + 9, c.r ? { align: 'right' } : undefined); x0 += c.w; }); y += 13;
  pags.forEach(function (p, i) {
    garantir(15);
    caixa(M, y, W, 15); var x = M; fonte(false, 8.2);
    pdf.text('ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] || String(i + 1), x + 4, y + 10.5); x += pc[0].w;
    pdf.text(String(p.forma || ''), x + 4, y + 10.5); x += pc[1].w;
    pdf.text(NX.dataBR(p.data), x + 4, y + 10.5); x += pc[2].w;
    fonte(true, 8.2); pdf.text(brl(p.valor), x + pc[3].w - 4, y + 10.5, { align: 'right' });
    y += 15;
  });
  y += 8;

  /* informações complementares */
  var nf = f.nf, nfTxt = nf && nf.status === 'emitida' ? 'Nota fiscal de serviço nº ' + (nf.numero || '—') + (nf.emitidaEm ? ', emitida em ' + NX.dataBR(String(nf.emitidaEm).slice(0, 10)) : '') + '.' : nf ? 'Nota fiscal solicitada' + (nf.prazo ? ', emissão prevista até ' + NX.dataBR(nf.prazo) : '') + '.' : 'Nota fiscal de serviço a emitir.';
  var info = [];
  info.push('Referente ao orçamento ' + (f.numero || '') + ' ' + (o ? NX.versao(o) : '') + (o && o.emissao ? ', emitido em ' + NX.dataBR(o.emissao) : '') + '. ' + (tdef.nome ? 'Tipo: ' + tdef.nome + '.' : ''));
  (f.ajustes || []).forEach(function (a) {
    var t = []; if (num(a.areaQtd) > 0) t.push('acréscimo de ' + f2(num(a.areaQtd)) + ' m²' + (a.areaRef ? ' (' + a.areaRef + ')' : '') + (num(a.areaValor) > 0 ? ' a ' + brl(num(a.areaValor)) + '/m²' : ''));
    if (num(a.descExtra) > 0) t.push('desconto adicional de ' + brl(num(a.descExtra)));
    if (t.length) info.push('Ajuste no faturamento: ' + t.join('; ') + '.');
  });
  if (div) info.push('Projeto faturado para 2 pessoas: ' + doc.tomadores.map(function (x, i) { return x.nome + ' (' + brl(partes[i].valor) + ', ' + f2(partes[i].pct).replace(/,00$/, '') + '%)'; }).join(' e ') + '. Este documento corresponde à parte de ' + tom.nome + '; os itens acima são do projeto completo.');
  if (f.obs) info.push('Observações: ' + f.obs);
  if (tipo !== 'kit') info.push('Condições gerais do serviço e da garantia: www.sommar.eco.br/contratonanolux.');
  if (anexosNomes && anexosNomes.length) info.push('Anexos deste documento: ' + anexosNomes.join('; ') + '.');
  info.push(nfTxt);
  fonte(false, 7.8); var linhas = []; info.forEach(function (t) { linhas = linhas.concat(pdf.splitTextToSize(t, W - 10)); });
  var hI = 16 + linhas.length * 9.4;
  garantir(hI + 16);
  y = faixa(y, 'Informações complementares');
  caixa(M, y, W, hI); fonte(false, 7.8); pdf.text(linhas, M + 5, y + 12); y += hI;

  /* rodapé em todas as páginas */
  var fim = pdf.getNumberOfPages(), tot = fim - pag0 + 1;
  for (var pg = 1; pg <= tot; pg++) {
    pdf.setPage(pag0 + pg - 1);
    pdf.setDrawColor.apply(pdf, COR.linha); pdf.setLineWidth(0.5); pdf.line(M, A4[1] - 30, M + W, A4[1] - 30);
    fonte(false, 6.6, COR.fraco);
    pdf.text('Documento de controle de faturamento emitido pelo Sistema SOMMAR. Sem valor fiscal: não substitui a nota fiscal de serviço (NFS-e).', M, A4[1] - 20);
    pdf.text(nfat + '   ·   página ' + pg + ' de ' + tot, M + W, A4[1] - 20, { align: 'right' });
  }
  pdf.setProperties({ title: nfat + ' - Faturamento - ' + (f.cliente || ''), subject: 'Documento de faturamento Nanolux', author: emp.razao || 'SOMMAR', creator: 'Sistema Nanolux SOMMAR' });
  return pdf;
}

/* anexos: páginas em A4 (retrato ou paisagem, conforme a página original), reduzidas e centralizadas sem cortar */
async function anexarA4(L, out, src) {
  var n = src.getPageCount();
  for (var i = 0; i < n; i++) {
    var pg = src.getPage(i), cb = pg.getCropBox(), rot = (((pg.getRotation().angle || 0) % 360) + 360) % 360;
    var rw = rot % 180 ? cb.height : cb.width, rh = rot % 180 ? cb.width : cb.height, deitada = rw > rh;
    var PW = deitada ? A4[1] : A4[0], PH = deitada ? A4[0] : A4[1];
    if (!rot && Math.abs(rw - PW) < 2 && Math.abs(rh - PH) < 2) { out.addPage((await out.copyPages(src, [i]))[0]); continue; }
    var e;
    try { e = await out.embedPage(pg, { left: cb.x, bottom: cb.y, right: cb.x + cb.width, top: cb.y + cb.height }); }
    catch (err) { out.addPage((await out.copyPages(src, [i]))[0]); continue; }
    var sc = Math.min(PW / rw, PH / rh), dw = rw * sc, dh = rh * sc, bx = (PW - dw) / 2, by = (PH - dh) / 2;
    var np = out.addPage([PW, PH]), o = { xScale: sc, yScale: sc };
    if (rot === 90) { o.x = bx; o.y = by + dh; o.rotate = L.degrees(-90); }
    else if (rot === 180) { o.x = bx + dw; o.y = by + dh; o.rotate = L.degrees(180); }
    else if (rot === 270) { o.x = bx + dw; o.y = by; o.rotate = L.degrees(90); }
    else { o.x = bx; o.y = by; }
    np.drawPage(e, o);
  }
}
var cache = {};
function bytesMat(id) { if (cache[id]) return Promise.resolve(cache[id]); return NX.api('baixarMaterial', { id: id }).then(function (r) { cache[id] = NX.b64bytes(r.base64); return cache[id]; }); }
function lerArq(f) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = function () { erro(new Error('Não foi possível ler ' + f.name)); }; r.readAsArrayBuffer(f); }); }

/* gera e baixa: anexos = ids da biblioteca; locais = arquivos PDF do computador */
NX.pdfFaturamento = async function (fid, anexos, locais, quem) {
  var f = S.fats.filter(function (x) { return x.id === fid; })[0]; if (!f) return NX.toast('Faturamento não encontrado.', true);
  if (!window.jspdf || !window.NX_FONT) return NX.toast('A biblioteca de PDF não carregou. Recarregue a página.', true);
  var o = S.orcs.filter(function (x) { return x.id === f.orcamentoId; })[0];
  anexos = anexos || []; locais = locais || [];
  var ms = anexos.map(function (id) { return (S.materiais || []).filter(function (m) { return m.id === id; })[0]; }).filter(Boolean);
  var nomes = ms.map(function (m) { return m.nome; }).concat(locais.map(function (a) { return a.name.replace(/\.pdf$/i, ''); }));
  var ov = $('#overlay'); ov.classList.add('on'); $('#ovtxt').textContent = 'Gerando o PDF de faturamento…';
  try {
    /* dividido entre 2 pessoas: quem = 0 ou 1 (um documento) ou 'ambos' (os dois no mesmo arquivo) */
    var doc = NX.docFatPadrao(o, f), div = !!(doc.dividido && doc.tomadores[1]), qs = !div ? [0] : quem === 0 || quem === 1 ? [quem] : [0, 1];
    var pdf = null; qs.forEach(function (t) { pdf = gerar(f, o, nomes, t, pdf); });
    var quemNome = div && qs.length === 1 ? doc.tomadores[qs[0]].nome : (doc.tomadores[0].nome || f.cliente);
    var nome = 'NANOLUX_FATURAMENTO_' + NX.numeroFat(f, o).replace(/^FAT-/, '') + (div && qs.length === 1 ? '-' + 'AB'.charAt(qs[0]) : '') + '_' + NX.norm(quemNome || 'cliente').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase().slice(0, 40) + '.pdf';
    if (!ms.length && !locais.length) {
      if (window.NX_NO_SAVE) window.NX_LAST_FAT = { bytes: new Uint8Array(pdf.output('arraybuffer')), paginas: pdf.getNumberOfPages() }; else pdf.save(nome);
      return;
    }
    await NX.carregarScript('lib/pdf-lib.min.js?v=1.17.1');
    var L = window.PDFLib, out = await L.PDFDocument.load(pdf.output('arraybuffer'));
    for (var i = 0; i < ms.length; i++) {
      $('#ovtxt').textContent = 'Anexando “' + ms[i].nome + '” (' + (i + 1) + ' de ' + (ms.length + locais.length) + ')…';
      await anexarA4(L, out, await L.PDFDocument.load(await bytesMat(ms[i].id), { ignoreEncryption: true }));
    }
    for (var j = 0; j < locais.length; j++) {
      $('#ovtxt').textContent = 'Anexando “' + locais[j].name + '”…';
      var u8 = await lerArq(locais[j]);
      if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== '%PDF') throw new Error(locais[j].name + ' não é um PDF.');
      await anexarA4(L, out, await L.PDFDocument.load(u8, { ignoreEncryption: true }));
    }
    out.setTitle(NX.numeroFat(f, o) + ' - Faturamento - ' + (f.cliente || '')); out.setCreator('Sistema Nanolux SOMMAR');
    var bytes = await out.save();
    if (window.NX_NO_SAVE) window.NX_LAST_FAT = { bytes: bytes, paginas: out.getPageCount() }; else NX.baixarArquivo(bytes, nome, 'application/pdf');
  } catch (err) {
    console.error(err); NX.toast('Não foi possível gerar o PDF: ' + (err && err.message ? err.message : err), true);
  } finally { ov.classList.remove('on'); }
};
})();
