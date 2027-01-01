/**
 * Moves people from the old address to the new one without losing anything that
 * exists only in this browser: storage belongs to an address and does not follow.
 */
import { supabase, isSupabaseConfigured } from './supabase.js';
import { finance } from './finance.js';
import { walletService } from './wallet.js';
import { debtService } from './debt.js';
import { taskService } from './tasks.js';

const OLD_HOST = 'meajudaai.netlify.app';
const NEW_URL = 'https://meajudaai-six.vercel.app/';
const DATA_KEY = /^meajuda_(tx|rec|wallets|debts|tasks|perfil)_/;

export const onOldHost = () => window.location.hostname === OLD_HOST;

/** True when every record on this device is also in the account. */
async function everythingInCloud(email) {
  const local = {
    transactions: finance.getTransactions(email),
    recurring_rules: finance.getRecurring(email),
    wallets: walletService.getWallets(email),
    debts: debtService.getDebts(email),
    tasks: taskService.getAll(email)
  };
  if (local.tasks.some((t) => t.enviar)) return false;
  for (const [table, rows] of Object.entries(local)) {
    const ids = rows.map((r) => String(r.id));
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      const { data, error } = await supabase.from(table).select('id').in('id', part);
      if (error || new Set(data.map((r) => String(r.id))).size < new Set(part).size) return false;
    }
  }
  const { data, error } = await supabase.from('profiles').select('id').eq('user_email', email).maybeSingle();
  return !error && Boolean(data);
}

/** Nobody signed in: go now, unless this device holds data that still needs a sign-in to sync. */
export function moveVisitor() {
  if (!onOldHost()) return false;
  let hasData = true;
  try {
    hasData = Object.keys(localStorage).some((k) => DATA_KEY.test(k));
  } catch {
    /* storage unavailable: stay */
  }
  if (hasData) return false;
  window.location.replace(NEW_URL);
  return true;
}

/** Signed in and synced: go once the account has everything. Otherwise the old address keeps working. */
export async function moveSyncedUser(user) {
  if (!onOldHost() || !isSupabaseConfigured) return false;
  try {
    if (!(await everythingInCloud(user.email.trim().toLowerCase()))) return false;
  } catch {
    return false;
  }
  window.location.replace(NEW_URL);
  return true;
}
