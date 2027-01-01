/**
 * App usage: notes once a day that the person opened the app, and reads the totals for the
 * administrator. The database decides who may read them.
 */
import { storage } from './storage.js';
import { supabase, isSupabaseConfigured } from './supabase.js';
import { todayKey } from './finance.js';

let sending = false;

export const usage = {
  async noteOpen(email) {
    if (!isSupabaseConfigured || !supabase || !email) return;
    const key = `seen_${email.trim().toLowerCase()}`;
    const today = todayKey();
    if (sending || storage.get(key) === today) return;
    sending = true;
    try {
      const { error } = await supabase.rpc('registrar_acesso');
      if (!error) storage.set(key, today);
    } catch {
      /* no connection: tries again the next time the app opens */
    }
    sending = false;
  },

  async getTotals() {
    const { data, error } = await supabase.rpc('painel_admin');
    if (error) throw error;
    return data;
  }
};
