/* Sistema Nanolux · SOMMAR — Threads: Atividades e BSC + mensagens da Diretoria (notificação ou atividade, com imagem,
   link e cliente do CRM) + avisos automáticos (janela no HUB/CRM, na extensão ou nos dois) + notificações do Mac
   (Notification API do navegador) + organizar o menu lateral. */
(function () {
'use strict';
var NX = window.NX, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc;
var T = { aba: 'bsc' };
function semAc(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function eu() { return S.user ? S.user.id : ''; }
function equipe() { return S.equipe && S.equipe.length ? S.equipe : (S.users || []).map(function (u) { return { id: u.id, nome: u.nome, papel: u.papel }; }); }
function quandoHora(iso) { var d = new Date(iso); return isNaN(d) ? '' : NX.dataBR(d) + ' ' + NX.pad(d.getHours()) + ':' + NX.pad(d.getMinutes()); }

/* ---------- recados ---------- */
NX.recadoNaoLido = function (r) {
  var me = eu();
  if (!r || r.excluido || r.porId === me) return false;
  if (!(r.paraTodos || (r.para || []).indexOf(me) >= 0)) return false;
  return !(r.visto || (r.vistoPor || {})[me]);
};
NX.recadosNovos = function () { return (S.recados || []).filter(function (r) { return r.tipo !== 'aviso' && r.entrega !== 'atividade' && NX.recadoNaoLido(r); }); };
function trocarRecados(l) { if (Array.isArray(l)) S.recados = l; if (NX.atualizarBarra) NX.atualizarBarra(); }
NX.marcarRecadoVisto = function (ids) {
  ids = [].concat(ids || []); if (!ids.length || NX.verComo()) return Promise.resolve();
  (S.recados || []).forEach(function (r) { if (ids.indexOf(r.id) >= 0) { r.visto = true; r.vistoPor = r.vistoPor || {}; r.vistoPor[eu()] = new Date().toISOString(); } });
  if (NX.atualizarBarra) NX.atualizarBarra();
  return NX.api('recadoVisto', { ids: ids }).catch(function () {});
};

/* ---------- abas da página Threads ---------- */
NX.threadsAbas = function (atual) {
  var nm = NX.recadosNovos().length;
  var abas = [['bsc', 'Atividades e BSC'], ['mensagens', 'Mensagens' + (nm ? ' <span class="crm-n">' + nm + '</span>' : '')]].concat(NX.eDiretor() ? [['avisos', 'Avisos automáticos']] : []);
  return '<div class="thr-abas" id="thrAbas">' + abas.map(function (a) { return '<button type="button" data-thr="' + a[0] + '" class="' + (atual === a[0] ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>';
};
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-thr]'); if (!b) return;
  T.aba = b.dataset.thr; NX.paginas.atividades($('#view'));
});
var paginaBsc = NX.paginas.atividades;
NX.paginas.atividades = function (view) {
  var q = new URLSearchParams((location.hash.split('?')[1]) || '');
  if (q.get('aba')) { T.aba = q.get('aba'); history.replaceState(null, '', '#/atividades'); }
  if (T.aba === 'avisos' && !NX.eDiretor()) T.aba = 'mensagens';
  if (T.aba === 'bsc' || !T.aba) return paginaBsc(view);
  var dir = NX.eDiretor();
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Threads</h1><div class="sub">' + (T.aba === 'avisos' ? 'Mensagens automáticas que abrem como janela no HUB/CRM, na extensão do WhatsApp ou nos dois, uma vez para cada pessoa.' : 'Mensagens da Diretoria: chegam como notificação (no sino e no Mac) ou como atividade. Se forem de um cliente, ficam também na linha do tempo dele no CRM.') + '</div></div>' +
    '<div class="actions">' + (dir ? (T.aba === 'avisos' ? '<button class="btn primary" id="thNovoAv" type="button">+ Novo aviso automático</button>' : '<button class="btn primary" id="thNovo" type="button">+ Nova mensagem</button>') : '') + '</div></div>' +
    NX.threadsAbas(T.aba) + '<div id="thCorpo"></div></div>';
  var bn = $('#thNovo'); if (bn) bn.onclick = function () { NX.novoRecado({}); };
  var ba = $('#thNovoAv'); if (ba) ba.onclick = function () { NX.novoRecado({ tipo: 'aviso' }); };
  if (T.aba === 'avisos') listaAvisos($('#thCorpo')); else listaMensagens($('#thCorpo'));
};
function redesenhar() { if (NX.rotaAtual() === 'atividades' && T.aba !== 'bsc' && !document.querySelector('.modal-bg')) NX.paginas.atividades($('#view')); }
NX.threadsRedesenhar = redesenhar; NX.threadsAba = function () { return T.aba; }; NX.threadsAbaSet = function (a) { T.aba = a; };

var FM = { ver: 'todas' };
function listaMensagens(el) {
  var dir = NX.eDiretor(), me = eu();
  var todas = (S.recados || []).filter(function (r) { return r.tipo !== 'aviso' && !r.excluido; });
  var minhas = todas.filter(function (r) { return r.paraTodos || (r.para || []).indexOf(me) >= 0; });
  var l = !dir ? minhas : FM.ver === 'recebidas' ? minhas : FM.ver === 'enviadas' ? todas.filter(function (r) { return r.porId === me; }) : todas;
  el.innerHTML = (dir ? '<div class="chips" style="gap:8px;margin:0 0 12px">' + [['todas', 'Todas'], ['enviadas', 'Que eu mandei'], ['recebidas', 'Para mim']].map(function (x) { return '<button type="button" class="chip' + (FM.ver === x[0] ? ' on' : '') + '" data-fmv="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') +
    (l.length ? '<div class="thr-lista">' + l.map(cartaoRecado).join('') + '</div>' : '<div class="empty">Nenhuma mensagem' + (dir ? '. Use o botão ✉ (acima da lâmpada) em qualquer página para mandar uma.' : ' ainda.') + '</div>');
  $$('[data-fmv]', el).forEach(function (b) { b.onclick = function () { FM.ver = b.dataset.fmv; listaMensagens(el); }; });
  ligarCartoes(el);
  /* abriu a lista: o que era novo para mim fica visto */
  var nov = minhas.filter(NX.recadoNaoLido).map(function (r) { return r.id; });
  if (nov.length) setTimeout(function () { NX.marcarRecadoVisto(nov); }, 1500);
}
function cartaoRecado(r) {
  var dir = NX.eDiretor(), nov = NX.recadoNaoLido(r);
  var vistos = dir && r.vistoPor ? Object.keys(r.vistoPor).length : 0, total = r.paraTodos ? equipe().length - 1 : (r.para || []).length;
  return '<div class="thr-card' + (nov ? ' novo' : '') + (r.tipo === 'aviso' ? ' aviso' : '') + '" data-rid="' + esc(r.id) + '">' +
    '<div class="thr-top"><b>' + esc(r.titulo || (r.tipo === 'aviso' ? 'Aviso automático' : 'Mensagem da Diretoria')) + '</b>' + (nov ? '<span class="tag alerta">nova</span>' : '') +
      (r.entrega === 'atividade' ? '<span class="tag valido" title="Chegou como atividade do BSC">como atividade</span>' : '') +
      (r.tipo === 'aviso' ? '<span class="tag valido">' + ({ ambos: 'HUB/CRM e extensão', site: 'só HUB/CRM', extensao: 'só extensão' })[r.onde] + '</span>' + (r.ativo === false ? '<span class="tag vencido">desligado</span>' : r.ate ? '<span class="tag">até ' + NX.dataBR(r.ate) + '</span>' : '') : '') +
      '<span class="muted thr-meta">' + esc(r.por || '') + ' → ' + esc((r.paraNomes || []).join(', ')) + ' · ' + quandoHora(r.em) + '</span></div>' +
    (r.texto ? '<div class="thr-txt">' + esc(r.texto).replace(/\n/g, '<br>') + '</div>' : '') +
    (r.imagem ? '<div class="thr-img" data-img="' + esc(r.id) + '"><button type="button" class="btn tiny ghost" data-verimg="' + esc(r.id) + '">📷 Ver imagem</button></div>' : '') +
    '<div class="thr-act">' +
      (r.clienteId ? '<button type="button" class="btn tiny" data-thcli="' + esc(r.clienteId) + '">Abrir ' + esc(r.cliente || 'cliente') + ' no CRM</button>' : '') +
      (r.link ? '<a class="btn tiny ghost" href="' + esc(r.link) + '" target="_blank" rel="noopener">Abrir link</a>' : '') +
      ((r.atividades || []).length ? '<button type="button" class="btn tiny ghost" data-thativ="' + esc(r.atividades[0]) + '">Ver atividade</button>' : '') +
      (dir ? '<span class="muted" style="font-size:12px">' + (r.paraTodos ? vistos + ' viram' : vistos + ' de ' + total + ' viram') + '</span>' : '') +
      (dir && r.tipo === 'aviso' ? '<button type="button" class="btn tiny ghost" data-thativo="' + esc(r.id) + '">' + (r.ativo === false ? 'Ligar de novo' : 'Desligar') + '</button>' : '') +
      (dir ? '<button type="button" class="btn tiny danger" data-thdel="' + esc(r.id) + '">Excluir</button>' : '') +
    '</div></div>';
}
var IMG = {};
function verImagem(id, box) {
  if (IMG[id]) { box.innerHTML = '<img src="' + IMG[id] + '" alt="">'; return; }
  box.innerHTML = '<span class="muted">Carregando imagem…</span>';
  NX.api('recadoImagem', { id: id }).then(function (r) { IMG[id] = 'data:' + r.tipo + ';base64,' + r.base64; box.innerHTML = '<img src="' + IMG[id] + '" alt="">'; })
    .catch(function (e) { box.innerHTML = '<span class="err">' + esc(e.message) + '</span>'; });
}
NX.recadoVerImagem = verImagem;
function ligarCartoes(el) {
  $$('[data-verimg]', el).forEach(function (b) { b.onclick = function () { verImagem(b.dataset.verimg, b.parentNode); }; });
  $$('[data-thcli]', el).forEach(function (b) { b.onclick = function () { NX.ir('crm'); setTimeout(function () { if (NX.crmFicha) NX.crmFicha(b.dataset.thcli); }, 200); }; });
  $$('[data-thativ]', el).forEach(function (b) { b.onclick = function () { T.aba = 'bsc'; NX.paginas.atividades($('#view')); setTimeout(function () { if (NX.abrirAtividade) NX.abrirAtividade(b.dataset.thativ); }, 100); }; });
  $$('[data-thdel]', el).forEach(function (b) { b.onclick = function () { if (!confirm('Excluir esta mensagem? Ela some para todos.')) return; b.disabled = true; NX.api('recadoMudar', { id: b.dataset.thdel, excluir: true }).then(function (r) { trocarRecados(r.recados); redesenhar(); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); }; });
  $$('[data-thativo]', el).forEach(function (b) { b.onclick = function () { var r = (S.recados || []).filter(function (x) { return x.id === b.dataset.thativo; })[0]; b.disabled = true; NX.api('recadoMudar', { id: b.dataset.thativo, ativo: r && r.ativo === false }).then(function (x) { trocarRecados(x.recados); redesenhar(); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); }); }; });
  /* as 3 primeiras imagens abrem sozinhas */
  $$('[data-verimg]', el).slice(0, 3).forEach(function (b) { verImagem(b.dataset.verimg, b.parentNode); });
}
function listaAvisos(el) {
  var l = (S.recados || []).filter(function (r) { return r.tipo === 'aviso' && !r.excluido; });
  el.innerHTML = l.length ? '<div class="thr-lista">' + l.map(cartaoRecado).join('') + '</div>' : '<div class="empty">Nenhum aviso automático. Clique em “+ Novo aviso automático” para escrever um.</div>';
  ligarCartoes(el);
}

/* ---------- escrever: mensagem ou aviso ---------- */
function reduzirImagem(file) {
  return new Promise(function (ok, erro) {
    if (!/^image\//.test(file.type)) return erro(new Error('Escolha uma imagem (JPG, PNG…).'));
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var max = 1600, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      var d = c.toDataURL('image/jpeg', 0.82);
      ok({ dataUrl: d, base64: d.split(',')[1], tipo: 'image/jpeg', nome: (file.name || 'imagem').replace(/\.[^.]+$/, '') + '.jpg' });
    };
    img.onerror = function () { URL.revokeObjectURL(url); erro(new Error('Não deu para ler essa imagem.')); };
    img.src = url;
  });
}
NX.novoRecado = function (pre) {
  if (!NX.eDiretor()) return;
  pre = pre || {};
  /* sem cliente escolhido: usa o cliente da ficha que está aberta no CRM */
  var fa = document.getElementById('crmFicha') ? NX.crmFichaAtual : null;
  var ST = { tipo: pre.tipo === 'aviso' ? 'aviso' : 'mensagem', para: (pre.para || []).slice(), todos: pre.tipo === 'aviso', entrega: 'notificacao', onde: 'ambos',
             cli: pre.clienteId ? { id: pre.clienteId, nome: pre.cliente || '' } : fa ? { id: fa.id, nome: fa.nome } : null, img: null };
  var pessoas = equipe().filter(function (u) { return u.id !== eu(); });
  var BSC = NX.BSC || {};
  NX.modal('<div class="modal-h"><div><h2 id="rcTit"></h2><p id="rcSub"></p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b thr-form">' +
      '<div class="seg" id="rcTipo"><button type="button" data-t="mensagem">✉ Mensagem</button><button type="button" data-t="aviso">📣 Aviso automático (janela)</button></div>' +
      '<div class="f full" style="margin-top:12px"><span>Para</span><div class="thr-para" id="rcPara"></div></div>' +
      '<label class="f full">Título <span class="hint">(opcional)</span><input type="text" id="rcTitulo" maxlength="140" placeholder="Ex.: Atenção com este cliente"></label>' +
      '<label class="f full">Mensagem<textarea id="rcTexto" rows="4" placeholder="Escreva aqui…"></textarea></label>' +
      '<div class="grid">' +
        '<div class="f"><span>Imagem <span class="hint">(opcional)</span></span><input type="file" id="rcImg" accept="image/*"><div id="rcImgV" class="thr-prev"></div></div>' +
        '<label class="f">Link <span class="hint">(opcional)</span><input type="url" id="rcLink" placeholder="https://…"></label>' +
      '</div>' +
      '<div id="rcSoMsg">' +
        '<div class="f full thr-cli"><span>Cliente / negócio do CRM <span class="hint">(opcional: a mensagem entra na linha do tempo dele e a pessoa passa a ver o cliente)</span></span><div id="rcCli"></div></div>' +
        '<div class="f full"><span>Como chega</span><div class="seg" id="rcEnt"><button type="button" data-e="notificacao">🔔 Notificação</button><button type="button" data-e="atividade">✅ Atividade</button></div></div>' +
        '<div class="grid" id="rcAtv" hidden><label class="f">Perspectiva do BSC<select id="rcBsc">' + Object.keys(BSC).map(function (k) { return '<option value="' + k + '">' + esc(BSC[k].nome) + '</option>'; }).join('') + '</select></label>' +
          '<label class="f">Prazo <span class="hint">(opcional)</span><input type="date" id="rcPrazo"></label></div>' +
      '</div>' +
      '<div id="rcSoAviso" hidden><div class="f full"><span>Onde aparece</span><div class="seg" id="rcOnde"><button type="button" data-o="ambos">HUB/CRM e extensão</button><button type="button" data-o="site">Só HUB/CRM</button><button type="button" data-o="extensao">Só extensão</button></div></div>' +
        '<label class="f">Mostrar até <span class="hint">(opcional; depois some sozinho)</span><input type="date" id="rcAte"></label></div>' +
      '<div class="err" id="rcErr"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="rcOk" type="button">Enviar</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '640px';
      var seg = function (sel, attr, val) { $$(sel + ' [data-' + attr + ']', m).forEach(function (b) { b.classList.toggle('on', b.dataset[attr] === val); }); };
      var desenharPara = function () {
        $('#rcPara', m).innerHTML = '<button type="button" class="chip' + (ST.todos ? ' on' : '') + '" data-pp="_todos">Todos</button>' + pessoas.map(function (u) { return '<button type="button" class="chip' + (!ST.todos && ST.para.indexOf(u.id) >= 0 ? ' on' : '') + '" data-pp="' + esc(u.id) + '">' + esc(u.nome) + '</button>'; }).join('');
        $$('[data-pp]', m).forEach(function (b) { b.onclick = function () {
          var id = b.dataset.pp;
          if (id === '_todos') { ST.todos = !ST.todos; if (ST.todos) ST.para = []; }
          else { ST.todos = false; var i = ST.para.indexOf(id); if (i >= 0) ST.para.splice(i, 1); else ST.para.push(id); }
          desenharPara();
        }; });
      };
      var desenharCli = function () {
        var box = $('#rcCli', m);
        if (ST.cli) { box.innerHTML = '<div class="inline" style="gap:8px"><span class="tag valido">🔗 ' + esc(ST.cli.nome || 'cliente') + '</span><button type="button" class="btn tiny ghost" id="rcCliX">Trocar / tirar</button></div>'; $('#rcCliX', m).onclick = function () { ST.cli = null; desenharCli(); }; return; }
        box.innerHTML = '<input type="search" id="rcCliQ" placeholder="Digite o nome ou o telefone do cliente" autocomplete="off"><div class="thr-sug" id="rcCliS"></div>';
        var q = $('#rcCliQ', m), sg = $('#rcCliS', m);
        q.oninput = function () {
          var t = semAc(q.value), d = NX.digitos(q.value);
          if (t.trim().length < 2) { sg.innerHTML = ''; return; }
          var l = (S.clientes || []).filter(function (c) { var n = semAc(c.nome); return n.indexOf(t.trim()) >= 0 || (d.length >= 4 && NX.digitos(c.telefone).indexOf(d) >= 0); }).slice(0, 8);
          sg.innerHTML = l.length ? l.map(function (c) { return '<button type="button" data-cs="' + esc(c.id) + '"><b>' + esc(c.nome) + '</b> <span class="muted">' + esc(c.telefone || '') + '</span></button>'; }).join('') : '<span class="muted">Nenhum cliente com esse nome ou telefone.</span>';
          $$('[data-cs]', sg).forEach(function (b) { b.onclick = function () { var c = (S.clientes || []).filter(function (x) { return x.id === b.dataset.cs; })[0]; ST.cli = { id: c.id, nome: c.nome }; if (!ST.para.length && !ST.todos && c.vendedorId && c.vendedorId !== eu()) ST.para = [c.vendedorId]; desenharPara(); desenharCli(); }; });
        };
      };
      var tipo = function (t) {
        ST.tipo = t; seg('#rcTipo', 't', t);
        $('#rcTit', m).textContent = t === 'aviso' ? '📣 Aviso automático' : '✉ Nova mensagem';
        $('#rcSub', m).textContent = t === 'aviso' ? 'Abre como janela para cada pessoa, uma vez, no HUB/CRM, na extensão ou nos dois.' : 'Chega como notificação (sino e notificação do Mac) ou como atividade do BSC.';
        $('#rcSoMsg', m).hidden = t === 'aviso'; $('#rcSoAviso', m).hidden = t !== 'aviso';
      };
      $$('#rcTipo [data-t]', m).forEach(function (b) { b.onclick = function () { tipo(b.dataset.t); }; });
      $$('#rcEnt [data-e]', m).forEach(function (b) { b.onclick = function () { ST.entrega = b.dataset.e; seg('#rcEnt', 'e', ST.entrega); $('#rcAtv', m).hidden = ST.entrega !== 'atividade'; }; });
      $$('#rcOnde [data-o]', m).forEach(function (b) { b.onclick = function () { ST.onde = b.dataset.o; seg('#rcOnde', 'o', ST.onde); }; });
      seg('#rcEnt', 'e', ST.entrega); seg('#rcOnde', 'o', ST.onde);
      if (ST.cli) $('#rcBsc', m).value = 'vendas'; else $('#rcBsc', m).value = 'lideranca';
      $('#rcImg', m).onchange = function () {
        var f = this.files && this.files[0], v = $('#rcImgV', m); ST.img = null; v.innerHTML = '';
        if (!f) return;
        v.innerHTML = '<span class="muted">Preparando…</span>';
        reduzirImagem(f).then(function (x) { ST.img = x; v.innerHTML = '<img src="' + x.dataUrl + '" alt="">'; }).catch(function (e) { v.innerHTML = '<span class="err">' + esc(e.message) + '</span>'; });
      };
      tipo(ST.tipo); desenharPara(); desenharCli();
      setTimeout(function () { $('#rcTexto', m).focus(); }, 60);
      $('#rcOk', m).onclick = function () {
        var b = this, err = $('#rcErr', m);
        var d = { tipo: ST.tipo, titulo: $('#rcTitulo', m).value, texto: $('#rcTexto', m).value, link: $('#rcLink', m).value.trim(), paraTodos: ST.todos, para: ST.para };
        if (ST.tipo === 'aviso') { d.onde = ST.onde; d.ate = $('#rcAte', m).value; }
        else { d.entrega = ST.entrega; d.clienteId = ST.cli ? ST.cli.id : ''; d.bsc = $('#rcBsc', m).value; d.prazo = $('#rcPrazo', m).value; }
        if (!d.paraTodos && !d.para.length) { err.textContent = 'Escolha para quem vai (ou “Todos”).'; return; }
        if (d.texto.trim().length < 2 && !ST.img) { err.textContent = 'Escreva a mensagem.'; return; }
        b.disabled = true; err.textContent = '';
        var dados = { recado: d }; if (ST.img) { dados.base64 = ST.img.base64; dados.tipoArquivo = ST.img.tipo; dados.nomeArquivo = ST.img.nome; }
        NX.api('recadoEnviar', dados).then(function (r) {
          trocarRecados(r.recados); fechar();
          NX.toast(ST.tipo === 'aviso' ? 'Aviso automático criado' : d.entrega === 'atividade' ? 'Mensagem enviada como atividade' : 'Mensagem enviada');
          if (d.entrega === 'atividade' && NX.buscarNovidades) NX.buscarNovidades();
          redesenhar();
        }).catch(function (e) { b.disabled = false; err.textContent = e.message; });
      };
    });
};
/* botão grande ✉ acima da lâmpada (só Diretoria) */
NX.botaoRecado = function () {
  if (!S.user || !NX.eDiretor() || document.getElementById('nxRecado')) return;
  var b = document.createElement('button'); b.id = 'nxRecado'; b.type = 'button'; b.className = 'nx-recado'; b.title = 'Mandar mensagem ou aviso (Threads)'; b.innerHTML = '✉';
  document.body.appendChild(b);
  b.onclick = function () { NX.novoRecado({}); };
};

/* ---------- avisos automáticos: janela no HUB/CRM ---------- */
NX.mostrarAvisos = function (lista) {
  if (document.querySelector('.thr-aviso') || NX.verComo() || !lista || !lista.length) return;
  var r = lista[0];
  NX.notificar('aviso-' + r.id, '📣 ' + (r.titulo || 'Aviso da Diretoria'), r.texto || '');
  NX.modal('<div class="modal-h"><div><h2>📣 ' + esc(r.titulo || 'Aviso da Diretoria') + '</h2><p>' + esc(r.por || '') + ' · ' + quandoHora(r.em) + '</p></div></div>' +
    '<div class="modal-b">' + (r.texto ? '<div class="thr-txt" style="font-size:15px">' + esc(r.texto).replace(/\n/g, '<br>') + '</div>' : '') + (r.imagem ? '<div class="thr-img" id="avImg"></div>' : '') +
    (r.link ? '<p><a href="' + esc(r.link) + '" target="_blank" rel="noopener">Abrir link</a></p>' : '') + '</div>' +
    '<div class="modal-f"><button class="btn primary" id="avOk" type="button">Entendi</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '560px'; m.classList.add('thr-aviso');
      if (r.imagem) verImagem(r.id, $('#avImg', m));
      $('#avOk', m).onclick = function () { fechar(); NX.marcarRecadoVisto([r.id]); S.avisos = (S.avisos || []).filter(function (x) { return x.id !== r.id; }); setTimeout(function () { NX.mostrarAvisos(S.avisos); }, 400); };
    });
};

/* trocar de página fecha as janelas abertas: o aviso ainda não lido volta a aparecer */
window.addEventListener('hashchange', function () { setTimeout(function () { if (S.user && (S.avisos || []).length) NX.mostrarAvisos(S.avisos); }, 400); });

/* ---------- notificações do Mac (Notification API) ---------- */
function chaveNot() { return 'nx-notificados-' + eu() + (S.demo ? '-demo' : ''); }
function notificados() { try { return JSON.parse(localStorage.getItem(chaveNot()) || '[]'); } catch (e) { return []; } }
NX.notifSuportada = function () { return 'Notification' in window; };
NX.notifEstado = function () { return NX.notifSuportada() ? Notification.permission : 'indisponivel'; };
NX.pedirNotificacoes = function () {
  if (!NX.notifSuportada() || Notification.permission !== 'default') return Promise.resolve(NX.notifEstado());
  try { var p = Notification.requestPermission(function () { if (NX.atualizarBarra) NX.atualizarBarra(); }); return p && p.then ? p.then(function (x) { if (NX.atualizarBarra) NX.atualizarBarra(); return x; }) : Promise.resolve(); } catch (e) { return Promise.resolve(); }
};
/* mostra uma notificação (uma vez por id) */
NX.notificar = function (id, titulo, corpo, aoClicar) {
  if (!NX.notifSuportada() || Notification.permission !== 'granted' || NX.verComo()) return false;
  var ja = notificados(); if (ja.indexOf(id) >= 0) return false;
  ja.push(id); try { localStorage.setItem(chaveNot(), JSON.stringify(ja.slice(-400))); } catch (e) {}
  try {
    var n = new Notification(titulo, { body: String(corpo || '').slice(0, 220), tag: id, icon: 'extensao-whatsapp/icone128.png', silent: false });
    n.onclick = function () { window.focus(); try { n.close(); } catch (e) {} if (aoClicar) aoClicar(); };
    return true;
  } catch (e) { return false; }
};
/* alertas novos do sino viram notificação; na 1ª vez (logo depois de entrar) só guarda o que já existia */
NX.notificarAlertas = function (lista, primeira) {
  if (!NX.notifSuportada() || Notification.permission !== 'granted') return;
  if (primeira) {
    var ja = notificados(), novos = lista.filter(function (x) { return ja.indexOf(x.id) < 0; });
    /* mensagens da Diretoria ainda não lidas notificam mesmo assim (até 3) */
    novos.filter(function (x) { return x.rec; }).slice(0, 3).forEach(function (x) { NX.notificar(x.id, x.t, x.s, x.clique); });
    try { localStorage.setItem(chaveNot(), JSON.stringify(ja.concat(novos.map(function (x) { return x.id; })).slice(-400))); } catch (e) {}
    return;
  }
  lista.slice(0, 5).forEach(function (x) { NX.notificar(x.id, x.t, x.s, x.clique); });
};
/* o navegador só deixa pedir a permissão depois de um clique: pede no 1º clique depois de entrar */
document.addEventListener('pointerdown', function () { if (S.user && !NX.verComo()) NX.pedirNotificacoes(); }, { once: true });

/* ---------- organizar o menu lateral (Diretoria; vale para todos) ---------- */
NX.organizarMenu = function () {
  var M = NX.menuSetores(), rotas = NX.ROTAS;
  var nome = function (id) { if (id === '_solicitacoes') return 'Solicitações Sistema SOMMAR'; var r = rotas.filter(function (x) { return x.id === id; })[0]; return r ? r.t : id; };
  NX.modal('<div class="modal-h"><div><h2>✎ Organizar o menu lateral</h2><p>Arraste os itens (ou use as setas) para mudar a ordem e o setor. Vale para todos; cada pessoa só vê o que tem acesso.</p></div><button class="btn ghost small" data-fechar>Fechar</button></div>' +
    '<div class="modal-b"><div id="omL" class="om-l"></div><button type="button" class="btn add small" id="omNovo" style="margin-top:10px">+ Novo setor</button><div class="err" id="omE"></div></div>' +
    '<div class="modal-f"><button class="btn ghost" id="omPad" type="button" style="margin-right:auto">Voltar ao padrão</button><button class="btn ghost" data-fechar>Cancelar</button><button class="btn primary" id="omOk" type="button">Salvar menu</button></div>',
    function (m, fechar) {
      m.style.maxWidth = '640px';
      var arr = null;
      var desenhar = function () {
        $('#omL', m).innerHTML = M.map(function (g, gi) {
          return '<div class="om-g" data-gi="' + gi + '"><div class="om-gh" draggable="true" data-dg="' + gi + '"><span class="om-al" title="Arrastar o setor">⠿</span><input type="text" value="' + esc(g.t) + '" data-gt="' + gi + '">' +
            '<button type="button" class="om-b" data-gu="' + gi + '" title="Subir o setor">↑</button><button type="button" class="om-b" data-gd="' + gi + '" title="Descer o setor">↓</button>' + (!g.itens.length ? '<button type="button" class="om-b" data-gx="' + gi + '" title="Apagar setor vazio">✕</button>' : '') + '</div>' +
            '<div class="om-is" data-drop="' + gi + '">' + g.itens.map(function (id, ii) {
              return '<div class="om-i" draggable="true" data-di="' + gi + ':' + ii + '"><span class="om-al">⠿</span><span class="om-n">' + esc(nome(id)) + '</span>' +
                '<button type="button" class="om-b" data-iu="' + gi + ':' + ii + '" title="Subir">↑</button><button type="button" class="om-b" data-id="' + gi + ':' + ii + '" title="Descer">↓</button>' +
                '<select data-is="' + gi + ':' + ii + '" title="Mudar de setor">' + M.map(function (x, xi) { return '<option value="' + xi + '"' + (xi === gi ? ' selected' : '') + '>' + esc(x.t) + '</option>'; }).join('') + '</select></div>';
            }).join('') + (!g.itens.length ? '<div class="muted om-vazio">Solte itens aqui</div>' : '') + '</div></div>';
        }).join('');
        var par = function (s) { return s.split(':').map(Number); };
        var mover = function (gi, ii, gj, ij) { var it = M[gi].itens.splice(ii, 1)[0]; if (ij == null || ij > M[gj].itens.length) ij = M[gj].itens.length; M[gj].itens.splice(ij, 0, it); desenhar(); };
        $$('[data-gt]', m).forEach(function (i) { i.oninput = function () { M[+i.dataset.gt].t = i.value; }; });
        $$('[data-gu]', m).forEach(function (b) { b.onclick = function () { var i = +b.dataset.gu; if (i > 0) { M.splice(i - 1, 0, M.splice(i, 1)[0]); desenhar(); } }; });
        $$('[data-gd]', m).forEach(function (b) { b.onclick = function () { var i = +b.dataset.gd; if (i < M.length - 1) { M.splice(i + 1, 0, M.splice(i, 1)[0]); desenhar(); } }; });
        $$('[data-gx]', m).forEach(function (b) { b.onclick = function () { M.splice(+b.dataset.gx, 1); desenhar(); }; });
        $$('[data-iu]', m).forEach(function (b) { b.onclick = function () { var p = par(b.dataset.iu); if (p[1] > 0) mover(p[0], p[1], p[0], p[1] - 1); else if (p[0] > 0) mover(p[0], p[1], p[0] - 1, null); }; });
        $$('[data-id]', m).forEach(function (b) { b.onclick = function () { var p = par(b.dataset.id); if (p[1] < M[p[0]].itens.length - 1) mover(p[0], p[1], p[0], p[1] + 1); else if (p[0] < M.length - 1) mover(p[0], p[1], p[0] + 1, 0); }; });
        $$('[data-is]', m).forEach(function (s) { s.onchange = function () { var p = par(s.dataset.is); mover(p[0], p[1], +s.value, null); }; });
        /* arrastar e soltar */
        $$('[data-di]', m).forEach(function (el) {
          el.addEventListener('dragstart', function (e) { arr = { item: el.dataset.di }; el.classList.add('arrastando'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', el.dataset.di); } catch (x) {} });
          el.addEventListener('dragend', function () { el.classList.remove('arrastando'); });
          el.addEventListener('dragover', function (e) { if (arr && arr.item) { e.preventDefault(); el.classList.add('sobre'); } });
          el.addEventListener('dragleave', function () { el.classList.remove('sobre'); });
          el.addEventListener('drop', function (e) { e.preventDefault(); e.stopPropagation(); if (!arr || !arr.item) return; var de = par(arr.item), para = par(el.dataset.di); arr = null; if (de[0] === para[0] && de[1] < para[1]) para[1]--; mover(de[0], de[1], para[0], para[1]); });
        });
        $$('[data-drop]', m).forEach(function (z) {
          z.addEventListener('dragover', function (e) { if (arr && arr.item) e.preventDefault(); });
          z.addEventListener('drop', function (e) { e.preventDefault(); if (!arr || !arr.item) return; var de = par(arr.item); arr = null; mover(de[0], de[1], +z.dataset.drop, null); });
        });
        $$('[data-dg]', m).forEach(function (el) {
          el.addEventListener('dragstart', function (e) { if (e.target.tagName === 'INPUT') return; arr = { setor: +el.dataset.dg }; try { e.dataTransfer.setData('text/plain', 's'); } catch (x) {} });
          el.addEventListener('dragover', function (e) { if (arr && arr.setor != null) e.preventDefault(); });
          el.addEventListener('drop', function (e) { e.preventDefault(); if (!arr || arr.setor == null) return; var de = arr.setor, para = +el.dataset.dg; arr = null; if (de !== para) { M.splice(para, 0, M.splice(de, 1)[0]); desenhar(); } });
        });
      };
      desenhar();
      $('#omNovo', m).onclick = function () { M.push({ id: 's' + Date.now().toString(36), t: 'Novo setor', itens: [] }); desenhar(); };
      var salvar = function (menu, b) {
        b.disabled = true;
        NX.api('salvarMenu', { menu: menu }).then(function (r) { S.cfg = window.NX_CALC.mesclar(r.config); fechar(); NX.toast('Menu salvo'); NX.remontarCasca(); })
          .catch(function (e) { b.disabled = false; $('#omE', m).textContent = e.message; });
      };
      $('#omOk', m).onclick = function () { salvar({ setores: M.map(function (g) { return { id: g.id, t: g.t.trim() || 'Sem nome', itens: g.itens }; }) }, this); };
      $('#omPad', m).onclick = function () { if (confirm('Voltar o menu à ordem padrão?')) salvar(null, this); };
    });
};
})();
