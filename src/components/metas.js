import { budgetService } from '../services/budget.js';
import { fmtBRL, curMonthKey } from '../services/finance.js';
import { openAddBudgetModal } from './budgetModal.js';
import { showToast } from './toast.js';
import { icon, catIcon, esc, money } from '../utils/icon.js';

const brl0 = (v) => esc(Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));

export function renderMetasView(container, user, onDataChanged) {
  const userEmail = user.email;
  const budgetData = budgetService.calculateCategoryProgress(userEmail, curMonthKey());

  const barClass = (pct) => (pct >= 100 ? 'over' : pct >= 80 ? 'near' : '');
  const left = budgetData.totalLimit - budgetData.totalSpent;

  container.innerHTML = `
    <div id="tab-metas">
      ${
        budgetData.hasBudgets
          ? `
        <section class="hero">
          <p class="hero-label">${left < 0 ? 'Passou do teto em' : 'Ainda dá para gastar'}</p>
          <p class="hero-value ${left < 0 ? 'neg' : ''}">${money(fmtBRL(Math.abs(left)))}</p>
          <span class="meter big ${barClass(budgetData.totalPct)}"><i style="width:${Math.min(100, budgetData.totalPct)}%"></i></span>
          <p class="hero-note">${esc(fmtBRL(budgetData.totalSpent))} gastos de ${esc(fmtBRL(budgetData.totalLimit))}, ${budgetData.totalPct}% do teto do mês.</p>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Por categoria</h2><button id="btn-add-meta-list" class="btn btn-secondary btn-sm">${icon('plus', 16)}Nova meta</button></div>
          <div class="rows">
            ${[...budgetData.categoryList]
              .sort((a, b) => b.pct - a.pct)
              .map(
                (item) => `
              <div class="row goal-row">
                <button class="row-hit btn-edit-budget" data-cat="${esc(item.category)}" aria-label="Editar meta de ${esc(item.category)}">
                  <span class="row-ic">${catIcon(item.category)}</span>
                  <span class="row-main">
                    <strong>${esc(item.category)}</strong>
                    <span class="meter ${barClass(item.pct)}"><i style="width:${Math.min(100, item.pct)}%"></i></span>
                    <small>${brl0(item.spent)} de ${brl0(item.limit)}</small>
                  </span>
                  <span class="row-val ${item.pct >= 100 ? 'neg' : ''}">${item.pct}%<small>${item.spent > item.limit ? `${brl0(item.spent - item.limit)} acima` : `restam ${brl0(item.limit - item.spent)}`}</small></span>
                </button>
                <button class="icon-btn btn-del-budget" data-cat="${esc(item.category)}" aria-label="Excluir meta de ${esc(item.category)}">${icon('trash', 18)}</button>
              </div>`
              )
              .join('')}
          </div>
        </section>`
          : `
        <section class="panel empty big">
          <h2>Quanto você quer gastar por mês?</h2>
          <p>Defina um teto para categorias como Lazer ou Transporte. O app avisa quando você chegar a 80%.</p>
          <button id="btn-add-meta-empty" class="btn btn-primary">${icon('plus', 18)}Criar a primeira meta</button>
        </section>`
      }
    </div>
  `;

  // Bind Add Meta buttons
  const openModalHandler = () => {
    openAddBudgetModal(userEmail, '', () => {
      renderMetasView(container, user, onDataChanged);
      if (onDataChanged) onDataChanged();
    });
  };

  const btnHero = container.querySelector('#btn-add-meta-hero');
  if (btnHero) btnHero.addEventListener('click', openModalHandler);

  const btnList = container.querySelector('#btn-add-meta-list');
  if (btnList) btnList.addEventListener('click', openModalHandler);

  const btnEmpty = container.querySelector('#btn-add-meta-empty');
  if (btnEmpty) btnEmpty.addEventListener('click', openModalHandler);

  // Bind Edit buttons
  container.querySelectorAll('.btn-edit-budget').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      openAddBudgetModal(userEmail, cat, () => {
        renderMetasView(container, user, onDataChanged);
        if (onDataChanged) onDataChanged();
      });
    });
  });

  // Bind Delete buttons
  container.querySelectorAll('.btn-del-budget').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      budgetService.removeCategoryBudget(userEmail, cat);
      showToast(`Meta de ${cat} removida.`, 'info');
      renderMetasView(container, user, onDataChanged);
      if (onDataChanged) onDataChanged();
    });
  });
}
