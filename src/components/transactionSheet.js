/**
 * New transaction sheet, opened by the "+" button from any screen.
 */
import confetti from 'canvas-confetti';
import { finance, fmtBRL, todayKey, CATEGORIES } from '../services/finance.js';
import { budgetService } from '../services/budget.js';
import { gamification } from '../services/gamification.js';
import { storage } from '../services/storage.js';
import { attachCurrencyMask } from '../utils/mask.js';
import { icon, catIcon, esc } from '../utils/icon.js';
import { showToast } from './toast.js';
import { showBadgeModal3D } from './badgeModal.js';

const TYPES = [
  { id: 'gasto', label: 'Gasto', cats: 'gasto', hint: 'Ex.: mercado da semana' },
  { id: 'contafixa', label: 'Conta fixa', cats: 'gasto', hint: 'Ex.: aluguel' },
  { id: 'salario', label: 'Salário', hint: 'Ex.: salário de dezembro' },
  { id: 'freelance', label: 'Extra', hint: 'Ex.: projeto avulso' },
  { id: 'investimento', label: 'Investir', cats: 'investimento', hint: 'Ex.: aporte no Tesouro' }
];
const SYMBOL = { BRL: 'R$', USD: 'US$', EUR: '€' };
const SHORT_LIST = 7;

