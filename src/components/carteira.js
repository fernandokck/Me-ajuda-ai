/**
 * Carteira View Component (Wallet, Assets & Allocations)
 * Displays consolidated balances across multi-currencies (BRL, USD, EUR, USDT, USDC),
 * real-time crypto market price tracking with 24h variation, allocation time tracking, and interactive management.
 */

import {
  walletService,
  WALLET_TYPES,
  fmtCurrency,
  calculateDurationText
} from '../services/wallet.js';
import { cryptoService, isStablecoin } from '../services/crypto.js';
import { subscriptionService } from '../services/subscription.js';
import { openWalletModal } from './walletModal.js';
import { openUpgradeModal } from './upgradeModal.js';
import { showToast } from './toast.js';
import { confirmDialog } from './confirmDialog.js';
import { getBRLValue } from '../services/finance.js';
import { icon, walletIcon, esc, money } from '../utils/icon.js';

export function renderCarteiraView(container, user, onDataChanged) {
  const userEmail = user.email;
  let activeFilter = 'all';

  function renderView() {
    const summary = walletService.getSummary(userEmail);
    const { totalCount, byCurrency, totalApproxBRL, list } = summary;

    let filtered = list;
    if (activeFilter !== 'all') {
      filtered = filtered.filter((w) => w.tipo === activeFilter);
    }

    const typeCounts = {
      all: list.length,
      conta: list.filter((w) => w.tipo === 'conta').length,
      cripto: list.filter((w) => w.tipo === 'cripto').length,
      corretora: list.filter((w) => w.tipo === 'corretora').length,
      reserva: list.filter((w) => w.tipo === 'reserva').length
    };

    const hasCrypto = list.some((w) => w.tipo === 'cripto');
    const usd = byCurrency.USD + byCurrency.USDT + byCurrency.USDC;
    const shares = WALLET_TYPES.map((t) => ({
      ...t,
      total: list.filter((w) => w.tipo === t.id).reduce((sum, w) => sum + getBRLValue(w.saldo, w.moeda), 0)
    }))
      .filter((t) => t.total > 0)
      .sort((x, y) => y.total - x.total);
    const sharesTotal = shares.reduce((sum, t) => sum + t.total, 0) || 1;
    const pct = (v) => ((v / sharesTotal) * 100).toFixed(1).replace('.', ',');

    const filters = [
      ['all', 'Todas'],
      ['conta', 'Bancos'],
      ['cripto', 'Cripto'],
      ['corretora', 'Corretoras'],
      ['reserva', 'Caixinhas']
    ].filter(([id]) => id === 'all' || typeCounts[id] > 0);

    const walletRow = (w) => {
      const holding = w.tipo === 'cripto' && w.cryptoSymbol ? cryptoService.calculateHoldingValue(w.cryptoSymbol, w.cryptoQty || 0, w.moeda) : null;
      const label = (WALLET_TYPES.find((t) => t.id === w.tipo) || { label: 'Aplicação' }).label;
      const details = holding
        ? isStablecoin(w.cryptoSymbol) ? `${w.cryptoSymbol} · ${label}` : `${w.cryptoQty} ${w.cryptoSymbol} · ${fmtCurrency(holding.unitPrice, w.moeda)} cada`
        : label;
      return `
        <div class="row wallet-row">
          <button class="row-hit btn-edit-wallet" data-id="${esc(w.id)}" aria-label="Editar ${esc(w.nome)}">
            <span class="row-ic">${walletIcon(w.tipo)}</span>
            <span class="row-main"><strong>${esc(w.nome)}</strong><small>${esc(details)}</small><small>${esc(calculateDurationText(w.dataInicio))}${w.obs ? ` · ${esc(w.obs)}` : ''}</small></span>
            <span class="row-val">${esc(fmtCurrency(w.saldo, w.moeda))}${holding ? `<small class="${holding.change24h >= 0 ? 'pos' : 'neg'}">${holding.change24h >= 0 ? '+' : ''}${String(holding.change24h).replace('.', ',')}% em 24h</small>` : ''}</span>
          </button>
          <button class="icon-btn btn-del-wallet" data-id="${esc(w.id)}" aria-label="Excluir ${esc(w.nome)}">${icon('trash', 18)}</button>
        </div>`;
    };

    container.innerHTML = `
      <div id="tab-carteira">
        <section class="hero">
          <p class="hero-label">Patrimônio estimado em reais</p>
          <p class="hero-value">${money(fmtCurrency(totalApproxBRL, 'BRL'))}</p>
          <dl class="figures">
            <div><dt>Em reais</dt><dd>${money(fmtCurrency(byCurrency.BRL, 'BRL'))}</dd></div>
            <div><dt>Em dólar</dt><dd>${money(fmtCurrency(usd, 'USD'))}</dd></div>
            <div><dt>Em euro</dt><dd>${money(fmtCurrency(byCurrency.EUR, 'EUR'))}</dd></div>
          </dl>
        </section>

        ${
          shares.length
            ? `<section class="strip">
                <div class="strip-head"><h2>Onde seu dinheiro está</h2></div>
                <div class="shares">${shares.map((t, i) => `<i style="flex:${t.total};--n:${i}"></i>`).join('')}</div>
                <ul class="shares-key">${shares.map((t, i) => `<li><i style="--n:${i}"></i>${esc(t.label)}<b>${pct(t.total)}%</b></li>`).join('')}</ul>
              </section>`
            : ''
        }

        <section class="panel">
          <div class="panel-head">
            <h2>Contas e aplicações</h2>
            <div class="head-actions">
              ${hasCrypto ? `<button id="btn-refresh-crypto" class="icon-btn" aria-label="Atualizar cotações de cripto">${icon('refresh', 18)}</button>` : ''}
              ${totalCount ? `<button id="btn-add-wallet-list" class="btn btn-secondary btn-sm">${icon('plus', 16)}Adicionar</button>` : ''}
            </div>
          </div>
          ${
            totalCount && filters.length > 2
              ? `<div class="chips">${filters.map(([id, name]) => `<button class="chip filter-pill-btn" data-filter="${id}" aria-pressed="${activeFilter === id}">${name}</button>`).join('')}</div>`
              : ''
          }
          ${
            filtered.length
              ? `<div class="rows">${filtered.map(walletRow).join('')}</div>`
              : `<div class="empty"><p>Cadastre bancos, corretoras, caixinhas e cripto para ver tudo o que você tem em um só número.</p><button id="btn-add-wallet-empty" class="btn btn-primary">${icon('plus', 18)}Adicionar conta</button></div>`
          }
        </section>
      </div>
    `;

    // Bind Add modal buttons with Subscription Guard
    const openAddHandler = () => {
      const wallets = walletService.getWallets(userEmail);
      if (wallets.length >= subscriptionService.getLimit(userEmail, 'wallets_count')) {
        openUpgradeModal(user, {
          featureName: 'Múltiplas Carteiras & Moedas Globais',
          reason: 'No plano gratuito você pode ter até 3 contas ou investimentos na carteira. O PRO, em breve, terá contas ilimitadas em Reais, Dólar, Euro e Cripto.',
          onSubscribed: () => {
            renderView();
            if (onDataChanged) onDataChanged();
          }
        });
        return;
      }

      openWalletModal(userEmail, null, () => {
        renderView();
        if (onDataChanged) onDataChanged();
      });
    };

    const btnHero = container.querySelector('#btn-add-wallet-hero');
    if (btnHero) btnHero.addEventListener('click', openAddHandler);

    const btnList = container.querySelector('#btn-add-wallet-list');
    if (btnList) btnList.addEventListener('click', openAddHandler);

    const btnEmpty = container.querySelector('#btn-add-wallet-empty');
    if (btnEmpty) btnEmpty.addEventListener('click', openAddHandler);

    // Bind Refresh Crypto Prices button
    const btnRefreshCrypto = container.querySelector('#btn-refresh-crypto');
    if (btnRefreshCrypto) {
      btnRefreshCrypto.addEventListener('click', async () => {
        btnRefreshCrypto.disabled = true;
        btnRefreshCrypto.classList.add('spin');
        try {
          await cryptoService.fetchMarketPrices(true);
          walletService.updateCryptoBalancesWithLiveMarket(userEmail);
          showToast('Cotações de mercado atualizadas ao vivo!', 'success');
          renderView();
          if (onDataChanged) onDataChanged();
        } catch (err) {
          showToast('Não foi possível atualizar as cotações agora.', 'error');
        } finally {
          btnRefreshCrypto.disabled = false;
          btnRefreshCrypto.classList.remove('spin');
        }
      });
    }

    // Bind Filter pills
    container.querySelectorAll('.filter-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        renderView();
      });
    });

    // Bind Edit wallet buttons
    container.querySelectorAll('.btn-edit-wallet').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const w = list.find((item) => item.id === id);
        if (w) {
          openWalletModal(userEmail, w, () => {
            renderView();
            if (onDataChanged) onDataChanged();
          });
        }
      });
    });

    // Bind Delete wallet buttons
    container.querySelectorAll('.btn-del-wallet').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const target = list.find((item) => String(item.id) === id);
        const ok = await confirmDialog({ title: `Excluir ${target?.nome || 'esta conta'}?`, text: 'Ela sai da sua carteira e da nuvem. Não dá para desfazer.', confirmLabel: 'Excluir', danger: true });
        if (!ok) return;
        walletService.deleteWallet(userEmail, id);
        showToast('Conta removida da carteira.', 'info');
        renderView();
        if (onDataChanged) onDataChanged();
      });
    });
  }

  // Pre-fetch crypto prices on mount if user has any crypto holding
  const initialWallets = walletService.getWallets(userEmail);
  if (initialWallets.some((w) => w.tipo === 'cripto')) {
    cryptoService.fetchMarketPrices().then(() => {
      walletService.updateCryptoBalancesWithLiveMarket(userEmail);
      const el = document.getElementById('tab-carteira');
      if (el) renderView();
    });
  }

  renderView();
}
