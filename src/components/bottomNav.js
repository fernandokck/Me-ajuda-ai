/**
 * Navigation: bottom bar with a central "+" on phones, side rail on wide screens.
 */
import { icon } from '../utils/icon.js';

export const TABS = [
  { id: 'dash', label: 'Início', icon: 'house' },
  { id: 'carteira', label: 'Carteira', icon: 'wallet' },
  { id: 'historico', label: 'Evolução', icon: 'trend' },
  { id: 'metas', label: 'Metas', icon: 'target' }
];

export function renderBottomNav(container, activeTab, onTabChange, onAdd) {
  const item = (t) => `
    <button class="nav-item ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}" ${activeTab === t.id ? 'aria-current="page"' : ''}>
      ${icon(t.icon, 22)}<span>${t.label}</span>
    </button>`;

  container.innerHTML = `
    <nav class="nav" aria-label="Áreas do app">
      <div class="nav-brand">${icon('handshake', 26)}<span>Me ajuda aí</span></div>
      ${TABS.slice(0, 2).map(item).join('')}
      <button class="nav-add" id="btn-nav-add" aria-label="Novo lançamento">${icon('plus', 24)}<span>Novo lançamento</span></button>
      ${TABS.slice(2).map(item).join('')}
    </nav>
  `;

  container.querySelectorAll('[data-tab]').forEach((btn) => btn.addEventListener('click', () => onTabChange(btn.dataset.tab)));
  container.querySelector('#btn-nav-add').addEventListener('click', onAdd);
}