export function openTransactionSheet(user, onSaved) {
  document.getElementById('tx-sheet')?.remove();
  const userEmail = user.email;
  let type = TYPES[0];
  let category = '';
  let showAll = false;

  // Categories the person uses most come first
  const usage = {};
  finance.getTransactions(userEmail).forEach((t) => {
    if (t.subcategoria) usage[t.subcategoria] = (usage[t.subcategoria] || 0) + 1;
  });
  const categoriesFor = (key) => [...CATEGORIES[key]].sort((a, b) => (usage[b] || 0) - (usage[a] || 0));

  const modal = document.createElement('div');
  modal.id = 'tx-sheet';
  modal.className = 'badge-modal-backdrop';
  modal.innerHTML = `
    <form class="profile-modal-card sheet" role="dialog" aria-modal="true" aria-labelledby="tx-title" novalidate>
      <div class="sheet-head">
        <h3 id="tx-title">Novo lançamento</h3>
        <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x', 20)}</button>
      </div>
      <div class="seg" id="tx-types" role="group" aria-label="Tipo">
        ${TYPES.map((t) => `<button type="button" data-type="${t.id}">${t.label}</button>`).join('')}
      </div>
      <label class="amount">
        <span id="tx-symbol">R$</span>
        <input id="tx-valor" type="text" inputmode="numeric" placeholder="0,00" autocomplete="off" aria-label="Valor">
      </label>
      <div class="field"><label for="tx-desc">Descrição</label><input id="tx-desc" class="input" type="text" autocomplete="off"></div>
      <div id="tx-cats-wrap"><span class="field-label">Categoria</span><div class="chips" id="tx-cats"></div></div>
      <div class="field-pair">
        <div class="field"><label for="tx-data">Data</label><input id="tx-data" class="input" type="date" value="${todayKey()}"></div>
        <div class="field" id="tx-moeda-wrap" hidden>
          <label for="tx-moeda">Moeda</label>
          <select id="tx-moeda" class="input"><option value="BRL">Real</option><option value="USD">Dólar</option><option value="EUR">Euro</option></select>
        </div>
        <div class="field" id="tx-venc-wrap" hidden>
          <label for="tx-vencimento">Dia do vencimento</label>
          <input id="tx-vencimento" class="input" type="number" inputmode="numeric" min="1" max="31">
        </div>
      </div>
      <label class="switch-row"><span>Repetir todo mês</span><input type="checkbox" id="tx-recorrente" role="switch"></label>
      <p class="form-error" id="tx-error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary btn-block btn-lg">Adicionar</button>
    </form>`;
  document.body.appendChild(modal);

  const $ = (sel) => modal.querySelector(sel);
  const currency = () => (type.id === 'investimento' ? $('#tx-moeda').value : 'BRL');
  const mask = attachCurrencyMask($('#tx-valor'), currency);

  function paintCategories() {
    $('#tx-cats-wrap').hidden = !type.cats;
    if (!type.cats) return;
    const all = categoriesFor(type.cats);
    if (!all.includes(category)) category = all[0];
    let list = showAll ? all : all.slice(0, SHORT_LIST);
    if (!list.includes(category)) list = [category, ...list.slice(0, -1)];
    $('#tx-cats').innerHTML =
      list.map((c) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${c === category}">${catIcon(c, 18)}${esc(c)}</button>`).join('') +
      (all.length > SHORT_LIST && !showAll ? '<button type="button" class="chip more" data-more>Ver todas</button>' : '');
  }

  function paintType() {
    modal.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === type.id));
    $('#tx-moeda-wrap').hidden = type.id !== 'investimento';
    $('#tx-symbol').textContent = SYMBOL[currency()];
    $('#tx-desc').placeholder = type.hint;
    paintCategories();
  }

  const close = () => {
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);

  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-close]')) return close();
    const t = e.target.closest('[data-type]');
    if (t) {
      type = TYPES.find((x) => x.id === t.dataset.type);
      showAll = false;
      $('#tx-recorrente').checked = type.id === 'contafixa';
      $('#tx-venc-wrap').hidden = !$('#tx-recorrente').checked;
      paintType();
    }
    const c = e.target.closest('[data-cat]');
    if (c) {
      category = c.dataset.cat;
      paintCategories();
    }
    if (e.target.closest('[data-more]')) {
      showAll = true;
      paintCategories();
    }
  });

  $('#tx-moeda').addEventListener('change', () => {
    $('#tx-symbol').textContent = SYMBOL[currency()];
    mask?.reformat();
  });
  $('#tx-recorrente').addEventListener('change', (e) => ($('#tx-venc-wrap').hidden = !e.target.checked));

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fail = (msg, field) => {
      $('#tx-error').textContent = msg;
      $('#tx-error').hidden = false;
      $(field)?.focus();
    };
    const valor = mask ? mask.getNumericValue() : $('#tx-valor').value;
    if (!(Number(valor) > 0)) return fail('Informe o valor.', '#tx-valor');
    if (!$('#tx-desc').value.trim()) return fail('Diga do que se trata, em poucas palavras.', '#tx-desc');

    const before = gamification.calculateAchievements(userEmail).achievements;
    const submit = $('[type=submit]');
    submit.disabled = true;
    try {
      await finance.addTransaction(userEmail, {
        tipo: type.id,
        data: $('#tx-data').value,
        desc: $('#tx-desc').value.trim(),
        valor,
        moeda: currency(),
        subcategoria: type.cats ? category : '',
        recorrente: $('#tx-recorrente').checked,
        diaVencimento: $('#tx-vencimento').value
      });
      close();
      showToast('Lançamento adicionado.', 'success');
      if (type.cats === 'gasto') budgetService.checkBudgetAlert(userEmail, category);
      celebrate(user, before);
      onSaved?.();
    } catch (err) {
      submit.disabled = false;
      fail(err.message || 'Não foi possível salvar. Tente de novo.');
    }
  });

  paintType();
  $('#tx-valor').focus();
}

/** Shows a badge when the entry unlocks an achievement or a yearly goal step. */
function celebrate(user, before) {
  const after = gamification.calculateAchievements(user.email).achievements;
  const unlocked = after.find((a, i) => a.unlocked && !before[i]?.unlocked);
  if (unlocked) {
    setTimeout(() => showBadgeModal3D(unlocked, user), 400);
    return;
  }
  const p = finance.calculateYearlySavingsProgress(user.email);
  const key = `notified_milestone_${user.email}`;
  if (p.targetMeta > 0 && p.milestoneTier > storage.get(key, 0)) {
    storage.set(key, p.milestoneTier);
    confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
    setTimeout(
      () =>
        showBadgeModal3D(
          {
            nome: `Meta anual: ${p.milestoneTier}%`,
            titulo: `${p.milestoneTier}% da sua meta anual`,
            desc: `Você já acumulou ${fmtBRL(p.totalAccumulated)} da meta de ${fmtBRL(p.targetMeta)} neste ano.`,
            icone: '🎯',
            cor: '#2c45c9'
          },
          user
        ),
      600
    );
  }
}
