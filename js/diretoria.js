/* Sistema Nanolux · SOMMAR — Painel da Diretoria */
(function () {
'use strict';
var NX = window.NX, C = window.NX_CALC, S = NX.S;
var $ = NX.$, $$ = NX.$$, esc = NX.esc, num = NX.num, f2 = NX.f2;

var cfg;
var ACEITA = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.svg,.mp4,.mov,.webm,.m4v,.mp3,.wav,.m4a,.zip,.rar,.txt,.csv,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.ai,.eps,.psd,.cdr';
function dobra(id, titulo, sub, corpo, aberto) {
  return '<details class="card fold" data-fold="' + id + '"' + (aberto ? ' open' : '') + '><summary><h2>' + titulo + (sub ? ' <span class="opt">' + sub + '</span>' : '') + '</h2></summary><div class="fold-b">' + corpo + '</div></details>';
}
/* Banco Supabase (etapa 2): copia clientes e CRM para conferir. Nada muda no que o HUB mostra. */
function editorBanco(el) {
  if (!el) return;
  function quando(iso) { return iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca'; }
  function desenhar(r, extra) {
    var t = r.tabelas || [];
    el.innerHTML = '<p class="muted" style="margin:0 0 10px;font-size:12.5px">Cópia dos clientes e do CRM para o banco novo, só para conferir os números. O HUB continua usando a planilha.</p>' +
      (r.temChave ? '' :
        '<div class="grid"><label class="f full">Chave secret do Supabase <span class="hint">(Project Settings → API Keys → Secret keys; começa com sb_secret_)</span><input type="password" id="bChave" autocomplete="off" placeholder="sb_secret_…"></label>' +
        '<div class="full inline" style="justify-content:flex-end"><button class="btn dark small" id="bChaveOk" type="button">Salvar chave</button></div></div>' +
        '<p class="muted" style="font-size:12px">A chave fica guardada só no Apps Script. Ela não aparece de novo aqui nem vai para o site.</p>') +
      (r.temChave ? '<div class="inline" style="justify-content:space-between;margin-bottom:10px"><span class="muted" style="font-size:12.5px">Última cópia: ' + esc(quando(r.ultimaCopia)) + (extra ? ' · ' + esc(extra) : '') + '</span>' +
        '<button class="btn dark small" id="bCopiar" type="button">Copiar para o banco</button></div>' +
        '<table class="tbl" style="width:100%;font-size:13px"><thead><tr><th style="text-align:left">Aba</th><th>Planilha</th><th>Banco</th><th></th></tr></thead><tbody>' +
        t.map(function (x) { var ok = x.banco === x.planilha; return '<tr><td>' + esc(x.aba) + '</td><td style="text-align:center">' + x.planilha + '</td><td style="text-align:center">' + (x.banco == null ? '—' : x.banco) + '</td><td>' + (x.banco == null ? '' : ok ? '✓' : '<b style="color:#b45309">diferente</b>') + '</td></tr>'; }).join('') +
        '</tbody></table>' : '') +
      '<div class="err" id="bErr"></div>';
    var bk = $('#bChaveOk', el);
    if (bk) bk.onclick = function () { bk.disabled = true; NX.api('supaSalvarChave', { chave: $('#bChave', el).value }).then(function (r2) { NX.toast('Chave salva'); desenhar(r2); }).catch(function (e) { bk.disabled = false; $('#bErr', el).textContent = e.message; }); };
    var bc = $('#bCopiar', el);
    if (bc) bc.onclick = function () { bc.disabled = true; bc.textContent = 'Copiando… (pode levar 1 a 2 min)'; NX.api('supaCopiar', {}).then(function (r2) { NX.toast('Cópia feita em ' + r2.segundos + ' s'); desenhar(r2, r2.logins ? r2.logins + ' login(s) criado(s)' : ''); }).catch(function (e) { bc.disabled = false; bc.textContent = 'Copiar para o banco'; $('#bErr', el).textContent = e.message; }); };
  }
  NX.api('supaStatus', {}).then(function (r) { desenhar(r); }).catch(function (e) { el.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
}
NX.paginas.diretoria = function (view) {
  if (!NX.eDiretor()) return NX.ir('inicio');
  cfg = JSON.parse(JSON.stringify(S.cfg));
  var mods = C.CONFIG_PADRAO.modulos;
  view.innerHTML = '<div class="page"><div class="page-head"><div><h1>Painel da Diretoria</h1><div class="sub">Usuários e acessos, textos da proposta, materiais e solicitações. Preços, m² mínimo, comissões e taxas ficam em <a href="#/tabelas">Tabelas e comissões</a>.</div></div>' +
      '<div class="actions"><a class="btn ghost" href="#/tabelas">' + NX.IC.tabelas + ' Tabelas e comissões</a></div></div>' +
    '<div class="dir-grid"><div style="display:flex;flex-direction:column;gap:16px">' +
      dobra('usuarios', 'Usuários e acessos', 'vendedores, representantes e Diretoria',
        '<div id="dUsers"></div>' +
        '<div class="cbox u-form" style="margin-top:12px"><h3 id="uTit">Novo acesso</h3><div class="grid"><input type="hidden" id="uId">' +
          '<label class="f">Nome<input type="text" id="uNome" autocomplete="off"></label>' +
          '<label class="f">Tipo de acesso<select id="uPapel"><option value="vendedor">Vendedor(a)</option><option value="representante">Representante comercial</option><option value="diretor">Diretoria (acesso total)</option></select></label>' +
          '<label class="f">Login <span class="hint">(vazio = gerado pelo nome)</span><input type="text" id="uLogin" autocomplete="off" placeholder="nome.sobrenome"></label>' +
          '<label class="f">Senha <span class="hint" id="uPinHint">(mínimo 4 caracteres)</span><input type="password" id="uPin" autocomplete="new-password"></label>' +
          '<label class="f">CPF<input type="text" id="uCpf" inputmode="numeric" placeholder="000.000.000-00" autocomplete="off"></label>' +
          '<label class="f">E-mail<input type="email" id="uEmail" autocomplete="off"></label>' +
          '<label class="f" id="uPerfilBox">Perfil comercial <span class="hint">(tabelas de m² e comissão)</span><select id="uPerfil">' + Object.keys(cfg.perfis).map(function (k) { return '<option value="' + esc(k) + '">' + esc(cfg.perfis[k].nome || k) + '</option>'; }).join('') + '</select></label>' +
          '<label class="chk" style="align-self:end;padding-bottom:10px"><input type="checkbox" id="uAtivo" checked> Ativo</label>' +
          '<div class="full" id="uAcessos"><div class="sec-t">Pode acessar</div><div class="acc" id="uMods">' + Object.keys(mods).map(function (k) { return '<label class="chk"><input type="checkbox" data-umod="' + k + '"> ' + esc(mods[k]) + '</label>'; }).join('') + '</div>' +
            '<div class="sec-t">Tipos de orçamento</div><div class="acc" id="uTipos">' + C.TIPOS.map(function (k) { return '<label class="chk"><input type="checkbox" data-utipo="' + k + '"> ' + esc(cfg.tipos[k].nome) + '</label>'; }).join('') + '</div>' +
            '<div class="sec-t">Comissão</div><div class="acc"><label class="chk"><input type="radio" name="uCom" value="perfil" checked> Regras do perfil</label><label class="chk"><input type="radio" name="uCom" value="propria"> Regras próprias desta pessoa</label></div>' +
            '<div id="uRegras" style="margin-top:8px" hidden></div></div>' +
          '<div class="full inline" style="justify-content:flex-end"><button class="btn ghost small" id="uLimpar" type="button">Limpar</button><button class="btn dark small" id="uSalvar" type="button">Salvar acesso</button></div>' +
          '<div class="err full" id="uErr"></div></div></div>', true) +
      dobra('metasv', 'Metas de vendas', 'da equipe e de cada pessoa', '<div id="dMetas"><p class="muted">Carregando…</p></div>', true) +
      dobra('crmcfg', 'Atividades do CRM', 'tipos de atividade, status e passos de cada fase, horário comercial', '<div id="dCrmCfg"><p class="muted">Carregando…</p></div>', true) +
      dobra('kpi', 'KPIs de análise', 'campos que o vendedor preenche na análise do negócio', '<div id="dKpi"><p class="muted">Carregando…</p></div>', true) +
      dobra('textos', 'Textos padrão da proposta', 'projeto para cliente final',
        '<p class="muted" style="margin:0 0 12px;font-size:12.5px">Preenchem cada orçamento novo de cliente final. O vendedor ainda pode ajustar em “Mais opções” e usar “restaurar padrão”. Os textos de kit e de estoque ficam em Tabelas e comissões → Tipos de orçamento.</p><div class="grid">' +
        '<label class="f full">Texto de apresentação (quadro cinza da pág. 1)<textarea id="tIntro" rows="6"></textarea></label>' +
        '<label class="f full">Observações do projeto<textarea id="tObs" rows="5"></textarea></label>' +
        '<label class="f full">Pagamento (resumo)<input type="text" id="tPagR"></label>' +
        '<label class="f full">Pagamento (detalhes)<textarea id="tPagD" rows="2"></textarea></label>' +
        '<label class="f">Prazo estimado para conclusão do projeto<input type="text" id="tPrazo"></label>' +
        '<label class="f">Modalidade de execução<input type="text" id="tExec"></label>' +
        '<div class="f full">Turnos marcados por padrão<div class="chips"><label class="chk"><input type="checkbox" data-tturno="Manhã"> Manhã</label><label class="chk"><input type="checkbox" data-tturno="Tarde"> Tarde</label><label class="chk"><input type="checkbox" data-tturno="Noite"> Noite</label></div></div>' +
        '<label class="f full">Informações gerais da pág. 2 <span class="hint">(uma por linha; a validade, os turnos e a execução entram sozinhos)</span><textarea id="tInfos" rows="3"></textarea></label>' +
        '<div class="full" style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-top:4px">Exemplos que aparecem nos campos vazios</div>' +
        '<label class="f">Projeto<input type="text" id="tExProj"></label><label class="f">Local<input type="text" id="tExLocal"></label>' +
        '<label class="f">Área / referência do item<input type="text" id="tExArea"></label><label class="f">Nome do desconto<input type="text" id="tExDesc"></label>' +
        '</div>', false) +
      dobra('condicoes', 'Condições de pagamento prontas', 'botões da calculadora da proposta',
        '<p class="muted" style="margin:0 0 12px;font-size:12.5px">Cada condição preenche o resumo e o detalhe do pagamento no PDF e a simulação. Marque em que tipos de orçamento ela aparece.</p><div id="dConds"></div><button class="btn add small" id="dCondAdd" type="button" style="margin-top:8px">+ Condição</button>', false) +
      dobra('motivos', 'Motivos de exclusão de orçamento', '',
        '<p class="muted" style="margin:0 0 12px;font-size:12.5px">Aparecem como opções quando alguém exclui um orçamento. Um por linha. A opção “Outro (escrever)” sempre aparece no fim.</p><label class="f full"><textarea id="dMotivos" rows="5" placeholder="Proposta repetida"></textarea></label>', false) +
      dobra('links', 'Links', 'Asana, WhatsApp e notas fiscais', '<div class="grid">' +
        '<label class="f full">Asana da SOMMAR (botão do menu)<input type="url" id="dAsana" placeholder="https://app.asana.com/…"></label>' +
        '<label class="f full">WhatsApp do botão “negociar” no PDF <span class="hint">(só números, com DDI)</span><input type="text" inputmode="numeric" id="dWa"></label>' +
        '<label class="f full">Emissor de NFS-e <span class="hint">(abre ao emitir a nota)</span><input type="url" id="dNfse" placeholder="https://www.nfse.gov.br/EmissorNacional"></label>' +
        '<label class="f full">WhatsApp para cobrar notas fiscais <span class="hint">(link do grupo, ex.: https://chat.whatsapp.com/…, ou número com DDI)</span><input type="text" id="dWaNF" placeholder="https://chat.whatsapp.com/…"></label></div>', false) +
      dobra('empresa', 'Dados da empresa', 'emitente no PDF de faturamento', '<div class="grid">' +
        '<label class="f full">Razão social<input type="text" data-emp="razao"></label><label class="f">CNPJ<input type="text" data-emp="cnpj"></label><label class="f">Telefone<input type="text" data-emp="telefone"></label>' +
        '<label class="f">E-mail<input type="text" data-emp="email"></label><label class="f">Site<input type="text" data-emp="site"></label><label class="f full">Endereço <span class="hint">(opcional)</span><input type="text" data-emp="endereco"></label></div>', false) +
    '</div><div style="display:flex;flex-direction:column;gap:16px">' +
      dobra('banco', 'Banco de dados (Supabase)', 'migração em teste: a planilha continua sendo a oficial', '<div id="dBanco"><p class="muted">Carregando…</p></div>', false) +
      dobra('corr', 'Solicitações Sistema SOMMAR', '<span id="dCorrN"></span>', '<div id="dCorr"></div>', true) +
      dobra('materiais', 'Materiais (biblioteca)', 'seções, subdivisões, arquivos, vídeos e links',
        '<p class="muted" style="margin:0 0 12px;font-size:12.5px">Os arquivos ficam numa pasta do seu Google Drive (“Nanolux · Materiais em PDF”). Vendedores e representantes baixam em <a href="#/materiais">Marketing e materiais</a>. Os <b>PDFs</b> também podem entrar no PDF completo da proposta e no PDF de faturamento (seção “Documentos do faturamento” já vem marcada). Vídeos grandes: envie para o Google Drive ou YouTube e cadastre o <b>link</b>.</p>' +
        '<div class="sub-sec" style="margin-top:0"><b>Seções e subdivisões</b> <span class="muted">(nomes e “sugerido para” são salvos em Salvar configurações)</span><div id="dEsp" class="esp-list"></div>' +
          '<div class="inline" style="margin-top:8px"><button class="btn add small" id="dSecAdd" type="button">+ Seção</button></div></div>' +
        '<div class="up-box"><div class="grid"><label class="f">Enviar<select id="mTipo"><option value="material">Arquivos (PDF, imagem, vídeo, documento…)</option><option value="link">Link (vídeo no YouTube, Google Drive…)</option><option value="capa">Capa do PDF da proposta (PDF)</option></select></label>' +
        '<label class="f">Subdivisão<select id="mEsp"></select></label>' +
        '<label class="f" id="mArqBox">Arquivos<input type="file" id="mArq" accept="' + ACEITA + '" multiple></label>' +
        '<label class="f" id="mLinkNomeBox" hidden>Nome<input type="text" id="mLinkNome" placeholder="Ex.: Vídeo de aplicação em condomínio"></label>' +
        '<label class="f full" id="mLinkBox" hidden>Link<input type="url" id="mLinkUrl" placeholder="https://drive.google.com/… ou https://youtu.be/…"></label>' +
        '<label class="f full">Descrição <span class="hint">(opcional, aparece para quem baixa)</span><input type="text" id="mDesc" maxlength="300" placeholder="Ex.: versão para WhatsApp, 1080×1920"></label></div>' +
        '<div class="inline" style="justify-content:space-between;margin-top:10px"><span class="muted" id="mMsg" style="font-size:12.5px">Até ~25 MB por arquivo.</span><button class="btn dark small" id="mEnviar" type="button" disabled>Enviar</button></div></div>' +
        '<div id="dMats" style="margin-top:12px"></div>', false) +
    '</div></div>' +
    '<div class="savebar"><div class="inner"><span class="muted" id="dMsg" style="font-size:12.5px">Textos padrão, motivos e links.</span><button class="btn primary" id="dSalvar" type="button">Salvar configurações</button></div></div></div>';
  NX.dobras(view, 'diretoria');
  organizarAbas(view);
  editorMetas($('#dMetas'));
  editorBanco($('#dBanco'));
  editorKpi($('#dKpi'));
  var emp = cfg.empresa || C.CONFIG_PADRAO.empresa; $$('[data-emp]').forEach(function (i) { i.value = emp[i.dataset.emp] || ''; });
  $('#dAsana').value = cfg.asanaUrl || ''; $('#dWa').value = cfg.whatsapp || ''; $('#dNfse').value = cfg.nfseUrl || ''; $('#dWaNF').value = cfg.whatsappNF || '';
  var tx = cfg.textos || {};
  $('#tIntro').value = tx.intro || ''; $('#tObs').value = tx.obs || ''; $('#tPagR').value = tx.pagResumo || ''; $('#tPagD').value = tx.pagDetalhe || '';
  $('#tPrazo').value = tx.prazo || ''; $('#tExec').value = tx.execucao || ''; $('#tInfos').value = (tx.infos || []).join('\n');
  $('#dMotivos').value = (cfg.motivosExclusao || C.CONFIG_PADRAO.motivosExclusao || []).join('\n');
  $('#tExProj').value = tx.exProjeto || ''; $('#tExLocal').value = tx.exLocal || ''; $('#tExArea').value = tx.exArea || ''; $('#tExDesc').value = tx.exDesconto || '';
  $$('[data-tturno]').forEach(function (c) { c.checked = (tx.turnos || []).indexOf(c.dataset.tturno) >= 0; });
  usuarios(); materiais(); correcoes(); limparU(); condicoes(); espacos(); modoEnvio();
  $('#dConds').addEventListener('click', function (e) { var b = e.target.closest('[data-cdel]'); if (b) { lerCond(); cfg.condicoes.splice(+b.dataset.cdel, 1); condicoes(); } });
  $('#dCondAdd').onclick = function () { lerCond(); cfg.condicoes.push({ id: 'c' + Math.random().toString(36).slice(2, 7), nome: 'Nova condição', resumo: '', detalhe: '', formas: [], tipos: C.TIPOS.slice() }); condicoes(); };
  $('#dSecAdd').onclick = function () { lerEsp(); cfg.materiaisSecoes.push({ id: 's' + Math.random().toString(36).slice(2, 7), nome: 'Nova seção' }); espacos(); var l = $$('#dEsp [data-sn]').pop(); if (l) { l.focus(); l.select(); } };
  $('#dEsp').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edel != null) { lerEsp(); var x = cfg.materiaisEspacos[+b.dataset.edel]; if (S.materiais.some(function (m) { return m.espaco === x.id; }) && !confirm('Há materiais nesta subdivisão. Remover? Os arquivos continuam na biblioteca, em “Outros materiais”.')) return; cfg.materiaisEspacos.splice(+b.dataset.edel, 1); espacos(); }
    else if (b.dataset.eup != null) { $('#mEsp').value = b.dataset.eup; if ($('#mTipo').value === 'capa') { $('#mTipo').value = 'material'; modoEnvio(); } if ($('#mTipo').value === 'link') $('#mLinkUrl').focus(); else $('#mArq').click(); }
    else if (b.dataset.espadd != null) { lerEsp(); cfg.materiaisEspacos.push({ id: 'e' + Math.random().toString(36).slice(2, 7), nome: 'Nova subdivisão', secao: b.dataset.espadd }); espacos(); var ins = $$('#dEsp [data-sec="' + b.dataset.espadd + '"] [data-en]'); var l = ins[ins.length - 1]; if (l) { l.focus(); l.select(); } }
    else if (b.dataset.sdel != null) {
      lerEsp(); var sc = cfg.materiaisSecoes[+b.dataset.sdel], filhos = cfg.materiaisEspacos.filter(function (x) { return x.secao === sc.id; });
      if (filhos.length && !confirm('Remover a seção “' + sc.nome + '” e as ' + filhos.length + ' subdivisões dela? Os arquivos continuam na biblioteca, em “Outros materiais”.')) return;
      cfg.materiaisEspacos = cfg.materiaisEspacos.filter(function (x) { return x.secao !== sc.id; }); cfg.materiaisSecoes.splice(+b.dataset.sdel, 1); espacos();
    }
  });
  $('#dEsp').addEventListener('change', function (e) { if (e.target.dataset.es != null) { lerEsp(); espacos(); } });
  $('#mTipo').addEventListener('change', modoEnvio);
  $('#mLinkUrl').addEventListener('input', function () { $('#mEnviar').disabled = !/^https:\/\/\S+$/i.test(this.value.trim()); });
  $('#mArq').onchange = function () { $('#mEnviar').disabled = !this.files.length; $('#mMsg').textContent = this.files.length ? this.files.length + ' arquivo(s) selecionado(s)' : 'Até ~25 MB por arquivo.'; };
  $('#mEnviar').onclick = enviarMateriais;
  $('#dMats').addEventListener('click', acaoMaterial);
  $('#dMats').addEventListener('change', function (e) {
    var row = e.target.closest('[data-mid]'); if (!row) return;
    var id = row.dataset.mid, k = e.target.dataset.mk, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    var dados = { id: id }; dados[k] = v;
    NX.api('salvarMaterial', dados).then(function (r) { trocarMat(r.material); NX.toast('Material atualizado'); }).catch(function (er) { NX.toast(er.message, true); materiais(); });
  });
  $('#dCorr').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cid]'); if (!b) return;
    if (b.dataset.st === 'resolvida') return NX.responderCorrecao(b.dataset.cid, correcoes);
    b.disabled = true;
    NX.api('atualizarCorrecao', { id: b.dataset.cid, status: b.dataset.st }).then(function (r) {
      var i = S.correcoes.findIndex(function (x) { return x.id === r.correcao.id; }); S.correcoes[i] = r.correcao; correcoes(); NX.badgeCorrecoes();
    }).catch(function (er) { b.disabled = false; NX.toast(er.message, true); });
  });
  $('#dSalvar').onclick = salvarCfg;
  $('#uSalvar').onclick = salvarUsuario;
  $('#uLimpar').onclick = limparU;
  $('#uPapel').onchange = function () { var r = this.value === 'representante'; $('#uPerfil').value = r ? 'representante' : 'vendedor'; acessosDoPerfil(); visU(); };
  $('#uPerfil').onchange = acessosDoPerfil;
  $$('[name="uCom"]').forEach(function (r) { r.onchange = function () { if (this.value === 'propria' && !$('#uRegras').innerHTML) { $('#uRegras').innerHTML = NX.regras.html(JSON.parse(JSON.stringify(NX.perfil({ perfil: $('#uPerfil').value }).regras || []))); } visU(); }; });
  NX.regras.ligar($('#uRegras'));
  $('#uCpf').addEventListener('input', function () { var d = NX.digitos(this.value).slice(0, 11); this.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2'); });
  $('#dUsers').addEventListener('click', function (e) { var b = e.target.closest('[data-uedit]'); if (!b) return; var u = S.users.filter(function (x) { return x.id === b.dataset.uedit; })[0]; if (u) editarU(u); });
  if (NX.crmEditor) NX.crmEditor($('#dCrmCfg'));
};
/* ---------- sub-abas e subpastas do Painel da Diretoria ---------- */
var ABAS_DIR = [
  { id: 'comercial', t: 'Metas, atividades e KPIs', pastas: [['Metas de vendas', ['metasv']], ['Atividades', ['crmcfg']], ['KPIs de análise', ['kpi']]] },
  { id: 'pessoas', t: 'Pessoas e acessos', pastas: [['Usuários', ['usuarios']]] },
  { id: 'proposta', t: 'Proposta', pastas: [['Textos', ['textos']], ['Pagamento', ['condicoes']], ['Exclusão de orçamento', ['motivos']]], salvar: true },
  { id: 'empresa', t: 'Empresa e links', pastas: [['Empresa', ['empresa']], ['Links', ['links']]], salvar: true },
  { id: 'materiais', t: 'Materiais', pastas: [['Biblioteca', ['materiais']]], salvar: true },
  { id: 'solic', t: 'Solicitações', pastas: [['Solicitações Sistema SOMMAR', ['corr']]] }
];
function organizarAbas(view) {
  var grade = $('.dir-grid', view); if (!grade) return;
  var q = new URLSearchParams((location.hash.split('?')[1]) || ''), atual = q.get('aba');
  if (!atual) try { atual = localStorage.getItem('nx_dir_aba'); } catch (e) {}
  if (!ABAS_DIR.some(function (a) { return a.id === atual; })) atual = ABAS_DIR[0].id;
  var barra = document.createElement('div'); barra.className = 'dir-abas'; barra.setAttribute('role', 'tablist');
  var caixa = document.createElement('div');
  ABAS_DIR.forEach(function (a) {
    var b = document.createElement('button'); b.type = 'button'; b.dataset.dirAba = a.id; b.setAttribute('role', 'tab'); b.innerHTML = esc(a.t) + (a.id === 'solic' ? ' <span class="n" id="dAbaCorr"></span>' : '');
    barra.appendChild(b);
    var p = document.createElement('div'); p.className = 'dir-painel'; p.dataset.painel = a.id;
    a.pastas.forEach(function (pa) {
      var sub = document.createElement('section'); sub.className = 'dir-sub';
      sub.innerHTML = '<div class="dir-sub-t">' + esc(pa[0]) + '</div>';
      pa[1].forEach(function (id) { var f = $('[data-fold="' + id + '"]', grade); if (f) sub.appendChild(f); });
      p.appendChild(sub);
    });
    caixa.appendChild(p);
  });
  /* o que sobrar (dobras novas) vai para a primeira aba */
  $$('[data-fold]', grade).forEach(function (f) { caixa.firstChild.appendChild(f); });
  grade.parentNode.insertBefore(barra, grade); grade.parentNode.insertBefore(caixa, grade); grade.parentNode.removeChild(grade);
  var mostrar = function (id) {
    $$('[data-dir-aba]', barra).forEach(function (b) { var on = b.dataset.dirAba === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('[data-painel]', caixa).forEach(function (p) { p.hidden = p.dataset.painel !== id; });
    var def = ABAS_DIR.filter(function (a) { return a.id === id; })[0], sb = $('.savebar', view); if (sb) sb.hidden = !(def && def.salvar);
    try { localStorage.setItem('nx_dir_aba', id); } catch (e) {}
  };
  barra.onclick = function (e) { var b = e.target.closest('[data-dir-aba]'); if (b) mostrar(b.dataset.dirAba); };
  mostrar(atual);
  var n = $('#dCorrN'), na = $('#dAbaCorr'); if (n && na) { var at = function () { na.textContent = (n.textContent || '').replace(/\D+/g, ''); na.hidden = !na.textContent; }; at(); new MutationObserver(at).observe(n, { childList: true, subtree: true, characterData: true }); }
}

/* ---------- metas de vendas (as mesmas de Metas e indicadores) ---------- */
var CAMPOS_META = [['atividadesDia', 'Atividades por dia'], ['ligacoesDia', 'Ligações por dia'], ['clientesDia', 'Clientes falados por dia'], ['analisesSemana', 'Análises por semana'], ['faturamentoMes', 'Faturamento por mês (R$)'], ['automaticasAtencao', 'Automáticas: amarelo a partir de (%)'], ['automaticasLimite', 'Automáticas: vermelho a partir de (%)']];
var CAMPOS_PESSOA = [['atividadesDia', 'Atividades/dia'], ['ligacoesDia', 'Ligações/dia'], ['clientesDia', 'Clientes/dia'], ['faturamentoMes', 'Faturamento/mês (R$)']];
function editorMetas(el) {
  if (!el) return;
  NX.api('crmMetas', { periodo: 'mes' }).then(function (r) {
    var m = r.metas || {}, pessoas = (r.pessoas || []).filter(function (p) { return p.papel !== 'representante'; });
    el.innerHTML = '<p class="dir-dica" style="margin:0 0 10px">Valem para todos. Para uma pessoa com meta diferente, preencha a linha dela embaixo (em branco = usa a da equipe). Aparecem em Metas e indicadores e na barra da extensão.</p>' +
      '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">' + CAMPOS_META.map(function (x) { return '<label class="f">' + x[1] + '<input type="number" min="0" data-dm="' + x[0] + '" value="' + esc(m[x[0]] != null ? m[x[0]] : '') + '"></label>'; }).join('') + '</div>' +
      '<div class="tbl-wrap" style="margin-top:12px"><table class="t mt-ed-t"><thead><tr><th>Pessoa</th>' + CAMPOS_PESSOA.map(function (x) { return '<th>' + x[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      pessoas.map(function (p) { var o = (m.porPessoa || {})[p.id] || {}; return '<tr data-dmp="' + esc(p.id) + '"><td><b>' + esc(p.nome) + '</b></td>' + CAMPOS_PESSOA.map(function (x) { return '<td><input type="number" min="0" data-dpk="' + x[0] + '" value="' + esc(o[x[0]] != null ? o[x[0]] : '') + '" placeholder="' + esc(m[x[0]]) + '"></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><div class="inline" style="justify-content:space-between;align-items:flex-end;margin-top:10px;flex-wrap:wrap;gap:10px">' + (NX.metasDesdeHtml ? NX.metasDesdeHtml() : '') + '<span class="inline" style="gap:12px"><a href="#/metas" class="muted" style="font-size:12.5px">Ver Metas e indicadores →</a><button class="btn primary small" id="dMetasOk" type="button">Salvar metas</button></span></div><div data-mhist></div>';
    $('#dMetasOk', el).onclick = function () {
      var b = this, metas = { porPessoa: {} }; b.disabled = true;
      $$('[data-dm]', el).forEach(function (i) { metas[i.dataset.dm] = i.value; });
      $$('[data-dmp]', el).forEach(function (tr) { var o = {}; $$('[data-dpk]', tr).forEach(function (i) { if (i.value !== '') o[i.dataset.dpk] = i.value; }); metas.porPessoa[tr.dataset.dmp] = o; });
      var ds = el.querySelector('[data-mdesde]');
      NX.api('crmSalvarMetas', { metas: metas, periodo: 'mes', desde: ds ? ds.value : '' }).then(function () { b.disabled = false; NX.toast('Metas salvas'); editorMetas(el); }).catch(function (e) { b.disabled = false; NX.toast(e.message, true); });
    };
    if (NX.metasHistorico) NX.metasHistorico(el, r, function (h) {
      var v = h.valores || {}; $$('[data-dm]', el).forEach(function (i) { i.value = v[i.dataset.dm] != null ? v[i.dataset.dm] : ''; });
      $$('[data-dmp]', el).forEach(function (tr) { var o = (h.porPessoa || {})[tr.dataset.dmp] || {}; $$('[data-dpk]', tr).forEach(function (i) { i.value = o[i.dataset.dpk] != null ? o[i.dataset.dpk] : ''; }); });
    }, function () { editorMetas(el); });
  }).catch(function (e) { el.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
}

/* ---------- KPIs de análise: nome do campo, opções (uma por linha) e se aceita várias ---------- */
function editorKpi(el) {
  if (!el) return;
  var L = [], padrao = [];
  var desenhar = function () {
    el.innerHTML = '<p class="dir-dica" style="margin:0 0 10px">São os campos da análise estratégica que o vendedor preenche na ficha do cliente (aba Análise). As respostas ficam guardadas pelo nome do campo: se você renomear, as respostas antigas continuam salvas com o nome antigo.</p>' +
      '<div class="kpi-ed">' + L.map(function (d, i) {
        return '<div class="kpi-it" data-ki="' + i + '"><div class="kpi-it-h"><input type="text" data-kk value="' + esc(d.k) + '" placeholder="Nome do KPI">' +
          '<label class="chk"><input type="checkbox" data-km' + (d.multi ? ' checked' : '') + '> várias escolhas</label>' +
          '<button class="btn tiny ghost" type="button" data-kmov="-1" title="Subir"' + (i ? '' : ' disabled') + '>↑</button><button class="btn tiny ghost" type="button" data-kmov="1" title="Descer"' + (i < L.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<button class="btn tiny ghost" type="button" data-kdel title="Tirar este KPI">✕</button></div>' +
          '<textarea rows="' + Math.min(5, Math.max(2, d.o.length)) + '" data-ko placeholder="Uma opção por linha">' + esc(d.o.join('\n')) + '</textarea></div>';
      }).join('') + '</div>' +
      '<div class="inline" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap;gap:8px"><span class="inline" style="gap:8px"><button class="btn add small" id="dKpiAdd" type="button">+ KPI</button><button class="btn ghost small" id="dKpiPadrao" type="button">Voltar à lista padrão</button></span><button class="btn primary small" id="dKpiOk" type="button">Salvar KPIs</button></div>';
  };
  var ler = function () {
    $$('[data-ki]', el).forEach(function (it) { var d = L[+it.dataset.ki]; d.k = $('[data-kk]', it).value.trim(); d.multi = $('[data-km]', it).checked; d.o = $('[data-ko]', it).value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); });
  };
  el.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var it = b.closest('[data-ki]'), i = it ? +it.dataset.ki : -1;
    if (b.dataset.kmov) { ler(); var j = i + +b.dataset.kmov, x = L[i]; L[i] = L[j]; L[j] = x; desenhar(); }
    else if (b.hasAttribute('data-kdel')) { ler(); if (confirm('Tirar o KPI "' + (L[i].k || 'sem nome') + '"? As respostas já salvas continuam guardadas.')) { L.splice(i, 1); desenhar(); } }
    else if (b.id === 'dKpiAdd') { ler(); L.push({ k: '', multi: false, o: [] }); desenhar(); var n = $$('[data-kk]', el).pop(); if (n) n.focus(); }
    else if (b.id === 'dKpiPadrao') { if (!confirm('Voltar à lista padrão de KPIs (a que veio do Asana)?')) return; b.disabled = true; NX.api('crmSalvarKpi', { padrao: true }).then(function (r) { L = JSON.parse(JSON.stringify(r.kpi)); desenhar(); NX.toast('Lista padrão de KPIs de volta'); }).catch(function (er) { b.disabled = false; NX.toast(er.message, true); }); }
    else if (b.id === 'dKpiOk') { ler(); b.disabled = true; NX.api('crmSalvarKpi', { kpi: L }).then(function (r) { L = JSON.parse(JSON.stringify(r.kpi)); desenhar(); NX.toast('KPIs salvos'); }).catch(function (er) { b.disabled = false; NX.toast(er.message, true); }); }
  });
  NX.api('crmCfgEditar', {}).then(function (r) { L = JSON.parse(JSON.stringify(r.kpi || [])); padrao = r.kpiPadrao || []; desenhar(); }).catch(function (e) { el.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
}

function modoEnvio() {
  var t = $('#mTipo').value, link = t === 'link';
  $('#mEsp').disabled = t === 'capa'; $('#mArqBox').hidden = link; $('#mLinkBox').hidden = !link; $('#mLinkNomeBox').hidden = !link;
  $('#mArq').accept = t === 'capa' ? 'application/pdf,.pdf' : ACEITA; $('#mArq').value = '';
  $('#mEnviar').disabled = true; $('#mMsg').textContent = link ? 'Cole o link (Google Drive, YouTube, Vimeo…). Quem abrir precisa ter acesso ao link.' : t === 'capa' ? 'Capa: um PDF. Até ~25 MB.' : 'Até ~25 MB por arquivo. Vídeos maiores: use um link.';
}
function salvarCfg() {
  lerCond(); lerEsp();
  cfg.empresa = cfg.empresa || {}; $$('[data-emp]').forEach(function (i) { cfg.empresa[i.dataset.emp] = i.value.trim(); }); if (!cfg.empresa.razao) cfg.empresa.razao = C.CONFIG_PADRAO.empresa.razao;
  cfg.asanaUrl = $('#dAsana').value.trim(); cfg.whatsapp = NX.digitos($('#dWa').value);
  cfg.nfseUrl = $('#dNfse').value.trim() || C.CONFIG_PADRAO.nfseUrl; cfg.whatsappNF = $('#dWaNF').value.trim();
  cfg.motivosExclusao = $('#dMotivos').value.split('\n').map(function (x) { return x.trim(); }).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
  cfg.textos = { intro: $('#tIntro').value.trim(), obs: $('#tObs').value.trim(), pagResumo: $('#tPagR').value.trim(), pagDetalhe: $('#tPagD').value.trim(),
    prazo: $('#tPrazo').value.trim(), execucao: $('#tExec').value.trim(), infos: $('#tInfos').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean),
    turnos: $$('[data-tturno]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.tturno; }),
    exProjeto: $('#tExProj').value.trim(), exLocal: $('#tExLocal').value.trim(), exArea: $('#tExArea').value.trim(), exDesconto: $('#tExDesc').value.trim() };
  var b = $('#dSalvar'); b.disabled = true; $('#dMsg').textContent = 'Salvando…';
  NX.api('salvarConfig', { config: cfg }).then(function (r) {
    S.cfg = C.mesclar(r.config); cfg = JSON.parse(JSON.stringify(S.cfg)); b.disabled = false; $('#dMsg').textContent = 'Salvo às ' + new Date().toTimeString().slice(0, 5) + '.'; NX.toast('Configurações salvas');
  }).catch(function (e) { b.disabled = false; $('#dMsg').textContent = ''; NX.toast(e.message, true); });
}
/* ---------- biblioteca de materiais ---------- */
function trocarMat(m) { var i = S.materiais.findIndex(function (x) { return x.id === m.id; }); if (m.removido) { if (i >= 0) S.materiais.splice(i, 1); } else if (i >= 0) S.materiais[i] = m; else S.materiais.push(m); S.materiais.sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); }); materiais(); }
function materiais() {
  var ms = S.materiais.slice().sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });
  $('#dMats').innerHTML = ms.length ? '<div class="sec-t" style="margin:0 0 6px">Arquivos e links (' + ms.length + ')</div>' + ms.map(function (m, i) {
    var f = NX.matFormato(m);
    return '<div class="mat-row' + (m.ativo === false ? ' off' : '') + '" data-mid="' + esc(m.id) + '"><span class="tag ' + (m.tipo === 'capa' ? 'faturado' : f === 'pdf' ? 'valido' : f === 'link' ? 'alerta' : 'ok') + '">' + (m.tipo === 'capa' ? 'Capa' : esc(NX.matSelo(m))) + '</span>' +
      '<input type="text" data-mk="nome" value="' + esc(m.nome) + '" title="Nome que aparece para quem baixa">' +
      (m.tipo === 'capa' ? '' : '<select data-mk="espaco" title="Subdivisão">' + NX.matEspOpts(m.espaco, cfg) + '</select>') +
      '<small class="muted nowrap">' + esc(NX.matInfo(m)) + '</small>' +
      '<label class="chk" title="Disponível para vendedores e representantes"><input type="checkbox" data-mk="ativo"' + (m.ativo !== false ? ' checked' : '') + '> ativo</label>' +
      '<button class="ibtn" type="button" data-ma="up"' + (i === 0 ? ' disabled' : '') + ' title="Subir">↑</button><button class="ibtn" type="button" data-ma="down"' + (i === ms.length - 1 ? ' disabled' : '') + ' title="Descer">↓</button>' +
      '<button class="btn tiny ghost" type="button" data-ma="ver">' + (f === 'link' ? 'Abrir' : 'Ver') + '</button><button class="ibtn del" type="button" data-ma="del" title="Remover da biblioteca">✕</button></div>';
  }).join('') : '<p class="muted" style="margin:0">Nenhum arquivo enviado ainda.</p>';
}
function acaoMaterial(e) {
  var b = e.target.closest('[data-ma]'); if (!b) return;
  var row = b.closest('[data-mid]'), id = row.dataset.mid, a = b.dataset.ma, ms = S.materiais.slice().sort(function (x, y) { return (x.ordem || 0) - (y.ordem || 0); }), i = ms.findIndex(function (x) { return x.id === id; });
  if (a === 'up' || a === 'down') {
    var j = a === 'up' ? i - 1 : i + 1; if (j < 0 || j >= ms.length) return;
    var oi = ms[i].ordem || i + 1, oj = ms[j].ordem || j + 1; if (oi === oj) { oi = i + 1; oj = j + 1; }
    b.disabled = true;
    Promise.all([NX.api('salvarMaterial', { id: ms[i].id, ordem: oj }), NX.api('salvarMaterial', { id: ms[j].id, ordem: oi })]).then(function (rs) { rs.forEach(function (r) { trocarMat(r.material); }); }).catch(function (er) { NX.toast(er.message, true); materiais(); });
  } else if (a === 'del') {
    if (!confirm('Remover “' + ms[i].nome + '” da biblioteca? O arquivo vai para a lixeira do Google Drive.')) return;
    NX.api('salvarMaterial', { id: id, remover: true }).then(function (r) { trocarMat(r.material); NX.toast('Material removido'); }).catch(function (er) { NX.toast(er.message, true); });
  } else if (a === 'ver') NX.baixarMaterial(id, b);
}
function lerArquivo(f) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = function () { erro(new Error('Não foi possível ler ' + f.name)); }; r.readAsArrayBuffer(f); }); }
function paraB64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }
async function enviarMateriais() {
  var tipo = $('#mTipo').value, b = $('#mEnviar'), msg = $('#mMsg'), esp = tipo === 'capa' ? '' : $('#mEsp').value, desc = $('#mDesc').value.trim();
  if (tipo === 'link') {
    var url = $('#mLinkUrl').value.trim(), nome = $('#mLinkNome').value.trim();
    if (!nome) { try { nome = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { nome = 'Link'; } }
    b.disabled = true; msg.textContent = 'Salvando o link…';
    try { var rl = await NX.api('enviarMaterial', { nome: nome, url: url, espaco: esp, desc: desc }); trocarMat(rl.material); $('#mLinkUrl').value = ''; $('#mLinkNome').value = ''; $('#mDesc').value = ''; msg.textContent = 'Link salvo.'; }
    catch (er) { b.disabled = false; msg.textContent = er.message; NX.toast(er.message, true); }
    espacos(); return;
  }
  var arqs = Array.prototype.slice.call($('#mArq').files);
  if (!arqs.length) return;
  b.disabled = true;
  var lib = null;
  for (var i = 0; i < arqs.length; i++) {
    var f = arqs[i], ext = (/\.([a-z0-9]+)$/i.exec(f.name) || [, ''])[1].toLowerCase();
    msg.textContent = 'Enviando ' + (i + 1) + ' de ' + arqs.length + ': ' + f.name + '…';
    try {
      if (f.size > 26 * 1048576) throw new Error(f.name + ' passa de 25 MB. ' + (ext === 'pdf' ? 'Comprima o PDF' : 'Envie para o Google Drive e cadastre o link') + '.');
      if (tipo === 'capa' && ext !== 'pdf') throw new Error(f.name + ': a capa precisa ser um PDF.');
      if (ACEITA.split(',').indexOf('.' + ext) < 0) throw new Error(f.name + ': tipo de arquivo não aceito.');
      var u8 = await lerArquivo(f), pags = 0;
      if (ext === 'pdf') {
        if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== '%PDF') throw new Error(f.name + ' não é um PDF.');
        if (!lib) { try { await NX.carregarScript('lib/pdf-lib.min.js?v=1.17.1'); lib = window.PDFLib; } catch (e) {} }
        if (lib) { try { pags = (await lib.PDFDocument.load(u8, { ignoreEncryption: true })).getPageCount(); } catch (e) {} }
      }
      var r = await NX.api('enviarMaterial', { nome: f.name.replace(/\.[a-z0-9]+$/i, '').replace(/_+/g, ' ').trim(), tipo: tipo, espaco: esp, desc: desc, ext: ext, base64: paraB64(u8), paginas: pags });
      trocarMat(r.material);
    } catch (er) { NX.toast(er.message, true); }
  }
  msg.textContent = 'Pronto. Até ~25 MB por arquivo.'; $('#mArq').value = ''; $('#mDesc').value = ''; b.disabled = true; espacos();
}
/* ---------- seções e subdivisões ---------- */
function espacos() {
  if (!cfg.materiaisEspacos) cfg.materiaisEspacos = JSON.parse(JSON.stringify(C.CONFIG_PADRAO.materiaisEspacos));
  if (!(cfg.materiaisSecoes && cfg.materiaisSecoes.length)) cfg.materiaisSecoes = JSON.parse(JSON.stringify(C.CONFIG_PADRAO.materiaisSecoes));
  var cats = S.cfg.categorias || [], secs = cfg.materiaisSecoes, ids = secs.map(function (x) { return x.id; });
  var linha = function (x) {
    var i = cfg.materiaisEspacos.indexOf(x), ms = S.materiais.filter(function (m) { return m.espaco === x.id && m.tipo !== 'capa'; });
    return '<div class="esp-row" data-ei="' + i + '"><input type="text" data-en value="' + esc(x.nome) + '">' +
      '<select data-ec title="Sugerido na proposta para esta categoria de projeto"><option value="">sugerido para: —</option>' + cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + (x.categoria === c.id ? ' selected' : '') + '>sugerido para: ' + esc(c.nome) + '</option>'; }).join('') + '</select>' +
      '<span class="esp-st ' + (ms.length ? 'ok' : 'vazio') + '">' + (ms.length ? ms.length + (ms.length === 1 ? ' arquivo' : ' arquivos') : 'vazio') + '</span>' +
      '<button class="btn tiny ghost" type="button" data-eup="' + esc(x.id) + '">Enviar</button><button class="ibtn del" type="button" data-edel="' + i + '" title="Remover subdivisão">✕</button></div>';
  };
  var soltas = cfg.materiaisEspacos.filter(function (x) { return ids.indexOf(x.secao) < 0; });
  $('#dEsp').innerHTML = secs.map(function (sc, si) {
    var l = cfg.materiaisEspacos.filter(function (x) { return x.secao === sc.id; });
    return '<div class="sec-ed" data-sec="' + esc(sc.id) + '" data-si="' + si + '"><div class="sec-h"><input type="text" data-sn value="' + esc(sc.nome) + '" title="Nome da seção"><span class="muted">' + l.length + (l.length === 1 ? ' subdivisão' : ' subdivisões') + '</span><button class="ibtn del" type="button" data-sdel="' + si + '" title="Remover seção">✕</button></div>' +
      l.map(linha).join('') + '<button class="btn add tiny" type="button" data-espadd="' + esc(sc.id) + '">+ Subdivisão</button></div>';
  }).join('') + (soltas.length ? '<div class="sec-ed"><div class="sec-h"><b>Sem seção</b><span class="muted">escolha a seção de cada uma</span></div>' + soltas.map(function (x) { return linha(x).replace('<input type="text" data-en', '<select data-es title="Seção"><option value="">Seção…</option>' + secs.map(function (sc) { return '<option value="' + esc(sc.id) + '">' + esc(sc.nome) + '</option>'; }).join('') + '</select><input type="text" data-en'); }).join('') + '</div>' : '');
  var sel = $('#mEsp'); if (sel) { var v = sel.value; sel.innerHTML = NX.matEspOpts(v, cfg); }
  materiais();
}
function lerEsp() {
  $$('#dEsp [data-si]').forEach(function (r) { var x = cfg.materiaisSecoes[+r.dataset.si]; if (x) x.nome = $('[data-sn]', r).value.trim() || x.nome; });
  $$('#dEsp [data-ei]').forEach(function (r) { var x = cfg.materiaisEspacos[+r.dataset.ei]; if (!x) return; x.nome = $('[data-en]', r).value.trim() || x.nome; var se = $('[data-es]', r); if (se && se.value) x.secao = se.value; var c = $('[data-ec]', r).value; if (c) x.categoria = c; else delete x.categoria; });
}
/* ---------- condições de pagamento prontas ---------- */
function condicoes() {
  if (!cfg.condicoes) cfg.condicoes = JSON.parse(JSON.stringify(C.CONFIG_PADRAO.condicoes));
  var ts = S.cfg.tipos || {};
  $('#dConds').innerHTML = cfg.condicoes.map(function (c, i) {
    return '<div class="cond-ed" data-ci="' + i + '"><div class="grid"><label class="f">Nome do botão<input type="text" data-cf="nome" value="' + esc(c.nome) + '"></label><label class="f">Resumo no PDF<input type="text" data-cf="resumo" value="' + esc(c.resumo || '') + '"></label>' +
      '<label class="f full">Detalhe no PDF<input type="text" data-cf="detalhe" value="' + esc(c.detalhe || '') + '"></label>' +
      '<div class="f full"><span class="inline" style="gap:12px;flex-wrap:wrap">' + C.TIPOS.map(function (t) { return '<label class="chk sm"><input type="checkbox" data-ct="' + t + '"' + (!c.tipos || c.tipos.indexOf(t) >= 0 ? ' checked' : '') + '> ' + esc((ts[t] || {}).curto || t) + '</label>'; }).join('') +
      '<span class="muted" style="font-size:12px">Simulação: ' + ((c.formas || []).length ? c.formas.map(function (f) { return f.pct + '% ' + esc(f.forma); }).join(' + ') : 'pela forma do resumo') + '</span><button class="ibtn del" type="button" data-cdel="' + i + '" title="Remover" style="margin-left:auto">✕</button></span></div></div></div>';
  }).join('');
}
function lerCond() {
  $$('#dConds [data-ci]').forEach(function (r) {
    var c = cfg.condicoes[+r.dataset.ci], g = function (k) { return $('[data-cf="' + k + '"]', r).value.trim(); };
    c.nome = g('nome') || 'Condição'; c.resumo = g('resumo') || c.nome; c.detalhe = g('detalhe');
    c.tipos = $$('[data-ct]', r).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.ct; });
    if (!(c.formas || []).length) c.formas = [{ forma: C.formaDoTexto(c.resumo) || 'PIX', pct: 100 }];
  });
}
/* ---------- correções informadas ---------- */
function correcoes() {
  var cs = S.correcoes.slice().sort(function (a, b) { return (a.status === 'resolvida') - (b.status === 'resolvida') || (b.prioridade === 'alta') - (a.prioridade === 'alta') || String(b.em).localeCompare(String(a.em)); });
  var abertas = cs.filter(function (c) { return c.status !== 'resolvida'; }).length;
  $('#dCorrN').textContent = abertas ? abertas + ' aberta' + (abertas === 1 ? '' : 's') : '';
  $('#dCorr').innerHTML = cs.length ? cs.slice(0, 40).map(function (c) {
    var ok = c.status === 'resolvida';
    return '<div class="corr' + (ok ? ' ok' : '') + '"><div class="hd"><b>' + NX.dataBR(String(c.em).slice(0, 10)) + '</b> · ' + esc(c.por || '') + (c.pagina ? ' · ' + esc(c.pagina) : '') + (c.prioridade === 'alta' && !ok ? ' <span class="tag vencido">alta</span>' : '') + (ok ? ' <span class="tag ok">resolvida</span>' : '') + '</div>' +
      '<div class="tx">' + esc(c.texto) + '</div>' + (c.resposta ? '<div class="resp"><b>Resposta:</b> ' + esc(c.resposta) + (c.vistoEm ? ' <span class="muted">· vista por ' + esc(c.por || '') + '</span>' : '') + '</div>' : '') + '<button class="btn tiny ' + (ok ? 'ghost' : 'dark') + '" type="button" data-cid="' + esc(c.id) + '" data-st="' + (ok ? 'aberta' : 'resolvida') + '">' + (ok ? 'Reabrir' : 'Concluir e responder') + '</button></div>';
  }).join('') : '<p class="muted" style="margin:0">Nenhuma solicitação. O botão “Solicitações Sistema SOMMAR” fica no menu lateral.</p>';
}
/* ---------- usuários e acessos ---------- */
function cpfFmt(c) { c = String(c || ''); return c.length === 11 ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : c; }
function usuarios() {
  var tag = { diretor: 'faturado', representante: 'alerta', vendedor: 'valido' };
  $('#dUsers').innerHTML = S.users.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome); }).map(function (u) {
    var p = NX.perfil(u);
    return '<div class="user-row"><div class="avatar" style="width:30px;height:30px;font-size:11.5px' + (u.ativo === false ? ';filter:grayscale(1);opacity:.5' : '') + '">' + esc(u.nome.slice(0, 1).toUpperCase()) + '</div>' +
      '<div class="t"><b>' + esc(u.nome) + '</b> <span class="tag ' + (tag[u.papel] || 'valido') + '">' + esc(NX.papelRotulo(u)) + '</span>' + (u.ativo === false ? ' <span class="tag invalido">inativo</span>' : '') +
      '<div class="meta">' + esc(u.login || NX.norm(u.nome).replace(/\s+/g, '.')) + (u.email ? ' · ' + esc(u.email) : '') + (u.papel !== 'diretor' ? ' · ' + esc(p.nome) + (u.comissaoPropria ? ' · comissão própria' : '') : '') + '</div></div>' +
      '<button class="btn tiny ghost" type="button" data-uedit="' + esc(u.id) + '">Editar</button></div>';
  }).join('') || '<p class="muted">Nenhum usuário.</p>';
}
/* marca os acessos e tipos do perfil escolhido (quando a pessoa não tem acessos próprios) */
function acessosDoPerfil() {
  var p = NX.perfil({ perfil: $('#uPerfil').value });
  $$('[data-umod]').forEach(function (c) { c.checked = (p.modulos || []).indexOf(c.dataset.umod) >= 0; });
  $$('[data-utipo]').forEach(function (c) { c.checked = (p.tipos || []).indexOf(c.dataset.utipo) >= 0; });
}
function visU() {
  var dir = $('#uPapel').value === 'diretor', prop = ($$('[name="uCom"]').filter(function (r) { return r.checked; })[0] || {}).value === 'propria';
  $('#uAcessos').hidden = dir; $('#uPerfilBox').hidden = dir; $('#uRegras').hidden = dir || !prop;
}
function limparU() {
  $('#uId').value = ''; $('#uNome').value = ''; $('#uLogin').value = ''; $('#uPin').value = ''; $('#uCpf').value = ''; $('#uEmail').value = '';
  $('#uPapel').value = 'vendedor'; $('#uPerfil').value = 'vendedor'; $('#uAtivo').checked = true;
  $$('[name="uCom"]')[0].checked = true; $('#uRegras').innerHTML = '';
  $('#uTit').textContent = 'Novo acesso'; $('#uPinHint').textContent = '(mínimo 4 caracteres)'; $('#uErr').textContent = '';
  acessosDoPerfil(); visU();
}
function editarU(u) {
  limparU();
  var p = NX.perfil(u);
  $('#uId').value = u.id; $('#uNome').value = u.nome; $('#uLogin').value = u.login || ''; $('#uCpf').value = cpfFmt(u.cpf); $('#uEmail').value = u.email || '';
  $('#uPapel').value = u.papel; $('#uPerfil').value = p.id; $('#uAtivo').checked = u.ativo !== false;
  var mods = C.modulosPermitidos(S.cfg, u), tipos = C.tiposPermitidos(S.cfg, u);
  $$('[data-umod]').forEach(function (c) { c.checked = mods.indexOf(c.dataset.umod) >= 0; });
  $$('[data-utipo]').forEach(function (c) { c.checked = tipos.indexOf(c.dataset.utipo) >= 0; });
  $$('[name="uCom"]')[u.comissaoPropria ? 1 : 0].checked = true;
  $('#uRegras').innerHTML = u.comissaoPropria ? NX.regras.html(u.comissaoRegras || []) : '';
  $('#uTit').textContent = 'Editar ' + u.nome; $('#uPinHint').textContent = '(deixe vazio para manter)';
  visU(); $('#uNome').focus(); $('#uNome').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function salvarUsuario() {
  var id = $('#uId').value, papel = $('#uPapel').value, perfil = $('#uPerfil').value, pd = NX.perfil({ perfil: perfil });
  var mods = $$('[data-umod]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.umod; });
  var tipos = $$('[data-utipo]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.utipo; });
  var igual = function (a, b) { return a.slice().sort().join() === (b || []).slice().sort().join(); };
  if (papel !== 'diretor' && !tipos.length) { $('#uErr').textContent = 'Marque pelo menos um tipo de orçamento.'; return; }
  var prop = papel !== 'diretor' && ($$('[name="uCom"]').filter(function (r) { return r.checked; })[0] || {}).value === 'propria';
  var dados = { id: id || undefined, nome: $('#uNome').value.trim(), papel: papel, perfil: perfil, login: $('#uLogin').value.trim(), cpf: $('#uCpf').value, email: $('#uEmail').value.trim(),
    ativo: $('#uAtivo').checked, senha: $('#uPin').value || undefined,
    /* iguais aos do perfil = segue o perfil (muda junto se a Diretoria mudar o perfil) */
    modulos: papel === 'diretor' || igual(mods, pd.modulos) ? [] : mods, tipos: papel === 'diretor' || igual(tipos, pd.tipos) ? [] : tipos,
    comissaoPropria: prop, comissaoRegras: prop ? NX.regras.ler($('#uRegras')) : [] };
  var b = $('#uSalvar'); b.disabled = true; $('#uErr').textContent = '';
  NX.api('salvarUsuario', { usuario: dados }).then(function (r) {
    var i = S.users.findIndex(function (x) { return x.id === r.usuario.id; }); if (i >= 0) S.users[i] = r.usuario; else S.users.push(r.usuario);
    if (r.usuario.id === S.user.id) S.user = Object.assign(S.user, r.usuario);
    b.disabled = false; usuarios(); limparU(); NX.toast('Acesso salvo: ' + r.usuario.nome + ' (login ' + r.usuario.login + ')');
  }).catch(function (e) { b.disabled = false; $('#uErr').textContent = e.message; });
}
})();
