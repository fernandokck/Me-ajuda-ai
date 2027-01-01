/**
 * Edits the yearly savings goal set during sign-up.
 */
import { gamification } from '../services/gamification.js';
import { attachCurrencyMask, formatRawToCurrency } from '../utils/mask.js';
import { icon } from '../utils/icon.js';
import { showToast } from './toast.js';

export function openGoalSheet(userEmail, current, onSaved) {
  document.getElementById('goal-sheet')?.remove();
  const modal = document.createElement('div');
  modal.id = 'goal-sheet';
  modal.className = 'badge-modal-backdrop';
  modal.innerHTML = `
    <form class="profile-modal-card sheet" role="dialog" aria-modal="true" aria-labelledby="goal-title" novalidate>
      <div class="sheet-head">
        <h3 id="goal-title">Meta de economia para o ano</h3>
        <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x', 20)}</button>
      </div>
      <label class="amount"><span>R$</span><input id="goal-valor" type="text" inputmode="numeric" placeholder="0,00" autocomplete="off" aria-label="Valor da meta" value="${current ? formatRawToCurrency(Math.round(current * 100)) : ''}"></label>
      <p class="task-help">O progresso soma o que você lançou como investimento em ${new Date().getFullYear()}. Mudar a meta não altera nenhum lançamento.</p>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary btn-block btn-lg">Salvar meta</button>
    </form>`;
  document.body.appendChild(modal);
  const $ = (sel) => modal.querySelector(sel);
  const mask = attachCurrencyMask($('#goal-valor'));

  const close = () => {
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  modal.addEventListener('click', (e) => (e.target === modal || e.target.closest('[data-close]')) && close());

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fail = (msg) => {
      $('.form-error').textContent = msg;
      $('.form-error').hidden = false;
      $('#goal-valor').focus();
    };
    const meta = mask.getNumericValue();
    if (!(meta > 0)) return fail('Informe o valor da meta.');
    $('[type=submit]').disabled = true;
    try {
      const updated = await gamification.updateYearlyGoal(userEmail, meta);
      close();
      showToast('Meta do ano atualizada.', 'success');
      onSaved?.(updated);
    } catch (err) {
      $('[type=submit]').disabled = false;
      fail(err.message || 'Não foi possível salvar. Tente de novo.');
    }
  });
  $('#goal-valor').focus();
}
