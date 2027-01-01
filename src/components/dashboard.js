/**
 * Início: what is left this month, the month day by day, what is due and the latest entries.
 */
import { reminders } from '../services/reminders.js';
import { toggleReminders } from './reminderToggle.js';
import { finance, fmtBRL, fmtCurrencyTx, getBRLValue, curMonthKey, todayKey, TAG_LABELS } from '../services/finance.js';
import { budgetService } from '../services/budget.js';
import { debtService } from '../services/debt.js';
import { paidTxIds } from '../services/paid.js';
import { openPayInstallmentSheet } from './payInstallmentSheet.js';
import { scoreEngine } from '../services/score.js';
import { pwa } from '../services/pwa.js';
import { icon, txIcon, catIcon, esc, money } from '../utils/icon.js';
import { openTransactionsModal } from './transactionsModal.js';
import { openRecurringModal } from './recurringModal.js';
import { openTransactionEditModal } from './transactionEditModal.js';
import { openDebtModal } from './debtModal.js';
import { openDebtEditModal } from './debtEditModal.js';
import { taskService, shiftMonth } from '../services/tasks.js';
import { openTaskSheet, taskRow, toggleTask, monthName as nameOf } from './taskSheet.js';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const isIncome = (t) => t.tipo === 'salario' || t.tipo === 'freelance';
const isExpense = (t) => t.tipo === 'gasto' || t.tipo === 'contafixa';
const dayOf = (iso) => Number(iso.slice(8, 10));
const value = (t) => getBRLValue(t.valor, t.moeda);

const row = (t, sub) => `
  <button class="row" data-tx="${esc(t.id)}">
    <span class="row-ic">${txIcon(t)}</span>
    <span class="row-main"><strong>${esc(t.desc)}</strong><small>${esc(sub)}</small></span>
    <span class="row-val ${isIncome(t) ? 'pos' : ''}">${isIncome(t) ? '+' : ''}${esc(fmtCurrencyTx(t.valor, t.moeda))}</span>
  </button>`;

function dayStrip(expenses, monthKeyStr, today, isDue) {
  const [y, m] = monthKeyStr.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const paid = Array(days + 1).fill(0);
  const due = Array(days + 1).fill(0);
  expenses.forEach((t) => ((isDue(t) ? due : paid)[dayOf(t.data)] += value(t)));
  const max = Math.max(...paid, ...due, 1);
  const height = (v) => (v ? Math.max(5, Math.sqrt(v / max) * 100) : 0); // square root: a rent day must not flatten the rest
  return Array.from({ length: days }, (_, i) => {
    const d = i + 1;
    const total = paid[d] + due[d];
    const label = `${d} de ${MONTHS[m - 1]}: ${total ? fmtBRL(total) : 'sem gastos'}`;
    return `<button class="day ${d === dayOf(today) ? 'today' : ''} ${due[d] ? 'due' : ''}" data-day="${d}" data-label="${esc(label)}" aria-label="${esc(label)}" style="--h:${height(total).toFixed(1)}%;--i:${i}"><i></i></button>`;
  }).join('');
}

/** When the next installment is due, and whether this month's is already paid. */
function debtStatus(d, month, today) {
  const date = `${dayOf(d.due)} de ${MONTHS[Number(d.due.slice(5, 7)) - 1]}`;
  if (d.due < today) return `<small class="neg">Venceu em ${date}</small>`;
  if (d.due.slice(0, 7) <= month) return `<small>Vence em ${date}</small>`;
  const paidNow = d.historico.some((h) => (h.vencimento || h.data || '').startsWith(month));
  return `<small class="${paidNow ? 'pos' : ''}">${paidNow ? `Parcela de ${MONTHS[Number(month.slice(5, 7)) - 1]} paga. ` : ''}Próxima em ${date}</small>`;
}

