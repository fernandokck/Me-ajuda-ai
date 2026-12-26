/**
 * Monthly report: did the month close in the green, where the money went, what weighed on it.
 * Full-screen page with its own scroll; also printed to PDF, saved as HTML and exported as CSV.
 */
import { fmtBRL, fmtCurrencyTx, curMonthKey, monthLabel } from '../services/finance.js';
import { gamification } from '../services/gamification.js';
import { buildReport, monthName } from '../services/report.js';
import { icon, catIcon, txIcon, esc, money } from '../utils/icon.js';
import { showToast } from './toast.js';
import reportCss from '../styles/report.css?raw';
import tokensCss from '../styles/variables.css?raw';
import '../styles/report.css';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);
const short = (v) => {
  const n = Math.abs(v);
  const text = n >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(n).toLocaleString('pt-BR');
  return `${v < 0 ? '-' : '+'}${text}`;
};
const longDate = (iso) => `${Number(iso.slice(8, 10))} de ${monthName(iso)}`;
const isCategoryName = (name) => (name === 'Contas fixas' ? 'Moradia' : name);

/* ---------- parts ---------- */

function verdict(r) {
  const name = monthName(r.month);
  const spentAll = r.out + r.invest;
  let tone = 'none';
  let title = `Falta registrar a renda de ${name}`;
  let label = `Saiu em ${name}`;
  let amount = r.out;
  let note = 'Sem as entradas não dá para dizer se o mês fechou no verde. Lance o que você recebeu.';
  if (r.income > 0) {
    amount = Math.abs(r.saldo);
    if (r.saldo >= 0) {
      tone = 'good';
      title = r.isCurrent ? `${cap(name)} está no verde` : `${cap(name)} fechou no verde`;
      label = r.isCurrent ? 'Sobra até agora' : 'Sobrou';
      note = `De cada R$ 100 que entraram, sobraram R$ ${pct(r.saldo, r.income)}.`;
    } else if (r.income >= r.out) {
      tone = 'even';
      title = r.isCurrent ? `Os gastos de ${name} cabem na renda` : `Os gastos de ${name} couberam na renda`;
      label = 'Faltou, contando o que investiu';
      note = `Você investiu ${fmtBRL(r.invest)}, mais do que os ${fmtBRL(r.income - r.out)} que sobraram depois dos gastos.`;
    } else {
      tone = 'bad';
      title = r.isCurrent ? `${cap(name)} está no vermelho` : `${cap(name)} fechou no vermelho`;
      label = r.isCurrent ? 'Falta até agora' : 'Faltou';
      note = `Para cada R$ 100 que entraram, saíram R$ ${pct(spentAll, r.income)}.`;
    }
  }
  return `
    <section class="rep-verdict ${tone}">
      <h2>${esc(title)}</h2>
      <p class="rep-label">${esc(label)}</p>
      <p class="rep-big${fmtBRL(amount).length > 11 ? ' long' : ''}">${money(fmtBRL(amount))}</p>
      <p>${esc(note.replace(/R\$ /g, () => 'R$\u00a0'))}${r.due ? ` A conta já inclui ${esc(fmtBRL(r.due))} a vencer.` : ''}</p>
    </section>`;
}

function flow(r) {
  const outTotal = r.fixed + r.variable + r.invest;
  const base = Math.max(r.income, outTotal, 1);
  const left = Math.max(0, r.income - outTotal);
  const parts = [
    ['Contas fixas', r.fixed, 'c1'],
    ['Outros gastos', r.variable, 'c2'],
    ['Investido', r.invest, 'c3'],
    ['Sobra', left, 'cg']
  ].filter((p) => p[1] > 0);
  return `
    <section class="rep-panel">
      <h3>Entradas e saídas</h3>
      <dl class="${Math.max(...[r.income, r.out, r.invest].map((v) => fmtBRL(v).length)) > 12 ? 'rep-position' : 'rep-figures'}">
        <div><dt>Entrou</dt><dd class="pos">${money(fmtBRL(r.income))}</dd></div>
        <div><dt>Saiu</dt><dd>${money(fmtBRL(r.out))}</dd></div>
        <div><dt>Investiu</dt><dd>${money(fmtBRL(r.invest))}</dd></div>
      </dl>
      <div class="rep-flow">
        <div class="rep-bar">${parts.map(([, v, c]) => `<i class="${c}" style="width:${(v / base) * 100}%"></i>`).join('')}</div>
        ${r.income > 0 && outTotal > r.income ? `<span class="rep-mark" style="left:${(r.income / base) * 100}%"><b>sua renda acabou aqui</b></span>` : ''}
      </div>
      <ul class="rep-key">${parts.map(([n, v, c]) => `<li><i class="${c}"></i>${n}<b>${esc(fmtBRL(v))}</b></li>`).join('')}</ul>
    </section>`;
}

