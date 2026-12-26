/**
 * Subscription Service (Free vs. PRO / Premium Engine)
 * Controls feature access, limits and tier states. Read-only: PRO must be granted by the payment provider, never by the app.
 */

import { storage } from './storage.js';
import { gamification } from './gamification.js';
import { supabase, isSupabaseConfigured } from './supabase.js';

export const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PRO: 'pro'
};

export const SUBSCRIPTION_STATUS = {
  ACTIVE: 'active',
  CANCELED: 'canceled',
  PAST_DUE: 'past_due',
  TRIAL: 'trial',
  NONE: 'none'
};

const accessKey = (email) => `access_${(email || '').trim().toLowerCase()}`;

export const subscriptionService = {
  /**
   * Reads the plan granted to this account (table user_access, which the app cannot write).
   * The last answer is kept so the plan still applies without a connection.
   */
  async syncWithCloud(user) {
    if (!isSupabaseConfigured || !supabase || !user?.email) return;
    try {
      const { data, error } = await supabase
        .from('user_access')
        .select('tier, is_admin, expires_at')
        .eq('user_email', user.email.trim().toLowerCase())
        .maybeSingle();
      if (error) throw error;
      storage.set(accessKey(user.email), data);
    } catch (e) {
      console.warn('[Subscription] Plano não atualizado:', e);
    }
  },

  /**
   * Get current subscription state for a user
   */
  getSubscription(userEmail) {
    const cleanEmail = (userEmail || '').trim().toLowerCase();
    const profile = gamification.getProfile(cleanEmail) || {};
    
    const access = storage.get(accessKey(cleanEmail), null);
    const isValid = !access?.expires_at || new Date(access.expires_at) > new Date();
    if (access && (access.is_admin || (access.tier === SUBSCRIPTION_TIERS.PRO && isValid))) {
      return {
        tier: SUBSCRIPTION_TIERS.PRO,
        status: SUBSCRIPTION_STATUS.ACTIVE,
        isPro: true,
        isAdmin: Boolean(access.is_admin),
        expiresAt: access.is_admin ? null : access.expires_at,
        isDevSimulated: false
      };
    }

    // Check if local dev override is active in storage
    const devOverride = storage.get(`dev_sub_override_${cleanEmail}`, null);
    if (devOverride) {
      return {
        tier: devOverride.tier || SUBSCRIPTION_TIERS.FREE,
        status: devOverride.status || SUBSCRIPTION_STATUS.NONE,
        isPro: devOverride.tier === SUBSCRIPTION_TIERS.PRO && devOverride.status === SUBSCRIPTION_STATUS.ACTIVE,
        expiresAt: devOverride.expiresAt || null,
        isDevSimulated: true
      };
    }

    const tier = profile.subscription_tier || SUBSCRIPTION_TIERS.FREE;
    const status = profile.subscription_status || SUBSCRIPTION_STATUS.NONE;
    const isPro = tier === SUBSCRIPTION_TIERS.PRO && (status === SUBSCRIPTION_STATUS.ACTIVE || status === SUBSCRIPTION_STATUS.TRIAL);

    return {
      tier,
      status,
      isPro,
      expiresAt: profile.subscription_expires_at || null,
      isDevSimulated: false
    };
  },

  /**
   * Check if user can access a specific feature
   */
  canAccess(userEmail, featureKey) {
    const sub = this.getSubscription(userEmail);
    if (sub.isPro) return true;

    // Feature gates for FREE tier
    switch (featureKey) {
      case 'financial_report':
        // Executive PDF/HTML Dossier is PRO only
        return false;
      
      case 'multi_wallet':
        // Free allows up to 3 wallets (see getLimit)
        return false;

      case 'multi_currency':
        // Free is BRL only; USD, EUR, Cripto are PRO
        return false;

      case 'unlimited_budgets':
        // Free allows up to 2 budget goals
        return false;

      case 'full_history':
        // Free allows last 2 months; > 2 months is PRO
        return false;

      case 'ai_action_plan':
        // Full AI Strategic Plan is PRO only
        return false;

      default:
        return true;
    }
  },

  /**
   * Get maximum allowed items for a feature on FREE vs PRO
   */
  getLimit(userEmail, featureKey) {
    const sub = this.getSubscription(userEmail);
    if (sub.isPro) return Infinity;

    switch (featureKey) {
      case 'wallets_count':
        return 3; // Free allows 3 wallets
      case 'budgets_count':
        return 2; // Free allows 2 category budget goals
      case 'history_months':
        return 2; // Free allows 2 months of history
      default:
        return Infinity;
    }
  }
};
