/** Numbers and findings of the monthly report. No markup here. */
import { finance, getBRLValue, monthKey, curMonthKey, todayKey, prevMonthKey, fmtBRL } from './finance.js';
import { budgetService } from './budget.js';
import { walletService } from './wallet.js';
import { debtService } from './debt.js';
import { paidTxIds } from './paid.js';
import { scoreEngine } from './score.js';

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthName = (ym) => MONTHS[Number(ym.slice(5, 7)) - 1];
const isIncome = (t) => t.tipo === 'salario' || t.tipo === 'freelance';
const isExpense = (t) => t.tipo === 'gasto' || t.tipo === 'contafixa';
const value = (t) => getBRLValue(t.valor, t.moeda);
const sum = (list) => list.reduce((s, t) => s + value(t), 0);
const category = (t) => t.subcategoria || (t.tipo === 'contafixa' ? 'Contas fixas' : 'Outros');
const cleanName = (t) => (t.desc || '').replace(/\s*\(recorrente\)$/i, '').trim();

function groupBy(list, key) {
  const map = new Map();
  for (const t of list) {
    const name = key(t);
    const id = name.toLowerCase();
    const g = map.get(id) || { name, total: 0, count: 0, sample: t, fixed: 0 };
    g.total += value(t);
    g.count += 1;
    if (t.tipo === 'contafixa' || t.recorrenteId) g.fixed += value(t);
    map.set(id, g);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** What weighed on the month: limits passed and categories that grew, one line per category. */
function findLosses(cats, prevCats, budgets, prevName) {
  const losses = [];
  for (const b of budgets.categoryList) {
    if (b.limit > 0 && b.spent > b.limit) {
      losses.push({ name: b.category, amount: b.spent - b.limit, text: `Passou do limite de ${fmtBRL(b.limit)}` });
    }
  }
  if (prevCats.length) {
    for (const c of cats) {
      const before = prevCats.find((p) => p.name === c.name)?.total || 0;
      const more = c.total - before;
      const known = losses.find((l) => l.name === c.name);
      if (known || more < 30 || more < before * 0.1) continue;
      losses.push({ name: c.name, amount: more, text: before ? `Subiu de ${fmtBRL(before)} em ${prevName}` : `Não apareceu em ${prevName}` });
    }
  }
  return losses.sort((a, b) => b.amount - a.amount).slice(0, 5);
}

function nextSteps({ saldo, cats, budgets, losses, small, income }) {
  const steps = [];
  const flexible = cats.find((c) => c.total - c.fixed > 0);
  if (income && saldo < 0) {
    const room = flexible ? flexible.total - flexible.fixed : 0;
    const need = -saldo;
    steps.push(room >= need
      ? `Para empatar faltaram ${fmtBRL(need)}. Reduzir ${flexible.name} em ${Math.ceil((need / room) * 100)}% já cobriria.`
      : `Para empatar faltaram ${fmtBRL(need)}. Só um corte não resolve: comece pelas contas fixas e pelas categorias maiores.`);
  }
  if (small[0]) steps.push(`${small[0].name} apareceu ${small[0].count} vezes. Cortar pela metade libera cerca de ${fmtBRL(small[0].total / 2)} por mês.`);
  const over = losses.find((l) => l.text.startsWith('Passou'));
  if (over) steps.push(`Revise o limite de ${over.name} ou acompanhe essa categoria toda semana: ela passou ${fmtBRL(over.amount)} do combinado.`);
  else if (!budgets.hasBudgets && flexible) steps.push(`Defina um limite para ${flexible.name}, a categoria em que você mais pode mexer.`);
  if (income && saldo > 0) steps.push(`Guarde uma parte da sobra de ${fmtBRL(saldo)} antes que ela vire gasto.`);
  return steps.slice(0, 3);
}

export function buildReport(email, month) {
  const all = finance.getTransactions(email);
  const kpis = finance.calculateMonthKPIs(email, month);
  const today = todayKey();
  const paid = paidTxIds(email);
  const isCurrent = month === curMonthKey();
  const txs = kpis.transactions;
  const expenses = txs.filter(isExpense);
  const prev = prevMonthKey(month);
  const cats = groupBy(expenses, category);
  const prevCats = groupBy(all.filter((t) => isExpense(t) && monthKey(t.data) === prev), category);
  const budgets = budgetService.calculateCategoryProgress(email, month);
  const losses = findLosses(cats, prevCats, budgets, monthName(prev));
  const small = groupBy(expenses.filter((t) => !t.recorrenteId && t.tipo === 'gasto'), cleanName)
    .filter((g) => g.count >= 3 && g.total / g.count < 100)
    .slice(0, 3);

  const byDay = {};
  expenses.forEach((t) => (byDay[t.data] = (byDay[t.data] || 0) + value(t)));
  const topDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || null;

  const months = finance.getAllAvailableMonths(email).filter((m) => m <= curMonthKey());
  const history = months
    .filter((m) => m <= month)
    .slice(0, 6)
    .reverse()
    .map((m) => {
      const k = finance.calculateMonthKPIs(email, m);
      return { month: m, income: k.receita, out: k.despesa, invest: k.invest, saldo: k.saldo, empty: !k.transactions.length };
    })
    .filter((h) => !h.empty);

  const debts = debtService.getSummary(email);
  const score = scoreEngine.calculateScore(email);

  return {
    month,
    months,
    isCurrent,
    income: kpis.receita,
    fixed: kpis.contafixa,
    variable: kpis.gastoVariavel,
    out: kpis.despesa,
    invest: kpis.invest,
    saldo: kpis.saldo,
    due: isCurrent ? sum(expenses.filter((t) => t.data > today && !paid.has(String(t.id)))) : 0,
    empty: !txs.length,
    count: txs.length,
    cats,
    losses,
    small,
    relief: isCurrent ? [] : prevCats
      .map((p) => ({ name: p.name, amount: p.total - (cats.find((c) => c.name === p.name)?.total || 0) }))
      .filter((r) => r.amount >= 30)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3),
    biggest: [...expenses].sort((a, b) => value(b) - value(a)).slice(0, 5),
    topDay: topDay && { date: topDay[0], total: topDay[1] },
    incomes: groupBy(txs.filter(isIncome), cleanName),
    history,
    wealth: walletService.getSummary(email).totalApproxBRL,
    debtLeft: debts.totalRestante,
    debtMonthly: debts.compromissoMensal,
    score,
    steps: nextSteps({ saldo: kpis.saldo, cats, budgets, losses, small, income: kpis.receita }),
    all
  };
}
