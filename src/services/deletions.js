/**
 * Keeps deleted records deleted on every device.
 * The database notes each deletion (table deleted_records, filled by a trigger). A device that
 * still holds the record checks there before uploading it. Deletions made without a connection
 * wait in a queue and are sent on the next sync.
 */
import { storage } from './storage.js';
import { supabase, isSupabaseConfigured } from './supabase.js';

const CHUNK = 100;
const clean = (email) => (email || '').trim().toLowerCase();
const queueKey = (email) => `del_${clean(email)}`;
const skipKey = (email) => `skip_${clean(email)}`;
const getQueue = (email) => storage.get(queueKey(email), []);

async function send(email, { table, id }) {
  const { error } = await supabase.from(table).delete().eq('id', id).eq('user_email', clean(email));
  if (error) throw error;
  storage.set(queueKey(email), getQueue(email).filter((d) => !(d.table === table && d.id === id)));
}

export const deletions = {
  /** Deletes in the cloud now, or on the next sync when it cannot be reached. */
  async remove(email, table, id) {
    if (!isSupabaseConfigured || !supabase) return;
    const entry = { table, id: String(id) };
    storage.set(queueKey(email), [...getQueue(email), entry]);
    try {
      await send(email, entry);
    } catch (e) {
      console.warn('[Deletions] Exclusão guardada para a próxima sincronização:', e);
    }
  },

  /** Sends what is waiting. Call before reading the table. */
  async flush(email, table) {
    for (const entry of getQueue(email).filter((d) => d.table === table)) {
      try {
        await send(email, entry);
      } catch (e) {
        console.warn('[Deletions] Ainda sem enviar:', e);
      }
    }
  },

  /** Cloud rows without the ones this device deleted and could not send yet. */
  withoutPending(email, table, rows) {
    const waiting = new Set(getQueue(email).filter((d) => d.table === table).map((d) => d.id));
    return waiting.size ? rows.filter((r) => !waiting.has(String(r.id))) : rows;
  },

  /**
   * Records only this device has, minus those deleted on another one. After a backup is
   * restored they are wanted again, so the note of their deletion is removed instead.
   */
  async withoutDeleted(email, table, localOnly) {
    const key = `restored_${clean(email)}`;
    const restoring = storage.get(key, []).includes(table);
    const deleted = new Set();
    for (let i = 0; i < localOnly.length; i += CHUNK) {
      const ids = localOnly.slice(i, i + CHUNK).map((r) => String(r.id));
      const base = supabase.from('deleted_records');
      const { data, error } = await (restoring ? base.delete() : base.select('record_id'))
        .eq('user_email', clean(email))
        .eq('table_name', table)
        .in('record_id', ids);
      if (error) throw error;
      if (!restoring) data.forEach((d) => deleted.add(d.record_id));
    }
    if (restoring) storage.set(key, storage.get(key, []).filter((t) => t !== table));
    return localOnly.filter((r) => !deleted.has(String(r.id)));
  },

  /** Months in which the person deleted the entry of a recurring rule: it is not created again. */
  skipOccurrence(email, ruleId, month) {
    const set = new Set(storage.get(skipKey(email), []));
    set.add(`${ruleId}_${month}`);
    storage.set(skipKey(email), [...set]);
  },

  isSkipped(email, ruleId, month) {
    return storage.get(skipKey(email), []).includes(`${ruleId}_${month}`);
  },

  async syncSkipped(email) {
    const { data, error } = await supabase
      .from('deleted_records')
      .select('rule_id, month')
      .eq('user_email', clean(email))
      .eq('table_name', 'transactions')
      .not('rule_id', 'is', null);
    if (error) throw error;
    data.forEach((d) => this.skipOccurrence(email, d.rule_id, d.month));
  }
};
