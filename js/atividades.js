/* Sistema Nanolux · SOMMAR — Atividades para gestores, acompanhadas pelo BSC; Solicitações Sistema SOMMAR */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc;

var BSC = NX.BSC = {
  financeiro: { nome: 'Financeiro', cor: '#1c8243', d: 'Resultado, custos, caixa, margem.' },
  vendas: { nome: 'Vendas', cor: '#2360d2', d: 'Propostas, faturamento, clientes, metas comerciais.' },
  atracao: { nome: 'Atração', cor: '#6e47cc', d: 'Marketing, conteúdo, leads, parceiros.' },
  entrega: { nome: 'Entrega', cor: '#c8102e', d: 'Aplicação, logística, qualidade, pós-venda.' },
  lideranca: { nome: 'Liderança', cor: '#f6c122', texto: '#7a5600', d: 'Pessoas, treinamento, processos, cultura.' }
};
/* cor da área; no amarelo, o texto usa um tom mais escuro para dar leitura */
function corBsc(k) { var b = BSC[k] || {}; return '--c:' + (b.cor || '#888') + (b.texto ? ';--ct:' + b.texto : ''); }
var ORD = ['financeiro', 'vendas', 'atracao', 'entrega', 'lideranca'];
var PRI = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' };
var STA = { aberta: ['Aberta', 'alerta'], andamento: ['Em andamento', 'valido'], devolvida: ['Devolvida', 'faturado'], concluida: ['Concluída', 'ok'] };
function eu() { return S.user && S.user.id; }
function ativ(id) { return (S.atividades || []).filter(function (a) { return a.id === id; })[0]; }
function trocar(a) { if (!a) return; S.atividades = S.atividades || []; var i = S.atividades.findIndex(function (x) { return x.id === a.id; }); if (a.excluida) { if (i >= 0) S.atividades.splice(i, 1); } else if (i >= 0) S.atividades[i] = a; else S.atividades.push(a); if (NX.atualizarBarra) NX.atualizarBarra(); }
function atrasada(a) { return a.status !== 'concluida' && a.prazo && a.prazo < NX.hoje(); }
/* não lida: alguém mexeu depois da última vez que eu abri */
NX.atividadeNova = function (a) {
  var me = eu(); if (!me || a.ultimaPorId === me) return !!(a.mencoesPendentes && a.mencoesPendentes[me]);
  var participa = a.responsavelId === me || a.solicitanteId === me || (a.mencionados || []).indexOf(me) >= 0;
  if (!participa) return false;
  var visto = (a.vistoPor || {})[me];
  return !visto || visto < a.atualizadoEm;
};
function tagBsc(k) { var b = BSC[k] || {}; return '<span class="bsc-tag" style="' + corBsc(k) + '">' + esc(b.nome || k) + '</span>'; }
function tagSt(a) { var s = STA[a.status] || [a.status, 'valido']; return '<span class="tag ' + s[1] + '">' + s[0] + '</span>'; }
function prazoTxt(a) { if (!a.prazo) return ''; var d = NX.dias(NX.hoje(), a.prazo); return '<span class="at-prazo' + (atrasada(a) ? ' late' : d != null && d <= 2 && a.status !== 'concluida' ? ' soon' : '') + '">' + (atrasada(a) ? 'atrasada · ' : '') + NX.dataBR(a.prazo) + '</span>'; }
function equipe() { return S.equipe && S.equipe.length ? S.equipe : (S.users || []).map(function (u) { return { id: u.id, nome: u.nome, papel: u.papel }; }); }
function redesenhar() { if (NX.rotaAtual() === 'atividades') NX.paginas.atividades($('#view')); else if (NX.rotaAtual() === 'hub') NX.paginas.hub($('#root')); }

