/**
 * Confirms the payment of an installment: due date, category and whether it enters the expenses.
 */
import confetti from 'canvas-confetti';
import { debtService, expenseCategory } from '../services/debt.js';
import { budgetService } from '../services/budget.js';
import { fmtBRL, CATEGORIES } from '../services/finance.js';
import { icon, esc } from '../utils/icon.js';
import { showToast } from './toast.js';

export function openPayInstallmentSheet(userEmail, debt, onPaid) {
  document.getElementById('pay-sheet')?.remove();
  const n = debt.parcelasPagas + 1;
  const due = debtService.nextDue(debt);
  const category = expenseCategory(debt.categoria);

  const modal = document.createElement('div');
  modal.id = 'pay-sheet';
  modal.className = 'badge-modal-backdrop';
  modal.style.zIndex = '10002';
  modal.innerHTML = `
    <form class="profile-modal-card sheet" role="dialog" aria-modal="true" aria-labelledby="pay-title" novalidate>
      <div class="sheet-head">
        <h3 id="pay-title">Pagar parcela ${n} de ${debt.totalParcelas}</h3>
        <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x', 20)}</button>
      </div>
      <p class="panel-figure">${esc(fmtBRL(debt.valorParcela))}<small>${esc(debt.nome)}</small></p>
      <label class="switch-row"><span>Somar aos gastos</span><input type="checkbox" id="pay-register" role="switch" checked></label>
      <div class="field-pair" id="pay-fields">
        <div class="field"><label for="pay-date">Vencimento</label><input id="pay-date" class="input" type="date" value="${due}"></div>
        <div class="field"><label for="pay-cat">Categoria</label><select id="pay-cat" class="input">${CATEGORIES.gasto.map((c) => `<option ${c === category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      </div>
      <p class="task-help">O gasto entra no mês do vencimento.</p>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary btn-block btn-lg">Confirmar pagamento</button>
    </form>`;
  document.body.appendChild(modal);
  const $ = (sel) => modal.querySelector(sel);
  const close = () => {
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  modal.addEventListener('click', (e) => (e.target === modal || e.target.closest('[data-close]')) && close());
  $('#pay-register').addEventListener('change', (e) => {
    $('#pay-cat').closest('.field').hidden = !e.target.checked;
    $('.task-help').hidden = !e.target.checked;
  });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = $('#pay-date').value;
    const fail = (msg) => {
      $('.form-error').textContent = msg;
      $('.form-error').hidden = false;
      $('[type=submit]').disabled = false;
    };
    if (!date) return fail('Informe o vencimento.');
    $('[type=submit]').disabled = true;
    const registerExpense = $('#pay-register').checked;
    const categoria = $('#pay-cat').value;
    const res = await debtService.payInstallment(userEmail, debt.id, { registerExpense, vencimento: date, categoria });
    if (!res.success) return fail(res.error || 'Não foi possível registrar o pagamento.');
    close();
    if (res.isQuitada) confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    showToast(res.isQuitada ? `Você quitou ${debt.nome}.` : `Parcela ${n} de ${debt.totalParcelas} paga.`, 'success');
    if (registerExpense) budgetService.checkBudgetAlert(userEmail, categoria);
    onPaid?.();
  });
}
