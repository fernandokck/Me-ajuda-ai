/**
 * Monthly to-do list: check items off, then say what each one cost. The costs become
 * expenses of the month in the chosen categories.
 */
import { taskService, shiftMonth } from '../services/tasks.js';
import { budgetService } from '../services/budget.js';
import { fmtBRL, curMonthKey, monthKey, CATEGORIES } from '../services/finance.js';
import { attachCurrencyMask, formatRawToCurrency } from '../utils/mask.js';
import { icon, catIcon, esc } from '../utils/icon.js';
import { confirmDialog } from './confirmDialog.js';
import { showToast } from './toast.js';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthName = (ym) => MONTHS[Number(ym.slice(5, 7)) - 1];
const brl = (v) => formatRawToCurrency(Math.round(v * 100), 'BRL');
const options = (selected) =>
  [...new Set([selected, ...CATEGORIES.gasto])]
    .map((c) => `<option ${c === selected ? 'selected' : ''}>${esc(c)}</option>`)
    .join('');

const taskNote = (t) => {
  if (t.lancado) return `${t.categoria} · nos gastos do mês`;
  if (t.falta) return 'Falta informar o custo';
  if (t.feito) return 'Sem custo';
  return t.custo ? `Custo previsto · ${t.categoria}` : '';
};

export const taskRow = (t) => `
  <div class="row task ${t.feito ? 'done' : ''}">
    <label class="task-check"><input type="checkbox" data-check="${esc(t.id)}" ${t.feito ? 'checked' : ''} aria-label="${esc(t.titulo)}">${icon('check', 16)}</label>
    <button type="button" class="row-hit" data-edit="${esc(t.id)}" aria-label="Editar ${esc(t.titulo)}">
      <span class="row-main"><strong>${esc(t.titulo)}</strong>${taskNote(t) ? `<small>${esc(taskNote(t))}</small>` : ''}</span>
      ${t.custo ? `<span class="row-val">${esc(fmtBRL(t.custo))}</span>` : ''}
    </button>
  </div>`;

/** Checks or unchecks. Unchecking an item already in the expenses asks first. */
export async function toggleTask(userEmail, item) {
  if (!item.feito) {
    taskService.patch(userEmail, item.id, { feito: true });
    return true;
  }
  if (item.lancado) {
    const ok = await confirmDialog({
      title: 'Voltar para pendente?',
      text: `O gasto de ${fmtBRL(item.custo)} de "${item.titulo}" sai dos seus lançamentos.`,
      confirmLabel: 'Voltar'
    });
    if (!ok) return false;
  }
  await taskService.reopen(userEmail, item);
  return true;
}

