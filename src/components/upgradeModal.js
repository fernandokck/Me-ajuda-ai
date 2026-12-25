/**
 * Upgrade / Paywall Modal Component (Me ajuda aí PRO)
 * Displays benefits, plan options, and pricing. Subscriptions are not open yet: nothing here may grant PRO.
 */

import { icon } from '../utils/icon.js';

export function openUpgradeModal(user, context = {}) {
  const existing = document.getElementById('upgrade-pro-modal');
  if (existing) existing.remove();


  const modal = document.createElement('div');
  modal.id = 'upgrade-pro-modal';
  modal.className = 'badge-modal-backdrop upgrade-backdrop';

  const triggerFeature = context.featureName || 'Recurso Exclusivo';
  const triggerReason = context.reason || 'Este recurso faz parte do plano Me ajuda aí PRO para acelerar sua independência financeira.';

  modal.innerHTML = `
    <div class="upgrade-modal-card">
      <button class="badge-modal-close" id="btn-close-upgrade-modal" title="Fechar">${icon('x', 18)}</button>

      <!-- HERO HEADER -->
      <div class="upgrade-hero-header">
        <h2 class="upgrade-title">Desbloqueie Todo o Seu Potencial Financeiro</h2>
        <p class="upgrade-subtitle">
          ${context.featureName ? `O recurso <strong>${triggerFeature}</strong> é exclusivo para assinantes PRO.` : triggerReason}
        </p>
      </div>

      <!-- HIGHLIGHT BENEFIT CARDS -->
      <div class="upgrade-benefits-grid">
        <div class="upgrade-benefit-item">
          <div>
            <strong>Relatórios Executivos em PDF & HTML</strong>
            <p>Dossiê financeiro completo com gráficos de desempenho, score e exportação em 1 clique.</p>
          </div>
        </div>

        <div class="upgrade-benefit-item">
          <div>
            <strong>Carteiras Ilimitadas & Moedas Globais</strong>
            <p>Gerencie bancos, caixinhas, corretoras, Dólar (USD), Euro (EUR) e Criptomoedas juntos.</p>
          </div>
        </div>

        <div class="upgrade-benefit-item">
          <div>
            <strong>Histórico Completo Sem Restrições</strong>
            <p>Evolução financeira multimensal sem limite de tempo e comparativos mês a mês.</p>
          </div>
        </div>

        <div class="upgrade-benefit-item">
          <div>
            <strong>Tetos & Metas Ilimitadas por Categoria</strong>
            <p>Defina metas em todas as categorias com alertas inteligentes antes de estourar o orçamento.</p>
          </div>
        </div>

        <div class="upgrade-benefit-item">
          <div>
            <strong>Diagnóstico & Plano Estratégico em 3 Fases</strong>
            <p>Recomendações personalizadas da IA com metas para 30, 90 e 180 dias.</p>
          </div>
        </div>

        <div class="upgrade-benefit-item">
          <div>
            <strong>Sincronização & Backup Contínuo em Nuvem</strong>
            <p>Seus dados 100% seguros no Supabase, acessíveis de qualquer aparelho em tempo real.</p>
          </div>
        </div>
      </div>

      <!-- PRICING TIERS -->
      <div class="upgrade-pricing-grid">
        <!-- Annual Plan (Featured) -->
        <div class="upgrade-plan-card featured" id="card-plan-annual">
          <span class="upgrade-popular-badge">MAIS POPULAR · 25% OFF</span>
          <div class="upgrade-plan-name">Plano Anual</div>
          <div class="upgrade-plan-price">
            <span class="price-currency">R$</span>
            <span class="price-big">14</span>
            <span class="price-cents">,90</span>
            <span class="price-period">/ mês</span>
          </div>
          <div class="upgrade-plan-sub">Faturado anualmente (R$ 178,80/ano)</div>
          <button class="btn btn-secondary btn-block upgrade-cta-btn" disabled>Em breve</button>
        </div>

        <!-- Monthly Plan -->
        <div class="upgrade-plan-card" id="card-plan-monthly">
          <div class="upgrade-plan-name">Plano Mensal</div>
          <div class="upgrade-plan-price">
            <span class="price-currency">R$</span>
            <span class="price-big">19</span>
            <span class="price-cents">,90</span>
            <span class="price-period">/ mês</span>
          </div>
          <div class="upgrade-plan-sub">Cobrança mensal · Cancele a qualquer momento</div>
          <button class="btn btn-secondary btn-block upgrade-cta-btn" disabled>Em breve</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => modal.remove();
  modal.querySelector('#btn-close-upgrade-modal').addEventListener('click', closeModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
}
