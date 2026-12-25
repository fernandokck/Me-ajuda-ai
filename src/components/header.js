/**
 * Page header: title on the left, profile photo on the right.
 */
import { esc } from '../utils/icon.js';

export function renderHeader(container, { user, profile, title, subtitle = '', isProfile = false, onOpenProfile }) {
  const name = profile?.nome || user?.name || user?.email || 'U';
  const avatarUrl = profile?.avatarUrl || user?.avatar || '';

  container.innerHTML = `
    <header class="page-head">
      <div>
        <h1>${esc(title)}</h1>
        ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
      </div>
      <button class="avatar-btn ${isProfile ? 'active' : ''}" id="btn-open-profile-header" aria-label="Abrir perfil e ajustes">
        ${avatarUrl ? `<img src="${esc(avatarUrl)}" alt="" referrerpolicy="no-referrer">` : esc(name[0].toUpperCase())}
      </button>
    </header>
  `;
  container.querySelector('img')?.addEventListener('error', (e) => e.target.replaceWith(name[0].toUpperCase()));
  container.querySelector('#btn-open-profile-header').addEventListener('click', onOpenProfile);
}
