/**
 * Bill reminders by push notification. This file registers the device; the daily message is
 * sent by the Edge Function "lembretes-contas", so it arrives with the app closed.
 */
import { storage } from './storage.js';
import { supabase, isSupabaseConfigured } from './supabase.js';
import { pwa } from './pwa.js';

const PUBLIC_KEY = 'BPziBzFkYXRl37Phj9S_S-kxbdIwWNMmzJ8Rnbrhb3Vx2ynAA2oqSOXltzRifZUfK5TyrEZ_8n1okDSSNKiDACQ';
const OWNER = 'push_owner';
const clean = (email) => (email || '').trim().toLowerCase();
const prefKey = (email) => `reminders_${clean(email)}`;

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes() {
  const raw = atob(PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const registration = () =>
  Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, reject) => setTimeout(reject, 10000, new Error('service worker indisponível')))
  ]);

/** Registers this device for the account. An address used by another account is never reused. */
async function register(email) {
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (sub && storage.get(OWNER, null) !== email) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes() });
  const { endpoint, keys } = sub.toJSON();
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert({ endpoint, user_email: email, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' });
  if (error) throw error;
  storage.set(OWNER, email);
}

async function unregister(email) {
  if (!canPush() || storage.get(OWNER, null) !== email) return;
  const sub = await (await registration()).pushManager.getSubscription();
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  }
  storage.remove(OWNER);
}

export const reminders = {
  /** on | off | denied (blocked in the browser) | install (iPhone, app not installed) | unsupported */
  status(email) {
    if (!isSupabaseConfigured) return 'unsupported';
    if (!canPush()) return isIOS() && !pwa.isStandalone() ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return Notification.permission === 'granted' && storage.get(prefKey(email), false) ? 'on' : 'off';
  },

  /** Must be called from a tap. Returns the new status and whether the test message was sent. */
  async enable(email) {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return { status: permission === 'denied' ? 'denied' : 'off', sent: false };
    await register(clean(email));
    storage.set(prefKey(email), true);
    const { data } = await supabase.functions.invoke('lembretes-contas', { method: 'POST', body: {} }).catch(() => ({}));
    return { status: 'on', sent: Boolean(data?.sent) };
  },

  async disable(email) {
    storage.set(prefKey(email), false);
    await unregister(clean(email));
  },

  /** On each open: the browser may have changed the device address. */
  async refresh(email) {
    if (this.status(email) !== 'on') return;
    try {
      await register(clean(email));
    } catch (e) {
      console.warn('[Reminders] Aparelho não atualizado:', e);
    }
  },

  /** Before signing out: the next person on this device must not get these reminders. */
  async release(email) {
    try {
      await unregister(clean(email));
    } catch (e) {
      console.warn('[Reminders] Aparelho não removido:', e);
    }
  }
};