/** The month's to-do list: what is pending, and the costs still to be informed. */
function taskPanel(tasks, last, monthName, lastName) {
  const pending = tasks.itens.filter((t) => !t.feito);
  const ask = (n, name, id) =>
    n ? `<button class="remind-btn" id="${id}">Informar o custo de ${n} ${n === 1 ? 'tarefa' : 'tarefas'} de ${name}</button>` : '';
  return `
    <section class="panel" id="task-panel">
      <div class="panel-head"><h2>Tarefas de ${monthName}</h2><button class="link" id="btn-open-tasks">${tasks.itens.length ? 'Abrir lista' : 'Criar lista'}</button></div>
      ${
        tasks.itens.length
          ? `<span class="meter"><i style="width:${(tasks.feitos / tasks.itens.length) * 100}%"></i></span>
             <p class="panel-note">${tasks.feitos} de ${tasks.itens.length} ${tasks.itens.length === 1 ? 'feita' : 'feitas'}${tasks.total ? `<b>${esc(fmtBRL(tasks.total))} nos gastos</b>` : ''}</p>
             ${pending.length ? `<div class="rows">${pending.slice(0, 4).map(taskRow).join('')}</div>` : ''}`
          : '<p class="panel-note">Anote o que precisa fazer no mês. O custo de cada item feito entra nos seus gastos.</p>'
      }
      ${ask(tasks.falta.length, monthName, 'btn-task-costs')}${ask(last.falta.length, lastName, 'btn-task-costs-last')}
    </section>`;
}

