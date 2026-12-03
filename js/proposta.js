/* Sistema Nanolux · SOMMAR — Proposta comercial: formulário, calculadora, pré-visualização e PDF */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, num = NX.num, f2 = NX.f2, brl = NX.brl, pad = NX.pad;
var I = window.NX_IMG || {};
var CONTRATO = 'https://www.sommar.eco.br/contratonanolux';
function whats() { return NX.digitos(S.cfg.whatsapp) || '558130403895'; }
function T() { var t = (S.cfg && S.cfg.textos) || {}, d = C.CONFIG_PADRAO.textos, o = {}, k; for (k in d) o[k] = t[k] != null ? t[k] : d[k]; return o; }

/* produtos com os preços do perfil de quem vende (ex.: vendedor começa o m² em 440, representante em outro valor) */
function PRESETS() { return S.cfg.produtos ? C.produtosDoPerfil(S.cfg, NX.perfil(vendAtual())) : C.CONFIG_PADRAO.produtos; }
function TIPO(t) { var ts = S.cfg.tipos || C.CONFIG_PADRAO.tipos; return ts[t || (state && state.tipo) || 'final'] || ts.final; }
/* textos padrão do tipo de orçamento (os do tipo valem por cima dos gerais) */
function TT(tipo) { var o = T(), x = TIPO(tipo).textos || {}, k; for (k in x) if (x[k] != null && String(x[k]).trim()) o[k] = x[k]; return o; }
function produtosDoTipo(tipo) { var ps = PRESETS(); return Object.keys(ps).filter(function (k) { return C.tiposDoProduto(ps[k], k).indexOf(tipo) >= 0; }); }
function itensPadrao(tipo) {
  if (tipo === 'final' || !tipo) return [item('protocolo', { area: '' }), item('nanolux', { area: '', qtd: '10' })];
  if (tipo === 'estoque' && PRESETS()['aplicacao-estoque']) return [item('aplicacao-estoque', { area: '', qtd: '10' })].concat(PRESETS()['nanolux-estoque'] ? [item('nanolux-estoque', { qtd: '1' })] : []);
  var ks = produtosDoTipo(tipo).filter(function (k) { return k !== 'outro'; });
  return [item(ks[0] || 'outro', { qtd: '1' })];
}
/* quem vendeu o orçamento aberto: as tabelas de m² e as regras de comissão são as dessa pessoa */
function vendAtual() {
  var id = meta && meta.id ? (reg(meta.id) || {}).vendedorId : meta && meta.atualizaDe ? (reg(meta.atualizaDe) || {}).vendedorId : null;
  return (id && NX.usuarioPorId(id)) || S.user;
}
function tipoInicial() { var l = NX.tiposPermitidos(); return l.indexOf('final') >= 0 ? 'final' : (l[0] || 'final'); }
function rnd() { var a = new Uint8Array(3); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('').toUpperCase(); }
function novoNumero(iso) { return 'ORC-' + String(iso || NX.hoje()).replace(/-/g, '') + '-' + rnd(); }
function uid() { return Math.random().toString(36).slice(2, 9); }
function item(preset, extra) {
  var p = PRESETS()[preset] || PRESETS().outro || { nome: '', desc: '', unidade: 'un', valor: 0, contaArea: false };
  var it = { id: uid(), preset: preset, nome: p.nome, area: '', desc: p.desc, qtd: '1', unidade: p.unidade, valor: f2(num(p.valor)), contaArea: !!p.contaArea };
  for (var k in (extra || {})) it[k] = extra[k];
  return it;
}
function padrao(tipo) {
  var e = NX.hoje(); tipo = tipo || tipoInicial();
  var tx = TT(tipo);
  return {
    tipo: tipo, categoria: ((S.cfg.categorias || [])[0] || {}).id || '',
    cliente: '', telefone: '', projeto: '', local: '', asanaUrl: '', numero: novoNumero(e), emissao: e, validadeDias: String(S.cfg.validadePadrao || 10),
    representante: (S.user && S.user.nome) || 'Equipe SOMMAR', versao: 'V01', anteriores: 'Primeira proposta',
    prazo: tx.prazo, pagResumo: tx.pagResumo, pagDetalhe: tx.pagDetalhe,
    turnos: TIPO(tipo).usaArea !== false ? (tx.turnos || []).slice() : [], execucao: tx.execucao, obs: tx.obs, intro: tx.intro,
    descNome: '', descTipo: 'valor', descValor: '',
    simulacao: [{ forma: C.formaDoTexto(tx.pagResumo) || 'PIX', pct: '100' }], capaId: '', materiaisSel: [],
    itens: itensPadrao(tipo)
  };
}
function completar(d) { d = JSON.parse(JSON.stringify(d || {})); if (!d.tipo) d.tipo = 'final'; var p = padrao(d.tipo), k; for (k in p) if (d[k] === undefined) d[k] = p[k]; (d.itens || []).forEach(function (it) { if (!it.id) it.id = uid(); }); return d; }

/* estado da tela: dados do orçamento + metadados do registro salvo */
var state, meta;
function chaveLocal() { return 'nx-proposta-' + (S.user ? S.user.id : 'x') + (S.demo ? '-demo' : ''); }
function salvarLocal() { try { localStorage.setItem(chaveLocal(), JSON.stringify({ state: state, meta: meta })); } catch (e) {} }
function carregarLocal() {
  try { var r = JSON.parse(localStorage.getItem(chaveLocal()) || 'null'); if (r && r.state) { state = completar(r.state); meta = r.meta || {}; return; } } catch (e) {}
  state = padrao(); meta = {};
}
var P = NX.proposta = {};
/* dados da calculadora da extensão: um item por cômodo com o produto, o m² e o valor escolhidos */
function aplicarCalc(calc) {
  if (!calc || !calc.comodos || !calc.comodos.length) return;
  var pr = PRESETS()[calc.produto] ? calc.produto : 'nanolux';
  var semArea = state.itens.filter(function (it) { return !it.contaArea; });
  state.itens = semArea.concat(calc.comodos.filter(function (x) { return num(x.m2) > 0; }).map(function (x) {
    var ex = { area: String(x.nome || '').slice(0, 80), qtd: f2(num(x.m2)) };
    if (num(calc.valorM2) > 0) ex.valor = f2(num(calc.valorM2));
    return item(pr, ex);
  }));
  if (calc.categoria && (S.cfg.categorias || []).some(function (k) { return k.id === calc.categoria; })) state.categoria = calc.categoria;
  if (num(calc.desconto) > 0) { state.descTipo = calc.descTipo === 'pct' ? 'pct' : 'valor'; state.descValor = f2(num(calc.desconto)); } else if (calc.desconto != null) state.descValor = '';
  if (calc.forma) state.simulacao = [{ forma: calc.forma, pct: '100' }];
}
/* vindo da extensão: nova versão de um orçamento com os cômodos e valores mexidos na calculadora */
P.novaVersaoComCalc = function (id, calc) {
  P.atualizar(id, true);
  if (!state || !meta || meta.id) return;
  aplicarCalc(calc); salvarLocal();
  if (NX.rotaAtual() === 'proposta') NX.paginas.proposta($('#view'));
};
P.baixarPdf = function () { return baixarPDF(false); };

P.novo = function () {
  if (state && meta && meta.sujo && !confirm('Há alterações não salvas neste orçamento. Começar um novo mesmo assim?')) return;
  state = padrao(); meta = {}; salvarLocal(); NX.ir('proposta');
};
function reg(id) { return S.orcs.filter(function (x) { return x.id === id; })[0]; }
P.novoParaCliente = function (cid, calc) {
  var c = (S.clientes || []).filter(function (x) { return x.id === cid; })[0]; if (!c) return;
  if (state && meta && meta.sujo && !confirm('Há alterações não salvas no orçamento aberto. Começar um novo mesmo assim?')) return;
  state = padrao(); state.cliente = c.nome; state.telefone = c.telefone || ''; state.clienteId = c.id;
  state.local = [c.cidade, c.uf].filter(Boolean).join('/');
  /* veio da calculadora da extensão: um item por cômodo com o produto, o m² e o valor escolhidos */
  aplicarCalc(calc);
  meta = { novoProjeto: true, sujo: true }; salvarLocal(); NX.ir('proposta');
};
P.temAlteracoes = function () { return !!(state && meta && meta.sujo && !meta.ro); };
P.salvarJa = function () { return salvar(false); };
P.abrir = function (id) {
  var o = reg(id); if (!o) return NX.toast('Orçamento não encontrado', true);
  if (state && meta && meta.sujo && meta.id !== id && !confirm('Há alterações não salvas no orçamento aberto. Abrir outro mesmo assim?')) return;
  state = completar(o.dados);
  meta = { id: o.id, status: o.status, versaoN: o.versao || 1, grupo: o.grupo, vendedor: o.vendedor, ro: o.status === 'faturado', salvoEm: o.atualizadoEm };
  salvarLocal(); NX.ir('proposta');
};
/* Nova versão: copia o orçamento aberto (com o que já foi editado na tela) ou o escolhido no histórico.
   As versões anteriores continuam valendo; nada é gravado por cima delas. */
P.atualizar = function (id, semConfirmar, daTela) {
  var o = reg(id); if (!o) return NX.toast('Orçamento não encontrado', true);
  var g = NX.grupos().filter(function (x) { return x.id === o.grupo; })[0];
  if (g.faturado) return NX.toast('Este orçamento já foi faturado. Use "Duplicar" para criar outro a partir dele.', true);
  var usarTela = daTela && state && meta && meta.id === id;
  if (!usarTela && !semConfirmar && state && meta && meta.sujo && !confirm('Há alterações não salvas no orçamento aberto. Continuar mesmo assim?')) return;
  var criado = String(g.versoes.map(function (x) { return x.criadoEm; }).sort()[0] || o.criadoEm || '').slice(0, 10), idade = NX.dias(criado, NX.hoje());
  if (idade != null && idade > 60) {
    var antigo = o.numero + ' ' + NX.versao(o);
    state = completar(usarTela ? state : o.dados);
    var e0 = NX.hoje(); state.numero = novoNumero(e0); state.emissao = e0; state.versao = 'V01'; state.anteriores = 'Atualização do ' + antigo;
    meta = { id: null, novoProjeto: true, status: null, ro: false, sujo: true, copiaDe: antigo, fluxoNovo: true };
    avisoFluxo = { cliente: o.cliente || '', antigo: antigo, idade: idade, numero: state.numero };
    salvarLocal(); if (NX.rotaAtual() === 'proposta') NX.paginas.proposta($('#view')); else NX.ir('proposta');
    return;
  }
  var n = NX.proximaVersao(g.id);
  state = completar(usarTela ? state : o.dados);
  state.emissao = NX.hoje(); state.versao = 'V' + pad(n);
  state.anteriores = g.versoes.slice().reverse().map(function (x) { return NX.versao(x); }).join(', ');
  meta = { id: null, atualizaDe: o.id, status: null, versaoN: n, grupo: g.id, vendedor: o.vendedor, ro: false, sujo: true };
  salvarLocal(); NX.ir('proposta');
  NX.toast('Nova versão V' + pad(n) + ' criada a partir da ' + NX.versao(o) + '. Ajuste e salve — a ' + NX.versao(o) + ' continua no histórico.');
};
var avisoFluxo = null;
function mostrarAvisoFluxo() {
  var a = avisoFluxo; if (!a) return; avisoFluxo = null;
  NX.modal('<div class="modal-h"><div><h2>Novo código gerado</h2><p>' + esc(a.cliente) + ' · ' + esc(a.antigo) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><p style="margin:0;font-size:14px;line-height:1.55">Este orçamento foi criado há <b>' + a.idade + ' dias</b>. Foi gerado um novo código, <b>' + esc(a.numero) + '</b>, porque, embora seja uma atualização, um orçamento com mais de 60 dias passa a ser considerado um <b>novo fluxo</b>. O ' + esc(a.antigo) + ' continua no histórico.</p></div>' +
    '<div class="modal-f"><button class="btn primary" data-fechar>Entendi</button></div>', function (m) { m.style.maxWidth = '560px'; });
}
/* Duplicar: cópia com número novo, como um orçamento novo (o original não muda) */
P.duplicar = function (id) {
  var o = id ? reg(id) : null, daTela = !id || (meta && meta.id === id);
  if (!daTela && !o) return NX.toast('Orçamento não encontrado', true);
  if (!daTela && state && meta && meta.sujo && !confirm('Há alterações não salvas no orçamento aberto. Duplicar outro mesmo assim?')) return;
  var base = daTela ? state : o.dados, orig = daTela ? (state.numero + ' ' + (state.versao || '')) : (o.numero + ' ' + NX.versao(o));
  state = completar(base);
  var e = NX.hoje();
  state.numero = novoNumero(e); state.emissao = e; state.versao = 'V01'; state.anteriores = 'Primeira proposta';
  meta = { id: null, novoProjeto: true, status: null, ro: false, sujo: true, copiaDe: orig.trim() };
  salvarLocal(); NX.ir('proposta');
  NX.toast('Cópia criada com o nº ' + state.numero + '. Ajuste e salve — o original não muda.');
};
P.estado = function () { return state; };
P.limpar = function () { state = null; meta = null; preview = null; };
P.meta = function () { return meta; };

/* ---------- cálculos locais da pré-visualização ---------- */
function rotPrazo() { return String(TIPO().rotuloPrazo || 'Prazo').toUpperCase(); }
function rotArea(c) { return TIPO().usaArea !== false ? { l: 'ÁREA TOTAL', v: f2(c.area) + ' m²', k: 'ÁREA' } : { l: 'ITENS', v: c.qtdItens + (c.qtdItens === 1 ? ' item' : ' itens'), k: 'ITENS' }; }
function calc() {
  var linhas = state.itens.map(function (it) { var q = num(it.qtd), v = num(it.valor); return { it: it, q: q, v: v, sub: Math.round(q * v * 100) / 100 }; });
  var t = C.totais(state, C.cfgDoPerfil(S.cfg, NX.perfil(vendAtual())));
  var em = NX.parseISO(state.emissao) || new Date(), vd = Math.max(0, Math.round(num(state.validadeDias)));
  var val = new Date(em.getFullYear(), em.getMonth(), em.getDate() + vd);
  var qtdItens = linhas.reduce(function (s, l) { return s + (l.q > 0 ? l.q : 0); }, 0);
  /* estoque aprovisionado: o PDF separa a compra do produto (antecipada) da aplicação e das taxas */
  var estoque = eEstoque(), produto = t.produto || 0, servico = Math.round((t.total - produto - t.desc) * 100) / 100;
  if (estoque) {
    var ehProd = function (l) { var p = PRESETS()[l.it.preset] || {}; return p.parte === 'produto' || l.it.parte === 'produto'; };
    var lp = linhas.filter(ehProd), ls = linhas.filter(function (l) { return !ehProd(l); });
    linhas = [{ grupo: 'produto', titulo: '1 · Produto Nanolux · compra antecipada (estoque aprovisionado)', sub: produto }].concat(lp)
      .concat([{ grupo: 'servico', titulo: '2 · Serviço de aplicação e taxas', sub: Math.round((t.total - produto) * 100) / 100 }]).concat(ls);
  }
  return { linhas: linhas, estoque: estoque, produto: produto, servico: servico, total: t.total, area: t.area, desc: t.desc, nomeDesc: t.nomeDesc, final: t.final, emissao: NX.dataBR(em), validade: NX.dataBR(val), vd: vd, turnos: (state.turnos || []).join(', '), qtdItens: Math.round(qtdItens * 100) / 100 };
}
function eEstoque() { return state.tipo === 'estoque' && state.itens.some(function (it) { return it.contaArea; }); }
function fq(l) { return f2(l.q) + (l.it.unidade ? ' ' + l.it.unidade : ''); }