function donut(r) {
  const top = r.cats.slice(0, r.cats.length > 6 ? 5 : 6).map((c) => ({ name: c.name, total: c.total, count: c.count }));
  const rest = r.cats.slice(top.length);
  if (rest.length) top.push({ name: `Outras ${rest.length} categorias`, total: rest.reduce((s, c) => s + c.total, 0), rest: true });
  const gap = top.length > 1 ? 0.8 : 0;
  let at = 0;
  const rings = top.map((c, i) => {
    const size = (c.total / r.out) * 100;
    const ring = `<circle class="s${i}" data-i="${i}" cx="21" cy="21" r="15.9155" pathLength="100" stroke-dasharray="${Math.max(0.4, size - gap)} 100" stroke-dashoffset="${-at}"/>`;
    at += size;
    return ring;
  }).join('');
  const first = r.cats[0];
  return `
    <section class="rep-panel">
      <h3>Para onde o dinheiro foi</h3>
      <p class="rep-lead">A maior parte foi para <b>${esc(first.name)}</b>: ${esc(fmtBRL(first.total))}, ou ${pct(first.total, r.out)}% do que saiu.</p>
      <div class="rep-donut-row">
        <div class="rep-donut">
          <svg viewBox="0 0 42 42" role="img" aria-label="Divisão dos gastos por categoria">${rings}</svg>
          <p data-center data-name="Saiu" data-value="${esc(fmtBRL(r.out))}"><span>Saiu</span><b>${esc(fmtBRL(r.out))}</b></p>
        </div>
        <ul class="rep-legend">${top.map((c, i) => `
          <li><button type="button" data-i="${i}" data-name="${esc(c.name)}" data-value="${esc(fmtBRL(c.total))}" aria-pressed="false">
            <i class="s${i}"></i><span>${esc(c.name)}</span><b>${esc(fmtBRL(c.total))}</b><small>${pct(c.total, r.out)}%</small>
          </button></li>`).join('')}
        </ul>
      </div>
    </section>`;
}

function losses(r) {
  const has = r.losses.length;
  return `
    <section class="rep-panel">
      <h3>O que pesou contra</h3>
      ${has ? `<div class="rep-rows">${r.losses.map((l) => `
        <div class="rep-row"><span class="row-ic bad">${catIcon(isCategoryName(l.name))}</span><span class="row-main"><strong>${esc(l.name)}</strong><small>${esc(l.text)}</small></span><b class="neg">+${esc(fmtBRL(l.amount))}</b></div>`).join('')}</div>`
        : '<p class="rep-lead">Nenhum limite estourado e nenhuma categoria subiu de forma relevante.</p>'}
      ${r.topDay ? `<p class="rep-note">O dia mais caro foi ${esc(longDate(r.topDay.date))}, com ${esc(fmtBRL(r.topDay.total))}.</p>` : ''}
      ${r.relief.length ? `<h4>O que aliviou</h4><div class="rep-rows">${r.relief.map((c) => `
        <div class="rep-row"><span class="row-ic good">${catIcon(isCategoryName(c.name))}</span><span class="row-main"><strong>${esc(c.name)}</strong><small>Menos que no mês anterior</small></span><b class="pos">-${esc(fmtBRL(c.amount))}</b></div>`).join('')}</div>` : ''}
    </section>`;
}

function biggest(r) {
  return `
    <section class="rep-panel">
      <h3>Os maiores gastos</h3>
      <div class="rep-rows">${r.biggest.map((t) => `
        <div class="rep-row"><span class="row-ic">${txIcon(t)}</span><span class="row-main"><strong>${esc(t.desc)}</strong><small>${esc(longDate(t.data))}</small></span><b>${esc(fmtCurrencyTx(t.valor, t.moeda))}</b></div>`).join('')}
      </div>
      ${r.small.length ? `<h4>Pequenos que somam</h4><div class="rep-rows">${r.small.map((g) => `
        <div class="rep-row"><span class="row-ic">${txIcon(g.sample)}</span><span class="row-main"><strong>${esc(g.name)}</strong><small>${g.count} vezes, ${esc(fmtBRL(g.total / g.count))} em média</small></span><b>${esc(fmtBRL(g.total))}</b></div>`).join('')}</div>` : ''}
    </section>`;
}

function incomes(r) {
  if (!r.incomes.length) return '';
  const top = r.incomes.slice(0, 5);
  const rest = r.incomes.slice(5).reduce((s, g) => s + g.total, 0);
  if (rest) top.push({ name: `Outras ${r.incomes.length - 5} entradas`, total: rest, count: 1 });
  return `
    <section class="rep-panel">
      <h3>De onde entrou</h3>
      <ul class="rep-bars">${top.map((g) => `
        <li><span>${esc(g.name)}${g.count > 1 ? ` <small>${g.count} vezes</small>` : ''}</span><b>${esc(fmtBRL(g.total))}</b><u><i style="width:${(g.total / top.reduce((m, x) => Math.max(m, x.total), 1)) * 100}%"></i></u></li>`).join('')}
      </ul>
    </section>`;
}

