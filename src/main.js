/**
 * Main Application Orchestrator
 */

import './styles/variables.css';
import './styles/global.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/app.css';

import { auth } from './services/auth.js';
import { gamification } from './services/gamification.js';
import { finance } from './services/finance.js';
import { walletService } from './services/wallet.js';
import { debtService } from './services/debt.js';
import { taskService } from './services/tasks.js';
import { subscriptionService } from './services/subscription.js';
import { reminders } from './services/reminders.js';
import { usage } from './services/usage.js';
import { pwa } from './services/pwa.js';
import { storage } from './services/storage.js';
import { moveVisitor, moveSyncedUser } from './services/migration.js';

import { renderLogin } from './components/login.js';
import { renderOnboarding } from './components/onboarding.js';
import { renderBadgeReveal } from './components/badgeReveal.js';
import { renderHeader } from './components/header.js';
import { renderDashboard } from './components/dashboard.js';
import { renderCarteiraView } from './components/carteira.js';
import { renderHistoricoView } from './components/historico.js';
import { renderMetasView } from './components/metas.js';
import { renderScoreView } from './components/score.js';
import { renderAchievements } from './components/achievements.js';
import { renderAdminPanel } from './components/adminPanel.js';
import { renderProfile } from './components/profile.js';
import { renderBottomNav } from './components/bottomNav.js';
import { openTransactionSheet } from './components/transactionSheet.js';
import { monthLabel, curMonthKey } from './services/finance.js';

class App {
  constructor() {
    this.root = document.getElementById('app-root');
    this.currentTab = 'dash';
    this.isDark = storage.get('theme', 'light') === 'dark';
    
    this.init();
  }

  async init() {
    this.applyTheme();
    pwa.init();
    // An installed app can stay open for days
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) usage.noteOpen(auth.getCurrentUser()?.email);
    });

    auth.onAuthStateChanged(async (user) => {
      if (!user) {
        this.renderLoginScreen();
      } else {
        // Sync with cloud if Supabase is active
        await this.syncAll(user);
        if (await moveSyncedUser(user)) return;

        finance.generateRecurring(user.email);
        reminders.refresh(user.email);
        usage.noteOpen(user.email);
        const profile = gamification.getProfile(user.email);
        if (!profile) {
          this.renderOnboardingScreen(user);
        } else {
          this.renderAppShell(user, profile);
        }
      }
    });

    const user = await auth.init();
    if (!user) moveVisitor();
  }

  /**
   * Sign-in notifies more than once in a row. Simultaneous syncs would each upload the
   * same local records under different ids, so callers share the one in progress.
   */
  syncAll(user) {
    if (this.syncing?.email !== user.email) {
      const run = {
        email: user.email,
        promise: Promise.all([
          finance.syncWithCloud(user),
          gamification.syncProfileFromCloud(user),
          walletService.syncWithCloud(user),
          debtService.syncWithCloud(user),
          taskService.syncWithCloud(user),
          subscriptionService.syncWithCloud(user)
        ]).finally(() => {
          if (this.syncing === run) this.syncing = null;
        })
      };
      this.syncing = run;
    }
    return this.syncing.promise;
  }

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.isDark ? 'dark' : 'light');
    storage.set('theme', this.isDark ? 'dark' : 'light');
  }

  toggleTheme(user, profile) {
    this.isDark = !this.isDark;
    this.applyTheme();
    if (user && profile) {
      this.renderAppShell(user, profile);
    }
  }

  renderLoginScreen() {
    renderLogin(this.root, async (user) => {
      await this.syncAll(user);
      const profile = gamification.getProfile(user.email);
      if (!profile) {
        this.renderOnboardingScreen(user);
      } else {
        this.renderAppShell(user, profile);
      }
    });
  }

  renderOnboardingScreen(user) {
    renderOnboarding(this.root, user, (profile) => {
      renderBadgeReveal(this.root, profile.badge, () => {
        this.renderAppShell(user, profile);
      });
    });
  }

  switchTab(tabId, user, profile) {
    if (tabId === this.currentTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const paint = () => {
      this.currentTab = tabId;
      this.renderChrome(user, profile);
      this.renderActiveTabContent(user, profile);
      window.scrollTo(0, 0);
    };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !reduced) document.startViewTransition(paint);
    else paint();
  }

  renderAppShell(user, profile) {
    this.root.innerHTML = `
      <div id="app-shell">
        <div id="dock-container"></div>
        <div id="header-container"></div>
        <main id="tab-content"></main>
      </div>
    `;
    this.renderChrome(user, profile);
    this.renderActiveTabContent(user, profile);
  }

  /** Header, section tabs and navigation for the current screen. */
  renderChrome(user, profile) {
    const accountTabs = { perfil: 'Conta', score: 'Score', ach: 'Conquistas' };
    if (subscriptionService.getSubscription(user.email).isAdmin) accountTabs.painel = 'Painel';
    else if (this.currentTab === 'painel') this.currentTab = 'perfil';
    const inAccount = this.currentTab in accountTabs;
    const firstName = (profile?.nome || user.name || '').trim().split(' ')[0];
    const titles = { dash: firstName ? `Olá, ${firstName}` : 'Início', carteira: 'Carteira', historico: 'Evolução', metas: 'Metas' };

    const header = this.root.querySelector('#header-container');
    renderHeader(header, {
      user,
      profile,
      title: inAccount ? 'Seu perfil' : titles[this.currentTab],
      subtitle: this.currentTab === 'dash' || this.currentTab === 'metas' ? monthLabel(curMonthKey()) : '',
      isProfile: inAccount,
      onOpenProfile: () => this.switchTab('perfil', user, profile)
    });
    if (inAccount) {
      header.insertAdjacentHTML(
        'beforeend',
        `<nav class="subtabs" aria-label="Seções do perfil">${Object.entries(accountTabs)
          .map(([id, name]) => `<button data-sub="${id}" ${id === this.currentTab ? 'aria-current="page"' : ''}>${name}</button>`)
          .join('')}</nav>`
      );
      header.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => this.switchTab(b.dataset.sub, user, profile)));
    }

    renderBottomNav(
      this.root.querySelector('#dock-container'),
      this.currentTab,
      (tabId) => this.switchTab(tabId, user, profile),
      () => this.openNewTransaction(user, profile)
    );
  }

  openNewTransaction(user, profile) {
    openTransactionSheet(user, () => this.renderActiveTabContent(user, profile));
  }

  renderActiveTabContent(user, profile) {
    const content = this.root.querySelector('#tab-content');
    if (!content) return;
    const refresh = () => this.renderActiveTabContent(user, profile);
    const goTo = (tabId) => this.switchTab(tabId, user, profile);

    if (this.currentTab === 'dash') {
      renderDashboard(content, user, refresh, goTo, () => this.openNewTransaction(user, profile));
    } else if (this.currentTab === 'carteira') {
      renderCarteiraView(content, user);
    } else if (this.currentTab === 'historico') {
      renderHistoricoView(content, user);
    } else if (this.currentTab === 'metas') {
      renderMetasView(content, user);
    } else if (this.currentTab === 'score') {
      renderScoreView(content, user);
    } else if (this.currentTab === 'ach') {
      renderAchievements(content, user);
    } else if (this.currentTab === 'painel') {
      renderAdminPanel(content);
    } else if (this.currentTab === 'perfil') {
      renderProfile(
        content,
        user,
        () => this.renderOnboardingScreen(user),
        (updated) => this.renderAppShell(user, updated),
        { isDark: this.isDark, onThemeToggle: () => this.toggleTheme(user, profile), onLogout: () => auth.logout() }
      );
    }
  }
}

// Start application
new App();