export function renderDashboard(container, user, onDataChanged, onNavigateTab, onAdd) {
  const userEmail = user.email;
  const month = curMonthKey();
  const today = todayKey();
  const monthName = MONTHS[Number(month.slice(5, 7)) - 1];
  const kpis = finance.calculateMonthKPIs(userEmail, month);
  const budget = budgetService.calculateCategoryProgress(userEmail, month);
  const debts = debtService.getSummary(userEmail);
  const score = scoreEngine.calculateScore(userEmail);
  const recurring = finance.getRecurring(userEmail).length;
  const tasks = taskService.getMonth(userEmail, month);
  const lastMonth = shiftMonth(month, -1);

  const txs = [...kpis.transactions].sort((a, b) => b.data.localeCompare(a.data));
  const expenses = txs.filter(isExpense);
  const settled = paidTxIds(userEmail);
  const isDue = (t) => t.data > today && !settled.has(String(t.id));
  const upcoming = expenses.filter(isDue).reverse();
  const latest = txs.filter((t) => t.data <= today || settled.has(String(t.id))).slice(0, 6);
  const dueTotal = upcoming.reduce((s, t) => s + value(t), 0);
  const spent = kpis.despesa - dueTotal;
  const daysInMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const shortDate = (iso) => (iso === today ? 'Hoje' : `${dayOf(iso)} de ${monthName}`);
  const openDebts = debts.ativas
    .map((d) => ({ ...d, due: debtService.nextDue(d) }))
    .sort((a, b) => a.due.localeCompare(b.due));
  const barClass = budget.totalPct >= 100 ? 'over' : budget.totalPct >= 80 ? 'near' : '';

  container.innerHTML = `
    <div id="tab-dash" class="home">
      <section class="hero">
        <p class="hero-label">${kpis.saldo < 0 ? 'Falta' : 'Sobra'} em ${monthName}</p>
        <p class="hero-value ${kpis.saldo < 0 ? 'neg' : ''}">${money(fmtBRL(Math.abs(kpis.saldo)))}</p>
        <p class="hero-note">${esc(kpis.health.text)}</p>
        <dl class="figures">
          <div><dt>Entrou</dt><dd class="pos">${money(fmtBRL(kpis.receita))}</dd></div>
          <div><dt>Saiu</dt><dd>${money(fmtBRL(kpis.despesa))}</dd></div>
          <div><dt>Investiu</dt><dd>${money(fmtBRL(kpis.invest))}</dd></div>
        </dl>
      </section>

      <section class="strip" aria-label="Gastos por dia">
        <div class="strip-head">
          <h2>Gastos de ${monthName}, dia a dia</h2>
          <output id="day-label">${dueTotal ? `${esc(fmtBRL(spent))} pagos, ${esc(fmtBRL(dueTotal))} a vencer` : `${esc(fmtBRL(spent))} até hoje`}</output>
        </div>
        <div class="days">${dayStrip(expenses, month, today, isDue)}</div>
        <div class="days-axis"><span>1</span>${dayOf(today) > 3 && dayOf(today) < 29 ? `<span class="now" style="--x:${((dayOf(today) - 0.5) / daysInMonth) * 100}%">hoje, ${dayOf(today)}</span>` : ''}<span>${daysInMonth}</span></div>
      </section>

      <div class="cols">
        <div>
          ${
            upcoming.length
              ? `<section class="panel">
                  <div class="panel-head"><h2>Vem por aí</h2><button class="link" id="btn-open-rec">Contas recorrentes</button></div>
                  <div class="rows">${upcoming.slice(0, 4).map((t) => row(t, `Vence em ${dayOf(t.data)} de ${monthName}`)).join('')}</div>
                  ${['off', 'install'].includes(reminders.status(user.email)) ? `<button class="remind-btn" id="btn-remind">${icon('bell', 18)}Avisar antes de vencer</button>` : ''}
                </section>`
              : ''
          }
          ${taskPanel(tasks, taskService.getMonth(userEmail, lastMonth), monthName, nameOf(lastMonth))}
          <section class="panel">
            <div class="panel-head"><h2>Últimos lançamentos</h2>${txs.length ? '<button class="link" id="btn-open-tx">Ver todos</button>' : ''}</div>
            ${
              latest.length
                ? `<div class="rows">${latest.map((t) => row(t, `${shortDate(t.data)} · ${t.subcategoria || TAG_LABELS[t.tipo] || t.tipo}`)).join('')}</div>`
                : `<div class="empty"><p>Comece pelo que entrou neste mês. A partir daí, o app calcula quanto sobra.</p><button class="btn btn-primary" id="btn-empty-add">${icon('plus', 18)}Fazer o primeiro lançamento</button></div>`
            }
          </section>
          ${!upcoming.length && recurring ? '<p class="foot-link"><button class="link" id="btn-open-rec">Ver contas recorrentes</button></p>' : ''}
        </div>

        <div>
          <button class="panel panel-btn" id="btn-goto-metas">
            <span class="panel-head"><span class="h2">Metas de gastos</span>${icon('chevron', 18)}</span>
            ${
              budget.hasBudgets
                ? `<span class="meter ${barClass}"><i style="width:${Math.min(100, budget.totalPct)}%"></i></span>
                   <span class="panel-note">${esc(fmtBRL(budget.totalSpent))} de ${esc(fmtBRL(budget.totalLimit))}<b>${budget.totalPct}%</b></span>`
                : '<span class="panel-note">Defina um teto por categoria e receba um aviso antes de estourar.</span>'
            }
          </button>

          <section class="panel">
            <div class="panel-head"><h2>Dívidas e parcelas</h2><button class="link" id="${debts.total ? 'btn-open-debts' : 'btn-add-debt'}">${debts.total ? 'Ver todas' : 'Cadastrar'}</button></div>
            ${
              debts.ativas.length
                ? `<p class="panel-figure">${money(fmtBRL(debts.totalRestante))}<small>faltam no total</small></p>
                   ${openDebts
                     .slice(0, 3)
                     .map(
                       (d) => `
                     <div class="debt">
                       <div class="debt-top"><span class="row-ic">${catIcon(d.categoria)}</span>
                         <span class="row-main"><strong>${esc(d.nome)}</strong><small>${d.parcelasPagas} de ${d.totalParcelas} pagas</small>${debtStatus(d, month, today)}</span>
                         ${d.due.slice(0, 7) > month ? '' : `<button class="btn btn-secondary btn-sm" data-pay="${esc(d.id)}">Pagar ${esc(fmtBRL(d.valorParcela))}</button>`}</div>
                       <span class="meter"><i style="width:${d.progressoPct}%"></i></span>
                     </div>`
                     )
                     .join('')}`
                : `<p class="panel-note">${debts.total ? 'Tudo quitado. Nenhuma parcela em aberto.' : 'Cadastre um empréstimo ou uma compra parcelada para saber quanto falta.'}</p>`
            }
          </section>

          <button class="panel panel-btn" id="btn-goto-score">
            <span class="panel-head"><span class="h2">Score financeiro</span>${icon('chevron', 18)}</span>
            <span class="panel-figure">${score.score}<small>de 1000 · ${esc(score.tier.nome)}</small></span>
            <span class="meter"><i style="width:${score.score / 10}%"></i></span>
          </button>

          <div class="panel install" id="pwa-banner" hidden>
            <span class="row-ic">${icon('phone')}</span>
            <span class="row-main"><strong>Instale na tela inicial</strong><small>Abre como aplicativo, sem o navegador.</small></span>
            <button class="btn btn-secondary btn-sm" id="btn-banner-install">Instalar</button>
            <button class="icon-btn" id="btn-banner-dismiss" aria-label="Dispensar">${icon('x', 18)}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const on = (sel, fn) => container.querySelector(sel)?.addEventListener('click', fn);
  const changed = () => onDataChanged?.();

  on('#btn-open-tx', () => openTransactionsModal(user, month, changed));
  on('#btn-open-rec', () => openRecurringModal(user, changed));
  on('#btn-remind', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const status = await toggleReminders(user.email);
    btn.disabled = false;
    btn.hidden = status === 'on';
  });
  on('#btn-open-tasks', () => openTaskSheet(user, changed));
  on('#btn-task-costs', () => openTaskSheet(user, changed, { view: 'finish' }));
  on('#btn-task-costs-last', () => openTaskSheet(user, changed, { mes: lastMonth, view: 'finish' }));
  const panel = container.querySelector('#task-panel');
  panel.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-edit]');
    if (hit) openTaskSheet(user, changed, { view: 'edit', editId: hit.dataset.edit });
  });
  panel.addEventListener('change', async (e) => {
    const item = tasks.itens.find((t) => t.id === e.target.dataset.check);
    if (item && (await toggleTask(userEmail, item))) changed();
  });
  on('#btn-empty-add', onAdd);
  on('#btn-goto-metas', () => onNavigateTab('metas'));
  on('#btn-goto-score', () => onNavigateTab('score'));
  on('#btn-open-debts', () => openDebtModal(user, changed));
  on('#btn-add-debt', () => openDebtEditModal(userEmail, null, changed));

  container.querySelectorAll('[data-tx]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const tx = txs.find((t) => String(t.id) === btn.dataset.tx);
      if (tx) openTransactionEditModal(user, tx, changed);
    })
  );

  // Day strip: tapping or hovering a day shows its total in the header
  const label = container.querySelector('#day-label');
  const resting = label.textContent;
  const days = container.querySelector('.days');
  const show = (e) => {
    const day = e.target.closest('.day');
    if (day) label.textContent = day.dataset.label;
  };
  days.addEventListener('pointerover', show);
  days.addEventListener('focusin', show);
  days.addEventListener('click', show);
  days.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && (label.textContent = resting));

  container.querySelectorAll('[data-pay]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const debt = debts.ativas.find((d) => String(d.id) === btn.dataset.pay);
      if (debt) openPayInstallmentSheet(userEmail, debt, changed);
    })
  );

  const banner = container.querySelector('#pwa-banner');
  pwa.onInstallAvailabilityChange((available) => (banner.hidden = !available || pwa.isDismissedOrInstalled()));
  on('#btn-banner-install', () => pwa.promptInstall());
  on('#btn-banner-dismiss', () => {
    pwa.dismissBanner();
    banner.hidden = true;
  });
}