/* ---------- páginas ---------- */
var I = window.NX_IMG || {};
function header(){
  return '<div class="a topbar"></div>' +
    '<div class="a b" style="left:68px;top:42.2px;font-size:31.3px;color:#17a8c2">SOMMAR</div>' +
    '<div class="a b" style="left:260px;top:34.1px;font-size:15.2px;color:#111719">SOMMAR Soluções Sustentáveis LTDA.</div>' +
    '<div class="a" style="left:260px;top:66.3px;font-size:12.1px;color:#64757d;white-space:pre">28.222.310/0001-70   •   (81) 3040-3895   •   contato@sommar.eco.br   •   www.sommar.eco.br</div>' +
    '<div class="a b" style="left:985px;top:21.4px;font-size:11px;color:#52646d">REFERÊNCIAS TÉCNICAS</div>' +
    '<img class="a" src="' + I.nfrc + '" style="left:978.1px;top:37.5px;width:50px;height:50px">' +
    '<img class="a" src="' + I.gbc + '" style="left:1045.8px;top:37.5px;width:52.1px;height:52.1px">' +
    '<img class="a" src="' + I.ashrae + '" style="left:1117.3px;top:37.5px;width:82px;height:45.8px">' +
    '<img class="a" src="' + I.berkeley + '" style="left:1218.8px;top:37.7px;width:81.3px;height:45.4px">' +
    '<div class="a" style="left:1287.5px;top:25px;width:158.3px;height:37.5px;border-radius:6.3px;background:#f2f7f8"></div>' +
    '<div class="a b c" style="left:1287.5px;width:158.3px;top:36.2px;font-size:13.3px;color:#078ead">VERSÃO ' + esc(state.versao) + '</div>' +
    '<div class="a c" style="left:1257.5px;width:218.3px;top:79.4px;font-size:9.8px;color:#64757d">Anteriores: ' + esc(state.anteriores) + '</div>' +
    '<div class="a" style="left:54.2px;top:104.2px;width:1391.7px;height:2.1px;background:#d9e4e7"></div>';
}
function pnum(i, n){ return '<div class="a pnum">' + pad(i) + ' / ' + pad(n) + '   |   ' + esc(state.numero) + '</div>'; }
function rowsHTML(ls){
  return ls.map(function(l){
    if (l.grupo) return '<div class="tr row grp ' + l.grupo + '"><div class="td gt">' + esc(l.titulo) + '</div><div class="td c6">' + brl(l.sub) + '</div></div>';
    return '<div class="tr row"><div class="td c1">' + esc(l.it.nome) + '</div><div class="td c2">' + esc(l.it.area) + '</div><div class="td c3">' + esc(l.it.desc) +
      '</div><div class="td c4">' + esc(fq(l)) + '</div><div class="td c5">' + brl(l.v) + '</div><div class="td c6">' + brl(l.sub) + '</div></div>';
  }).join('');
}
function tableHTML(ls){
  return '<div class="tbl"><div class="tr th"><div class="td c1">Produto / serviço</div><div class="td c2">Área / referência</div><div class="td c3">Descrição</div><div class="td c4">Quantidade</div><div class="td c5">Valor unitário</div><div class="td c6">Subtotal</div></div><div class="tbody">' + rowsHTML(ls) + '</div></div>';
}
function invBox(c){
  if (c.desc > 0) {
    return '<div class="a inv">' +
      '<div class="il">INVESTIMENTO TOTAL</div>' +
      '<div class="ir"><span>Valor total</span><span class="strike">' + brl(c.total) + '<i></i></span></div>' +
      '<div class="ir d"><span>' + esc(c.nomeDesc) + '</span><span>− ' + brl(c.desc) + '</span></div>' +
      '<div class="sep"></div>' +
      '<div class="ir t"><span>Valor atualizado:</span><span class="v">' + brl(c.final) + '</span></div></div>';
  }
  return '<div class="a inv"><div class="il">INVESTIMENTO TOTAL</div><div class="iv">' + brl(c.total) + '</div></div>';
}
function infoCol(x, w, lab, val){
  return '<div class="a lbl" style="left:' + x + 'px;top:209.4px">' + lab + '</div>' +
    '<div class="a b wrap" style="left:' + x + 'px;top:229.2px;width:' + w + 'px;font-size:12.9px;line-height:15px;color:#22313a">' + esc(val) + '</div>';
}
function page1(c, ls, i, n){
  var obs = [];
  if (c.turnos) obs.push('Turnos autorizados para execução: ' + c.turnos + '.');
  if ((state.execucao || '').trim()) obs.push('Modalidade de execução prevista: ' + state.execucao.trim().replace(/\.$/, '') + '.');
  if ((state.obs || '').trim()) obs.push(state.obs.trim());
  var pag = [state.pagResumo, state.pagDetalhe].filter(function(s){ return (s || '').trim(); }).join(': ');
  if (c.estoque) pag = 'produto Nanolux ' + brl(c.produto) + ' + aplicação e taxas ' + brl(c.servico) + '. ' + ((state.pagDetalhe || '').trim() || state.pagResumo || '');
  return '<div class="pg" data-kind="p1">' + header() + (c.estoque ? tagEstoque(585, 146) : '') +
    '<div class="a b" style="left:68px;top:118.2px;font-size:12.9px;color:#079dbb">PROPOSTA PERSONALIZADA' + (state.tipo && state.tipo !== 'final' ? ' · ' + esc(TIPO().nome).toUpperCase() : '') + '</div>' +
    '<div class="a b" style="left:68px;top:140.2px;font-size:47.9px;color:#111719">Proposta comercial</div>' +
    infoCol(89, 205, 'CLIENTE', NX.clienteRotulo(state)) + '<div class="a vline" style="left:302.1px;top:208.3px;height:39.6px"></div>' +
    infoCol(337, 320, 'PROJETO', state.projeto) + '<div class="a vline" style="left:670.8px;top:208.3px;height:39.6px"></div>' +
    infoCol(706, 170, 'LOCAL', state.local) + '<div class="a vline" style="left:887.5px;top:208.3px;height:39.6px"></div>' +
    infoCol(922, 245, 'REPRESENTANTE', state.representante) + '<div class="a vline" style="left:1177.1px;top:208.3px;height:39.6px"></div>' +
    infoCol(1212, 225, 'ORÇAMENTO', state.numero) +
    '<div class="flow">' + ((state.intro || '').trim() ? '<div class="intro">' + esc(state.intro.trim()) + '</div>' : '') + tableHTML(ls) + '</div>' +
    '<div class="a slbl" style="left:85px">' + rotArea(c).l + '</div><div class="a sval" style="left:85px">' + rotArea(c).v + '</div>' +
    '<div class="a vline" style="left:283.3px;top:593.8px;height:52.1px"></div>' +
    '<div class="a slbl wrap" style="left:310px;width:190px' + (rotPrazo().length > 26 ? ';top:583.5px;line-height:11px' : '') + '">' + esc(rotPrazo()) + '</div>' +
    '<div class="a sval wrap" style="left:310px;width:196px' + (String(state.prazo || '').length > 15 ? ';font-size:12px;line-height:14px' : '') + '">' + esc(state.prazo) + '</div>' +
    '<div class="a vline" style="left:508.3px;top:593.8px;height:52.1px"></div>' +
    '<div class="a slbl" style="left:535px">EMISSÃO</div><div class="a sval" style="left:535px">' + c.emissao + '</div>' +
    '<div class="a vline" style="left:733.3px;top:593.8px;height:52.1px"></div>' +
    '<div class="a slbl" style="left:760px">VALIDADE · ' + c.vd + (c.vd === 1 ? ' DIA' : ' DIAS') + '</div><div class="a sval" style="left:760px">' + c.validade + '</div>' +
    (pag ? '<div class="a note" style="left:85px">Condição de pagamento: ' + esc(pag) + '</div>' : '') +
    (obs.length ? '<div class="a note" style="left:531px">Observações do projeto: ' + esc(obs.join(' • ')) + '</div>' : '') +
    invBox(c) + pnum(i, n) + '</div>';
}
function tagEstoque(x, y) { return '<div class="a tag-est" style="left:' + x + 'px;top:' + y + 'px">ESTOQUE APROVISIONADO</div>'; }
function pageCont(ls, i, n){
  return '<div class="pg" data-kind="cont">' + header() + (eEstoque() ? tagEstoque(585, 146) : '') +
    '<div class="a b" style="left:68px;top:118.2px;font-size:12.9px;color:#079dbb">PROPOSTA PERSONALIZADA · CONTINUAÇÃO</div>' +
    '<div class="a b" style="left:68px;top:140.2px;font-size:47.9px;color:#111719">Itens da proposta</div>' +
    '<div class="flow" style="top:215px">' + tableHTML(ls) + '</div>' + pnum(i, n) + '</div>';
}
function kcard(x, color, lab, val, big){
  return '<div class="a kc" style="left:' + x + 'px"><div class="bar" style="background:' + color + '"></div><div class="kl">' + lab + '</div><div class="kv ' + (big ? 'big' : 'sm') + '">' + esc(val) + '</div></div>';
}
function page2(c, i, n){
  var wa = 'https://wa.me/' + whats() + '?text=' + encodeURIComponent('Meu orçamento é o nº ' + state.numero + ', quero negociar.');
  var infos = ['Validade desta proposta: ' + c.vd + ' dias a partir da data de emissão.'].concat((T().infos || []).filter(function (x) { return String(x).trim(); }));
  if (c.turnos) infos.push('Turnos autorizados para execução: ' + c.turnos + '.');
  if ((state.execucao || '').trim()) infos.push('Modalidade de execução prevista: ' + state.execucao.trim().replace(/\.$/, '') + '.');
  if (c.estoque) infos.splice(1, 0, 'Estoque aprovisionado: o produto Nanolux (' + brl(c.produto) + ') é pago antecipadamente, pelas regras de importação; aplicação e taxas seguem a condição combinada.');
  if (state.tipo === 'kit') infos.splice(1, 0, 'Venda exclusiva para aplicador certificado SOMMAR. Na primeira compra de Nanolux, o kit inicial de aplicação é obrigatório.');
  infos = infos.slice(0, 7);
  var passo = infos.length > 5 ? Math.max(30, 227 / (infos.length - 1)) : 45.4;
  var li = infos.map(function(t, k){
    var y = 522.9 + k * passo;
    return '<div class="a dot" style="left:118.8px;top:' + y + 'px"><img src="' + I.check + '"></div><div class="a itx" style="top:' + (y + 1.8).toFixed(1) + 'px">' + esc(t) + '</div>';
  }).join('');
  return '<div class="pg" data-kind="p2">' + header() + (c.estoque ? tagEstoque(700, 132) : '') +
    '<div class="a b" style="left:68px;top:124.3px;font-size:45.8px;color:#111719">Resumo e próximos passos</div>' +
    '<div class="a dpan"></div><div class="a dbar"></div>' +
    '<div class="a b" style="left:102px;top:202.4px;font-size:10px;color:#147d70">PAINEL DE DECISÃO</div>' +
    '<div class="a" style="left:102px;top:234.4px;font-size:11px;color:#53636b">Dados consolidados para validação comercial e continuidade do projeto.</div>' +
    '<div class="a dlbl" style="left:587px">' + rotArea(c).l + '</div><div class="a dval" style="left:587px">' + rotArea(c).v + '</div>' +
    '<div class="a vline" style="left:770.8px;top:197.9px;height:52.1px;background:#d9e5e8"></div>' +
    '<div class="a dlbl" style="left:802px">' + (c.desc > 0 ? 'INVESTIMENTO (COM DESCONTO)' : 'INVESTIMENTO') + '</div><div class="a dval" style="left:802px">' + brl(c.final) + '</div>' +
    '<div class="a vline" style="left:985.4px;top:197.9px;height:52.1px;background:#d9e5e8"></div>' +
    '<div class="a dlbl" style="left:1016px">' + esc(TIPO().rotuloPrazoCurto || 'Prazo').toUpperCase() + '</div><div class="a dval wrap" style="left:1016px;width:175px;line-height:15px">' + esc(state.prazo) + '</div>' +
    '<div class="a vline" style="left:1200px;top:197.9px;height:52.1px;background:#d9e5e8"></div>' +
    '<div class="a dlbl" style="left:1231px">PAGAMENTO</div><div class="a dval wrap" style="left:1231px;top:225px;width:200px;font-size:10.4px;line-height:12px">' + esc(state.pagResumo) + '</div>' +
    '<div class="a tpan"></div>' +
    '<div class="a b" style="left:102px;top:313.9px;font-size:18.8px;color:#1f2e35">Painel técnico do projeto</div>' +
    '<div class="a" style="left:739.6px;top:304.2px;width:191.7px;height:33.3px;border-radius:5.6px;background:#e2f5f2;display:flex;align-items:center;justify-content:center;font-size:9.4px;font-weight:700;color:#147d70">PRONTO PARA REVISÃO</div>' +
    kcard(87.5, '#079dbb', rotArea(c).k, rotArea(c).v, true) + kcard(303.1, '#55be4b', esc(TIPO().rotuloPrazoCurto || 'Prazo').toUpperCase(), state.prazo, String(state.prazo || '').length < 22) +
    kcard(518.8, '#079dbb', 'PAGAMENTO', state.pagResumo, false) + (c.estoque ? kcard(734.4, '#e8890c', 'PRODUTO ANTECIPADO', brl(c.produto), false) : kcard(734.4, '#55be4b', 'EXECUÇÃO', state.execucao, false)) +
    '<div class="a icard"></div>' +
    '<div class="a b" style="left:131px;top:486px;font-size:16.3px;color:#26343b">Informações gerais deste orçamento</div>' + li +
    '<div class="a ccard"><img class="bg" src="' + I.cardbg + '"><div class="white"></div>' +
      '<div class="a b c" style="left:0;width:302.7px;top:37.9px;font-size:12.1px;color:#e8fbff">Acesse o contrato padrão</div>' +
      '<div class="a c wrap" style="left:22px;width:258.7px;top:68px;font-size:9.8px;line-height:12px;color:#f4ffff">Use o QR Code para consultar o contrato padrão Nanolux antes da aprovação do projeto.</div></div>' +
    '<img class="a" data-href="' + CONTRATO + '" src="' + I.qr + '" style="left:1102.1px;top:456.3px;width:229.2px;height:229.2px">' +
    '<div class="a wa" data-href="' + esc(wa) + '">Clique para negociar no WhatsApp</div>' +
    '<div class="a fbox" data-href="https://www.sommar.eco.br" style="left:75px">www.sommar.eco.br</div>' +
    '<div class="a vline" style="left:514.6px;top:802.1px;height:22.9px"></div>' +
    '<div class="a fbox" data-href="https://wa.me/' + whats() + '" style="left:537.5px">(81) 3040-3895</div>' +
    '<div class="a vline" style="left:979.2px;top:802.1px;height:22.9px"></div>' +
    '<div class="a fbox" data-href="mailto:contato@sommar.eco.br" style="left:1000px">contato@sommar.eco.br</div>' +
    pnum(i, n) + '</div>';
}


