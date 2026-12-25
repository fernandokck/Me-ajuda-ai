/**
 * Achievements Component with interactive 3D Modal Preview and Sharing
 */

import { gamification } from '../services/gamification.js';
import { fmtBRL } from '../services/finance.js';
import { icon, esc } from '../utils/icon.js';
import { showBadgeModal3D } from './badgeModal.js';

export function renderAchievements(container, user) {
  const result = gamification.calculateAchievements(user.email);
  const { achievements, unlockedCount, totalCount, level } = result;

  const progressPct = Math.round((unlockedCount / totalCount) * 100);

  container.innerHTML = `
    <div id="tab-ach">
      <section class="hero">
        <p class="hero-label">Nível ${esc(level.nome)}</p>
        <p class="hero-value">${unlockedCount}<span class="cents"> de ${totalCount}</span></p>
        <span class="meter big"><i style="width:${progressPct}%"></i></span>
        <p class="hero-note">${esc(level.desc)}</p>
      </section>
      <div class="medals">
        ${achievements
          .map((a, idx) => {
            const pct = Math.min(100, Math.round((a.current / a.target) * 100));
            const fmt = (v) => esc(a.money ? fmtBRL(v) : v);
            return `
            <button class="medal ${a.unlocked ? 'done' : ''} ach-card-clickable" data-idx="${idx}">
              <span class="medal-face">${a.unlocked ? a.icone : icon('lock', 20)}</span>
              <strong>${esc(a.titulo)}</strong>
              <small>${esc(a.desc)}</small>
              ${a.unlocked ? '<em>Conquistada</em>' : `<span class="meter"><i style="width:${pct}%"></i></span><em>${fmt(a.current)} de ${fmt(a.target)}</em>`}
            </button>`;
          })
          .join('')}
      </div>
    </div>
  `;

  // Bind click on achievement card to open 3D Modal
  container.querySelectorAll('.ach-card-clickable').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.dataset.idx);
      const ach = achievements[idx];
      if (ach) {
        showBadgeModal3D(ach, user);
      }
    });
  });
}