/* ================= página ================= */
var F = { aba: 'minhas', st: 'abertas', bsc: '' };
NX.paginas.atividades = function (view) {
  var dir = NX.eDiretor(), me = eu();
  if (F.aba === 'todas' && !dir) F.aba = 'minhas';
  var todas = (S.atividades || []).filter(function (a) { return !a.excluida; });
  var porAba = function (aba) { return todas.filter(function (a) { return aba === 'todas' ? true : aba === 'minhas' ? a.responsavelId === me : aba === 'pedi' ? a.solicitanteId === me : (a.mencionados || []).indexOf(me) >= 0 && a.responsavelId !== me && a.solicitanteId !== me; }); };
  var lista = porAba(F.aba).filter(function (a) {
    if (F.st === 'abertas' && a.status === 'concluida') return false;
    if (F.st === 'concluidas' && a.status !== 'concluida') return false;
    if (F.st === 'atrasadas' && !atrasada(a)) return false;
    return !F.bsc || a.bsc === F.bsc;
  }).sort(function (a, b) { return (NX.atividadeNova(b) - NX.atividadeNova(a)) || (atrasada(b) - atrasada(a)) || String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')) || String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });
  var base = porAba(F.aba), mes = NX.hoje().slice(0, 7);
  var resumo = ORD.map(function (k) {
    var l = base.filter(function (a) { return a.bsc === k; }), ab = l.filter(function (a) { return a.status !== 'concluida'; }).length, at = l.filter(atrasada).length, co = l.filter(function (a) { return a.status === 'concluida' && String(a.concluidaEm).slice(0, 7) === mes; }).length;
    return '<button type="button" class="bsc-tile' + (F.bsc === k ? ' on' : '') + '" data-bsc="' + k + '" style="' + corBsc(k) + '"><span class="n">' + esc(BSC[k].nome) + '</span><b>' + ab + '</b><small>aberta' + (ab === 1 ? '' : 's') + (at ? ' · <em>' + at + ' atrasada' + (at === 1 ? '' : 's') + '</em>' : '') + '</small><small>' + co + ' concluída' + (co === 1 ? '' : 's') + ' no mês</small></button>';
  }).join('');
  var abas = [['minhas', 'Para mim'], ['pedi', 'Que pedi'], ['mencionado', 'Onde fui mencionado']].concat(dir ? [['todas', 'Todas da equipe']] : []);
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Threads</h1><div class="sub">Atividades e BSC (Financeiro, Vendas, Atração, Entrega e Liderança), mensagens da Diretoria e avisos automáticos.</div></div>' +
      '<div class="actions"><button class="btn ghost" id="atSol" type="button">Solicitações Sistema SOMMAR</button><button class="btn primary" id="atNova" type="button">+ Nova atividade</button></div></div>' +
    (NX.threadsAbas ? NX.threadsAbas('bsc') : '') +
    '<div class="sub-tabs" id="atAbas">' + abas.map(function (x) { var n = porAba(x[0]).filter(function (a) { return a.status !== 'concluida'; }).length, nv = porAba(x[0]).filter(NX.atividadeNova).length; return '<button type="button" data-aba="' + x[0] + '" class="' + (F.aba === x[0] ? 'on' : '') + '">' + x[1] + ' <span class="n">' + n + '</span>' + (nv ? '<span class="n warn">' + nv + ' nova' + (nv === 1 ? '' : 's') + '</span>' : '') + '</button>'; }).join('') + '</div>' +
    '<div class="bsc-tiles">' + resumo + '</div>' +
    '<div class="chips" id="atSt" style="gap:8px;margin:2px 0 14px">' + [['abertas', 'Em aberto'], ['atrasadas', 'Atrasadas'], ['concluidas', 'Concluídas'], ['todas', 'Todas']].map(function (x) { return '<button type="button" class="chip' + (F.st === x[0] ? ' on' : '') + '" data-st="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (F.bsc ? '<button type="button" class="chip on" data-bsc="">' + esc(BSC[F.bsc].nome) + ' ✕</button>' : '') + '</div>' +
    '<div class="at-board">' + (F.bsc ? [F.bsc] : ORD).map(function (k) {
      var l = lista.filter(function (a) { return a.bsc === k; });
      return '<section class="at-col" style="' + corBsc(k) + '"><h3>' + esc(BSC[k].nome) + ' <span>' + l.length + '</span></h3>' + (l.length ? l.map(cartao).join('') : '<p class="muted at-vazio">Nada aqui.</p>') + '</section>';
    }).join('') + '</div></div>';
  $('#atNova').onclick = function () { NX.formAtividade(); };
  $('#atSol').onclick = function () { NX.solicitacoes(); };
  $('#atAbas').addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) { F.aba = b.dataset.aba; NX.paginas.atividades(view); } });
  view.querySelector('.page').addEventListener('click', function (e) {
    var b = e.target.closest('[data-bsc]'); if (b) { F.bsc = F.bsc === b.dataset.bsc ? '' : b.dataset.bsc; return NX.paginas.atividades(view); }
    var s = e.target.closest('[data-st]'); if (s) { F.st = s.dataset.st; return NX.paginas.atividades(view); }
    var c = e.target.closest('[data-at]'); if (c) NX.abrirAtividade(c.dataset.at);
  });
};
function cartao(a) {
  var nova = NX.atividadeNova(a), me = eu(), papel = a.responsavelId === me ? 'Pedida por ' + a.solicitante : 'Com ' + a.responsavel;
  return '<button type="button" class="at-card' + (nova ? ' nova' : '') + (atrasada(a) ? ' late' : '') + '" data-at="' + esc(a.id) + '">' + (nova ? '<i class="dot" title="Novidade"></i>' : '') +
    '<b>' + esc(a.titulo) + '</b><span class="meta">' + tagSt(a) + (a.prioridade === 'alta' || a.prioridade === 'urgente' ? '<span class="tag vencido">' + PRI[a.prioridade] + '</span>' : '') + prazoTxt(a) + '</span>' +
    '<span class="who">' + esc(papel) + ((a.comentarios || []).length ? ' · 💬 ' + a.comentarios.length : '') + ((a.entregas || []).length ? ' · 📎 ' + a.entregas.length : '') + '</span></button>';
}

/* ================= nova / editar ================= */
NX.formAtividade = function (a) {
  a = a || {}; var novo = !a.id, dir = NX.eDiretor();
  var resp = equipe().filter(function (u) { return dir || u.papel === 'diretor'; });
  NX.modal('<div class="modal-h"><div><h2>' + (novo ? 'Nova atividade' : 'Editar atividade') + '</h2><p>' + (dir ? 'Para qualquer pessoa da equipe.' : 'Peça uma atividade a um gestor.') + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="grid">' +
      '<label class="f full">O que precisa ser feito? <span style="color:var(--danger)">*</span><input type="text" id="afTit" maxlength="160" value="' + esc(a.titulo || '') + '" placeholder="Ex.: Folder do kit aplicador para a feira"></label>' +
      '<label class="f full">Detalhes<textarea id="afDesc" rows="4" placeholder="Contexto, o que se espera, links…">' + esc(a.descricao || '') + '</textarea></label>' +
      '<div class="f full"><span>Perspectiva do BSC <span style="color:var(--danger)">*</span></span><div class="bsc-pick" id="afBsc">' + ORD.map(function (k) { return '<label class="bsc-opt" style="' + corBsc(k) + '"><input type="radio" name="afBsc" value="' + k + '"' + (a.bsc === k ? ' checked' : '') + '><b>' + BSC[k].nome + '</b><small>' + esc(BSC[k].d) + '</small></label>'; }).join('') + '</div></div>' +
      '<label class="f">Responsável <span style="color:var(--danger)">*</span><select id="afResp"><option value="">Escolha…</option>' + resp.map(function (u) { return '<option value="' + esc(u.id) + '"' + (a.responsavelId === u.id ? ' selected' : '') + '>' + esc(u.nome) + (u.papel === 'diretor' ? ' (gestor)' : '') + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Prazo<input type="date" id="afPrazo" value="' + esc(a.prazo || '') + '"></label>' +
      '<label class="f">Prioridade<select id="afPri">' + Object.keys(PRI).map(function (k) { return '<option value="' + k + '"' + ((a.prioridade || 'normal') === k ? ' selected' : '') + '>' + PRI[k] + '</option>'; }).join('') + '</select></label>' +
    '</div><div class="err" id="afErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="afOk" type="button">' + (novo ? 'Enviar atividade' : 'Salvar') + '</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '760px';
      if (resp.length === 1 && !a.responsavelId) $('#afResp', m).value = resp[0].id;
      setTimeout(function () { $('#afTit', m).focus(); }, 50);
      $('#afOk', m).onclick = function () {
        var b = this, bsc = ($$('[name="afBsc"]', m).filter(function (r) { return r.checked; })[0] || {}).value;
        b.disabled = true; $('#afErr', m).textContent = '';
        NX.api('salvarAtividade', { atividade: { id: a.id, titulo: $('#afTit', m).value, descricao: $('#afDesc', m).value, bsc: bsc, responsavelId: $('#afResp', m).value, prazo: $('#afPrazo', m).value, prioridade: $('#afPri', m).value } })
          .then(function (r) { trocar(r.atividade); fechar(); NX.toast(novo ? 'Atividade enviada para ' + r.atividade.responsavel : 'Atividade salva'); redesenhar(); if (!novo) NX.abrirAtividade(r.atividade.id); })
          .catch(function (e) { b.disabled = false; $('#afErr', m).textContent = e.message; });
      };
    });
};

/* ================= detalhe ================= */
function lerArq(f) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { var u8 = new Uint8Array(r.result), s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); ok(btoa(s)); }; r.onerror = erro; r.readAsArrayBuffer(f); }); }
function realcar(txt) { return esc(txt).replace(/(^|\s)@([A-Za-zÀ-ÿ][\wÀ-ÿ.]*(?:\s[A-ZÀ-Ý][\wÀ-ÿ]*)?)/g, '$1<b class="men">@$2</b>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }
NX.abrirAtividade = function (id) {
  var a = ativ(id); if (!a) return NX.toast('Atividade não encontrada', true);
  var me = eu(), dir = NX.eDiretor(), resp = a.responsavelId === me || dir, sol = a.solicitanteId === me;
  if (NX.atividadeNova(a)) NX.api('atividadeVista', { id: id }).then(function (r) { trocar(r.atividade); }).catch(function () {});
  var bts = [];
  if (resp && a.status === 'aberta') bts.push('<button class="btn small dark" data-ac="iniciar">Iniciar</button>');
  if (resp && a.status !== 'concluida' && a.status !== 'devolvida') bts.push('<button class="btn small ghost" data-ac="devolver">Devolver para ' + esc(a.solicitante) + '</button>');
  if ((resp && a.status !== 'concluida') || (sol && a.status === 'devolvida')) bts.push('<button class="btn small primary" data-ac="concluir">Concluir</button>');
  if (a.status === 'concluida' || (sol && a.status === 'devolvida')) bts.push('<button class="btn small ghost" data-ac="reabrir">Reabrir</button>');
  if (sol || dir) bts.push('<button class="btn small ghost" data-ac="editar">Editar</button>');
  if (dir) bts.push('<button class="btn small danger" data-ac="excluir">Excluir</button>');
  var entregas = (a.entregas || []).map(function (e) {
    return '<div class="ent"><div class="ent-h"><b>' + esc(e.por) + '</b> · ' + NX.dataBR(String(e.em).slice(0, 10)) + ' ' + String(new Date(e.em).toTimeString()).slice(0, 5) + (e.visivel === false ? ' <span class="tag invalido" title="Quem pediu não vê">interno</span>' : '') + '</div>' +
      (e.texto ? '<div class="ent-t">' + realcar(e.texto) + '</div>' : '') + (e.link ? '<a class="ent-l" href="' + esc(e.link) + '" target="_blank" rel="noopener">🔗 ' + esc(e.link) + '</a>' : '') +
      (e.arquivo ? '<button class="btn tiny ghost" type="button" data-anexo="' + esc(e.id) + '">📎 ' + esc(e.arquivo.nome) + ' (' + Math.max(1, Math.round(e.arquivo.tamanho / 1024)) + ' KB)</button>' : '') + '</div>';
  }).join('');
  var coments = (a.comentarios || []).map(function (c) {
    return '<div class="com' + (c.porId === me ? ' meu' : '') + '"><div class="com-h"><b>' + esc(c.por) + '</b> · ' + NX.dataBR(String(c.em).slice(0, 10)) + ' ' + String(new Date(c.em).toTimeString()).slice(0, 5) + (c.acao ? ' · <i>' + esc({ devolver: 'devolveu', concluir: 'concluiu', reabrir: 'reabriu', iniciar: 'iniciou' }[c.acao] || c.acao) + '</i>' : '') + '</div><div class="com-t">' + realcar(c.texto) + '</div></div>';
  }).join('');
  var hist = (a.historico || []).slice().reverse().map(function (h) { return '<li>' + NX.dataBR(String(h.em).slice(0, 10)) + ' ' + String(new Date(h.em).toTimeString()).slice(0, 5) + ' — <b>' + esc(h.por) + '</b> ' + esc({ criou: 'criou', editou: 'editou', iniciar: 'iniciou', devolver: 'devolveu', concluir: 'concluiu', reabrir: 'reabriu', entrega: 'registrou o que foi feito', comentou: 'comentou', excluir: 'excluiu' }[h.acao] || h.acao) + (h.extra && h.acao !== 'devolver' ? ' (' + esc(h.extra) + ')' : '') + '</li>'; }).join('');
  NX.modal('<div class="modal-h"><div><h2>' + esc(a.titulo) + '</h2><p>' + tagBsc(a.bsc) + ' ' + tagSt(a) + ' ' + (a.prioridade && a.prioridade !== 'normal' ? '<span class="tag ' + (a.prioridade === 'baixa' ? 'invalido' : 'vencido') + '">' + PRI[a.prioridade] + '</span> ' : '') + prazoTxt(a) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b at-det"><div class="at-meta"><div><span>Pedida por</span><b>' + esc(a.solicitante) + '</b><small>' + NX.dataBR(String(a.criadoEm).slice(0, 10)) + '</small></div><div><span>Responsável</span><b>' + esc(a.responsavel) + '</b></div><div><span>Prazo</span><b>' + (a.prazo ? NX.dataBR(a.prazo) : '—') + '</b></div><div><span>Perspectiva</span><b>' + esc((BSC[a.bsc] || {}).nome || '') + '</b></div></div>' +
      (a.descricao ? '<div class="at-desc">' + realcar(a.descricao) + '</div>' : '') +
      (bts.length ? '<div class="at-acts">' + bts.join('') + '</div>' : '') +
      '<h3>O que foi feito</h3>' + (entregas || '<p class="muted" style="margin:0 0 8px;font-size:13px">Nada registrado ainda.</p>') +
      (resp && a.status !== 'concluida' ? '<div class="ent-form"><textarea id="enTxt" rows="2" placeholder="Escreva o que foi feito…"></textarea><div class="inline" style="gap:8px;flex-wrap:wrap"><input type="url" id="enLink" placeholder="Link (https://…)" style="flex:1;min-width:200px"><input type="file" id="enArq" style="max-width:260px"></div>' +
        '<div class="inline" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><label class="chk"><input type="checkbox" id="enVis" checked> ' + esc(a.solicitante) + ' pode ver</label><button class="btn small dark" type="button" id="enOk">Registrar</button></div></div>' : '') +
      '<h3>Comentários</h3><div class="coms">' + (coments || '<p class="muted" style="margin:0;font-size:13px">Sem comentários.</p>') + '</div>' +
      '<div class="com-form"><div class="ac-wrap"><textarea id="coTxt" rows="2" placeholder="Escreva um comentário. Use @ para marcar alguém."></textarea><div class="ac-list" id="coSug" hidden></div></div><button class="btn small primary" type="button" id="coOk">Comentar</button></div>' +
      (hist ? '<details class="at-hist"><summary>Histórico</summary><ul>' + hist + '</ul></details>' : '') +
      '<div class="err" id="atErr" style="margin-top:8px"></div></div>',
    function (m, fechar) {
      m.style.maxWidth = '820px';
      var erro = function (e) { $('#atErr', m).textContent = e.message; };
      var reabrir = function (r) { trocar(r.atividade); fechar(); redesenhar(); if (!r.atividade.excluida) NX.abrirAtividade(r.atividade.id); };
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ac]');
        if (b) {
          var ac = b.dataset.ac;
          if (ac === 'editar') { fechar(); return NX.formAtividade(a); }
          if (ac === 'excluir' && !confirm('Excluir esta atividade?')) return;
          var txt = ac === 'devolver' ? prompt('Mensagem para ' + a.solicitante + ' (opcional):', '') : ac === 'reabrir' ? prompt('Por que reabrir? (opcional)', '') : '';
          if (txt === null) return;
          b.disabled = true;
          return NX.api('acaoAtividade', { id: a.id, passo: ac, texto: txt || '' }).then(function (r) { if (ac === 'excluir') { trocar({ id: a.id, excluida: true }); fechar(); redesenhar(); NX.toast('Atividade excluída'); } else { NX.toast({ iniciar: 'Atividade iniciada', devolver: 'Devolvida para ' + a.solicitante, concluir: 'Atividade concluída', reabrir: 'Atividade reaberta' }[ac]); reabrir(r); } }, function (er) { b.disabled = false; erro(er); });
        }
        var ax = e.target.closest('[data-anexo]');
        if (ax) { ax.disabled = true; NX.api('baixarAnexo', { id: a.id, entregaId: ax.dataset.anexo }).then(function (r) { var bin = atob(r.base64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); NX.baixarArquivo(u8, r.nome, r.tipo || 'application/octet-stream'); ax.disabled = false; }, function (er) { ax.disabled = false; erro(er); }); }
      });
      var en = $('#enOk', m);
      if (en) en.onclick = function () {
        var f = $('#enArq', m).files[0]; en.disabled = true;
        (f ? lerArq(f) : Promise.resolve(null)).then(function (b64) {
          if (f && f.size > 20 * 1048576) throw new Error('O anexo passa de 20 MB.');
          return NX.api('entregaAtividade', { id: a.id, texto: $('#enTxt', m).value, link: $('#enLink', m).value.trim(), visivel: $('#enVis', m).checked, base64: b64 || undefined, nomeArquivo: f ? f.name : '', tipoArquivo: f ? f.type : '' });
        }).then(function (r) { NX.toast('Registrado'); reabrir(r); }, function (er) { en.disabled = false; erro(er); });
      };
      NX.mencoes($('#coTxt', m), $('#coSug', m));
      $('#coOk', m).onclick = function () {
        var b = this, t = $('#coTxt', m); if (!t.value.trim()) return;
        b.disabled = true;
        NX.api('comentarAtividade', { id: a.id, texto: t.value.trim(), mencoes: NX.mencoesDe(t) }).then(function (r) { reabrir(r); }, function (er) { b.disabled = false; erro(er); });
      };
      var cs = $('.coms', m); cs.scrollTop = cs.scrollHeight;
    });
};
/* @menções: lista a equipe ao digitar @ e guarda quem foi marcado */
NX.mencoes = function (ta, box) {
  ta._men = [];
  var atual = function () { var v = ta.value.slice(0, ta.selectionStart), m = /(^|\s)@([^\s@]{0,30})$/.exec(v); return m ? { ini: ta.selectionStart - m[2].length - 1, q: m[2] } : null; };
  var itens = [], i = 0;
  var mostrar = function () {
    var c = atual(); if (!c) { box.hidden = true; return; }
    var q = NX.norm(c.q); itens = equipe().filter(function (u) { return u.id !== eu() && NX.norm(u.nome).indexOf(q) >= 0; }).slice(0, 6);
    if (!itens.length) { box.hidden = true; return; }
    i = Math.min(i, itens.length - 1);
    box.innerHTML = itens.map(function (u, k) { return '<div class="ac-it' + (k === i ? ' on' : '') + '" data-mi="' + k + '"><b>@' + esc(u.nome) + '</b></div>'; }).join(''); box.hidden = false;
  };
  var escolher = function (k) {
    var c = atual(), u = itens[k]; if (!c || !u) return;
    ta.value = ta.value.slice(0, c.ini) + '@' + u.nome + ' ' + ta.value.slice(ta.selectionStart);
    var pos = c.ini + u.nome.length + 2; ta.setSelectionRange(pos, pos); ta.focus();
    if (ta._men.indexOf(u.id) < 0) ta._men.push(u.id); box.hidden = true;
  };
  ta.addEventListener('input', function () { i = 0; mostrar(); });
  ta.addEventListener('keydown', function (e) {
    if (box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length; mostrar(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); escolher(i); }
    else if (e.key === 'Escape') box.hidden = true;
  });
  box.addEventListener('mousedown', function (e) { var it = e.target.closest('[data-mi]'); if (it) { e.preventDefault(); escolher(+it.dataset.mi); } });
  ta.addEventListener('blur', function () { setTimeout(function () { box.hidden = true; }, 150); });
};
NX.mencoesDe = function (ta) { return (ta._men || []).filter(function (id) { var u = equipe().filter(function (x) { return x.id === id; })[0]; return u && ta.value.indexOf('@' + u.nome) >= 0; }); };