function history(r) {
  if (r.history.length < 2) return '';
  const known = r.history.filter((h) => h.income > 0);
  const green = known.filter((h) => h.saldo >= 0).length;
  const up = Math.max(0, ...r.history.map((h) => h.saldo));
  const down = Math.max(0, ...r.history.map((h) => -h.saldo));
  const total = up + down || 1;
  // Each side keeps some room so the smaller one is still readable
  const upShare = up && down ? Math.min(0.75, Math.max(0.25, up / total)) : up ? 1 : 0;
  return `
    <section class="rep-panel">
      <h3>Mês a mês</h3>
      <p class="rep-lead">${known.length ? `${green} de ${known.length} ${known.length === 1 ? 'mês' : 'meses'} no verde.` : ''} Quanto sobrou ou faltou em cada um:</p>
      <div class="rep-months" style="--up:${upShare * 100}%;--u:${upShare}">${r.history.map((h) => {
        const good = h.saldo >= 0;
        const size = (Math.abs(h.saldo) / ((good ? up : down) || 1)) * 100;
        return `<button type="button" data-month="${h.month}" class="${good ? 'good' : 'bad'} ${h.month === r.month ? 'on' : ''}" aria-label="${esc(monthLabel(h.month))}: ${good ? 'sobrou' : 'faltou'} ${esc(fmtBRL(Math.abs(h.saldo)))}">
          <span class="plot"><i style="--h:${Math.max(2, size)}%"><em>${esc(short(h.saldo))}</em></i></span><span class="name">${monthName(h.month).slice(0, 3)}</span></button>`;
      }).join('')}</div>
    </section>`;
}

function position(r) {
  const committed = pct(r.fixed + r.debtMonthly, r.income);
  return `
    <section class="rep-panel">
      <h3>Sua posição hoje</h3>
      <dl class="rep-position">
        <div><dt>Guardado na carteira</dt><dd>${money(fmtBRL(r.wealth))}</dd></div>
        <div><dt>Falta pagar em dívidas</dt><dd>${money(fmtBRL(r.debtLeft))}</dd></div>
        <div><dt>Score</dt><dd>${r.score.score}<small> de 1000</small></dd></div>
      </dl>
      ${r.income > 0 && committed ? `<p class="rep-note">Contas fixas e parcelas comprometem ${committed}% da renda de ${monthName(r.month)}.</p>` : ''}
    </section>`;
}

const steps = (r) => (r.steps.length ? `
    <section class="rep-panel rep-steps">
      <h3>O que fazer agora</h3>
      <ul>${r.steps.map((s) => `<li>${icon('check', 20)}<span>${esc(s)}</span></li>`).join('')}</ul>
    </section>` : '');

function sheet(r, owner) {
  const issued = new Date().toLocaleDateString('pt-BR');
  const head = `<header class="rep-head">${icon('handshake', 26)}<div><strong>Me ajuda aí</strong><small>Relatório de ${monthName(r.month)} de ${r.month.slice(0, 4)}${owner ? `, ${esc(owner)}` : ''}</small></div><small>${issued}</small></header>`;
  if (r.empty) {
    return `${head}<section class="rep-panel"><h3>Nada lançado em ${monthName(r.month)}</h3><p class="rep-lead">Escolha outro mês acima ou registre os gastos e as entradas para gerar o relatório.</p></section>`;
  }
  return `${head}${verdict(r)}
    <div class="rep-grid">
      ${flow(r)}${r.out > 0 ? donut(r) : ''}${r.out > 0 ? losses(r) : ''}${r.out > 0 ? biggest(r) : ''}${incomes(r)}${history(r)}${steps(r)}${position(r)}
    </div>`;
}

/* ---------- page ---------- */