/* ---------- pré-visualização com quebra automática de página ---------- */
var preview;
function escala() { return Math.max(0.1, (preview.clientWidth || 800) / 1500); }
function box(html) { return '<div class="pgbox">' + html + '</div>'; }
function cabem(pgEl, limite) {
  var pr = pgEl.getBoundingClientRect(), s = pr.width / 1500, rows = $$('.tbody .row', pgEl), k = 0;
  for (; k < rows.length; k++) { var r = rows[k].getBoundingClientRect(); if ((r.bottom - pr.top) / s > limite) break; }
  return k;
}
function aplicarEscala() {
  if (!preview) return;
  var s = escala();
  $$('.pgbox', preview).forEach(function (b) { b.style.width = (1500 * s) + 'px'; b.style.height = (844 * s) + 'px'; b.firstChild.style.transform = 'scale(' + s + ')'; });
}
NX.aoRedimensionar = aplicarEscala;
function render() {
  if (!preview || !document.body.contains(preview)) return;
  var c = calc(), resto = c.linhas.slice(), grupos = [], k;
  preview.innerHTML = box(page1(c, resto, 1, 2)); aplicarEscala();
  /* título de grupo (estoque) não fica sozinho no fim da página */
  var semOrfao = function (k) { return k > 1 && k < resto.length && resto[k - 1].grupo ? k - 1 : k; };
  k = resto.length ? semOrfao(Math.max(1, cabem(preview.querySelector('.pg'), 583))) : 0;
  grupos.push(resto.splice(0, k));
  while (resto.length) {
    preview.innerHTML = box(pageCont(resto, 2, 3)); aplicarEscala();
    k = semOrfao(Math.max(1, cabem(preview.querySelector('.pg'), 790)));
    grupos.push(resto.splice(0, k));
  }
  var n = grupos.length + 1, html = box(page1(c, grupos[0], 1, n));
  for (var g = 1; g < grupos.length; g++) html += box(pageCont(grupos[g], g + 1, n));
  html += box(page2(c, n, n));
  preview.innerHTML = html; aplicarEscala();
  $('#pgcount').textContent = n + ' páginas';
  $('#areaCalc').value = f2(c.area) + ' m²';
  $('#totals').innerHTML = c.desc > 0
    ? '<div class="r old"><span>Valor total</span><span>' + brl(c.total) + '</span></div><div class="r"><span>' + esc(c.nomeDesc) + '</span><span>− ' + brl(c.desc) + '</span></div><div class="r big"><span>Valor atualizado</span><span>' + brl(c.final) + '</span></div>'
    : '<div class="r big" style="border:0;padding:0;margin:0"><span>Investimento total</span><span>' + brl(c.total) + '</span></div>';
  c.linhas.forEach(function (l) { if (!l.it) return; var el = document.querySelector('[data-sub="' + l.it.id + '"]'); if (el) el.textContent = brl(l.sub); });
}
var tmr;
function agendar(semCalc) { if (meta) { meta.sujo = true; if (salvando) meta.sujoDepois = true; } clearTimeout(tmr); tmr = setTimeout(function () { salvarLocal(); render(); barra(); }, 130); if (!semCalc) calculadora(); }

/* ---------- página ---------- */
var IC_DL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-5-5m5 5l5-5M4 19h16"/></svg>';
/* só PDFs entram no PDF completo (vídeos, imagens e links ficam em Marketing e materiais) */
function matsPdf() { return (S.materiais || []).filter(function (m) { return m.ativo !== false && NX.matEhPdf(m); }); }
function temMateriais() { return matsPdf().length > 0; }
NX.paginas.proposta = function (view) {
  if (!state) carregarLocal();
  view.innerHTML = '<div class="page">' +
    '<div class="page-head"><div><h1>Proposta comercial</h1><div class="sub">Monte o orçamento, simule o pagamento e baixe o PDF.</div></div>' +
      '<div class="actions"><button class="btn ghost" id="pNovo" type="button">Novo orçamento</button>' +
      '<button class="btn ghost" id="pSalvar" type="button"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg> Salvar</button>' +
      (temMateriais() ? '<button class="btn ghost" id="pPdf" type="button">Baixar só o orçamento</button><button class="btn primary" id="pPdfFull" type="button">' + IC_DL + ' Baixar PDF completo</button>'
                      : '<button class="btn primary" id="pPdf" type="button">' + IC_DL + ' Baixar PDF</button>') + '</div></div>' +
    '<div class="status-bar" id="pStatus"></div><div id="pAnt"></div>' +
    '<details class="card calc" id="calc" open><summary><span class="n" style="display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--grad);color:#fff;font-size:12px">R$</span> Calculadora de m² e comissão <span class="hint" style="font-size:12.5px">simule as formas de pagamento — fica salva com o orçamento</span></summary>' +
      '<div class="calc-grid">' +
        '<div class="cbox"><h3>Formas de pagamento (simulação)</h3><div class="cond-chips" id="condChips"></div><div id="simRows"></div>' +
          '<div class="inline" style="justify-content:space-between;margin-top:6px"><button class="btn add tiny" id="simAdd" type="button">+ forma de pagamento</button><span class="sumline" id="simSum"></span></div>' +
          '<div id="simAviso"></div><div class="muted" id="simTab" style="font-size:11.5px;margin-top:8px"></div>' +
          '<button class="linkbtn" id="simPag" type="button" style="margin-top:8px">usar esta simulação na “Condição de pagamento” do PDF</button></div>' +
        '<div class="cbox"><h3 id="m2h">m² efetivo</h3><div class="sim-bar" id="simBar" hidden><span>Simulando nas barras — ainda não está no orçamento</span><span class="inline" style="gap:6px"><button class="btn tiny primary" id="simTudo" type="button">Aplicar tudo</button><button class="linkbtn" id="simReset" type="button">descartar</button></span></div>' +
          '<div class="m2big"><div class="v" id="m2v">—</div><div class="r" id="m2r"></div></div><div class="muted" id="m2nota" style="font-size:11.5px;margin:-6px 0 10px"></div><div id="verdict"></div>' +
          '<div class="slider-box" id="slBox"><div class="top"><span>Valor do m² no orçamento</span><b id="slV"></b></div><input type="range" id="sl" min="0" max="1000" step="1" aria-label="Valor do m²"><div class="range-scale"><span id="slMin"></span><span id="slMax"></span></div>' +
          '<div class="minline"><span id="minTxt" class="muted"></span><span class="inline" style="gap:6px"><button class="btn tiny dark" id="slApl" type="button" hidden>Aplicar</button><button class="btn tiny ghost" id="minApl" type="button">Aplicar mínimo</button></span></div>' +
          '<div class="minline"><span id="baseTxt" class="muted"></span><button class="btn tiny ghost" id="baseApl" type="button">Aplicar m² base</button></div></div>' +
          '<div class="slider-box" id="sdBox"><div class="top"><span id="sdLbl">Desconto</span><b id="sdV"></b></div><input type="range" id="sd" min="0" max="100" step="1" aria-label="Desconto"><div class="range-scale"><span id="sdMin"></span><span id="sdMax"></span></div>' +
          '<div class="minline"><span id="maxTxt" class="muted"></span><span class="inline" style="gap:6px"><button class="btn tiny dark" id="sdApl" type="button" hidden>Aplicar</button><button class="btn tiny ghost" id="maxApl" type="button">Aplicar máximo</button></span></div></div></div>' +
        '<div class="cbox"><h3>Resumo financeiro</h3><div id="fin"></div></div>' +
      '</div></details>' +
    '<div class="app-grid"><section class="form" id="form">' +
      '<div class="card" id="tipoCard"><h2><span class="n">0</span>Tipo de orçamento <a class="opt" href="#/guia" style="margin-left:auto">como montar?</a></h2><div class="tipo-cards" id="tipoCards"></div></div>' +
      '<div class="card"><h2><span class="n">1</span>Dados do orçamento</h2><div class="grid">' +
        '<div class="f">Cliente<div class="ac-wrap"><input type="text" data-f="cliente" id="cliInp" placeholder="Digite para buscar ou cadastrar" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="cliSug"><span class="ac-link" id="cliLink" hidden title="Ligado à plataforma de clientes">✓ cadastrado</span><div class="ac-list" id="cliSug" role="listbox" hidden></div></div></div>' +
        '<label class="f">Telefone do cliente<input type="tel" data-f="telefone" placeholder="(81) 90000-0000"></label>' +
        '<label class="f">Projeto<input type="text" data-f="projeto" placeholder="' + esc(T().exProjeto) + '"></label>' +
        '<label class="f">Local<input type="text" data-f="local" placeholder="' + esc(T().exLocal) + '"></label>' +
        '<label class="f" id="catBox">Categoria do projeto <span class="hint">(define o m² mínimo pela tabela)</span><select data-f="categoria">' + (S.cfg.categorias || []).map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.nome) + '</option>'; }).join('') + '</select></label>' +
        '<label class="f full">Link do cliente no Asana <span class="hint">(fica salvo no histórico)</span><input type="url" data-f="asanaUrl" placeholder="https://app.asana.com/…"></label>' +
        '<label class="f full">Nº do orçamento<div class="inline"><input type="text" data-f="numero"><button class="btn ghost small" id="btnNum" type="button" title="Gerar outro número aleatório">🎲 Gerar novo</button></div></label>' +
        '<label class="f">Emissão<input type="date" data-f="emissao"></label>' +
        '<label class="f">Validade <span class="hint">(dias após a emissão)</span><input type="number" min="1" step="1" data-f="validadeDias"></label>' +
      '</div></div>' +
      '<div class="card"><h2><span class="n">2</span>Itens do orçamento</h2><div id="itens"></div><div class="add-row" id="addRow"></div></div>' +
      '<div class="card"><h2><span class="n">3</span>Resumo e investimento</h2><div class="grid">' +
        '<label class="f"><span id="prazoTxt">Prazo estimado para conclusão do projeto</span><input type="text" data-f="prazo" placeholder="Ex.: 1 dia"></label>' +
        '<label class="f" id="areaBox">Área total <span class="hint">(automática)</span><input type="text" id="areaCalc" readonly></label></div>' +
        '<div class="disc"><div class="ttl">Desconto <span class="hint" style="font-weight:400">opcional — deixe o valor vazio para não aplicar</span></div><div class="grid">' +
          '<label class="f full">Nome do desconto<input type="text" data-f="descNome" placeholder="' + esc(T().exDesconto) + '"></label>' +
          '<div class="f">Tipo<div class="seg" id="descTipo"><button type="button" data-v="valor">R$</button><button type="button" data-v="pct">%</button></div></div>' +
          '<label class="f">Valor do desconto<input type="text" inputmode="decimal" data-f="descValor" placeholder="0,00"></label></div></div>' +
        '<div class="totals" id="totals"></div></div>' +
      (temMateriais() ? '<div class="card" id="matCard"><h2><span class="n">4</span>PDF completo</h2><p class="muted" style="margin:-6px 0 12px;font-size:12.5px">A capa e os materiais marcados entram antes das páginas do orçamento.</p><div id="matBox"></div></div>' : '') +
      '<details class="card" id="more"><summary>Mais opções <span class="hint" style="font-size:12px;margin-left:auto;margin-right:10px">condições, observações, cabeçalho</span></summary><div class="grid">' +
        '<label class="f">Representante<input type="text" data-f="representante"></label><label class="f">Versão<input type="text" data-f="versao"></label>' +
        '<label class="f full">Versões anteriores<input type="text" data-f="anteriores"></label>' +
        '<label class="f full">Pagamento (resumo)<input type="text" data-f="pagResumo"></label>' +
        '<label class="f full">Pagamento (detalhes)<textarea data-f="pagDetalhe" rows="2"></textarea></label>' +
        '<div class="f full">Turnos autorizados<div class="chips"><label class="chk"><input type="checkbox" data-turno="Manhã"> Manhã</label><label class="chk"><input type="checkbox" data-turno="Tarde"> Tarde</label><label class="chk"><input type="checkbox" data-turno="Noite"> Noite</label></div></div>' +
        '<label class="f full">Modalidade de execução<input type="text" data-f="execucao"></label>' +
        '<label class="f full"><span class="lab-row">Observações do projeto <button class="linkbtn" type="button" data-reset="obs">restaurar padrão</button></span><textarea data-f="obs" rows="5"></textarea></label>' +
        '<label class="f full"><span class="lab-row">Texto de apresentação (quadro cinza) <button class="linkbtn" type="button" data-reset="intro">restaurar padrão</button></span><textarea data-f="intro" rows="6"></textarea></label>' +
      '</div></details>' +
    '</section><section class="preview-col"><div class="prev-head"><span>Pré-visualização</span><span id="pgcount"></span></div><div id="preview"></div></section></div></div>';
  preview = $('#preview');
  ligar(view);
  preencher();
  barra();
  calculadora();
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(render);
  render();
  mostrarAvisoFluxo();
};
if (window.ResizeObserver) new ResizeObserver(function () { aplicarEscala(); }).observe(document.documentElement);
window.addEventListener('resize', aplicarEscala);