/* ================= Solicitações Sistema SOMMAR ================= */
NX.solicitacoes = function () {
  var minhas = (S.correcoes || []).filter(function (c) { return c.porId === eu(); }).sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); });
  NX.modal('<div class="modal-h"><div><h2>Solicitações Sistema SOMMAR</h2><p>Peça uma correção no sistema ou uma atividade a um gestor.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="sol-op"><button type="button" class="sol-card" id="solCorr"><b>Correção ou melhoria no sistema</b><span>Algo não funciona ou pode ficar melhor na plataforma.</span></button>' +
      '<button type="button" class="sol-card" id="solAtiv"><b>Atividade para um gestor</b><span>Pedido com prazo, prioridade e perspectiva do BSC, acompanhado em Atividades.</span></button></div>' +
    (minhas.length ? '<h3 style="margin:18px 0 8px;font-size:14px">Minhas solicitações do sistema</h3>' + minhas.slice(0, 15).map(function (c) {
      var nova = c.resposta && !c.vistoEm;
      return '<div class="corr' + (c.status === 'resolvida' ? ' ok' : '') + '"><div class="hd"><b>' + NX.dataBR(String(c.em).slice(0, 10)) + '</b>' + (c.pagina ? ' · ' + esc(c.pagina) : '') + ' <span class="tag ' + (c.status === 'resolvida' ? 'ok' : 'alerta') + '">' + (c.status === 'resolvida' ? 'concluída' : 'em aberto') + '</span>' + (nova ? ' <span class="tag vencido">resposta nova</span>' : '') + '</div>' +
        '<div class="tx">' + esc(c.texto) + '</div>' + (c.resposta ? '<div class="resp"><b>Resposta de ' + esc(c.respondidaPor || 'Diretoria') + ':</b> ' + esc(c.resposta) + '</div>' : '') + '</div>';
    }).join('') : '') + '</div>',
    function (m, fechar) {
      m.style.maxWidth = '640px';
      $('#solCorr', m).onclick = function () { fechar(); NX.informarCorrecao(); };
      $('#solAtiv', m).onclick = function () { fechar(); NX.formAtividade(); };
      minhas.filter(function (c) { return c.resposta && !c.vistoEm; }).forEach(function (c) {
        NX.api('correcaoVista', { id: c.id }).then(function (r) { var i = S.correcoes.findIndex(function (x) { return x.id === c.id; }); if (i >= 0) S.correcoes[i] = r.correcao; if (NX.atualizarBarra) NX.atualizarBarra(); }).catch(function () {});
      });
    });
};
/* Diretoria: concluir a correção com resposta opcional para quem pediu */
NX.responderCorrecao = function (id, depois) {
  var c = (S.correcoes || []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
  NX.modal('<div class="modal-h"><div><h2>Concluir solicitação</h2><p>' + esc(c.por || '') + ' · ' + NX.dataBR(String(c.em).slice(0, 10)) + '</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div class="corr"><div class="tx" style="margin:0">' + esc(c.texto) + '</div></div>' +
    '<label class="f" style="margin-top:12px">Resposta para ' + esc(c.por || 'quem pediu') + ' <span class="hint">(opcional — aparece para a pessoa e gera um aviso)</span><textarea id="crResp" rows="3">' + esc(c.resposta || '') + '</textarea></label><div class="err" id="crErr" style="margin-top:8px"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="crOk" type="button">Marcar concluída</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '560px';
      $('#crOk', m).onclick = function () {
        var b = this; b.disabled = true;
        NX.api('atualizarCorrecao', { id: id, status: 'resolvida', resposta: $('#crResp', m).value }).then(function (r) {
          var i = S.correcoes.findIndex(function (x) { return x.id === id; }); S.correcoes[i] = r.correcao; fechar(); NX.toast('Solicitação concluída'); if (depois) depois(); if (NX.atualizarBarra) NX.atualizarBarra();
        }).catch(function (e) { b.disabled = false; $('#crErr', m).textContent = e.message; });
      };
    });
};
})();
