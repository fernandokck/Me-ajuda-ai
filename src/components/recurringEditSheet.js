/**
 * Edits a saved recurring rule. Months already past keep what was registered; the entry
 * of the current month changes too, unless the person turns that off.
 */
import { finance, curMonthKey, monthKey, occurrenceDate, CATEGORIES, TAG_LABELS } from '../services/finance.js';
import { attachCurrencyMask, formatRawToCurrency } from '../utils/mask.js';
import { icon, esc } from '../utils/icon.js';
import { showToast } from './toast.js';
import { monthName } from './taskSheet.js';

const CATS = { gasto: 'gasto', contafixa: 'gasto', investimento: 'investimento' };
const SYMBOL = { BRL: 'R$', USD: 'US$', EUR: '€' };
const opt = (value, label, selected) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;

export function openRecurringEditSheet(userEmail, rule, onSaved) {
  document.getElementById('rec-edit-sheet')?.remove();
  const current = finance
    .getTransactions(userEmail)
    .find((t) => String(t.recorrenteId) === String(rule.id) && monthKey(t.data) === curMonthKey());

  const modal = document.createElement('div');
  modal.id = 'rec-edit-sheet';
  modal.className = 'badge-modal-backdrop';
  modal.innerHTML = `
    <form class="profile-modal-card sheet" role="dialog" aria-modal="true" aria-labelledby="rec-edit-title" novalidate>
      <div class="sheet-head">
        <h3 id="rec-edit-title">Editar conta recorrente</h3>
        <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x', 20)}</button>
      </div>
      <label class="amount">
        <span id="re-symbol"></span>
        <input id="re-valor" type="text" inputmode="numeric" placeholder="0,00" autocomplete="off" aria-label="Valor" value="${formatRawToCurrency(Math.round(rule.valor * 100), rule.moeda || 'BRL')}">
      </label>
      <div class="field"><label for="re-desc">Descrição</label><input id="re-desc" class="input" type="text" autocomplete="off" value="${esc(rule.desc)}"></div>
      <div class="field-pair">
        <div class="field"><label for="re-tipo">Tipo</label><select id="re-tipo" class="input">${Object.entries(TAG_LABELS).map(([id, name]) => opt(id, name, rule.tipo)).join('')}</select></div>
        <div class="field"><label for="re-dia">Dia do vencimento</label><input id="re-dia" class="input" type="number" inputmode="numeric" min="1" max="31" value="${esc(rule.diaVencimento)}"></div>
      </div>
      <div class="field" id="re-cat-wrap"><label for="re-cat">Categoria</label><select id="re-cat" class="input"></select></div>
      <div class="field" id="re-moeda-wrap"><label for="re-moeda">Moeda</label><select id="re-moeda" class="input">${opt('BRL', 'Real', rule.moeda)}${opt('USD', 'Dólar', rule.moeda)}${opt('EUR', 'Euro', rule.moeda)}</select></div>
      ${current ? `<label class="switch-row"><span>Mudar também o lançamento de ${monthName(curMonthKey())}</span><input type="checkbox" id="re-atual" role="switch" checked></label>` : ''}
      <p class="task-help">Os meses anteriores continuam como estão.</p>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary btn-block btn-lg">Salvar</button>
    </form>`;
  document.body.appendChild(modal);

  const $ = (sel) => modal.querySelector(sel);
  const tipo = () => $('#re-tipo').value;
  const currency = () => (tipo() === 'investimento' ? $('#re-moeda').value : 'BRL');
  const mask = attachCurrencyMask($('#re-valor'), currency);

  function paint() {
    const group = CATS[tipo()];
    $('#re-cat-wrap').hidden = !group;
    $('#re-moeda-wrap').hidden = tipo() !== 'investimento';
    $('#re-symbol').textContent = SYMBOL[currency()];
    if (!group) return;
    // Keeps what is saved (even a custom category, or none) while the type is the same kind
    const same = CATS[rule.tipo] === group;
    const chosen = $('#re-cat').value || (same ? rule.subcategoria || '' : CATEGORIES[group][0]);
    const list = [...new Set([...(same ? [rule.subcategoria || ''] : []), ...CATEGORIES[group]])];
    $('#re-cat').innerHTML = list.map((c) => opt(c, c || 'Sem categoria', chosen)).join('');
  }

  const close = () => {
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  modal.addEventListener('click', (e) => (e.target === modal || e.target.closest('[data-close]')) && close());
  $('#re-tipo').addEventListener('change', () => {
    paint();
    mask.reformat();
  });
  $('#re-moeda').addEventListener('change', () => {
    paint();
    mask.reformat();
  });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fail = (msg, field) => {
      $('.form-error').textContent = msg;
      $('.form-error').hidden = false;
      $(field)?.focus();
    };
    const dia = Number($('#re-dia').value);
    const data = {
      tipo: tipo(),
      desc: $('#re-desc').value.trim(),
      valor: mask.getNumericValue(),
      subcategoria: CATS[tipo()] ? $('#re-cat').value : '',
      diaVencimento: dia,
      moeda: currency()
    };
    if (!(data.valor > 0)) return fail('Informe o valor.', '#re-valor');
    if (!data.desc) return fail('Diga do que se trata, em poucas palavras.', '#re-desc');
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return fail('Informe um dia de vencimento de 1 a 31.', '#re-dia');

    $('[type=submit]').disabled = true;
    try {
      await finance.updateRecurring(userEmail, rule.id, data);
      if ($('#re-atual')?.checked) {
        await finance.updateTransaction(userEmail, current.id, { ...data, desc: `${data.desc} (recorrente)`, data: occurrenceDate(curMonthKey(), dia) });
      }
      close();
      showToast('Conta recorrente atualizada.', 'success');
      onSaved?.();
    } catch (err) {
      $('[type=submit]').disabled = false;
      fail(err.message || 'Não foi possível salvar. Tente de novo.');
    }
  });

  paint();
}