/* ---------- cliente repetido e orçamentos anteriores ---------- */
function fonePar(a, b) { var x = NX.digitos(a), y = NX.digitos(b); if (x.length < 8 || y.length < 8) return false; var n = Math.min(9, x.length, y.length); return x.slice(-n) === y.slice(-n); }
function gruposDoCliente() {
  var n = NX.norm((state.cliente || '').trim()), t = state.telefone || '';
  if (!n && NX.digitos(t).length < 8) return [];
  return NX.grupos().filter(function (g) {
    if (meta && meta.grupo && g.id === meta.grupo) return false;
    return g.versoes.some(function (o) { return (n && NX.norm((o.cliente || '').trim()) === n) || fonePar(o.telefone, t); });
  }).sort(function (a, b) { return (b.ultimo || '').localeCompare(a.ultimo || ''); });
}
function linhaAnt(o) {
  return '<div class="ant-row"><span class="nowrap"><b>' + esc(o.numero || '') + '</b><span class="vtag">V' + pad(o.versao || 1) + '</span></span><span class="muted nowrap">' + NX.dataBR(o.emissao) + '</span>' +
    '<span class="nowrap"><b>' + brl(o.valorFinal) + '</b>' + (o.area > 0 ? ' <small class="muted">· ' + f2(o.area) + ' m² · ' + brl(o.valorM2) + '/m²</small>' : '') + '</span>' +
    '<span class="ant-tags">' + NX.statusTag(o) + (o.status === 'faturado' ? '' : NX.situacaoTag(o)) + '</span>' +
    (o.id === (meta && meta.id) ? '<span class="muted" style="font-size:12px">aberto agora</span>' : '<button class="btn tiny ghost" type="button" data-antabrir="' + o.id + '">Abrir</button>') + '</div>';
}
function renderAnteriores() {
  var el = $('#pAnt'); if (!el) return;
  var mesmo = meta && meta.grupo ? (NX.grupos().filter(function (g) { return g.id === meta.grupo; })[0] || { versoes: [] }).versoes.filter(function (o) { return o.id !== meta.id; }) : [];
  var outros = gruposDoCliente(), nOut = outros.reduce(function (s, g) { return s + g.versoes.length; }, 0);
  if (!mesmo.length && !outros.length) { el.innerHTML = ''; return; }
  var tot = outros.concat(mesmo.length ? [{ versoes: mesmo }] : []).reduce(function (s, g) { return s + g.versoes.length; }, 0);
  var fat = outros.filter(function (g) { return g.faturado; }).length;
  el.innerHTML = '<details class="card ant" ' + (el.dataset.fechado ? '' : 'open') + '><summary>Orçamentos anteriores de ' + esc(state.cliente || 'este cliente') + ' <span class="hint" style="font-size:12.5px;margin-left:8px">' + tot + ' registro' + (tot === 1 ? '' : 's') + (fat ? ' · ' + fat + ' faturado' + (fat === 1 ? '' : 's') : '') + '</span></summary>' +
    (mesmo.length ? '<div class="ant-sec">Versões anteriores deste orçamento</div>' + mesmo.map(linhaAnt).join('') : '') +
    (outros.length ? '<div class="ant-sec">Outros orçamentos do mesmo cliente (nome ou telefone)</div>' + outros.map(function (g) { return g.versoes.slice(0, 4).map(linhaAnt).join(''); }).join('') : '') + '</details>';
  var d = $('details', el); d.addEventListener('toggle', function () { el.dataset.fechado = d.open ? '' : '1'; });
  $$('[data-antabrir]', el).forEach(function (b) { b.onclick = function () { P.abrir(b.dataset.antabrir); }; });
}
function perguntarCliente(gs, seguir, cancelar) {
  var decidiu = false;
  NX.modal('<div class="modal-h"><div><h2>Esse cliente já tem orçamento</h2><p>Encontrei ' + (gs.length === 1 ? 'um orçamento' : gs.length + ' orçamentos') + ' com o mesmo nome ou telefone. É um projeto novo ou a atualização de um orçamento antigo?</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="dup-list">' + gs.slice(0, 6).map(function (g) {
      var o = g.atual, n = NX.proximaVersao(g.id);
      return '<div class="dup-item"><div class="t"><b>' + esc(o.cliente || 'Sem nome') + '</b><span>' + esc(o.telefone || 'sem telefone') + (o.local ? ' · ' + esc(o.local) : '') + '</span>' +
        '<span>' + esc(o.numero) + ' ' + esc(NX.versao(o)) + ' · ' + NX.dataBR(o.emissao) + ' · <b>' + brl(o.valorFinal) + '</b></span><span class="ant-tags">' + NX.statusTag(o) + (o.status === 'faturado' ? '' : NX.situacaoTag(o)) + '</span></div>' +
        (g.faturado ? '<span class="muted" style="font-size:12px;max-width:150px;text-align:right">Já faturado: crie como projeto novo</span>' : '<button class="btn dark small" type="button" data-dupatual="' + o.id + '">Atualizar este (V' + pad(n) + ')</button>') + '</div>';
    }).join('') + '</div><p class="muted" style="font-size:12.5px;margin:12px 0 0">Atualizar carrega o orçamento antigo como nova versão, com o mesmo número. As versões anteriores continuam no histórico, valendo.</p></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Decidir depois</button><button class="btn primary" id="dupNovo" type="button">É um projeto novo</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '720px';
      $('#dupNovo', m).onclick = function () { decidiu = true; meta.novoProjeto = true; salvarLocal(); fechar(); if (seguir) seguir(); };
      $$('[data-dupatual]', m).forEach(function (b) { b.onclick = function () { decidiu = true; fechar(); P.atualizar(b.dataset.dupatual, true); }; });
      var obs = new MutationObserver(function () { if (!document.body.contains(m)) { obs.disconnect(); if (!decidiu && cancelar) cancelar(); } });
      obs.observe(document.body, { childList: true });
    });
}
/* ---------- autocompletar do cliente (plataforma de clientes) ---------- */
var sug = { itens: [], i: -1 };
function cliLigado() { var c = state.clienteId && (S.clientes || []).filter(function (x) { return x.id === state.clienteId; })[0]; return c && NX.norm(c.nome) === NX.norm(state.cliente) ? c : null; }
function marcaLigado() { var l = $('#cliLink'); if (l) l.hidden = !cliLigado(); }
function mostrarSug() {
  var box = $('#cliSug'), q = NX.norm(String(state.cliente || '').trim()), dq = NX.digitos(state.cliente);
  if (!box) return;
  if (!q) { box.hidden = true; sug.itens = []; return; }
  var l = (S.clientes || []).filter(function (c) { return NX.norm(c.nome).indexOf(q) >= 0 || (dq.length >= 4 && NX.digitos(c.telefone).indexOf(dq) >= 0); })
    .sort(function (a, b) { return (NX.norm(b.nome).indexOf(q) === 0) - (NX.norm(a.nome).indexOf(q) === 0) || a.nome.localeCompare(b.nome); }).slice(0, 6);
  var exato = l.some(function (c) { return NX.norm(c.nome) === q; });
  sug.itens = l.map(function (c) { return { c: c }; }); if (!exato) sug.itens.push({ novo: String(state.cliente).trim() });
  if (sug.i >= sug.itens.length) sug.i = -1;
  box.innerHTML = sug.itens.map(function (x, i) {
    if (x.novo) return '<div class="ac-it novo' + (i === sug.i ? ' on' : '') + '" data-si="' + i + '" role="option">+ Cliente novo: <b>' + esc(x.novo) + '</b> <small>(adicionar)</small></div>';
    var st = NX.clienteResumo(x.c);
    return '<div class="ac-it' + (i === sug.i ? ' on' : '') + '" data-si="' + i + '" role="option"><b>' + esc(x.c.nome) + '</b><small>' + esc([x.c.telefone, [x.c.cidade, x.c.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ')) + (st.grupos ? ' · ' + st.grupos + ' orçamento' + (st.grupos === 1 ? '' : 's') : '') + (st.faturados ? ' · ' + st.faturados + ' faturado' + (st.faturados === 1 ? '' : 's') : '') + '</small></div>';
  }).join('');
  box.hidden = !sug.itens.length;
}
function escolherSug(i) {
  var x = sug.itens[i]; if (!x) return;
  $('#cliSug').hidden = true; sug.i = -1;
  if (x.c) return ligarCliente(x.c);
  NX.api('salvarCliente', { cliente: { nome: x.novo, telefone: state.telefone || '' } }).then(function (r) {
    NX.upsertCliente(r.cliente); ligarCliente(r.cliente);
    NX.toast(r.existente ? 'Esse cliente já estava cadastrado: orçamento ligado a ele.' : 'Cliente adicionado à plataforma de clientes');
  }).catch(function (e) { NX.toast(e.message, true); });
}
function ligarCliente(c) {
  state.cliente = c.nome; state.clienteId = c.id;
  if (!String(state.telefone || '').trim() && c.telefone) state.telefone = c.telefone;
  if (!String(state.local || '').trim() && (c.cidade || c.uf)) state.local = [c.cidade, c.uf].filter(Boolean).join('/');
  ['cliente', 'telefone', 'local'].forEach(function (k) { var el = $('[data-f="' + k + '"]'); if (el) el.value = state[k] || ''; });
  marcaLigado(); agendar(); renderAnteriores(); checarCliente();
}
function checarCliente() {
  if (!meta || meta.id || meta.atualizaDe || meta.novoProjeto || meta.ro || $('#dupNovo')) return;
  var gs = gruposDoCliente(); if (gs.length) perguntarCliente(gs);
}

function barra() {
  var el = $('#pStatus'); if (!el) return;
  var o = meta.id ? reg(meta.id) : null, h = '', ro = !!meta.ro;
  if (meta.atualizaDe) {
    var ant = reg(meta.atualizaDe);
    h = '<span class="tag rascunho">Nova versão ' + esc(state.versao || 'V' + pad(meta.versaoN)) + '</span><span>Criada a partir da <b>' + esc(ant ? NX.versao(ant) : '') + '</b> do <b>' + esc(ant ? ant.numero : state.numero) + '</b>. Ao salvar, vira um registro novo; as versões anteriores continuam valendo.</span>';
  } else if (o) {
    h = NX.statusTag(o) + NX.situacaoTag(o) + '<span><b>' + esc(NX.versao(o)) + '</b> · salvo em ' + NX.dataBR(String(o.atualizadoEm).slice(0, 10)) + ' ' + String(new Date(o.atualizadoEm).toTimeString()).slice(0, 5) + (NX.eDiretor() && o.vendedor ? ' · ' + esc(o.vendedor) : '') + '</span>';
    if (ro) h += '<span class="muted">Faturado: só leitura. Use “Duplicar” para criar outro a partir dele.</span>';
    else if (vaiVirarNovo()) h += '<span class="tag valido">vai salvar como nova versão</span><span class="muted">Você mudou a versão ou o número: ao salvar, cria um registro novo e o <b>' + esc(NX.versao(o)) + '</b> continua no histórico.</span>';
  } else h = '<span class="tag invalido">Novo</span><span class="muted">' + (meta.copiaDe ? 'Cópia de ' + esc(meta.copiaDe) + ' — ainda não salva.' : 'Ainda não salvo.') + '</span>';
  marcaLigado();
  if (salvando) h += '<span class="tag valido"><span class="spinner spin-sm" style="width:11px;height:11px;border-width:2px"></span> salvando…</span>';
  else if (meta.sujo && !ro) h += '<span class="tag alerta">alterações não salvas</span>';
  h += '<span class="sp"></span>';
  var gFat = o && S.orcs.some(function (x) { return x.grupo === o.grupo && x.status === 'faturado'; });
  if (o && !gFat) h += '<button class="btn tiny ghost" id="sbAtual" type="button" title="Cria a próxima versão a partir do que está na tela; esta versão continua como está">Nova versão</button>';
  if (o || meta.atualizaDe) h += '<button class="btn tiny ghost" id="sbDup" type="button" title="Cria um orçamento novo, com outro número, a partir deste">Duplicar</button>';
  if (o && !ro && !gFat) h += '<button class="btn tiny ghost" id="sbFat" type="button">Faturar</button>';
  if (o && o.status !== 'faturado') h += '<button class="btn tiny danger" id="sbDel" type="button">Excluir</button>';
  el.innerHTML = h; el.classList.toggle('ro', ro);
  renderAnteriores();
  var a = $('#sbAtual'); if (a) a.onclick = function () { P.atualizar(o.id, true, true); };
  var dp = $('#sbDup'); if (dp) dp.onclick = function () { P.duplicar(); };
  var f = $('#sbFat'); if (f) f.onclick = function () { if (meta.sujo) return NX.toast('Salve as alterações antes de faturar.', true); NX.faturar(o.id); };
  var dl = $('#sbDel'); if (dl) dl.onclick = function () { NX.excluirOrcamento(o.id, function () { state = padrao(); meta = {}; salvarLocal(); NX.ir('proposta'); }); };
  var form = $('#form'); if (form) form.classList.toggle('ro', ro);
  $('#pSalvar').disabled = ro || salvando; $$('#calc input, #calc select, #calc button').forEach(function (x) { x.disabled = ro; });
}

function preencher() {
  var form = $('#form');
  $$('[data-f]', form).forEach(function (el) { el.value = state[el.dataset.f] == null ? '' : state[el.dataset.f]; });
  $$('[data-turno]', form).forEach(function (el) { el.checked = (state.turnos || []).indexOf(el.dataset.turno) >= 0; });
  $$('#descTipo button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === state.descTipo); });
  renderTipo(); renderItens(); renderSim(); renderMateriais(); marcaLigado();
}
function renderTipo() {
  var ts = S.cfg.tipos || {}, perm = NX.tiposPermitidos(vendAtual()), atual = state.tipo || 'final', box = $('#tipoCards');
  if (perm.indexOf(atual) < 0) perm = perm.concat([atual]);
  if (box) box.innerHTML = perm.map(function (k) {
    var t = ts[k] || {};
    return '<button type="button" class="tipo-card' + (k === atual ? ' on' : '') + '" data-tipo="' + k + '"' + (meta && meta.ro ? ' disabled' : '') + '><b>' + esc(t.nome || k) + '</b><span>' + esc(t.desc || '') + '</span></button>';
  }).join('');
  var usa = TIPO().usaArea !== false;
  if ($('#catBox')) $('#catBox').hidden = !usa;
  if ($('#areaBox')) $('#areaBox').hidden = !usa;
  if ($('#prazoTxt')) $('#prazoTxt').textContent = TIPO().rotuloPrazo || 'Prazo';
  var ps = PRESETS(), ks = produtosDoTipo(atual).filter(function (k) { return k !== 'outro'; }).slice(0, 8);
  if ($('#addRow')) $('#addRow').innerHTML = ks.map(function (k) { return '<button class="btn add small" type="button" data-add="' + esc(k) + '">+ ' + esc((ps[k].rotulo || ps[k].nome || k).replace(/^Aplicação completa da resina /, 'Aplicação ')) + '</button>'; }).join('') +
    '<button class="btn add small" type="button" data-add="outro">+ Outro item</button>';
}
/* troca o tipo: itens e textos padrão passam a ser os do novo tipo */
function trocarTipo(novo) {
  if (novo === state.tipo) return;
  var nome = (TIPO(novo) || {}).nome || novo;
  if (!confirm('Mudar para “' + nome + '”? Os itens e os textos padrão serão trocados pelos deste tipo. Cliente, telefone e local continuam.')) { renderTipo(); return; }
  var tx = TT(novo);
  state.tipo = novo; state.itens = itensPadrao(novo);
  ['prazo', 'pagResumo', 'pagDetalhe', 'execucao', 'obs', 'intro'].forEach(function (k) { state[k] = tx[k]; });
  state.turnos = TIPO(novo).usaArea !== false ? (tx.turnos || []).slice() : [];
  state.simulacao = [{ forma: C.formaDoTexto(state.pagResumo) || 'PIX', pct: '100' }];
  sim = { preco: null, desc: null };
  preencher(); agendar();
  NX.toast('Tipo de orçamento: ' + nome);
}
function presetOpts(sel) {
  var ps = PRESETS(), ks = produtosDoTipo(state.tipo);
  if (sel && ks.indexOf(sel) < 0) ks.push(sel);
  return ks.map(function (k) { return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc((ps[k] && ps[k].rotulo) || k) + '</option>'; }).join('');
}
function renderItens() {
  var n = state.itens.length;
  $('#itens').innerHTML = state.itens.map(function (it, i) {
    return '<div class="item" data-i="' + i + '"><div class="item-head"><span class="tagn">Item ' + (i + 1) + '</span><select data-k="preset" title="Tipo de produto">' + presetOpts(it.preset) + '</select>' +
      '<button class="ibtn" type="button" data-act="up" title="Subir"' + (i === 0 ? ' disabled' : '') + '>↑</button><button class="ibtn" type="button" data-act="down" title="Descer"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="ibtn" type="button" data-act="dup" title="Duplicar">⧉</button><button class="ibtn del" type="button" data-act="del" title="Remover">✕</button></div>' +
      '<div class="stack"><div class="grid"><label class="f">Produto / serviço<input type="text" data-k="nome" value="' + esc(it.nome) + '"></label>' +
      '<label class="f">Área / referência<input type="text" data-k="area" value="' + esc(it.area) + '" placeholder="' + esc(T().exArea) + '"></label></div>' +
      '<label class="f"><span class="lab-row">Descrição <button class="linkbtn" type="button" data-act="rdesc">usar texto automático</button></span><textarea data-k="desc" rows="3">' + esc(it.desc) + '</textarea></label>' +
      '<div class="grid3"><label class="f">Quantidade<input type="text" inputmode="decimal" data-k="qtd" value="' + esc(it.qtd) + '"></label>' +
      '<label class="f">Unidade<input type="text" list="unidades" data-k="unidade" value="' + esc(it.unidade) + '"></label>' +
      '<label class="f">Valor unitário (R$)<input type="text" inputmode="decimal" data-k="valor" value="' + esc(it.valor) + '"></label></div>' +
      '<div class="item-foot">' + (pdt(it) ? '<span class="part-tag">Produto · pago antecipadamente</span>' + (num((PRESETS()[it.preset] || {}).rendimento) > 0 ? '<button class="linkbtn" type="button" data-act="rend">' + rendTxt(it) + '</button>' : '') :
        TIPO().usaArea !== false ? '<label class="chk"><input type="checkbox" data-k="contaArea"' + (it.contaArea ? ' checked' : '') + '> Somar na área total</label>' : '<span class="muted" style="font-size:12px">' + (num((PRESETS()[it.preset] || {}).minimo) > 0 ? 'Preço mínimo: ' + brl(num(PRESETS()[it.preset].minimo)) + '/' + esc(it.unidade || 'un') : '') + '</span>') +
      '<span class="sub">Subtotal: <b data-sub="' + it.id + '">' + brl(num(it.qtd) * num(it.valor)) + '</b></span></div></div></div>';
  }).join('') || '<p class="sub" style="margin:0 0 12px">Nenhum item. Adicione abaixo.</p>';
  $('#itens').insertAdjacentHTML('beforeend', avisoKit());
}
function pdt(it) { var p = PRESETS()[it.preset] || {}; return state.tipo === 'estoque' && (p.parte === 'produto' || it.parte === 'produto'); }
function areaTotal() { return state.itens.reduce(function (s, it) { return s + (it.contaArea ? num(it.qtd) : 0); }, 0); }
function rendQtd(it) { var r = num((PRESETS()[it.preset] || {}).rendimento), a = areaTotal(); return r > 0 && a > 0 ? Math.max(1, Math.ceil(a / r - 1e-9)) : 0; }
function rendTxt(it) { var r = num((PRESETS()[it.preset] || {}).rendimento), q = rendQtd(it); return q ? 'calcular pela área: ' + f2(areaTotal()) + ' m² ÷ ' + f2(r) + ' m²/' + esc(it.unidade || 'un') + ' = ' + q : 'rende ' + f2(r) + ' m² por ' + esc(it.unidade || 'un'); }
/* kit: Nanolux sem o kit inicial de aplicação */
function avisoKit() {
  if (state.tipo !== 'kit') return '';
  var ps = PRESETS(), exige = state.itens.some(function (it) { return (ps[it.preset] || {}).exigeKit && num(it.qtd) > 0; }), tem = state.itens.some(function (it) { return (ps[it.preset] || {}).kitInicial; });
  if (!exige || tem) return '';
  var kid = Object.keys(ps).filter(function (k) { return ps[k].kitInicial; })[0];
  return '<div class="verdict no" style="margin:4px 0 12px;font-size:12.5px">' + NX.IC.alerta + '<span>Na primeira compra de Nanolux, o <b>kit inicial de aplicação é obrigatório</b>. Se o aplicador já comprou o kit antes, ignore este aviso.' + (kid ? ' <button class="linkbtn" type="button" data-add="' + esc(kid) + '">Adicionar ' + esc(ps[kid].rotulo || 'kit inicial') + '</button>' : '') + '</span></div>';
}
function formasOpts(sel) { return C.FORMAS.map(function (f) { return '<option' + (f === sel ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join(''); }
function condicoes() { return ((S.cfg && S.cfg.condicoes) || C.CONFIG_PADRAO.condicoes || []).filter(function (c) { return !c.tipos || !c.tipos.length || c.tipos.indexOf(state.tipo || 'final') >= 0; }); }
function renderCond() {
  var el = $('#condChips'); if (!el) return;
  var cs = condicoes();
  el.innerHTML = cs.length ? '<span class="muted">Condições prontas:</span>' + cs.map(function (c) { return '<button type="button" class="chip' + (String(state.pagResumo || '').trim() === String(c.resumo || '').trim() ? ' on' : '') + '" data-cond="' + esc(c.id) + '" title="' + esc(c.detalhe || '') + '">' + esc(c.nome) + '</button>'; }).join('') : '';
}
function aplicarCond(id) {
  var c = condicoes().filter(function (x) { return x.id === id; })[0]; if (!c) return;
  state.pagResumo = c.resumo || c.nome; state.pagDetalhe = c.detalhe || '';
  if (c.formas && c.formas.length) state.simulacao = c.formas.map(function (f) { return { forma: f.forma, pct: String(f.pct).replace('.', ',') }; });
  var r = $('[data-f="pagResumo"]'), d = $('[data-f="pagDetalhe"]'); if (r) r.value = state.pagResumo; if (d) d.value = state.pagDetalhe;
  renderSim(); agendar(); NX.toast('Condição de pagamento: ' + c.nome);
}
function renderSim() {
  renderCond();
  if (!state.simulacao || !state.simulacao.length) state.simulacao = [{ forma: 'PIX', pct: '100' }];
  $('#simRows').innerHTML = state.simulacao.map(function (p, i) {
    return '<div class="payrow" data-s="' + i + '"><select data-sk="forma">' + formasOpts(p.forma) + '</select><div class="pct-wrap"><input type="text" inputmode="decimal" data-sk="pct" value="' + esc(p.pct) + '"></div>' +
      '<span class="v" data-sv="' + i + '"></span><button class="ibtn del" type="button" data-sdel="' + i + '" title="Remover"' + (state.simulacao.length < 2 ? ' disabled' : '') + '>✕</button></div>';
  }).join('');
}

/* ---------- calculadora ---------- */
/* sim = valores simulados nas barras (ainda não aplicados ao orçamento) */
var sim = { preco: null, desc: null };
function comSim(over) {
  over = over || {};
  var d = JSON.parse(JSON.stringify(state)), preco = over.preco !== undefined ? over.preco : sim.preco, desc = over.desc !== undefined ? over.desc : sim.desc;
  if (preco != null) d.itens.forEach(function (it) { if (it.contaArea) it.valor = preco; });
  if (desc != null) d.descValor = desc;
  return C.analise(d, S.cfg, null, vendAtual());
}
function okSim(over) { return !comSim(over).precisaAutorizacao; }
function precoMinimo() {
  var lo = 0, hi = 1e6;
  if (!okSim({ preco: hi })) return null;
  for (var i = 0; i < 50; i++) { var mid = (lo + hi) / 2; if (okSim({ preco: mid })) hi = mid; else lo = mid; }
  return Math.ceil(hi * 100) / 100;
}
function descontoMaximo() {
  var pct = state.descTipo === 'pct', hi = pct ? 100 : comSim({ desc: 0 }).total;
  if (!okSim({ desc: 0 })) return null;
  if (okSim({ desc: hi })) return hi;
  var lo = 0;
  for (var i = 0; i < 50; i++) { var mid = (lo + hi) / 2; if (okSim({ desc: mid })) lo = mid; else hi = mid; }
  return pct ? Math.floor(lo * 10) / 10 : Math.floor(lo * 100) / 100;
}
function catNome(id) { var c = (S.cfg.categorias || []).filter(function (x) { return x.id === id; })[0]; return c ? c.nome : id || ''; }
function faixaTxt(fx) { return fx.ate === '' ? 'acima de ' + f2(fx.de) + ' m²' : (fx.de > 0 ? 'de ' + f2(fx.de) + ' até ' : 'até ') + f2(fx.ate) + ' m²'; }
NX.faixaTxt = faixaTxt;
/* "Regra: Cliente final · desconto de 5% até 10% → 8% da base líquida" */
function regraTxt(a) {
  if (a.modelo === 'excedente' && a.exc) {
    var e = a.exc;
    if (e.sub) return 'Abaixo do mínimo (subsídio da SOMMAR): ' + f2(e.pctMinimo) + '% sobre a base efetiva de ' + brl(e.base) + '. Não conta para o bônus do trimestre.';
    return f2(e.pctMinimo) + '% sobre o mínimo (' + brl(e.minimoValor) + ') + ' + f2(e.zona.pct) + '% sobre o excedente (' + brl(e.excedente) + ') · zona <b>' + esc(e.zona.nome) + '</b>' + ' <a href="#/tabelas" class="opt">como funciona</a>';
  }
  var r = a.regra || {}, tipos = S.cfg.tipos || {}, partes = [];
  partes.push(r.tipo && r.tipo !== '*' ? (tipos[r.tipo] || {}).curto || r.tipo : 'Todos os tipos');
  var de = num(r.descDe), ate = r.descAte === '' || r.descAte == null ? null : num(r.descAte);
  if (de > 0 || ate != null) partes.push('desconto ' + (de > 0 ? 'acima de ' + f2(de) + '%' : '') + (de > 0 && ate != null ? ' e ' : '') + (ate != null ? 'até ' + f2(ate) + '%' : ''));
  var pct = r.pct === '' || r.pct == null ? f2(a.comissaoPct) + '% (tabela de vigência)' : f2(num(r.pct)) + '%';
  return 'Regra' + (r.indice < 0 ? ' padrão' : '') + ': ' + esc(partes.join(' · ')) + ' → ' + pct + (a.baseCalculo === 'final' ? ' do valor final' : ' da base líquida');
}
/* zona do m² (modelo do representante): onde está e quanto falta para a próxima */
function zonaHTML(a) {
  var pf = NX.perfil(vendAtual()); if (pf.modelo !== 'excedente' || !a.exc) return '';
  var e = a.exc, zs = ((pf.excedente || {}).zonas || []).slice().sort(function (x, y) { return num(x.de) - num(y.de); });
  var un = a.usaArea ? '/m²' : '', ref = a.usaArea ? a.ref : a.minimoPedido;
  var barra = '<div class="zonas">' + zs.map(function (z) { return '<span class="z z-' + esc(z.id) + (e.zona && e.zona.id === z.id ? ' on' : '') + '">' + esc(z.nome) + '<small>' + (num(z.de) > 0 ? '+' + f2(num(z.de)) + '%' : 'mínimo') + ' · ' + f2(num(z.pct)) + '%</small></span>'; }).join('') + '</div>';
  var prox = e.sub ? zs[0] : zs.filter(function (z) { return num(z.de) > e.acima + 1e-9; })[0];
  var txt = e.sub ? 'Abaixo do mínimo: comissão de ' + f2(e.pctMinimo) + '% sobre a base efetiva e o projeto não conta para o bônus.'
    : 'Zona <b>' + esc(e.zona.nome) + '</b>: ' + (a.usaArea ? 'm² efetivo ' : 'pedido ') + f2(e.acima) + '% acima do mínimo.' + (prox ? ' Para a zona ' + esc(prox.nome) + ': a partir de <b>' + brl(ref * (1 + num(prox.de) / 100)) + un + '</b> efetivo.' : '');
  return '<div class="zona-box">' + barra + '<div class="muted" style="font-size:12px;margin-top:6px">' + txt + '</div></div>';
}
function fmtDesc(v) { return state.descTipo === 'pct' ? String(Math.round(v * 10) / 10).replace('.', ',') + '%' : brl(v); }
function calculadora() {
  if (!$('#fin')) return;
  var a = comSim(), temArea = a.area > 0, simulando = sim.preco != null || sim.desc != null;
  a.pagamentos.forEach(function (p, i) { var el = $('[data-sv="' + i + '"]'); if (el) el.innerHTML = brl(p.valor) + (p.taxaPct ? '<br><small>taxa ' + f2(p.taxaPct) + '%</small>' : ''); });
  var soma = state.simulacao.reduce(function (s, p) { return s + num(p.pct); }, 0), sOk = Math.abs(soma - 100) < 0.01;
  var tab = C.tabelaEm(S.cfg, state.emissao), st = $('#simTab');
  if (st) st.textContent = 'Simulação com a tabela de comissão e taxas ' + (tab.desde <= '2000-01-01' ? 'inicial' : 'vigente desde ' + NX.dataBR(tab.desde)) + ' (data de emissão ' + NX.dataBR(state.emissao) + '). No faturamento, valem as datas de cada pagamento.';
  var ss = $('#simSum'); ss.textContent = 'Total: ' + String(Math.round(soma * 100) / 100).replace('.', ',') + '%' + (sOk ? '' : ' (precisa somar 100%)'); ss.classList.toggle('bad', !sOk);
  var formaPdf = C.formaDoTexto(state.pagResumo), simCartao = state.simulacao.some(function (p) { return /^Cart/.test(p.forma) && num(p.pct) > 0; }), av = $('#simAviso');
  if (av) av.innerHTML = /^Cart/.test(formaPdf) && !simCartao ? '<div class="verdict no" style="margin-top:10px;font-size:12.5px">' + NX.IC.alerta + '<span>O PDF diz “' + esc(state.pagResumo) + '”, mas a simulação não tem cartão: as taxas do cartão não estão entrando no m² efetivo nem na comissão. <button class="linkbtn" id="simComoPdf" type="button" data-forma="' + esc(formaPdf) + '">Simular ' + esc(formaPdf) + '</button></span></div>' : '';
  var vend = vendAtual(), outro = vend && S.user && vend.id !== S.user.id, sobreFinal = a.baseCalculo === 'final';
  var nomeBase = function (k) { return k === 'final' ? 'do valor final' : 'da base líquida'; };
  var pctMostrado = NX.eDiretor() ? a.comissaoPct : a.comissaoPctExibido, baseMostrada = NX.eDiretor() || a.baseExibida === 'calculo' ? a.baseCalculo : a.baseExibida;
  $('#fin').innerHTML = (simulando ? '<div class="sim-tag">Valores com a simulação das barras</div>' : '') +
    '<div class="kv"><span>Valor total</span><b>' + brl(a.total) + '</b></div>' +
    (a.usaArea ? '<div class="kv"><span>Custos fixos <small class="muted">(VT01 e itens fora da área + fixo' + (a.produto > 0 ? '; o produto não entra' : '') + ')</small></span><b>− ' + brl(a.fixos - (a.deslocamento ? a.deslocamento.falta : 0)) + '</b></div>' : '') +
    (a.deslocamento && a.deslocamento.falta > 0 ? '<div class="kv"><span>Deslocamento SOMMAR <small class="muted">(projeto abaixo de ' + f2(num(a.deslocamento.ateM2)) + ' m²' + (a.deslocamento.cobrado > 0 ? ', cobrado ' + brl(a.deslocamento.cobrado) : ', não cobrado') + ')</small></span><b>− ' + brl(a.deslocamento.falta) + '</b></div>' : '') +
    (a.desc > 0 ? '<div class="kv"><span>Desconto <small class="muted">(' + f2(a.descPct) + '%)</small></span><b>− ' + brl(a.desc) + '</b></div>' : '') +
    '<div class="kv"><span>Taxas da forma de pagamento</span><b>− ' + brl(a.taxas) + '</b></div>' +
    '<div class="kv"><span><b>Base líquida</b> <small class="muted">(total' + (a.usaArea ? ' − fixos' : '') + ' − desconto − taxas)</small></span><b>' + brl(a.baseLiquida) + '</b></div>' +
    (a.exc ? (a.exc.repasse > 0 ? '<div class="kv"><span>Repasses <small class="muted">(frete, deslocamento)</small></span><b>− ' + brl(a.exc.repasse) + '</b></div>' : '') +
      '<div class="kv"><span>' + f2(a.exc.pctMinimo) + '% sobre ' + (a.exc.sub ? 'a base efetiva' : 'o mínimo ' + brl(a.exc.minimoValor)) + '</span><b>' + brl(a.exc.parteMinimo) + '</b></div>' +
      (a.exc.sub ? '' : '<div class="kv"><span>' + f2(a.exc.zona.pct) + '% sobre o excedente ' + brl(a.exc.excedente) + '</span><b>' + brl(a.exc.parteExcedente) + '</b></div>') : '') +
    '<div class="kv" style="font-size:14px"><span><b>' + (outro ? 'Comissão de ' + esc(vend.nome) : 'Sua comissão') + '</b> <small class="muted">(' + f2(pctMostrado) + '% ' + nomeBase(baseMostrada) + ')</small></span><b style="color:#126e64;font-size:16px">' + brl(a.comissao) + '</b></div>' +
    '<div class="regra-linha">' + regraTxt(a) + (NX.eDiretor() && a.baseExibida !== 'calculo' && Math.abs(a.comissaoPctExibido - a.comissaoPct) > 0.004 ? '<br>A pessoa vê: <b>' + f2(a.comissaoPctExibido) + '% ' + nomeBase(a.baseExibida) + '</b> (mesmo valor em R$).' : '') + '</div>' +
    '<div class="kv" style="font-size:12px;color:var(--muted)"><span>Valor final ao cliente</span><span>' + brl(a.final) + '</span></div>';
  var m2h = $('#m2h'), m2n = $('#m2nota'), v = $('#verdict'), temLimite = a.usaArea ? !!a.ref : a.minimoPedido > 0;
  if (a.usaArea) {
    m2h.textContent = a.produto > 0 ? 'm² efetivo (produto + aplicação)' : 'm² efetivo';
    $('#m2v').textContent = temArea ? brl(a.m2ef) : '—';
    $('#m2r').innerHTML = temArea ? '<span class="m2-pair"><span>m² base<b>' + brl(a.baseM2) + '</b></span><span class="min">mínimo efetivo<br>autorizado<b>' + brl(a.ref) + '</b></span></span>' : '';
    if (m2n) m2n.innerHTML = temArea ? '= (' + brl(a.total) + ' − ' + brl(a.fixos) + ' − ' + brl(a.desc) + ' − ' + brl(a.taxas) + ') ÷ ' + f2(a.area) + ' m²' + (a.faixa ? '<br>Faixa ' + faixaTxt(a.faixa) + ' · ' + esc(catNome(a.faixa.categoria)) + ' (tabela ' + esc(NX.perfil(vendAtual()).nome) + ')' : '') +
      (a.reducaoMinimo > 0 ? '<br>Estoque aprovisionado: mínimo e base ' + f2(a.reducaoMinimo) + '% menores que a aplicação completa.' : '') + (a.deslocamento && a.deslocamento.falta > 0 ? '<br>Inclui ' + brl(a.deslocamento.falta) + ' de deslocamento não cobrado.' : '') : '';
    if (!temArea) v.innerHTML = '<div class="verdict ok" style="background:var(--soft);color:var(--muted)">Adicione um item que some na área total para calcular o m² efetivo.</div>';
    else if (!a.ref) v.innerHTML = '<div class="verdict ok">' + NX.IC.ok + '<span>Sem valor de referência cadastrado para este produto.</span></div>';
    else if (a.precisaAutorizacao) v.innerHTML = '<div class="verdict no">' + NX.IC.alerta + '<span>m² efetivo abaixo do mínimo: <b>este valor precisa de autorização da Diretoria</b> para ser ofertado ao cliente.</span></div>';
    else v.innerHTML = '<div class="verdict ok">' + NX.IC.ok + '<span>Acima do mínimo — pode ofertar sem autorização.</span></div>';
    if (temArea && a.ref) v.innerHTML += zonaHTML(a);
  } else {
    m2h.textContent = 'Preço mínimo do pedido';
    $('#m2v').textContent = brl(a.recebe);
    $('#m2r').innerHTML = a.minimoPedido > 0 ? 'mínimo<br><b>' + brl(a.minimoPedido) + '</b>' : '';
    if (m2n) m2n.innerHTML = '= valor final ' + brl(a.final) + ' − taxas ' + brl(a.taxas) + ' (o que a SOMMAR recebe). Mínimo = soma dos preços mínimos dos produtos.';
    if (!a.minimoPedido) v.innerHTML = '<div class="verdict ok">' + NX.IC.ok + '<span>Nenhum produto com preço mínimo cadastrado.</span></div>';
    else if (a.precisaAutorizacao) v.innerHTML = '<div class="verdict no">' + NX.IC.alerta + '<span>Abaixo do preço mínimo: <b>este valor precisa de autorização da Diretoria</b> para ser ofertado.</span></div>';
    else v.innerHTML = '<div class="verdict ok">' + NX.IC.ok + '<span>Acima do preço mínimo — pode ofertar sem autorização.</span></div>';
    if (a.minimoPedido > 0) v.innerHTML += zonaHTML(a);
  }
  $('#simBar').hidden = !simulando;
  var areaItens = a.usaArea ? state.itens.filter(function (it) { return it.contaArea; }) : [];
  $('#slBox').hidden = !areaItens.length;
  $('#sdBox').hidden = a.usaArea ? !areaItens.length : !(a.total > 0);
  /* barra do m² */
  if (areaItens.length) {
  var aplicado = num(areaItens[0].valor), p = sim.preco != null ? sim.preco : aplicado, min = a.ref ? precoMinimo() : null, sl = $('#sl');
  if (sim.preco == null) {
    var lo = Math.max(0, Math.floor(Math.min(p, a.ref || p, min || p) * 0.6 / 5) * 5), hi = Math.ceil(Math.max(p * 1.4, (a.ref || 0) * 1.6, (min || 0) * 1.3, 100) / 5) * 5;
    sl.min = lo; sl.max = hi; sl.value = p; $('#slMin').textContent = brl(lo); $('#slMax').textContent = brl(hi);
  }
  $('#slV').innerHTML = brl(p) + '/m²' + (sim.preco != null && Math.abs(p - aplicado) > 0.004 ? ' <small class="muted" style="font-weight:500">(no orçamento: ' + brl(aplicado) + ')</small>' : '');
  var sa = $('#slApl'); sa.hidden = sim.preco == null || Math.abs(p - aplicado) < 0.005; sa.textContent = 'Aplicar ' + brl(p) + '/m²';
  var mt = $('#minTxt'), mb = $('#minApl');
  var bt = $('#baseTxt'), bb = $('#baseApl');
  /* estoque: o m² base é tudo incluído; a aplicação fica com o m² base menos o produto por m² */
  var baseApl = a.produto > 0 && a.area > 0 ? Math.max(0, Math.round((a.baseM2 - a.produto / a.area) * 100) / 100) : a.baseM2;
  bt.innerHTML = a.baseM2 ? 'm² base' + (a.faixa && a.faixa.base ? ' da faixa' : '') + (a.produto > 0 ? ' (tudo incluído)' : '') + ': <b>' + brl(a.baseM2) + '/m²</b>' + (a.produto > 0 ? ' → aplicação ' + brl(baseApl) + '/m²' : '') : ''; bb.hidden = !a.baseM2 || Math.abs(aplicado - baseApl) < 0.005; bb.dataset.v = baseApl;
  if (min != null) { mt.innerHTML = 'Mínimo sem autorização: <b>' + brl(min) + '/m²</b>'; mb.hidden = Math.abs(aplicado - min) < 0.005 && sim.preco == null; mb.dataset.v = min; }
  else { mt.textContent = a.ref ? 'Nem com m² alto sai da autorização: revise o desconto ou a forma de pagamento.' : ''; mb.hidden = true; }
  }
  if ($('#sdBox').hidden) return;
  /* barra do desconto */
  var pct = state.descTipo === 'pct', dAplic = num(state.descValor), dv = sim.desc != null ? sim.desc : dAplic, dmax = temLimite ? descontoMaximo() : null, sd = $('#sd');
  if (sim.desc == null) {
    var totalSemDesc = comSim({ desc: 0 }).total, dhi = pct ? Math.min(100, Math.max(30, dv * 1.5, (dmax || 0) * 1.4)) : Math.ceil(Math.max(totalSemDesc * 0.3, dv * 1.5, (dmax || 0) * 1.4, 100) / 10) * 10;
    sd.min = 0; sd.max = Math.round(dhi * 10) / 10; sd.step = pct ? 0.5 : 1; sd.value = dv; $('#sdMin').textContent = pct ? '0%' : brl(0); $('#sdMax').textContent = fmtDesc(+sd.max);
  }
  $('#sdLbl').textContent = 'Desconto' + ((state.descNome || '').trim() ? ' · ' + state.descNome.trim() : '') + (pct ? ' (%)' : ' (R$)');
  $('#sdV').innerHTML = fmtDesc(dv) + (pct && dv > 0 ? ' <small class="muted" style="font-weight:500">= ' + brl(a.desc) + '</small>' : '') + (sim.desc != null && Math.abs(dv - dAplic) > 0.004 ? ' <small class="muted" style="font-weight:500">(no orçamento: ' + fmtDesc(dAplic) + ')</small>' : '');
  var da = $('#sdApl'); da.hidden = sim.desc == null || Math.abs(dv - dAplic) < 0.005; da.textContent = dv > 0 ? 'Aplicar desconto de ' + fmtDesc(dv) : 'Remover desconto';
  var xt = $('#maxTxt'), xb = $('#maxApl');
  if (dmax != null) { xt.innerHTML = 'Desconto máximo sem autorização: <b>' + fmtDesc(dmax) + '</b>'; xb.hidden = Math.abs(dAplic - dmax) < 0.005 && sim.desc == null; xb.dataset.v = dmax; }
  else { xt.textContent = temLimite ? (a.usaArea ? 'Mesmo sem desconto, precisa de autorização: suba o m².' : 'Mesmo sem desconto, está abaixo do preço mínimo: revise os valores.') : ''; xb.hidden = true; }
}
function definirPrecoArea(v) {
  state.itens.forEach(function (it, i) {
    if (!it.contaArea) return;
    it.valor = f2(v);
    var inp = $('.item[data-i="' + i + '"] [data-k="valor"]'); if (inp) inp.value = it.valor;
  });
}
function definirDesconto(v) {
  state.descValor = v > 0 ? (state.descTipo === 'pct' ? String(Math.round(v * 10) / 10).replace('.', ',') : f2(v)) : '';
  var inp = $('[data-f="descValor"]'); if (inp) inp.value = state.descValor;
}

/* ---------- eventos ---------- */
function ligar(view) {
  var form = $('#form', view);
  $('#pNovo').onclick = function () { P.novo(); };
  $('#pSalvar').onclick = function () { salvar(false).catch(function () {}); };
  $('#pPdf').onclick = function () { baixarPDF(false); };
  var full = $('#pPdfFull'); if (full) full.onclick = function () { baixarPDF(true); };
  var mb = $('#matBox', view);
  if (mb) mb.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'capaSel') state.capaId = t.value;
    else if (t.dataset.mat) { var l = (state.materiaisSel || []).filter(function (x) { return x !== t.dataset.mat; }); if (t.checked) l.push(t.dataset.mat); state.materiaisSel = l; }
    salvarLocal(); ordemTxt();
  });
  form.addEventListener('input', function (e) {
    sim = { preco: null, desc: null };
    var t = e.target, f = t.dataset.f, k = t.dataset.k;
    if (f) { state[f] = t.value; if (f === 'cliente') { sug.i = -1; mostrarSug(); marcaLigado(); } if (f === 'categoria') renderMateriais(); agendar(); return; }
    if (t.dataset.turno) { state.turnos = $$('[data-turno]', form).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.turno; }); agendar(); return; }
    if (k) {
      var it = state.itens[+t.closest('.item').dataset.i];
      if (k === 'preset') { var p = PRESETS()[t.value] || {}; it.preset = t.value; it.nome = p.nome || ''; it.desc = p.desc || ''; it.unidade = p.unidade || 'un'; it.valor = f2(num(p.valor)); it.contaArea = !!p.contaArea; renderItens(); }
      else if (k === 'contaArea') it.contaArea = t.checked;
      else it[k] = t.value;
      agendar();
    }
  });
  var cli = $('#cliInp', view);
  cli.addEventListener('keydown', function (e) {
    var box = $('#cliSug'); if (box.hidden || !sug.itens.length) { if (e.key === 'Enter' && String(state.cliente || '').trim() && !cliLigado()) { e.preventDefault(); mostrarSug(); sug.i = sug.itens.length - 1; escolherSug(sug.i); } return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sug.i = (sug.i + (e.key === 'ArrowDown' ? 1 : -1) + sug.itens.length) % sug.itens.length; mostrarSug(); }
    else if (e.key === 'Enter') { e.preventDefault(); escolherSug(sug.i >= 0 ? sug.i : (sug.itens.length === 1 || sug.itens[sug.itens.length - 1].novo ? sug.itens.length - 1 : 0)); }
    else if (e.key === 'Escape') box.hidden = true;
  });
  cli.addEventListener('focus', function () { if (!cliLigado()) mostrarSug(); });
  cli.addEventListener('blur', function () { setTimeout(function () { var b = $('#cliSug'); if (b) b.hidden = true; }, 180); });
  $('#cliSug', view).addEventListener('mousedown', function (e) { var it = e.target.closest('[data-si]'); if (!it) return; e.preventDefault(); escolherSug(+it.dataset.si); });
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.k === 'qtd' || t.dataset.k === 'valor') { var it = state.itens[+t.closest('.item').dataset.i]; if (String(t.value).trim()) { it[t.dataset.k] = t.value = f2(num(t.value)); agendar(); } if (t.dataset.k === 'qtd' && (state.tipo === 'kit' || state.tipo === 'estoque')) renderItens(); }
    if (t.dataset.f === 'cliente' || t.dataset.f === 'telefone') { renderAnteriores(); checarCliente(); }
    if (t.dataset.f === 'descValor' && String(t.value).trim()) { state.descValor = t.value = state.descTipo === 'pct' ? String(num(t.value)).replace('.', ',') : f2(num(t.value)); agendar(); }
  });
  form.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tipo) { trocarTipo(b.dataset.tipo); return; }
    if (b.dataset.add) {
      state.itens.push(item(b.dataset.add, { area: state.projeto || '' })); renderItens(); agendar();
      var last = $('#itens .item:last-child'); if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'center' }); var inp = last.querySelector(b.dataset.add !== 'outro' ? '[data-k="qtd"]' : '[data-k="nome"]'); if (inp) setTimeout(function () { inp.focus(); if (inp.select) inp.select(); }, 250); }
      return;
    }
    if (b.dataset.reset) { state[b.dataset.reset] = TT()[b.dataset.reset]; $('[data-f="' + b.dataset.reset + '"]').value = state[b.dataset.reset]; agendar(); return; }
    if (b.parentNode.id === 'descTipo') { sim.desc = null; state.descTipo = b.dataset.v; $$('#descTipo button').forEach(function (x) { x.classList.toggle('on', x === b); }); agendar(); return; }
    if (b.id === 'btnNum') { state.numero = novoNumero(state.emissao); $('[data-f="numero"]').value = state.numero; agendar(); NX.toast('Novo número: ' + state.numero); return; }
    var act = b.dataset.act; if (!act) return;
    var i = +b.closest('.item').dataset.i, arr = state.itens;
    if (act === 'del') arr.splice(i, 1);
    else if (act === 'dup') { var cp = JSON.parse(JSON.stringify(arr[i])); cp.id = uid(); arr.splice(i + 1, 0, cp); }
    else if (act === 'up' && i > 0) arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
    else if (act === 'down' && i < arr.length - 1) arr.splice(i + 1, 0, arr.splice(i, 1)[0]);
    else if (act === 'rdesc') { var p = PRESETS()[arr[i].preset]; if (p && p.desc) arr[i].desc = p.desc; }
    else if (act === 'rend') { var q = rendQtd(arr[i]); if (!q) { NX.toast('Informe a área da aplicação primeiro.', true); return; } arr[i].qtd = f2(q); NX.toast('Quantidade calculada pela área: ' + f2(q) + ' ' + (arr[i].unidade || '')); }
    renderItens(); agendar();
  });
  var calcEl = $('#calc', view);
  calcEl.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'sl') { sim.preco = +t.value; calculadora(); return; }
    if (t.id === 'sd') { sim.desc = +t.value; calculadora(); return; }
    var row = t.closest('[data-s]'); if (!row) return;
    var p = state.simulacao[+row.dataset.s]; p[t.dataset.sk] = t.value; agendar();
  });
  calcEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'simAdd') {
      var soma = state.simulacao.reduce(function (s, p) { return s + num(p.pct); }, 0);
      state.simulacao.push({ forma: 'Cartão 3x', pct: String(Math.max(0, Math.round((100 - soma) * 100) / 100)).replace('.', ',') }); renderSim(); agendar();
    } else if (b.dataset.sdel != null) { state.simulacao.splice(+b.dataset.sdel, 1); renderSim(); agendar(); }
    else if (b.id === 'minApl') { definirPrecoArea(+b.dataset.v); sim.preco = null; agendar(); NX.toast('m² mínimo aplicado ao orçamento'); }
    else if (b.id === 'baseApl') { definirPrecoArea(+b.dataset.v); sim.preco = null; agendar(); NX.toast('m² base aplicado ao orçamento'); }
    else if (b.id === 'slApl') { definirPrecoArea(sim.preco); sim.preco = null; agendar(); NX.toast('Valor do m² aplicado ao orçamento'); }
    else if (b.id === 'maxApl') { definirDesconto(+b.dataset.v); sim.desc = null; agendar(); NX.toast('Desconto máximo aplicado ao orçamento'); }
    else if (b.id === 'sdApl') { definirDesconto(sim.desc); sim.desc = null; agendar(); NX.toast('Desconto aplicado ao orçamento'); }
    else if (b.id === 'simTudo') { if (sim.preco != null) definirPrecoArea(sim.preco); if (sim.desc != null) definirDesconto(sim.desc); sim = { preco: null, desc: null }; agendar(); NX.toast('Simulação aplicada ao orçamento'); }
    else if (b.id === 'simReset') { sim = { preco: null, desc: null }; calculadora(); }
    else if (b.dataset.cond) aplicarCond(b.dataset.cond);
    else if (b.id === 'simComoPdf') { state.simulacao = [{ forma: b.dataset.forma, pct: '100' }]; renderSim(); agendar(); NX.toast('Simulação ajustada para ' + b.dataset.forma); }
    else if (b.id === 'simPag') {
      var a = C.analise(state, S.cfg);
      state.pagResumo = a.pagamentos.map(function (p) { return (state.simulacao.length > 1 ? String(p.pct).replace('.', ',') + '% ' : '') + p.forma; }).join(' + ');
      state.pagDetalhe = a.pagamentos.map(function (p) { return p.forma + ': ' + brl(p.valor); }).join(' · ') + '.' +
        (a.pagamentos.some(function (p) { return /^Cart/.test(p.forma); }) ? ' O pagamento no cartão é feito antes, no ato da marcação do serviço.' : '') +
        (eEstoque() ? ' Produto Nanolux (' + brl(a.produto) + '): antecipado na confirmação do pedido, pelas regras de importação.' : '');
      $('[data-f="pagResumo"]').value = state.pagResumo; $('[data-f="pagDetalhe"]').value = state.pagDetalhe; agendar();
      NX.toast('Condição de pagamento atualizada no PDF');
    }
  });
}