export function openTaskSheet(user, onChanged, { mes = curMonthKey(), view = 'list', editId = null } = {}) {
  document.getElementById('task-sheet')?.remove();
  const userEmail = user.email;
  let busy = false;

  const modal = document.createElement('div');
  modal.id = 'task-sheet';
  modal.className = 'badge-modal-backdrop';
  modal.innerHTML = '<div class="profile-modal-card sheet" role="dialog" aria-modal="true" aria-labelledby="task-title"></div>';
  document.body.appendChild(modal);
  const card = modal.firstElementChild;
  const $ = (sel) => card.querySelector(sel);
  const month = () => taskService.getMonth(userEmail, mes);
  const find = (id) => month().itens.find((t) => t.id === id);

  const head = (title, back) => `
    <div class="sheet-head">
      ${back ? `<button type="button" class="icon-btn flip" data-back aria-label="Voltar para a lista">${icon('chevron', 20)}</button>` : ''}
      <h3 id="task-title">${title}</h3>
      <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x', 20)}</button>
    </div>`;

  function paintList() {
    const { itens, feitos, falta, total } = month();
    const pct = itens.length ? Math.round((feitos / itens.length) * 100) : 0;
    const title = `${monthName(mes)[0].toUpperCase()}${monthName(mes).slice(1)} de ${mes.slice(0, 4)}`;
    card.innerHTML = `
      ${head('Lista de tarefas')}
      <div class="task-month">
        <button type="button" class="icon-btn flip" data-month="-1" aria-label="Mês anterior">${icon('chevron', 20)}</button>
        <strong aria-live="polite">${title}</strong>
        <button type="button" class="icon-btn" data-month="1" aria-label="Próximo mês">${icon('chevron', 20)}</button>
      </div>
      <form class="task-add" novalidate>
        <input id="task-new" class="input" type="text" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="Ex.: trocar o óleo do carro" aria-label="Nova tarefa">
        <button type="submit" class="btn btn-primary" aria-label="Adicionar tarefa">${icon('plus', 20)}</button>
      </form>
      ${
        itens.length
          ? `<span class="meter"><i style="width:${pct}%"></i></span>
             <p class="panel-note">${feitos} de ${itens.length} ${itens.length === 1 ? 'feita' : 'feitas'}${total ? `<b>${esc(fmtBRL(total))} nos gastos</b>` : ''}</p>
             <div class="rows">${itens.map(taskRow).join('')}</div>
             <div class="task-foot">
               ${
                 falta.length
                   ? '<button type="button" class="btn btn-primary btn-block btn-lg" data-finish>Finalizar e informar custos</button>'
                   : `<p>${feitos ? 'Os custos das tarefas feitas já foram informados.' : 'Marque o que já fez. No fim, informe quanto custou cada item.'}</p>`
               }
             </div>`
          : `<div class="empty"><p>Escreva o que precisa fazer em ${monthName(mes)}. Marque ao concluir e, no fim, informe quanto custou: o valor entra nos gastos do mês.</p></div>`
      }`;
  }

  function paintFinish() {
    const { falta, itens } = month();
    if (!falta.length) return go('list');
    const pending = itens.filter((t) => !t.feito).length;
    card.innerHTML = `
      ${head('Quanto custou?', true)}
      <p class="task-help">Deixe em branco o que não teve custo.${pending ? ` ${pending === 1 ? 'A tarefa pendente continua' : `As ${pending} tarefas pendentes continuam`} na lista.` : ''}</p>
      <form id="task-costs" novalidate>
        ${falta
          .map(
            (t) => `
          <fieldset class="task-cost" data-id="${esc(t.id)}">
            <legend>${esc(t.titulo)}</legend>
            <label class="task-money"><span>R$</span><input class="input" type="text" inputmode="numeric" autocomplete="off" placeholder="0,00" value="${t.custo ? brl(t.custo) : ''}" aria-label="Custo de ${esc(t.titulo)}"></label>
            <select class="input" aria-label="Categoria de ${esc(t.titulo)}">${options(t.categoria)}</select>
          </fieldset>`
          )
          .join('')}
        <div class="field"><label for="task-date">Data dos gastos</label><input id="task-date" class="input" type="date" value="${taskService.defaultDate(mes)}"></div>
        <p class="form-error" role="alert" hidden></p>
        <div class="task-foot"><button type="submit" class="btn btn-primary btn-block btn-lg"></button></div>
      </form>`;
    const rows = [...card.querySelectorAll('.task-cost')].map((el) => ({
      item: falta.find((t) => t.id === el.dataset.id),
      mask: attachCurrencyMask(el.querySelector('input')),
      select: el.querySelector('select')
    }));
    const total = () => rows.reduce((s, r) => s + r.mask.getNumericValue(), 0);
    const label = () => ($('[type=submit]').textContent = total() ? `Somar ${fmtBRL(total())} aos gastos` : 'Finalizar sem custos');
    label();
    $('form').addEventListener('input', label);
    $('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const data = $('#task-date').value;
      if (!data) {
        $('.form-error').textContent = 'Informe a data dos gastos.';
        $('.form-error').hidden = false;
        return $('#task-date').focus();
      }
      busy = true;
      const sum = total();
      const entries = rows.map((r) => ({ item: r.item, custo: r.mask.getNumericValue(), categoria: r.select.value }));
      try {
        await taskService.finish(userEmail, entries, data);
        showToast(sum ? `${fmtBRL(sum)} somados aos gastos de ${monthName(data)}.` : 'Tarefas finalizadas.', 'success');
        if (monthKey(data) === curMonthKey()) {
          new Set(entries.filter((x) => x.custo > 0).map((x) => x.categoria)).forEach((c) => budgetService.checkBudgetAlert(userEmail, c));
        }
      } catch (err) {
        showToast(err.message || 'Não foi possível salvar. Tente de novo.', 'error');
      }
      busy = false;
      onChanged?.();
      go('list');
    });
  }

  function paintEdit() {
    const item = find(editId);
    if (!item) return go('list');
    card.innerHTML = `
      ${head('Editar tarefa', true)}
      <form novalidate>
        <div class="field"><label for="task-name">Tarefa</label><input id="task-name" class="input" type="text" maxlength="200" autocomplete="off" value="${esc(item.titulo)}"></div>
        <div class="field"><label for="task-cat">Categoria do gasto</label><select id="task-cat" class="input">${options(item.categoria)}</select></div>
        <div class="field"><label for="task-custo">${item.feito ? 'Custo' : 'Custo previsto (opcional)'}</label>
          <div class="task-money"><span>R$</span><input id="task-custo" class="input" type="text" inputmode="numeric" autocomplete="off" placeholder="0,00" value="${item.custo ? brl(item.custo) : ''}"></div></div>
        <p class="task-help">${item.lancado ? 'Este valor já está nos gastos do mês. Ao salvar, o lançamento muda junto.' : 'O valor só entra nos gastos quando você finalizar a lista.'}</p>
        <p class="form-error" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary btn-block btn-lg">Salvar</button>
        <button type="button" class="btn btn-block task-del" data-del>${icon('trash', 18)}Excluir tarefa</button>
      </form>`;
    const mask = attachCurrencyMask($('#task-custo'));
    $('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const titulo = $('#task-name').value.trim();
      if (!titulo) {
        $('.form-error').textContent = 'Escreva o que precisa ser feito.';
        $('.form-error').hidden = false;
        return $('#task-name').focus();
      }
      busy = true;
      try {
        // An empty cost keeps "no cost" when it was already answered
        const custo = mask.getNumericValue() || (item.custo === 0 ? 0 : null);
        await taskService.edit(userEmail, item, { titulo, categoria: $('#task-cat').value, custo });
      } catch (err) {
        showToast(err.message || 'Não foi possível salvar. Tente de novo.', 'error');
      }
      busy = false;
      onChanged?.();
      go('list');
    });
  }

  function go(next, id = null) {
    view = next;
    editId = id;
    ({ list: paintList, finish: paintFinish, edit: paintEdit })[view]();
  }

  const close = () => {
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };
  // A confirmation on top handles Escape by itself
  const onKey = (e) => e.key === 'Escape' && document.body.lastElementChild === modal && close();
  document.addEventListener('keydown', onKey);

  card.addEventListener('submit', (e) => {
    if (!e.target.matches('.task-add')) return;
    e.preventDefault();
    const titulo = $('#task-new').value.trim();
    if (titulo) {
      taskService.add(userEmail, mes, titulo);
      onChanged?.();
      paintList();
    }
    $('#task-new').focus();
  });

  card.addEventListener('change', async (e) => {
    const id = e.target.dataset.check;
    const item = id && find(id);
    if (!item) return;
    if (await toggleTask(userEmail, item)) onChanged?.();
    paintList();
    card.querySelector(`[data-check="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  });

  modal.addEventListener('click', async (e) => {
    const hit = (sel) => e.target.closest(sel);
    if (e.target === modal || hit('[data-close]')) return close();
    if (hit('[data-back]')) return go('list');
    if (hit('[data-finish]')) {
      go('finish');
      return void (card.scrollTop = 0);
    }
    if (hit('[data-edit]')) return go('edit', hit('[data-edit]').dataset.edit);
    if (hit('[data-month]')) {
      mes = shiftMonth(mes, Number(hit('[data-month]').dataset.month));
      return go('list');
    }
    if (hit('[data-del]')) {
      const item = find(editId);
      const ok = await confirmDialog({
        title: 'Excluir esta tarefa?',
        text: item.lancado ? `Ela sai da lista. O gasto de ${fmtBRL(item.custo)} continua nos seus lançamentos.` : 'Ela sai da lista. Não dá para desfazer.',
        confirmLabel: 'Excluir',
        danger: true
      });
      if (!ok) return;
      taskService.remove(userEmail, item.id);
      onChanged?.();
      go('list');
    }
  });

  go(view, editId);
}
