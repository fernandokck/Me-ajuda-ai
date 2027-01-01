import { icon } from '../utils/icon.js';
import { pwa } from '../services/pwa.js';
import { gamification } from '../services/gamification.js';
import { storage } from '../services/storage.js';
import { finance, fmtBRL } from '../services/finance.js';
import { walletService } from '../services/wallet.js';
import { subscriptionService } from '../services/subscription.js';
import { reminders } from '../services/reminders.js';
import { toggleReminders, REMINDER_HINT } from './reminderToggle.js';
import { showToast } from './toast.js';
import { openProfileModal } from './profileModal.js';
import { openGoalSheet } from './goalSheet.js';
import { showBadgeModal3D } from './badgeModal.js';
import { openFinancialReportModal } from './reportModal.js';
import { openUpgradeModal } from './upgradeModal.js';
import { SOCIAL_ICONS } from './icons.js';

export function renderProfile(container, user, onResetOnboarding, onProfileUpdated, { isDark, onThemeToggle, onLogout } = {}) {
  const profile = gamification.getProfile(user.email);
  if (!profile) return;

  const badge = profile.badge;
  const socials = profile.socials || {};
  const savings = finance.calculateYearlySavingsProgress(user.email);
  const sub = subscriptionService.getSubscription(user.email);

  let savingsColor = 'var(--brand)';
  if (savings.pct >= 100) savingsColor = 'var(--green)';
  else if (savings.pct >= 50) savingsColor = 'var(--brand)';
  else if (savings.pct >= 20) savingsColor = 'var(--purple)';

  container.innerHTML = `
    <div id="tab-perfil" class="view-content-wrapper">
      
      <!-- Profile Header / Card -->
      <div class="card" style="margin-bottom: 16px;">
        <div class="card-title-row">
          <h3>Seus Dados & Conexões</h3>
          <button id="btn-open-pf-edit" class="btn btn-primary btn-sm">
            ${icon('pencil', 16)} Editar Perfil & Redes
          </button>
        </div>
        <div class="level-card" style="margin-bottom: 14px;">
          <div class="level-icon" style="background: var(--brand-light); border-color: var(--brand); overflow: hidden; width: 64px; height: 64px;">
            ${
              profile.avatarUrl || user.avatar
                ? `<img src="${profile.avatarUrl || user.avatar}" alt="Avatar" style="width:100%; height:100%; object-fit:cover; border-radius:18px;">`
                : `<span style="font-size: 26px; font-weight: 600; color:var(--brand);">${(profile.nome || user.name || 'U')[0].toUpperCase()}</span>`
            }
          </div>
          <div>
            <div style="font-size: 19px; font-weight: 600; color: var(--text-main);">
              ${profile.nome || user.name || 'Usuário'}
            </div>
            <div style="font-size: 13px; color: var(--text-muted); margin-top: 2px;">
              ${user.email}
            </div>
          </div>
        </div>

        <!-- Social Badges Preview with Official Logos -->
        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px;">
          ${socials.instagram ? `<span class="social-pill">${SOCIAL_ICONS.instagram} ${socials.instagram}</span>` : ''}
          ${socials.linkedin ? `<span class="social-pill">${SOCIAL_ICONS.linkedin} LinkedIn</span>` : ''}
          ${socials.youtube ? `<span class="social-pill">${SOCIAL_ICONS.youtube} YouTube</span>` : ''}
          ${socials.tiktok ? `<span class="social-pill">${SOCIAL_ICONS.tiktok} TikTok</span>` : ''}
          ${socials.whatsapp ? `<span class="social-pill">${SOCIAL_ICONS.whatsapp} WhatsApp</span>` : ''}
          ${socials.twitter ? `<span class="social-pill">${SOCIAL_ICONS.twitter} Twitter</span>` : ''}
          ${!socials.instagram && !socials.linkedin && !socials.youtube && !socials.tiktok && !socials.whatsapp && !socials.twitter ? `<span style="font-size: 12px; color: var(--text-muted);">Nenhuma rede social conectada ainda. Clique em Editar para conectar!</span>` : ''}
        </div>
      </div>

      <section class="panel settings">
        <label class="row switch-row"><span class="row-ic">${icon(isDark ? 'moon' : 'sun')}</span><span class="row-main"><strong>Tema escuro</strong></span><input type="checkbox" role="switch" id="set-theme" ${isDark ? 'checked' : ''}></label>
        <label class="row switch-row"><span class="row-ic">${icon('bell')}</span><span class="row-main"><strong>Lembretes de contas</strong><small id="set-reminders-hint">${REMINDER_HINT[reminders.status(user.email)]}</small></span><input type="checkbox" role="switch" id="set-reminders" ${reminders.status(user.email) === 'on' ? 'checked' : ''}></label>
        <button class="row" id="set-sync"><span class="row-ic">${icon('refresh')}</span><span class="row-main"><strong>Sincronizar agora</strong><small>Busca na nuvem o que foi lançado em outro aparelho</small></span></button>
        <button class="row" id="set-install" hidden><span class="row-ic">${icon('phone')}</span><span class="row-main"><strong>Instalar o app</strong></span></button>
        <button class="row" id="set-logout"><span class="row-ic">${icon('logout')}</span><span class="row-main"><strong>Sair da conta</strong></span></button>
      </section>

      <!-- Subscription Plan Status & Local Testing Switch -->
      <div class="card" style="margin-bottom: 16px; border: 1.5px solid ${sub.isPro ? 'rgba(245, 158, 11, 0.4)' : 'var(--border)'}; background: ${sub.isPro ? 'linear-gradient(135deg, var(--surface) 0%, var(--amber-bg) 100%)' : 'var(--surface)'};">
        <div class="card-title-row">
          <div style="display: flex; align-items: center; gap: 8px;">
            <div>
              <h3 style="margin-top: 2px; font-size: 16px;">
                ${sub.isAdmin ? 'Administrador: tudo liberado' : sub.isPro ? 'Me ajuda aí PRO (Assinante Ativo)' : 'Plano Gratuito (Free)'}
              </h3>
            </div>
          </div>
          ${
            sub.isPro
              ? `<span class="pro-badge-pill">PRO ativo</span>`
              : `<button id="btn-profile-open-upgrade" class="btn btn-secondary btn-sm">Conhecer o PRO</button>`
          }
        </div>

        <p style="font-size: 12.5px; color: var(--text-muted); margin: 6px 0 12px; line-height: 1.45;">
          ${
            sub.isPro
              ? 'Você tem acesso ilimitado a relatórios em PDF/HTML, carteiras multi-moedas, histórico completo e consultoria de IA.'
              : 'Você usa o plano gratuito. O PRO, com relatórios em PDF e carteiras ilimitadas, chega em breve. No gratuito você tem até 3 contas na carteira.'
          }
        </p>
      </div>

      <!-- Executive Financial Report Card -->
      <div class="card" style="margin-bottom: 16px; border: 1.5px solid rgba(59, 91, 253, 0.35); background: linear-gradient(135deg, var(--surface) 0%, var(--brand-light) 100%);">
        <div class="card-title-row">
          <div>
            <h3 style="margin-top: 2px; font-size: 16.5px;">Relatório do mês</h3>
          </div>
          <span class="budget-status-pill" style="color: var(--text-soft); font-weight: 600; font-size: 11px;">
            ${sub.isPro ? 'Liberado PRO' : 'Exclusivo PRO'}
          </span>
        </div>

        <p style="font-size: 13px; color: var(--text-muted); margin: 6px 0 16px; line-height: 1.5;">
          Veja se o mês fechou no verde, para onde o dinheiro foi e o que pesou contra. Dá para trocar o mês e salvar em PDF.
        </p>

        <button id="btn-open-financial-report" class="btn btn-primary btn-sm btn-block" style="display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 600;">
          ${sub.isPro ? 'Abrir relatório' : 'Abrir relatório (exclusivo PRO)'}
        </button>
      </div>

      <!-- Yearly Savings Goal Progress Card -->
      <div class="card" style="margin-bottom: 16px; background: linear-gradient(135deg, var(--surface-card) 0%, var(--surface-hover) 100%);">
        <div class="card-title-row">
          <div>
            <h3 style="margin-top: 2px; font-size: 16px;">Meta de Economia para o Ano</h3>
          </div>
          <div class="head-actions">
            <button id="btn-edit-savings-goal" class="btn btn-primary btn-xs">${icon('pencil', 16)}${profile.meta ? 'Editar meta' : 'Definir meta'}</button>
            ${profile.meta ? '<button id="btn-share-savings-goal" class="btn btn-secondary btn-xs">Compartilhar</button>' : ''}
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin: 6px 0 2px;">
          <div>
            <span style="font-size: 26px; font-weight: 600; color: ${savingsColor};">
              ${fmtBRL(savings.totalAccumulated)}
            </span>
            <span style="font-size: 13px; font-weight: 600; color: var(--text-muted);">
              de ${profile.meta ? fmtBRL(profile.meta) : 'R$ 0,00'}
            </span>
          </div>
          <span class="budget-status-pill" style="color: ${savingsColor}; background: ${savingsColor}15; border: 1px solid ${savingsColor}33; font-size: 12px;">
            ${savings.pct}% conquistado
          </span>
        </div>

        <div class="progress-bar" style="height: 8px; margin: 10px 0 8px;">
          <div class="progress-bar-inner" style="width: ${savings.pct}%; background: ${savingsColor};"></div>
        </div>

        <div style="display: flex; justify-content: space-between; font-size: 11.5px; color: var(--text-muted);">
          ${profile.meta ? `<span>Próximo marco: <strong>${savings.nextMilestonePct}%</strong></span>` : '<span>Defina quanto quer guardar neste ano para acompanhar aqui.</span>'}
          ${
            !profile.meta
              ? ''
              : savings.remainingToNextMilestone > 0
              ? `<span>Faltam <strong>${fmtBRL(savings.remainingToNextMilestone)}</strong> para o próximo marco</span>`
              : `<span>Meta anual 100% atingida!</span>`
          }
        </div>
      </div>

      <!-- Badge Card -->
      <div class="card" style="margin-bottom: 16px;">
        <div class="card-title-row">
          <h3>Seu Ponto de Partida</h3>
          <button id="btn-share-start-badge" class="btn btn-secondary btn-sm">
            Compartilhar Badge
          </button>
        </div>
        <div class="level-card" style="margin-bottom: 0;">
          <div class="level-icon" style="background: ${badge.cor}18; border-color: ${badge.cor}; font-size: 32px;">
            ${badge.icone}
          </div>
          <div>
            <div style="font-size: 18px; font-weight: 600; color: ${badge.cor};">
              ${badge.nome}
            </div>
            <div style="font-size: 13px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;">
              ${badge.desc}
            </div>
          </div>
        </div>
      </div>

      <!-- Diagnostic Summary Card (Alinhamento calibrado com 2 colunas) -->
      <div class="card" style="margin-bottom: 16px;">
        <div class="card-title-row">
          <h3>Respostas do Diagnóstico</h3>
          <button id="btn-redo-onboarding" class="btn btn-secondary btn-sm">Refazer Diagnóstico</button>
        </div>
        <div class="profile-diagnostic-list">
          <div class="profile-row">
            <span class="profile-row-label">Nome ou Apelido</span>
            <strong class="profile-row-val">${profile.nome || '—'}</strong>
          </div>
          <div class="profile-row">
            <span class="profile-row-label">Faixa Etária</span>
            <strong class="profile-row-val">${profile.faixa || '—'}</strong>
          </div>
          <div class="profile-row">
            <span class="profile-row-label">Sobra no Fim do Mês (0-10)</span>
            <strong class="profile-row-val">${profile.sobra} / 10</strong>
          </div>
          <div class="profile-row">
            <span class="profile-row-label">Maior Dificuldade</span>
            <strong class="profile-row-val">${profile.dificuldade || '—'}</strong>
          </div>
          <div class="profile-row">
            <span class="profile-row-label">Meta de Economia Anual</span>
            <strong class="profile-row-val" style="color: var(--green);">${profile.meta ? fmtBRL(profile.meta) : '—'}</strong>
          </div>
          <div class="profile-row">
            <span class="profile-row-label">Clareza sobre os Gastos</span>
            <strong class="profile-row-val">${profile.sabeParaOnde || '—'}</strong>
          </div>
          <div class="profile-row">
            <span class="profile-row-label">Conhecimento sobre Investimentos</span>
            <strong class="profile-row-val">${profile.sabeInvestir || '—'}</strong>
          </div>
        </div>
      </div>

      <!-- Backup and Data Management Card -->
      <div class="card" style="margin-bottom: 24px;">
        <div class="card-title-row">
          <h3>Backup & Sincronização de Dados</h3>
          <span class="budget-status-pill" style="background: #10b98115; color: var(--green); border: 1px solid #10b98133; font-weight: 600;">
            Disponível
          </span>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin: 0 0 16px; line-height: 1.5;">
          Você pode baixar uma cópia completa dos seus lançamentos locais em arquivo JSON ou restaurar seus dados em outro aparelho e sincronizar diretamente com o Supabase.
        </p>

        <div style="display: flex; flex-direction: column; gap: 10px;">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px;">
            <button id="btn-export-backup" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; justify-content: center; gap: 6px;">
              ${icon('download', 16)} Baixar Backup (JSON)
            </button>
            <button id="btn-import-backup" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; justify-content: center; gap: 6px;">
              ${icon('upload', 16)} Restaurar Backup
            </button>
          </div>
          <input id="input-import-file" type="file" accept=".json,application/json" style="display: none;" />

          <button id="btn-sync-cloud-now" class="btn btn-primary btn-sm btn-block" style="margin-top: 4px; display: flex; align-items: center; justify-content: center; gap: 6px;">
            ${icon('refresh', 16)} Forçar Sincronização com o Supabase
          </button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#set-theme').addEventListener('change', () => onThemeToggle?.());
  const setReminders = container.querySelector('#set-reminders');
  setReminders.addEventListener('change', async () => {
    setReminders.disabled = true;
    const status = await toggleReminders(user.email);
    setReminders.disabled = false;
    setReminders.checked = status === 'on';
    container.querySelector('#set-reminders-hint').textContent = REMINDER_HINT[status];
  });
  container.querySelector('#set-logout').addEventListener('click', () => onLogout?.());
  container.querySelector('#set-sync').addEventListener('click', (e) => {
    e.currentTarget.classList.add('spin');
    container.querySelector('#btn-sync-cloud-now').click();
  });
  const install = container.querySelector('#set-install');
  pwa.onInstallAvailabilityChange((available) => (install.hidden = !available || pwa.isStandalone()));
  install.addEventListener('click', () => pwa.promptInstall());

  // Bind Upgrade Button
  const btnUpgrade = container.querySelector('#btn-profile-open-upgrade');
  if (btnUpgrade) {
    btnUpgrade.addEventListener('click', () => {
      openUpgradeModal(user, {
        featureName: 'Plano PRO',
        reason: 'Relatórios, carteiras e metas sem limite. As assinaturas abrem em breve.',
        onSubscribed: () => {
          if (onProfileUpdated) onProfileUpdated(gamification.getProfile(user.email));
        }
      });
    });
  }

  // Bind open financial report modal (with PRO Guard)
  const btnOpenReport = container.querySelector('#btn-open-financial-report');
  if (btnOpenReport) {
    btnOpenReport.addEventListener('click', () => {
      if (!subscriptionService.canAccess(user.email, 'financial_report')) {
        openUpgradeModal(user, {
          featureName: 'Relatório do mês',
          reason: 'O relatório completo do mês, com gráficos e PDF, faz parte do PRO.',
          onSubscribed: () => {
            openFinancialReportModal(user);
          }
        });
        return;
      }
      openFinancialReportModal(user);
    });
  }

  // Bind edit profile modal
  const btnEditPf = container.querySelector('#btn-open-pf-edit');
  if (btnEditPf) {
    btnEditPf.addEventListener('click', () => {
      openProfileModal(user, profile, (up) => {
        if (onProfileUpdated) onProfileUpdated(up);
      });
    });
  }

  container.querySelector('#btn-edit-savings-goal').addEventListener('click', () => {
    openGoalSheet(user.email, profile.meta, (updated) => {
      const y = window.scrollY;
      onProfileUpdated?.(updated);
      window.scrollTo(0, y);
    });
  });

  // Bind share yearly savings goal
  const btnShareGoal = container.querySelector('#btn-share-savings-goal');
  if (btnShareGoal) {
    btnShareGoal.addEventListener('click', () => {
      showBadgeModal3D({
        nome: `Meta de Economia: ${savings.pct}% Conquistado!`,
        titulo: `${savings.pct}% da Meta de Economia Anual!`,
        desc: `Já acumulei ${fmtBRL(savings.totalAccumulated)} da minha meta de ${fmtBRL(savings.targetMeta)} neste ano! Rumo ao topo financeiro!`,
        icone: '🚀',
        cor: savingsColor
      }, user);
    });
  }

  // Bind share badge
  const btnShareBadge = container.querySelector('#btn-share-start-badge');
  if (btnShareBadge) {
    btnShareBadge.addEventListener('click', () => {
      showBadgeModal3D(badge, user);
    });
  }

  // Bind redo onboarding
  const btnRedo = container.querySelector('#btn-redo-onboarding');
  if (btnRedo) {
    btnRedo.addEventListener('click', onResetOnboarding);
  }

  // Bind Export Backup
  const btnExport = container.querySelector('#btn-export-backup');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const jsonStr = storage.exportData(user.email);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `me-ajuda-ai-backup-${(user.email || 'user').split('@')[0]}-${today}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup baixado com sucesso!', 'success');
    });
  }

  // Bind Import Backup
  const inputImport = container.querySelector('#input-import-file');
  const btnImport = container.querySelector('#btn-import-backup');
  if (btnImport && inputImport) {
    btnImport.addEventListener('click', () => {
      inputImport.click();
    });

    inputImport.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const res = storage.importData(user.email, event.target.result);
          if (res.success) {
            showToast('Dados restaurados! Sincronizando com a nuvem...', 'success');
            await Promise.all([
              finance.syncWithCloud(user),
              gamification.syncProfileFromCloud(user),
              walletService.syncWithCloud(user)
            ]);
            const updatedProfile = gamification.getProfile(user.email);
            if (onProfileUpdated && updatedProfile) {
              onProfileUpdated(updatedProfile);
            }
            showToast('Tudo sincronizado com sucesso!', 'success');
          } else {
            showToast('Arquivo de backup inválido: ' + (res.error || ''), 'error');
          }
        } catch (err) {
          showToast('Erro ao ler arquivo: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    });
  }

  // Bind Force Cloud Sync Now
  const btnSyncNow = container.querySelector('#btn-sync-cloud-now');
  if (btnSyncNow) {
    btnSyncNow.addEventListener('click', async () => {
      const origText = btnSyncNow.innerHTML;
      btnSyncNow.disabled = true;
      btnSyncNow.innerHTML = 'Sincronizando com Supabase...';
      try {
        await Promise.all([
          finance.syncWithCloud(user),
          gamification.syncProfileFromCloud(user),
          walletService.syncWithCloud(user)
        ]);
        const txs = finance.getTransactions(user.email);
        const wls = walletService.getWallets(user.email);
        showToast(`Sincronizado! ${txs.length} lançamentos e ${wls.length} carteiras atualizados.`, 'success');
        const updatedProfile = gamification.getProfile(user.email);
        if (onProfileUpdated && updatedProfile) {
          onProfileUpdated(updatedProfile);
        }
      } catch (err) {
        showToast('Erro ao sincronizar: ' + err.message, 'error');
      } finally {
        btnSyncNow.disabled = false;
        btnSyncNow.innerHTML = origText;
      }
    });
  }
}