/* ---------- salvar ---------- */
function salvar(pdf) {
  if (!meta.id && !meta.atualizaDe && !meta.novoProjeto && !meta.ro) {
    var gs = gruposDoCliente();
    if (gs.length) return new Promise(function (res, rej) { perguntarCliente(gs, function () { salvarDeFato(pdf).then(res, rej); }, function () { NX.toast('Salvamento cancelado: escolha se é projeto novo ou atualização.', true); rej(new Error('cancelado')); }); });
  }
  return salvarDeFato(pdf);
}
/* orçamento já salvo em que a versão ou o número foram trocados: salvar cria um registro novo em vez de gravar por cima */
function vaiVirarNovo() {
  if (!meta || !meta.id || meta.ro) return false;
  var o = reg(meta.id); if (!o) return false;
  var vTela = NX.norm(NX.versao({ dados: state, versao: o.versao })), vSalvo = NX.norm(NX.versao(o));
  return vTela !== vSalvo || String(state.numero || '').trim() !== String((o.dados && o.dados.numero) || o.numero || '').trim();
}
/* fila: um salvamento por vez, sempre com o id mais recente (evita orçamentos repetidos) */
var fila = Promise.resolve(), salvando = 0;
function salvarDeFato(pdf) {
  if (meta.ro) { NX.toast('Este orçamento está faturado e é só leitura. Use "Duplicar" para criar outro a partir dele.', true); return Promise.reject(new Error('ro')); }
  salvando++; barra();
  var p = fila.then(function () { return salvarAgora(pdf); });
  fila = p.catch(function () {});
  return p.then(function (o) { salvando--; barra(); return o; }, function (e) { salvando--; barra(); throw e; });
}
function salvarAgora(pdf) {
  var btn = $('#pSalvar'); if (btn) btn.disabled = true;
  meta.sujoDepois = false;
  clearTimeout(tmr);
  var novo = vaiVirarNovo(), req = novo ? { atualizaDe: meta.id } : { id: meta.id || undefined, atualizaDe: meta.atualizaDe || undefined };
  req.dados = state; req.pdf = !!pdf;
  return NX.api('salvarOrcamento', req).then(function (r) {
    var o = r.orcamento;
    if (r.cliente) NX.upsertCliente(r.cliente);
    if (o.dados && o.dados.clienteId) state.clienteId = o.dados.clienteId;
    if (novo) NX.toast('Salvo como nova versão (' + NX.versao(o) + '). A versão anterior continua no histórico.');
    var sujo = meta.sujoDepois || false;
    meta = { id: o.id, status: o.status, versaoN: o.versao, grupo: o.grupo, vendedor: o.vendedor, ro: false, sujo: sujo, salvoEm: o.atualizadoEm };
    NX.atualizarLocal(o); salvarLocal(); barra();
    if (!pdf && !novo) NX.toast('Salvo no histórico como Rascunho');
    return o;
  }).catch(function (e) { NX.toast('Não foi possível salvar: ' + e.message, true); throw e; })
    .then(function (o) { if (btn) btn.disabled = !!meta.ro; return o; }, function (e) { if (btn) btn.disabled = !!meta.ro; throw e; });
}
P.salvar = salvar;