export function openFinancialReportModal(user) {
  const email = (user?.email || (typeof user === 'string' ? user : '')).trim().toLowerCase();
  const profile = gamification.getProfile(email) || {};
  const owner = profile.nome || user?.name || '';
  document.getElementById('financial-report-modal')?.remove();

  let report;
  const page = document.createElement('div');
  page.id = 'financial-report-modal';
  page.className = 'rep';
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-modal', 'true');
  page.setAttribute('aria-label', 'Relatório do mês');
  page.innerHTML = `
    <div class="rep-top">
      <button class="icon-btn" id="btn-close-report-modal" aria-label="Fechar relatório">${icon('x', 22)}</button>
      <div class="rep-nav">
        <button class="icon-btn flip" id="rep-prev" aria-label="Mês anterior">${icon('chevron', 20)}</button>
        <select id="rep-month" aria-label="Mês do relatório"></select>
        <button class="icon-btn" id="rep-next" aria-label="Mês seguinte">${icon('chevron', 20)}</button>
      </div>
      <button class="btn btn-primary btn-sm" id="btn-print-report">${icon('printer', 16)}PDF</button>
    </div>
    <div class="rep-scroll" tabindex="-1">
      <main class="rep-sheet"></main>
      <div class="rep-export">
        <button class="btn btn-secondary btn-sm" id="btn-download-html-report">${icon('download', 16)}Baixar página</button>
        <button class="btn btn-secondary btn-sm" id="btn-export-csv-report">${icon('download', 16)}Exportar planilha</button>
      </div>
    </div>`;
  document.body.appendChild(page);
  const pageOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const $ = (s) => page.querySelector(s);
  const scroller = $('.rep-scroll');

  function show(month) {
    report = buildReport(email, month);
    $('.rep-sheet').innerHTML = sheet(report, owner);
    $('#rep-month').innerHTML = report.months.map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${cap(monthName(m))} ${m.slice(0, 4)}</option>`).join('');
    const at = report.months.indexOf(month); // newest first
    $('#rep-next').disabled = at <= 0;
    $('#rep-prev').disabled = at >= report.months.length - 1;
    scroller.scrollTop = 0;
  }
  const move = (by) => show(report.months[report.months.indexOf(report.month) + by]);

  function close() {
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = pageOverflow;
    page.remove();
  }
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);

  $('#btn-close-report-modal').addEventListener('click', close);
  $('#rep-prev').addEventListener('click', () => move(1));
  $('#rep-next').addEventListener('click', () => move(-1));
  $('#rep-month').addEventListener('change', (e) => show(e.target.value));
  $('#btn-print-report').addEventListener('click', () => window.print());
  $('#btn-download-html-report').addEventListener('click', () => downloadHtml(report, $('.rep-sheet')));
  $('#btn-export-csv-report').addEventListener('click', () => exportTransactionsCSV(email, report.all));

  // Tap a slice or its name to read it in the middle of the circle; tap again to go back
  $('.rep-sheet').addEventListener('click', (e) => {
    const other = e.target.closest('[data-month]');
    if (other) {
      if (other.dataset.month !== report.month) show(other.dataset.month);
      return;
    }
    const hit = e.target.closest('.rep-legend button, .rep-donut circle');
    if (!hit) return;
    const button = page.querySelector(`.rep-legend button[data-i="${hit.dataset.i}"]`);
    const on = button.getAttribute('aria-pressed') !== 'true';
    page.querySelectorAll('.rep-legend button').forEach((b) => b.setAttribute('aria-pressed', on && b === button));
    page.querySelectorAll('.rep-donut circle').forEach((c) => c.classList.toggle('dim', on && c.dataset.i !== hit.dataset.i));
    const center = page.querySelector('[data-center]');
    const from = on ? button : center;
    center.firstElementChild.textContent = from.dataset.name;
    center.lastElementChild.textContent = from.dataset.value;
  });

  show(curMonthKey());
  scroller.focus({ preventScroll: true });
}

/* ---------- files ---------- */

function save(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadHtml(report, sheetEl) {
  const css = tokensCss.replace(/@font-face\s*{[^}]*}/g, '') + reportCss;
  save(
    `relatorio-me-ajuda-ai-${report.month}.html`,
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Relatório de ${monthName(report.month)} de ${report.month.slice(0, 4)}, Me ajuda aí</title><style>${css}</style></head><body class="rep-file"><main class="rep-sheet">${sheetEl.innerHTML}</main></body></html>`,
    'text/html;charset=utf-8'
  );
  showToast('Relatório baixado.', 'success');
}

function exportTransactionsCSV(email, all) {
  if (!all.length) {
    showToast('Nenhum lançamento para exportar.', 'warning');
    return;
  }
  // A leading = + - @ would run as a formula in a spreadsheet
  const text = (v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const lines = [...all]
    .sort((a, b) => (b.data || '').localeCompare(a.data || ''))
    .map((t) => [t.data, t.tipo, t.subcategoria, t.desc, t.moeda || 'BRL'].map(text).concat(`"${Number(t.valor || 0).toFixed(2).replace('.', ',')}"`, t.recorrenteId ? '"Sim"' : '"Não"').join(';'));
  save(
    `extrato-me-ajuda-ai-${curMonthKey()}.csv`,
    `\uFEFF${['Data', 'Tipo', 'Categoria', 'Descrição', 'Moeda', 'Valor', 'Recorrente'].join(';')}\r\n${lines.join('\r\n')}`,
    'text/csv;charset=utf-8'
  );
  showToast('Planilha exportada.', 'success');
}
