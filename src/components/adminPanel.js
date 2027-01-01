/**
 * Administrator's panel: how many people signed up and how many are using the app.
 */
import { usage } from '../services/usage.js';
import { icon, esc } from '../utils/icon.js';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const FEATURES = {
  lancamentos: 'Lançamentos',
  recorrentes: 'Contas recorrentes',
  carteira: 'Carteira',
  metas: 'Metas de gastos',
  dividas: 'Dívidas e parcelas',
  tarefas: 'Lista de tarefas',
  avisos: 'Avisos no celular'
};
const people = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
const dayText = (iso) => `${Number(iso.slice(8))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

const bar = (label, n, max) => `
  <div class="factor"><span>${esc(label)}</span><b>${n}</b><span class="meter"><i style="width:${max ? (n / max) * 100 : 0}%"></i></span></div>`;

function view(d) {
  const { cadastros: c, abriram, agiram, dias, meses } = d;
  const max = Math.max(...dias.map((x) => x.abriram), 1);
  const features = Object.entries(FEATURES).map(([id, name]) => [name, d.recursos[id] || 0]).sort((a, b) => b[1] - a[1]);
  const resting = `Hoje: ${abriram.hoje} ${abriram.hoje === 1 ? 'abriu' : 'abriram'}, ${agiram.hoje} ${agiram.hoje === 1 ? 'usou' : 'usaram'}`;
  return `
    <section class="hero">
      <p class="hero-label">Pessoas cadastradas</p>
      <p class="hero-value">${c.total}</p>
      <p class="hero-note">${c.d30 ? `${c.d30} ${c.d30 === 1 ? 'nova' : 'novas'} nos últimos 30 dias, ${c.d7} nos últimos 7.` : 'Ninguém novo nos últimos 30 dias.'}</p>
    </section>

    <section class="panel">
      <div class="panel-head"><h2>Pessoas ativas</h2><button class="icon-btn" id="btn-panel-refresh" aria-label="Atualizar números">${icon('refresh', 18)}</button></div>
      <table class="usage">
        <thead><tr><td></td><th scope="col">Hoje</th><th scope="col">7 dias</th><th scope="col">30 dias</th></tr></thead>
        <tbody>
          <tr><th scope="row">Usaram<small>registraram ou mudaram algo</small></th><td>${agiram.hoje}</td><td>${agiram.d7}</td><td>${agiram.d30}</td></tr>
          <tr><th scope="row">Abriram<small>entraram no app</small></th><td>${abriram.hoje}</td><td>${abriram.d7}</td><td>${abriram.d30}</td></tr>
        </tbody>
      </table>
    </section>

    <section class="strip" aria-label="Uso por dia">
      <div class="strip-head"><h2>Últimos 30 dias</h2><output id="usage-label">${resting}</output></div>
      <div class="days usage-days">${dias
        .map((x, i) => {
          const label = `${dayText(x.dia)}: ${x.abriram ? `${people(x.abriram)} no app, ${x.agiram} ${x.agiram === 1 ? 'usou' : 'usaram'}` : 'ninguém'}`;
          return `<button class="day" data-label="${esc(label)}" aria-label="${esc(label)}" style="--h:${(x.abriram / max) * 100}%;--a:${x.abriram ? (x.agiram / x.abriram) * 100 : 0}%;--i:${i}"><i></i></button>`;
        })
        .join('')}</div>
      <div class="days-axis"><span>${dayText(dias[0].dia)}</span><span>hoje</span></div>
      <ul class="usage-key"><li><i></i>Usaram</li><li><i class="soft"></i>Só abriram</li></ul>
    </section>

    <div class="cols">
      <section class="panel">
        <div class="panel-head"><h2>O que as pessoas usam</h2></div>
        ${features.map(([name, n]) => bar(name, n, c.total)).join('')}
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Cadastros por mês</h2></div>
        ${[...meses].reverse().map((m) => bar(`${MONTHS[Number(m.mes.slice(5)) - 1]}/${m.mes.slice(0, 4)}`, m.novos, Math.max(...meses.map((x) => x.novos)))).join('')}
      </section>
    </div>
    <p class="task-help">Os números incluem a sua conta. O registro diário completo começou em 1º de janeiro de 2027; antes disso, os dias mostram só parte do uso.${
      c.sem_confirmar ? ` Fora da conta: ${people(c.sem_confirmar)} que ${c.sem_confirmar === 1 ? 'começou o cadastro e não confirmou' : 'começaram o cadastro e não confirmaram'} o e-mail.` : ''
    }</p>`;
}

export async function renderAdminPanel(container) {
  container.innerHTML = '<div id="tab-painel" aria-busy="true"><p class="task-help">Carregando os números…</p></div>';
  const root = container.firstElementChild;
  try {
    const data = await usage.getTotals();
    if (!root.isConnected) return;
    root.innerHTML = view(data);
  } catch (e) {
    if (!root.isConnected) return;
    root.innerHTML = `<div class="panel empty big"><h2>Não deu para carregar</h2><p>${
      e?.code === '42501' ? 'Este painel é só para o administrador.' : 'Confira a internet e tente de novo.'
    }</p><button class="btn btn-primary" id="btn-panel-refresh">Tentar de novo</button></div>`;
  }
  root.removeAttribute('aria-busy');
  root.querySelector('#btn-panel-refresh').addEventListener('click', () => renderAdminPanel(container));
  const label = root.querySelector('#usage-label');
  const show = (e) => {
    const day = e.target.closest('.day');
    if (day) label.textContent = day.dataset.label;
  };
  ['pointerover', 'focusin', 'click'].forEach((type) => root.querySelector('.usage-days')?.addEventListener(type, show));
}