/* ---------- PDF ---------- */
function nomeArquivo() {
  var cli = (state.cliente || 'Cliente').trim();
  return ('NANOLUX_ORCAMENTO - ' + cli + ' - ' + (state.versao || 'V01') + ' - ' + state.numero).replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ') + '.pdf';
}
/* Desenha cada página no PDF a partir do layout real da pré-visualização:
   textos como texto de verdade (fonte embutida), caixas, gradientes e imagens nas mesmas posições. */
var K = 720 / 1500;
function cor(str){
  var m = /rgba?\(([^)]+)\)/.exec(str || ''); if (!m) return null;
  var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
  return {r:p[0], g:p[1], b:p[2], a:p.length > 3 ? p[3] : 1};
}
function raios(cs, w, h){
  var lim = Math.min(w, h) / 2;
  return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(function(v){ return Math.min(parseFloat(v) || 0, lim); });
}
function caminho(pdf, r, rr){
  var x = r.x * K, y = r.y * K, w = r.w * K, h = r.h * K, k = 0.5523;
  var tl = rr[0] * K, tr = rr[1] * K, br = rr[2] * K, bl = rr[3] * K;
  pdf.moveTo(x + tl, y);
  pdf.lineTo(x + w - tr, y);
  if (tr) pdf.curveTo(x + w - tr + tr * k, y, x + w, y + tr - tr * k, x + w, y + tr);
  pdf.lineTo(x + w, y + h - br);
  if (br) pdf.curveTo(x + w, y + h - br + br * k, x + w - br + br * k, y + h, x + w - br, y + h);
  pdf.lineTo(x + bl, y + h);
  if (bl) pdf.curveTo(x + bl - bl * k, y + h, x, y + h - bl + bl * k, x, y + h - bl);
  pdf.lineTo(x, y + tl);
  if (tl) pdf.curveTo(x, y + tl - tl * k, x + tl - tl * k, y, x + tl, y);
  pdf.close();
}
function gradienteJPG(css, w, h){
  var cores = (css.match(/rgba?\([^)]+\)/g) || []).map(cor).filter(Boolean);
  if (cores.length < 2) return null;
  var ang = /(-?[\d.]+)deg/.exec(css), deg = ang ? parseFloat(ang[1]) : 180;
  var f = 3, c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * f)); c.height = Math.max(2, Math.round(h * f));
  var ctx = c.getContext('2d'), g = (Math.round(deg) % 180 === 90) ? ctx.createLinearGradient(0, 0, c.width, 0) : ctx.createLinearGradient(0, 0, 0, c.height);
  cores.forEach(function(k, i){ g.addColorStop(i / (cores.length - 1), 'rgb(' + k.r + ',' + k.g + ',' + k.b + ')'); });
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.95);
}
function desenharPagina(pdf, pg, cache){
  var pr = pg.getBoundingClientRect(), s = pr.width / 1500;
  function R(rc){ return {x:(rc.left - pr.left) / s, y:(rc.top - pr.top) / s, w:rc.width / s, h:rc.height / s}; }
  var range = document.createRange();
  function texto(node, cs){
    var t = node.data; if (!/\S/.test(t)) return;
    var c = cor(cs.color) || {r:0, g:0, b:0}, px = parseFloat(cs.fontSize) || 12;
    pdf.setFont('NX', (parseInt(cs.fontWeight, 10) || 400) >= 600 ? 'bold' : 'normal');
    pdf.setFontSize(px * K); pdf.setTextColor(c.r, c.g, c.b);
    function pinta(str, rc){
      var r = R(rc); if (r.w <= 0) return;
      pdf.text(str, r.x * K, (r.y + r.h * 0.8102) * K);
    }
    var re = /\S+/g, m;
    while ((m = re.exec(t))) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      var rs = range.getClientRects();
      if (rs.length === 1) pinta(m[0], rs[0]);
      else for (var i = 0; i < m[0].length; i++) {
        range.setStart(node, m.index + i); range.setEnd(node, m.index + i + 1);
        var r1 = range.getClientRects(); if (r1.length) pinta(m[0][i], r1[0]);
      }
    }
  }
  function caixa(el, cs, r){
    if (r.w <= 0 || r.h <= 0) return;
    var rr = raios(cs, r.w, r.h), bg = cor(cs.backgroundColor), gi = cs.backgroundImage || '';
    if (gi.indexOf('linear-gradient') >= 0) {
      var img = gradienteJPG(gi, r.w, r.h);
      if (img) {
        pdf.saveGraphicsState(); caminho(pdf, r, rr); pdf.clip(); pdf.discardPath();
        pdf.addImage(img, 'JPEG', r.x * K, r.y * K, r.w * K, r.h * K, undefined, 'FAST');
        pdf.restoreGraphicsState();
        return;
      }
    }
    if (bg && bg.a > 0.01) {
      var semi = bg.a < 0.999;
      if (semi) { pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({opacity:bg.a})); }
      pdf.setFillColor(bg.r, bg.g, bg.b);
      caminho(pdf, r, rr); pdf.fill();
      if (semi) pdf.restoreGraphicsState();
    }
  }
  function imagem(el, r){
    var src = el.getAttribute('src') || '';
    if (src === I.check) {
      pdf.setDrawColor(12, 169, 138); pdf.setLineWidth(r.w * 0.15 * K); pdf.setLineCap('round'); pdf.setLineJoin('round');
      var p = function(a, b){ return [(r.x + r.w * a / 20) * K, (r.y + r.h * b / 20) * K]; };
      var a = p(4, 10.6), b = p(8.2, 14.6), c = p(16.4, 5.2);
      pdf.moveTo(a[0], a[1]); pdf.lineTo(b[0], b[1]); pdf.lineTo(c[0], c[1]); pdf.stroke();
      return;
    }
    if (!cache[src]) cache[src] = 'img' + Object.keys(cache).length;
    pdf.addImage(src, src.indexOf('image/png') >= 0 ? 'PNG' : 'JPEG', r.x * K, r.y * K, r.w * K, r.h * K, cache[src], 'FAST');
  }
  function percorre(el, raiz){
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    var r = R(el.getBoundingClientRect());
    if (el.tagName === 'IMG') { imagem(el, r); return; }
    if (!raiz) caixa(el, cs, r);
    var corta = !raiz && cs.overflow === 'hidden' && raios(cs, r.w, r.h).some(function(v){ return v > 0; });
    if (corta) { pdf.saveGraphicsState(); caminho(pdf, r, raios(cs, r.w, r.h)); pdf.clip(); pdf.discardPath(); }
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) texto(n, cs);
      else if (n.nodeType === 1) percorre(n, false);
    }
    if (corta) pdf.restoreGraphicsState();
  }
  pdf.setFillColor(255, 255, 255); pdf.rect(0, 0, 720, 405, 'F');
  percorre(pg, true);
  $$('[data-href]', pg).forEach(function(el){
    var r = R(el.getBoundingClientRect());
    pdf.link(r.x * K, r.y * K, r.w * K, r.h * K, {url:el.getAttribute('data-href')});
  });
}
async function gerarOrcamentoPDF() {
  clearTimeout(tmr); salvarLocal(); render();
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  var pages = $$('#preview .pg'), stage = $('#stage');
  var pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: [720, 405], compress: true, putOnlyUsedFonts: true });
  pdf.addFileToVFS('NX-Regular.ttf', NX_FONT.r); pdf.addFont('NX-Regular.ttf', 'NX', 'normal');
  pdf.addFileToVFS('NX-Bold.ttf', NX_FONT.b); pdf.addFont('NX-Bold.ttf', 'NX', 'bold');
  var cache = {};
  try {
    for (var i = 0; i < pages.length; i++) {
      $('#ovtxt').textContent = 'Gerando o orçamento… página ' + (i + 1) + ' de ' + pages.length;
      var cl = pages[i].cloneNode(true); cl.style.transform = 'none'; cl.style.position = 'relative';
      stage.innerHTML = ''; stage.appendChild(cl);
      await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
      if (i > 0) pdf.addPage([720, 405], 'landscape');
      desenharPagina(pdf, cl, cache);
    }
  } finally { stage.innerHTML = ''; }
  pdf.setProperties({ title: state.numero + ' - Apresentação Nanolux e proposta - ' + (state.cliente || 'Cliente'), subject: 'Proposta comercial Nanolux', author: 'SOMMAR Soluções Sustentáveis LTDA.', creator: 'Sistema Nanolux SOMMAR' });
  return pdf;
}
/* materiais da Diretoria (capa + materiais), baixados uma vez por sessão */
var matCache = {};
function b64bytes(b64) { var bin = atob(b64), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function bytesMaterial(id) {
  if (matCache[id]) return Promise.resolve(matCache[id]);
  return NX.api('baixarMaterial', { id: id }).then(function (r) { matCache[id] = b64bytes(r.base64); return matCache[id]; });
}
function selecionados() {
  var ms = matsPdf(), ids = ms.map(function (m) { return m.id; });
  var capa = state.capaId && ids.indexOf(state.capaId) >= 0 ? state.capaId : '';
  var mats = ms.filter(function (m) { return m.id !== capa && (state.materiaisSel || []).indexOf(m.id) >= 0; }).map(function (m) { return m.id; });
  return (capa ? [capa] : []).concat(mats);
}
async function baixarPDF(completo) {
  var btns = $$('#pPdf, #pPdfFull'), ov = $('#overlay');
  if (!window.jspdf || !window.NX_FONT) { alert('A biblioteca de PDF não carregou. Recarregue a página.'); return; }
  var ids = completo ? selecionados() : [];
  if (completo && !ids.length) { NX.toast('Escolha a capa e/ou os materiais no quadro “PDF completo”.', true); var mc = $('#matCard'); if (mc) mc.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  btns.forEach(function (b) { b.disabled = true; }); ov.classList.add('on'); $('#ovtxt').textContent = 'Gerando PDF…';
  var gerou = false;
  try {
    var pdf = await gerarOrcamentoPDF(), nome = nomeArquivo();
    if (!completo) {
      if (window.NX_NO_SAVE) window.NX_LAST_PDF = pdf; else pdf.save(nome);
    } else {
      $('#ovtxt').textContent = 'Preparando a junção dos PDFs…';
      await NX.carregarScript('lib/pdf-lib.min.js?v=1.17.1');
      var L = window.PDFLib, out = await L.PDFDocument.create();
      for (var i = 0; i < ids.length; i++) {
        var m = (S.materiais || []).filter(function (x) { return x.id === ids[i]; })[0];
        $('#ovtxt').textContent = 'Baixando ' + (m ? '“' + m.nome + '”' : 'material') + ' (' + (i + 1) + ' de ' + ids.length + ')…';
        var src = await L.PDFDocument.load(await bytesMaterial(ids[i]), { ignoreEncryption: true });
        await anexarPaginas(L, out, src);
      }
      $('#ovtxt').textContent = 'Montando o PDF completo…';
      var orc = await L.PDFDocument.load(pdf.output('arraybuffer'));
      (await out.copyPages(orc, orc.getPageIndices())).forEach(function (pg) { out.addPage(pg); });
      out.setTitle(state.numero + ' - Proposta completa Nanolux - ' + (state.cliente || 'Cliente')); out.setAuthor('SOMMAR Soluções Sustentáveis LTDA.'); out.setCreator('Sistema Nanolux SOMMAR');
      var bytes = await out.save();
      nome = nome.replace(/^NANOLUX_ORCAMENTO/, 'NANOLUX_PROPOSTA_COMPLETA');
      if (window.NX_NO_SAVE) window.NX_LAST_FULL = { bytes: bytes, paginas: out.getPageCount() };
      else NX.baixarArquivo(bytes, nome, 'application/pdf');
    }
    gerou = true;
  } catch (err) {
    console.error(err); alert('Não foi possível gerar o PDF: ' + (err && err.message ? err.message : err));
  } finally {
    ov.classList.remove('on'); btns.forEach(function (b) { b.disabled = false; });
  }
  if (!gerou) return;
  if (meta.ro) { NX.toast('PDF baixado (orçamento só leitura, status não alterado)'); return; }
  salvar(true).then(function () { NX.toast((completo ? 'PDF completo baixado' : 'PDF baixado') + ' e salvo no histórico · status: PDF baixado'); }, function () {});
}
P.baixarPDF = baixarPDF;

/* todas as páginas do PDF completo no tamanho do orçamento (720 × 405 pt): páginas de outro tamanho ou girada
   são reduzidas proporcionalmente e centralizadas, sem cortar nada */
var PW = 720, PH = 405;
async function anexarPaginas(L, out, src) {
  var n = src.getPageCount();
  for (var i = 0; i < n; i++) {
    var pg = src.getPage(i), cb = pg.getCropBox(), rot = (((pg.getRotation().angle || 0) % 360) + 360) % 360;
    var rw = rot % 180 ? cb.height : cb.width, rh = rot % 180 ? cb.width : cb.height;
    if (!rot && Math.abs(rw - PW) < 1 && Math.abs(rh - PH) < 1) { out.addPage((await out.copyPages(src, [i]))[0]); continue; }
    var e;
    try { e = await out.embedPage(pg, { left: cb.x, bottom: cb.y, right: cb.x + cb.width, top: cb.y + cb.height }); }
    catch (err) { console.warn('página ' + (i + 1) + ' sem ajuste de tamanho', err); out.addPage((await out.copyPages(src, [i]))[0]); continue; }
    var sc = Math.min(PW / rw, PH / rh), dw = rw * sc, dh = rh * sc, bx = (PW - dw) / 2, by = (PH - dh) / 2;
    var np = out.addPage([PW, PH]), o = { xScale: sc, yScale: sc };
    if (rot === 90) { o.x = bx; o.y = by + dh; o.rotate = L.degrees(-90); }
    else if (rot === 180) { o.x = bx + dw; o.y = by + dh; o.rotate = L.degrees(180); }
    else if (rot === 270) { o.x = bx + dw; o.y = by; o.rotate = L.degrees(90); }
    else { o.x = bx; o.y = by; }
    np.drawPage(e, o);
  }
}
P.anexarPaginas = anexarPaginas;
/* quadro "PDF completo": capa + materiais */
function renderMateriais() {
  var box = $('#matBox'); if (!box) return;
  var ms = matsPdf(), capas = ms.filter(function (m) { return m.tipo === 'capa'; }), mats = ms.filter(function (m) { return m.tipo !== 'capa'; });
  var sel = state.materiaisSel || [], tam = function (m) { return m.tamanho ? (m.tamanho > 1048576 ? NX.f2(m.tamanho / 1048576) + ' MB' : Math.max(1, Math.round(m.tamanho / 1024)) + ' KB') : ''; };
  box.innerHTML = '<label class="f">Capa<select id="capaSel"><option value="">Sem capa</option>' + capas.map(function (m) { return '<option value="' + esc(m.id) + '"' + (m.id === state.capaId ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select></label>' +
    '<div class="f" style="margin-top:12px">Materiais <span class="hint">(escolha a opção de cada espaço; entram na ordem definida pela Diretoria)</span></div>' +
    (mats.length ? gruposMat(mats).map(function (g) {
      return '<div class="mat-g">' + (g.nome ? '<div class="mat-gh">' + esc(g.nome) + (g.sugerido ? ' <span class="tag ok">sugerido</span>' : '') + '</div>' : '') + '<div class="mat-list">' + g.itens.map(function (m) {
        return '<label class="mat-it"><input type="checkbox" data-mat="' + esc(m.id) + '"' + (sel.indexOf(m.id) >= 0 ? ' checked' : '') + '><span>' + esc(m.nome) + '</span><small>' + (m.paginas ? m.paginas + ' pág. · ' : '') + tam(m) + '</small></label>';
      }).join('') + '</div></div>';
    }).join('') : '<p class="muted" style="margin:6px 0 0;font-size:12.5px">Nenhum material cadastrado ainda.</p>') +
    '<p class="muted" id="matOrdem" style="font-size:12.5px;margin:10px 0 0"></p>';
  ordemTxt();
}
/* materiais agrupados pelos espaços da Diretoria; "sugerido" = espaço ligado à categoria ou ao tipo do orçamento */
function gruposMat(mats) {
  var esps = (S.cfg.materiaisEspacos || []), ids = esps.map(function (x) { return x.id; }), usa = TIPO().usaArea !== false, out = [];
  esps.forEach(function (x) {
    var l = mats.filter(function (m) { return m.espaco === x.id; });
    if (l.length) out.push({ nome: x.nome, itens: l, sugerido: (usa && x.categoria && x.categoria === state.categoria) || (x.tipo && x.tipo === state.tipo) });
  });
  var soltos = mats.filter(function (m) { return !m.espaco || ids.indexOf(m.espaco) < 0; });
  if (soltos.length) out.push({ nome: out.length ? 'Outros materiais' : '', itens: soltos });
  return out;
}
function ordemTxt() {
  var el = $('#matOrdem'); if (!el) return;
  var ids = selecionados(), nomes = ids.map(function (id) { var m = (S.materiais || []).filter(function (x) { return x.id === id; })[0]; return m ? m.nome : ''; });
  el.innerHTML = ids.length ? 'Ordem do PDF completo: <b>' + nomes.map(esc).join('</b> → <b>') + '</b> → <b>orçamento</b>' : 'Nada selecionado: o PDF completo fica igual ao orçamento.';
  var b = $('#pPdfFull'); if (b) b.title = ids.length ? '' : 'Escolha a capa e/ou os materiais no quadro “PDF completo”';
}
})();
