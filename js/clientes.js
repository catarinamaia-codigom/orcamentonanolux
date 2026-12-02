/* Sistema Nanolux · SOMMAR — Plataforma de clientes */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, brl = NX.brl, f2 = NX.f2;

var F = { q: '', sit: '' };
function docFmt(d) {
  d = NX.digitos(d);
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  return d;
}
/* orçamentos do histórico que ainda não têm cliente cadastrado */
function semCadastro() {
  var vistos = {}, n = 0;
  S.orcs.forEach(function (o) {
    var d = o.dados || {}; if (d.clienteId || !String(o.cliente || '').trim()) return;
    var k = NX.norm(o.cliente) + '|' + NX.digitos(o.telefone).slice(-8); if (vistos[k]) return; vistos[k] = 1;
    var t = NX.digitos(o.telefone).slice(-8);
    var tem = (S.clientes || []).some(function (c) { var t2 = NX.digitos(c.telefone).slice(-8); return NX.norm(c.nome) === NX.norm(o.cliente) && (!t || !t2 || t === t2); });
    if (!tem) n++;
  });
  return n;
}

NX.paginas.clientes = function (view) {
  if (!NX.pode('clientes')) return NX.ir('inicio');
  var dir = NX.eDiretor(), falta = semCadastro();
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Clientes</h1><div class="sub">Cadastro com contato e endereço, quantos orçamentos cada cliente recebeu e quais projetos foram faturados.</div></div>' +
      '<div class="actions">' + (dir && falta ? '<button class="btn ghost" id="cImp" type="button">Importar ' + falta + ' do histórico</button>' : '') + '<button class="btn primary" id="cNovo" type="button">+ Novo cliente</button></div></div>' +
    '<div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="grid" style="grid-template-columns:2fr 1fr"><label class="f">Buscar<input type="search" id="cq" placeholder="Nome, telefone, documento ou cidade" value="' + esc(F.q) + '"></label>' +
      '<label class="f">Mostrar<select id="csit"><option value="">Todos</option><option value="aberto">Com orçamento em aberto</option><option value="faturado">Com projeto faturado</option><option value="sem">Sem orçamento</option></select></label></div></div>' +
    '<div class="tiles" id="cSum" style="margin-bottom:14px"></div><div class="card" style="padding:0;overflow:hidden"><div class="tbl-wrap" id="cTab"></div></div></div>';
  $('#csit').value = F.sit;
  $('#cq').oninput = function () { F.q = this.value; tabela(); };
  $('#csit').onchange = function () { F.sit = this.value; tabela(); };
  $('#cNovo').onclick = function () { editar(null); };
  var imp = $('#cImp');
  if (imp) imp.onclick = function () {
    if (!confirm('Criar o cadastro dos clientes que só existem no histórico (um por nome + telefone)?')) return;
    imp.disabled = true;
    NX.api('importarClientes', {}).then(function (r) { S.clientes = r.clientes; NX.toast(r.criados + ' cliente(s) cadastrado(s) a partir do histórico'); NX.paginas.clientes(view); })
      .catch(function (e) { imp.disabled = false; NX.toast(e.message, true); });
  };
  $('#cTab').addEventListener('click', function (e) {
    var b = e.target.closest('[data-c]'); if (!b) return;
    var c = (S.clientes || []).filter(function (x) { return x.id === b.dataset.c; })[0]; if (!c) return;
    if (b.dataset.a === 'novo') NX.proposta.novoParaCliente(c.id); else editar(c);
  });
  tabela();
};
function tabela() {
  var q = NX.norm(F.q), dq = NX.digitos(F.q), dir = NX.eDiretor();
  var linhas = (S.clientes || []).map(function (c) { return { c: c, r: NX.clienteResumo(c) }; }).filter(function (x) {
    var c = x.c;
    if (q && !(NX.norm(c.nome).indexOf(q) >= 0 || NX.norm(c.cidade || '').indexOf(q) >= 0 || (dq.length >= 3 && (NX.digitos(c.telefone).indexOf(dq) >= 0 || NX.digitos(c.documento).indexOf(dq) >= 0)))) return false;
    if (F.sit === 'faturado') return x.r.faturados > 0;
    if (F.sit === 'sem') return !x.r.versoes;
    if (F.sit === 'aberto') return x.r.orcs.some(function (o) { return o.status !== 'faturado' && NX.situacao(o).k === 'valido'; });
    return true;
  }).sort(function (a, b) { return String((b.r.ultimo || {}).atualizadoEm || b.c.criadoEm).localeCompare(String((a.r.ultimo || {}).atualizadoEm || a.c.criadoEm)); });
  var tot = (S.clientes || []).length, comFat = linhas.filter(function (x) { return x.r.faturados; }).length, valor = linhas.reduce(function (s, x) { return s + x.r.valorFaturado; }, 0);
  var t = function (k, v, sub) { return '<div class="tile"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + sub + '</div></div>'; };
  $('#cSum').innerHTML = t('Clientes', tot, linhas.length + ' no filtro') + t('Com projeto faturado', comFat, 'no filtro') + t('Faturado', brl(valor), 'soma no filtro');
  $('#cTab').innerHTML = linhas.length ? '<table class="t"><thead><tr><th>Cliente</th><th>Contato</th><th>Local</th>' + (dir ? '<th>Cadastrado por</th>' : '') + '<th class="right">Orçamentos</th><th class="right">Faturados</th><th>Último orçamento</th><th></th></tr></thead><tbody>' +
    linhas.map(function (x) {
      var c = x.c, r = x.r, u = r.ultimo;
      return '<tr><td><button class="linkbtn" type="button" data-c="' + esc(c.id) + '" data-a="ver"><b>' + esc(c.nome) + '</b></button>' + (c.documento ? '<div class="muted" style="font-size:12px">' + esc(docFmt(c.documento)) + '</div>' : '') + '</td>' +
        '<td class="nowrap">' + esc(c.telefone || '') + (c.email ? '<div class="muted" style="font-size:12px">' + esc(c.email) + '</div>' : '') + '</td>' +
        '<td>' + esc([c.cidade, c.uf].filter(Boolean).join('/')) + '</td>' + (dir ? '<td>' + esc(c.vendedor || '') + '</td>' : '') +
        '<td class="right">' + r.grupos + (r.versoes > r.grupos ? '<div class="muted" style="font-size:12px">' + r.versoes + ' versões</div>' : '') + '</td>' +
        '<td class="right nowrap">' + (r.faturados ? r.faturados + '<div class="muted" style="font-size:12px">' + brl(r.valorFaturado) + '</div>' : '—') + '</td>' +
        '<td class="nowrap">' + (u ? NX.dataBR(String(u.atualizadoEm).slice(0, 10)) + ' · ' + brl(u.valorFinal) + (u.area > 0 ? '<div class="muted" style="font-size:12px">' + f2(u.area) + ' m² · ' + esc(u.numero || '') + '</div>' : '<div class="muted" style="font-size:12px">' + esc(u.numero || '') + '</div>') : '<span class="muted">nenhum</span>') + '</td>' +
        '<td class="nowrap"><span class="acts">' + (NX.pode('proposta') ? '<button class="btn tiny ghost" type="button" data-c="' + esc(c.id) + '" data-a="novo">Novo orçamento</button>' : '') + '<button class="btn tiny ghost" type="button" data-c="' + esc(c.id) + '" data-a="ver">Abrir</button></span></td></tr>';
    }).join('') + '</tbody></table>' : '<p class="muted" style="padding:18px;margin:0">' + (tot ? 'Nenhum cliente neste filtro.' : 'Nenhum cliente cadastrado ainda. Eles entram sozinhos quando um orçamento é salvo, ou pelo botão “+ Novo cliente”.') + '</p>';
}
var CAMPOS = [['nome', 'Nome / razão social', 'full'], ['telefone', 'Telefone', ''], ['email', 'E-mail', ''], ['documento', 'CPF ou CNPJ', ''], ['contato', 'Pessoa de contato', ''],
  ['endereco', 'Endereço (rua e número)', 'full'], ['bairro', 'Bairro', ''], ['cep', 'CEP', ''], ['cidade', 'Cidade', ''], ['uf', 'UF', '']];
function editar(c) {
  var novo = !c, r = c ? NX.clienteResumo(c) : null, dir = NX.eDiretor();
  c = c || {};
  var orcs = r ? r.orcs.slice().sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); }) : [];
  NX.modal('<div class="modal-h"><div><h2>' + (novo ? 'Novo cliente' : esc(c.nome)) + '</h2><p>' + (novo ? 'Cadastro na plataforma de clientes.' : r.grupos + ' orçamento(s) · ' + r.faturados + ' faturado(s)' + (r.valorFaturado ? ' · ' + brl(r.valorFaturado) + (r.areaFaturada ? ' · ' + f2(r.areaFaturada) + ' m²' : '') : '')) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="grid">' + CAMPOS.map(function (k) { return '<label class="f' + (k[2] ? ' ' + k[2] : '') + '">' + k[1] + '<input type="text" data-cf="' + k[0] + '" value="' + esc(k[0] === 'documento' ? docFmt(c[k[0]]) : c[k[0]] || '') + '"' + (k[0] === 'uf' ? ' maxlength="2"' : '') + '></label>'; }).join('') +
      '<label class="f full">Observações<textarea data-cf="obs" rows="3">' + esc(c.obs || '') + '</textarea></label></div><div class="err" id="cErr" style="margin-top:8px"></div>' +
      (orcs.length ? '<div class="cli-orcs"><h3>Orçamentos</h3>' + orcs.map(function (o) {
        return '<div class="ant-row"><span class="nowrap"><b>' + esc(o.numero || '') + '</b><span class="vtag">' + esc(NX.versao(o)) + '</span></span><span class="muted nowrap">' + NX.dataBR(o.emissao) + '</span>' +
          '<span class="nowrap"><b>' + brl(o.valorFinal) + '</b>' + (o.area > 0 ? ' <small class="muted">· ' + f2(o.area) + ' m²</small>' : '') + '</span><span class="ant-tags">' + NX.statusTag(o) + (o.status === 'faturado' ? '' : NX.situacaoTag(o)) + '</span>' +
          (NX.pode('proposta') ? '<button class="btn tiny ghost" type="button" data-oabrir="' + esc(o.id) + '">Abrir</button>' : '') + '</div>';
      }).join('') + '</div>' : '') + '</div>' +
    '<div class="modal-f">' + (!novo && dir && !orcs.length ? '<button class="btn danger" id="cDel" type="button" style="margin-right:auto">Excluir cliente</button>' : '') +
      (!novo && NX.pode('proposta') ? '<button class="btn ghost" id="cOrc" type="button">Novo orçamento</button>' : '') + '<button class="btn primary" id="cSalvar" type="button">Salvar</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '760px';
      var ler = function () { var o = { id: c.id }; $$('[data-cf]', m).forEach(function (i) { o[i.dataset.cf] = i.value; }); return o; };
      $('#cSalvar', m).onclick = function () {
        var b = this; b.disabled = true; $('#cErr', m).textContent = '';
        NX.api('salvarCliente', { cliente: ler(), forcarNovo: novo }).then(function (r2) {
          NX.upsertCliente(r2.cliente); fechar(); NX.toast('Cliente salvo'); if (NX.rotaAtual() === 'clientes') tabela();
        }).catch(function (e) { b.disabled = false; $('#cErr', m).textContent = e.message; });
      };
      var co = $('#cOrc', m); if (co) co.onclick = function () { fechar(); NX.proposta.novoParaCliente(c.id); };
      var cd = $('#cDel', m); if (cd) cd.onclick = function () {
        if (!confirm('Excluir o cadastro de ' + c.nome + '?')) return;
        NX.api('salvarCliente', { cliente: { id: c.id, nome: c.nome }, excluir: true }).then(function (r2) { NX.upsertCliente(r2.cliente); fechar(); NX.toast('Cliente excluído'); tabela(); }).catch(function (e) { $('#cErr', m).textContent = e.message; });
      };
      m.addEventListener('click', function (e) { var b = e.target.closest('[data-oabrir]'); if (!b) return; fechar(); NX.proposta.abrir(b.dataset.oabrir); });
      setTimeout(function () { var i = $('[data-cf="nome"]', m); if (i && novo) i.focus(); }, 50);
    });
}
})();
