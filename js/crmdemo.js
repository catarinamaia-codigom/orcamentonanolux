/* Sistema Nanolux · SOMMAR — CRM explicado: um CRM de mentira com setinhas que explicam cada número.
   Clique em qualquer item com "?" e aparece a caixa com a explicação. A Diretoria liga o "modo edição"
   e muda o texto ali mesmo (fica salvo na aba Config, linha 'explicacoes'). */
(function () {
'use strict';
var NX = window.NX;
var $ = NX.$, $$ = NX.$$, esc = NX.esc;

/* textos padrão (regras combinadas com Catarina em 04/12/2026). A Diretoria pode reescrever qualquer um. */
var PADRAO = {
  'tile.funil': ['Clientes no funil', 'Quantos clientes aparecem no quadro com os filtros que estão ligados agora (responsável, busca, "mostrar").'],
  'tile.atrasados': ['Atrasados', 'Clientes cuja próxima atividade tinha data e a data já passou sem a atividade ser marcada como feita. Atrasado vence parado: um cliente atrasado não conta como parado.'],
  'tile.parados': ['Parados', 'Cliente em fase aberta, sem nenhuma atividade agendada (e não atrasado), com quem a SOMMAR não fala há X dias ou mais. Falar = mensagem enviada ou ligação. O X é definido pela Diretoria em Diretoria → CRM (padrão 7 dias). Sem nenhum contato registrado, conta desde a entrada do lead.'],
  'tile.pouco': ['Conversa pouco personalizada', 'Nos últimos 14 dias, com pelo menos 4 mensagens nossas, 60% ou mais foram resposta rápida ou texto repetido.'],
  'card.cor': ['Cor do cartão', 'Verde: o cliente falou nos últimos 7 dias. Amarelo: o cliente não responde há mais de 10 dias. Vermelho (vence as outras): nós não falamos com ele há mais de 15 dias e não há nada agendado. Os três números são editáveis em Diretoria → CRM.'],
  'tag.semRetorno': ['Sem retorno há X dias', 'Dias desde a última mensagem DO CLIENTE salva pela extensão (ou importada do .txt do WhatsApp). Mensagem nossa não zera essa contagem.'],
  'tag.parado': ['Parado há X dias', 'Dias desde a última vez que NÓS falamos com o cliente (mensagem ou ligação), quando ele está sem nada agendado. Some assim que agendar a próxima atividade ou falar com ele.'],
  'tag.nadaAgendado': ['⚠ Nada agendado', 'O cliente não tem próxima atividade. Todo cliente em fase aberta precisa de uma próxima atividade com data. Na página Metas, a coluna "Nada agendado" mostra quantos clientes de cada pessoa estão assim.'],
  'tag.quente': ['🔥 Cadastrou novamente', 'O mesmo telefone preencheu o formulário de novo 2 dias ou mais depois do 1º cadastro. A frase inteira fica por 15 dias (editável) desde o último recadastro; depois vira só 🔥 com o número de cadastros (ex.: 🔥 3). Se ele se cadastrar de novo, a frase volta. Junto vem um aviso e a atividade "LEAD SE CADASTROU NOVAMENTE! Quentinho!" no topo da agenda.'],
  'tag.aguarda1a': ['Aguardando 1ª resposta', 'Só para lead que entrou sozinho (formulário do Meta, planilha, automação). Conta do cadastro do lead até a nossa 1ª mensagem ou ligação: o tempo total e o tempo só em horário comercial (seg–sex, 8h–18h, editável). Some quando sai a 1ª mensagem (vista pela extensão, com o horário real) ou ligação, ou quando o negócio vai para uma fase fechada.'],
  'card.touches': ['Touches', '1 touch = 1 dia em que a SOMMAR fez contato: mensagem enviada ou ligação tentada (atendida ou não). Não importa quantas mensagens nem quantas vezes a conversa é aberta. Clientes importados do Asana começam com o TOUCH que estava preenchido lá na importação; depois só conta o CRM. "Na fase" = touches desde que entrou na fase atual.'],
  'card.clienteFalou': ['Cliente falou', 'Dia da última mensagem do cliente salva no CRM (pela extensão ou pelo .txt importado).'],
  'card.nosFalamos': ['Nós falamos', 'Dia do último contato da SOMMAR: mensagem nossa, ligação registrada ou touch lançado no Asana antes da importação.'],
  'card.proxima': ['Próxima atividade', 'O que fazer e quando. Pertence ao responsável pela atividade (por padrão, o dono do cliente) e aparece na agenda dele. Quem agendou fica registrado: muitas atividades agendadas pela gestão para outra pessoa indicam desorganização.'],
  'funil.imediata': ['Conversão imediata', 'Dos clientes que chegaram nesta fase, quantos % chegaram à fase seguinte. Conta só os clientes que estão no quadro (com o filtro). Quem pulou fases conta como se tivesse passado pelas anteriores.'],
  'funil.total': ['Conversão total', 'Dos clientes que chegaram nesta fase, quantos % chegaram até Fechado com sucesso.'],
  'funil.taxa': ['Taxa de ganho', 'Fechados com sucesso ÷ (fechados com sucesso + fechados sem sucesso).'],
  'funil.previsao': ['Previsão ponderada', 'Para cada negócio aberto com "Previsão de fechamento" no período: valor do orçamento × chance da fase (dos clientes que chegaram nessa fase, quantos % fecharam). Soma da semana, do mês e do trimestre. Negócio sem a data não entra: preencha na ficha.'],
  'ficha.responsavel': ['Responsável pela atividade', 'Quem vai fazer a próxima atividade. Vem preenchido com o dono do cliente e pode ser trocado ao agendar. Ao marcar "feita", escolhe-se quem fez: a atividade conta nas metas dessa pessoa.'],
  'ficha.previsao': ['Previsão de fechamento', 'Data em que o negócio deve fechar. Alimenta a previsão ponderada da semana, do mês e do trimestre no topo do CRM.'],
  'met.qualidade': ['Qualidade do atendimento', 'Nota de 0 a 100: média ponderada de personalização, regularidade dos contatos, nota da gestão e tempo de resposta ao cliente. Os pesos são da Diretoria (Diretoria → CRM). Embaixo aparece o que mais está tirando pontos. O que não tem dado ainda fica de fora.'],
  'met.proporcao': ['Mensagens SOMMAR ÷ cliente', 'Quantas mensagens nós mandamos para cada mensagem do cliente. Verde até 1,5; vermelho a partir de 3 (editáveis). Muito alto = falando sozinho.'],
  'met.rapport': ['Rapport', 'Das nossas mensagens enviadas depois de o cliente falar, quantas % usam palavras que o próprio cliente usou (ex.: ele disse "cortina de vidro", nós respondemos "cortina de vidro"). O banco de rapport guarda o problema (calor, desbotamento…) e o local (sala, varanda…) que ele contou.'],
  'met.personalizacao': ['Personalização', 'Das nossas mensagens de texto, quantas % mostram diálogo real: conectivos (então, porque, no seu caso…), pergunta ou palavra do cliente, sem repetir texto já mandado. Resposta rápida e texto repetido não contam.'],
  'met.resposta': ['Tempo de resposta ao cliente', 'Do recado do cliente até a nossa mensagem seguinte, só em horário comercial. Mediana da conversa. Ideal até 5 min; acima de 20 min é ruim (os dois editáveis).'],
  'met.atividades': ['Atividades feitas / atrasadas', 'Feitas: atividades agendadas marcadas como concluídas (inclui as que o sistema concluiu sozinho ao ver a mensagem enviada). Atrasadas: as que passaram da data sem ser concluídas.'],
  'metas.atividades': ['Atividades', 'Por cliente e por dia: 1 se mandamos mensagem (não importa quantas), 1 se teve ligação, 1 se foi feito orçamento (refazer no mesmo dia não conta de novo) e 1 por medição, visita, aplicação ou reunião feita. Atividade de mensagem marcada como feita não conta de novo. Mudar fase, status, comentar ou agendar não conta. Crédito para quem fez.'],
  'metas.ligacoes': ['Ligações', 'Ligações registradas no botão de ligação + ligações agendadas marcadas como feitas (as "não realizadas" não contam).'],
  'metas.clientes': ['Clientes falados', 'Clientes diferentes com quem a pessoa teve mensagem enviada ou ligação no período. Só atualizar o CRM não conta.'],
  'metas.meta': ['Meta', 'A meta vale a partir de uma data e fica no histórico. A Diretoria pode corrigir para trás (alteração retroativa): cada dia usa a meta que valia nele. Meta da semana e do mês = soma da meta de cada dia útil.'],
  'metas.automaticas': ['Automáticas', '(Respostas rápidas + textos repetidos) ÷ mensagens enviadas pela pessoa. Amarelo a partir de 20%, vermelho a partir de 30% (editáveis em Metas).'],
  'metas.porOutros': ['Agendadas por outros', 'Atividades em aberto da pessoa que foram agendadas por outra pessoa (ex.: gestão).'],
  'fim.dia': ['Fim de expediente', 'No horário definido pela Diretoria (padrão 17h30), o CRM e a extensão avisam quantos clientes você mexeu hoje e ficaram sem próxima atividade. A lista abre do lado: clique, agende e o cliente sai da lista.']
};
var X = { textos: {}, edit: false, aberto: '' };
function texto(k) { var e = X.textos[k] || {}, p = PADRAO[k] || [k, '']; return { titulo: e.titulo || p[0], texto: e.texto || p[1], editado: !!(e.texto || e.titulo), por: e.por || '', em: e.em || '' }; }
function ex(k, html, tag) { return '<' + (tag || 'span') + ' class="xd" data-ex="' + k + '" tabindex="0" role="button" aria-label="Explicação: ' + esc(texto(k).titulo) + '">' + html + '<i class="xd-q">?</i></' + (tag || 'span') + '>'; }

NX.paginas.crmdemo = function (view) {
  var dir = NX.eDiretor();
  view.innerHTML = '<div class="page crm-glass xdemo"><div class="page-head"><div><h1>CRM explicado</h1><div class="sub">Um CRM de exemplo, com clientes de mentira. Clique em qualquer item com <span class="xd-q" style="position:static;display:inline-grid">?</span> para ver como aquele número ou etiqueta funciona.</div></div>' +
    '<div class="actions">' + (dir ? '<button class="btn ghost" id="xdEdit" type="button">✏️ Modo edição da Diretoria</button>' : '') + '<a class="btn ghost" href="#/crm">Ir para o CRM de verdade →</a></div></div>' +
    '<div id="xdAviso"></div><div id="xdCorpo"><div class="muted" style="padding:18px">Carregando…</div></div></div>';
  var be = $('#xdEdit'); if (be) be.onclick = function () { X.edit = !X.edit; fechar(); desenhar(); };
  NX.api('crmExplicacoes', {}).then(function (r) { X.textos = r.textos || {}; desenhar(); }).catch(function () { desenhar(); });
};
function desenhar() {
  var be = $('#xdEdit'); if (be) { be.classList.toggle('primary', X.edit); be.textContent = X.edit ? '✓ Sair do modo edição' : '✏️ Modo edição da Diretoria'; }
  $('#xdAviso').innerHTML = X.edit ? '<div class="xd-edit-aviso">Modo edição: clique em um item, mude o título ou o texto na caixa e salve. A mudança aparece para todo mundo nesta página.</div>' : '';
  var tile = function (k, t, v, s, cls) { return ex(k, '<div class="tile crm-tile' + (cls ? ' ' + cls : '') + '"><div class="k">' + t + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>', 'div'); };
  var card = function (o) {
    return '<div class="crm-card cor-' + o.cor + '"><div class="crm-card-h"><b>' + esc(o.nome) + '</b>' + ex('card.cor', '<span class="xd-dot ' + o.cor + '"></span>') + '</div>' +
      (o.quente ? '<div>' + ex('tag.quente', '<span class="crm-tagq">' + o.quente + '</span>') + '</div>' : '') +
      '<span class="crm-st">' + esc(o.status) + '</span><span class="crm-ln">' + o.valor + '</span>' +
      '<span class="crm-ln muted">' + ex('card.clienteFalou', 'Cliente falou: ' + o.cli) + '</span>' +
      '<span class="crm-ln muted">' + ex('card.nosFalamos', 'Nós falamos: ' + o.nos) + '</span>' +
      '<span class="crm-ln crm-touch">' + ex('card.touches', o.touch) + '</span>' +
      '<span class="crm-ln">' + (o.prox ? ex('card.proxima', o.prox) : ex('tag.nadaAgendado', '<span class="crm-semag">⚠ Nada agendado</span>')) + '</span>' +
      (o.ret ? ex('tag.semRetorno', '<span class="tag crm-tag-ret ' + o.cor + '">Sem retorno há ' + o.ret + '</span>') : '') +
      (o.parado ? ex('tag.parado', '<span class="tag crm-tag-parado">Parado há ' + o.parado + '</span>') : '') +
      (o.aguarda ? ex('tag.aguarda1a', '<span class="tag crm-tag-atr">Aguardando 1ª resposta há ' + o.aguarda + '</span>') : '') + '</div>';
  };
  var col = function (t, cards) { return '<section class="crm-col"><header><b>' + t + ' <i class="crm-qtd">' + cards.length + '</i></b></header><div class="crm-cards">' + cards.map(card).join('') + '</div></section>'; };
  var html = '<div class="tiles">' + tile('tile.funil', 'Clientes no funil', 4, 'todos') + tile('tile.atrasados', 'Atrasados', 1, 'próxima atividade vencida', 'red') + tile('tile.parados', 'Parados', 1, 'nada agendado e nós sem falar há 7+ dias', 'amber') + tile('tile.pouco', 'Pouco personalizada', 0, 'últimos 14 dias') + '</div>' +
    '<div style="margin:10px 0">' + ex('fim.dia', '<span class="btn tiny ghost crm-semag-b">⚠ 2 cliente(s) mexido(s) hoje sem próxima atividade</span>') + '</div>' +
    '<div class="crm-conversao xd-sec"><h3>Conversão do funil</h3><div class="crm-fks">' +
      ex('funil.taxa', '<div class="crm-fk"><span>Taxa de ganho</span><b>38%</b><small>5 ganhos · 8 perdidos</small></div>') +
      ex('funil.previsao', '<div class="crm-fk"><span>Previsão do mês</span><b>R$ 21.400,00</b><small>4 negócios com data</small></div>') +
      ex('funil.previsao', '<div class="crm-fk"><span>Previsão do trimestre</span><b>R$ 63.900,00</b><small>11 negócios · 3 sem data</small></div>') + '</div>' +
      '<div class="crm-conv-f">' + [['LEAD INBOUND', 72, 18], ['Em qualificação', 61, 25], ['Aguardando Medida', 55, 41]].map(function (x) { return '<div class="crm-cv">' + '<small>' + x[0] + ' →</small>' + ex('funil.imediata', '<b>' + x[1] + '%</b>') + ex('funil.total', '<small class="crm-cv-t">total ' + x[2] + '%</small>') + '<i style="width:' + x[1] + '%"></i></div>'; }).join('') + '</div></div>' +
    '<div class="crm-board xd-board">' +
      col('Leads Formulário', [{ nome: 'Ana Paula (exemplo)', cor: 'verde', status: 'Mandar primeira mensagem', valor: '<span class="muted">sem orçamento</span>', cli: 'sem mensagem salva', nos: 'nunca', touch: '0 touch', prox: 'WhatsApp · hoje', aguarda: '1h 20min (55min úteis)' }]) +
      col('Negociação', [{ nome: 'George (exemplo)', cor: 'amarelo', status: 'Orçamento enviado', valor: 'R$ 8.000,00 · 24 m²', cli: '20/11 (14 dias)', nos: '02/12 (2 dias)', touch: '6 touches · 2 na fase', prox: 'Ligação · 05/12 · resp. Nathalie', ret: '14 dias' },
                         { nome: 'Rafael (exemplo)', cor: 'vermelho', status: 'Aguardando decisão', valor: 'R$ 12.500,00', cli: '01/11', nos: '18/11 (16 dias)', touch: '9 touches', prox: '', parado: '16 dias', quente: '🔥 3' }]) +
      col('Agenda Aplicação', [{ nome: 'Luísa (exemplo)', cor: 'verde', status: 'Aplicação agendada', valor: 'R$ 15.200,00', cli: 'ontem', nos: 'hoje', touch: '14 touches', prox: 'Aplicação · 09/12', quente: '🔥 Cadastrou novamente' }]) + '</div>' +
    '<div class="card xd-sec"><h3>Ficha do cliente (George)</h3><div class="xd-ficha">' +
      ex('ficha.responsavel', '<label class="f">Responsável pela atividade<select disabled><option>Nathalie Delgado (dono do cliente)</option></select></label>', 'div') +
      ex('ficha.previsao', '<label class="f">Previsão de fechamento<input type="date" value="2026-12-18" disabled></label>', 'div') + '</div>' +
      '<div class="tiles crm-met" style="margin-top:10px">' + tile('met.qualidade', 'Qualidade do atendimento', '68/100', 'Regular · mais pesa: tempo de resposta', 'amber') + tile('met.proporcao', 'Mensagens SOMMAR ÷ cliente', '1,8', '18 nossas · 10 do cliente', 'amber') +
      tile('met.rapport', 'Rapport', '64%', 'nossas mensagens que usam palavras do cliente', 'ok') + tile('met.personalizacao', 'Personalização', '72%', 'diálogo real') + tile('met.resposta', 'Tempo de resposta ao cliente', '14 min', 'mediana em horário comercial', 'amber') + tile('met.atividades', 'Atividades feitas', 5, '1 atrasada') + '</div></div>' +
    '<div class="card xd-sec"><h3>Metas e indicadores (hoje)</h3><div class="tbl-wrap"><table class="t mt-t"><thead><tr><th>Pessoa</th><th>' + ex('metas.atividades', 'Atividades') + '</th><th>' + ex('metas.ligacoes', 'Ligações') + '</th><th>' + ex('metas.clientes', 'Clientes falados') + '</th><th>' + ex('metas.automaticas', 'Automáticas') + '</th><th>' + ex('tag.nadaAgendado', 'Nada agendado') + '</th><th>' + ex('metas.porOutros', 'Agendadas por outros') + '</th></tr></thead><tbody>' +
      '<tr><td><b>Nathalie (exemplo)</b></td><td>' + ex('metas.meta', '<b>27</b> / 40') + '</td><td>9 / 15</td><td>14 / 20</td><td><span class="tag alerta">22%</span></td><td><span class="tag alerta">⚠ 3</span></td><td>2</td></tr></tbody></table></div></div>';
  $('#xdCorpo').innerHTML = html;
  $$('[data-ex]').forEach(function (el) {
    el.onclick = function (ev) { ev.stopPropagation(); abrir(el); };
    el.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(el); } };
  });
}
/* caixa com setinha apontando para o item */
function fechar() { var b = $('#xdPop'); if (b) b.parentNode.removeChild(b); X.aberto = ''; $$('.xd.on').forEach(function (x) { x.classList.remove('on'); }); }
function abrir(el) {
  var k = el.dataset.ex; if (X.aberto === k && $('#xdPop') && !X.edit) { fechar(); return; }
  fechar(); X.aberto = k; el.classList.add('on');
  var t = texto(k), b = document.createElement('div'); b.id = 'xdPop'; b.className = 'xd-pop';
  b.innerHTML = '<i class="xd-seta"></i>' + (X.edit ?
    '<label class="f">Título<input type="text" id="xdT" value="' + esc(t.titulo) + '"></label><label class="f">Explicação<textarea id="xdX" rows="6">' + esc(t.texto) + '</textarea></label>' +
    '<div class="inline" style="justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap">' + (t.editado ? '<button class="btn tiny ghost" id="xdPad" type="button">Voltar ao texto padrão</button>' : '<span></span>') + '<span class="inline" style="gap:6px"><button class="btn tiny ghost" id="xdNo" type="button">Cancelar</button><button class="btn tiny primary" id="xdOk" type="button">Salvar</button></span></div>' +
    (t.editado ? '<p class="muted" style="font-size:11.5px;margin:6px 0 0">Editado por ' + esc(t.por) + (t.em ? ' em ' + esc(NX.dataBR(String(t.em).slice(0, 10))) : '') + '</p>' : '')
    : '<button class="xd-x" type="button" aria-label="Fechar">✕</button><b>' + esc(t.titulo) + '</b><p>' + esc(t.texto) + '</p>');
  document.body.appendChild(b);
  posicionar(b, el);
  b.onclick = function (ev) { ev.stopPropagation(); };
  var x = $('.xd-x', b); if (x) x.onclick = fechar;
  var no = $('#xdNo', b); if (no) no.onclick = fechar;
  var salvar = function (req, msg) {
    req.chave = k; NX.api('crmSalvarExplicacao', req).then(function (r) { X.textos = r.textos || {}; NX.toast(msg); fechar(); desenhar(); }).catch(function (e) { NX.toast(e.message, true); });
  };
  var ok = $('#xdOk', b); if (ok) ok.onclick = function () { ok.disabled = true; salvar({ titulo: $('#xdT', b).value, texto: $('#xdX', b).value }, 'Explicação salva'); };
  var pd = $('#xdPad', b); if (pd) pd.onclick = function () { salvar({ padrao: true }, 'Voltou ao texto padrão'); };
  var tx = $('#xdX', b); if (tx) tx.focus();
}
function posicionar(b, el) {
  var r = el.getBoundingClientRect(), W = document.documentElement.clientWidth, bw = Math.min(360, W - 24);
  b.style.width = bw + 'px';
  var left = Math.max(12, Math.min(W - bw - 12, r.left + r.width / 2 - bw / 2)), bh = b.offsetHeight, embaixo = r.bottom + 12 + bh < window.innerHeight || r.top < bh + 24;
  b.style.left = left + 'px';
  b.style.top = (embaixo ? r.bottom + 12 : r.top - bh - 12) + window.scrollY + 'px';
  b.classList.toggle('cima', !embaixo);
  var s = $('.xd-seta', b); s.style.left = Math.max(14, Math.min(bw - 26, r.left + r.width / 2 - left - 8)) + 'px';
}
document.addEventListener('click', function () { if (X.aberto && !X.edit) fechar(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && X.aberto) fechar(); });
window.addEventListener('hashchange', fechar);
window.addEventListener('resize', function () { var b = $('#xdPop'), el = X.aberto && $('.xd.on'); if (b && el) posicionar(b, el); });
NX.crmExplicacoesPadrao = PADRAO;
})();
