/**
 * In-app confirmation. Resolves true when the person confirms.
 */
import { esc } from '../utils/icon.js';

export function confirmDialog({ title, text = '', confirmLabel = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    const modal = document.createElement('div');
    modal.className = 'badge-modal-backdrop';
    modal.innerHTML = `
      <div class="profile-modal-card confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title">${esc(title)}</h3>
        ${text ? `<p>${esc(text)}</p>` : ''}
        <div class="confirm-actions">
          <button class="btn btn-secondary" data-r="0">Cancelar</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${esc(confirmLabel)}</button>
        </div>
      </div>`;
    const done = (value) => {
      modal.remove();
      document.removeEventListener('keydown', onKey);
      resolve(value);
    };
    const onKey = (e) => e.key === 'Escape' && done(false);
    modal.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-r]');
      if (btn) done(btn.dataset.r === '1');
      else if (e.target === modal) done(false);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(modal);
    modal.querySelector('[data-r="1"]').focus();
  });
}
