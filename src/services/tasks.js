/**
 * Monthly to-do list. A finished item can have a cost, which becomes a normal expense
 * (table transactions). That entry is the only source of the amount: editing or deleting
 * it anywhere in the app shows in the list too.
 */
import { storage } from './storage.js';
import { supabase, isSupabaseConfigured } from './supabase.js';
import { deletions } from './deletions.js';
import { finance, generateUUID, pad, curMonthKey, todayKey, occurrenceDate, CATEGORIES } from './finance.js';

const clean = (email) => (email || '').trim().toLowerCase();
const DEFAULT_CATEGORY = 'Outros';
let sending = Promise.resolve();

export function shiftMonth(ym, by) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const toRow = (t, email) => ({
  id: t.id,
  user_email: email,
  mes: t.mes,
  titulo: t.titulo,
  categoria: t.categoria,
  feito: t.feito,
  custo: t.custo,
  tx_id: t.txId,
  criado_em: t.criadoEm,
  atualizado_em: t.atualizadoEm
});

const fromRow = (r) => ({
  id: String(r.id),
  mes: r.mes,
  titulo: r.titulo,
  categoria: r.categoria || DEFAULT_CATEGORY,
  feito: Boolean(r.feito),
  custo: r.custo === null || r.custo === undefined ? null : Number(r.custo),
  txId: r.tx_id || null,
  criadoEm: r.criado_em,
  atualizadoEm: r.atualizado_em
});

export const taskService = {
  getAll(userEmail) {
    const raw = storage.get(`tasks_${clean(userEmail)}`, []);
    return Array.isArray(raw) ? raw : [];
  },

  save(userEmail, list) {
    storage.set(`tasks_${clean(userEmail)}`, list);
  },

  /**
   * The list of one month. `lancado` is what is in the expenses, `falta` marks a finished
   * item whose cost was not answered yet (custo 0 means "no cost").
   */
  getMonth(userEmail, mes) {
    const txs = new Map(finance.getTransactions(userEmail).map((t) => [String(t.id), t]));
    const itens = this.getAll(userEmail)
      .filter((t) => t.mes === mes)
      .sort((a, b) => String(a.criadoEm).localeCompare(String(b.criadoEm)))
      .map((t) => {
        const tx = t.txId ? txs.get(t.txId) : null;
        return {
          ...t,
          categoria: tx?.subcategoria || t.categoria,
          custo: tx ? Number(tx.valor) : t.custo,
          lancado: Boolean(tx),
          falta: t.feito && !tx && t.custo !== 0
        };
      });
    return {
      itens,
      feitos: itens.filter((t) => t.feito).length,
      falta: itens.filter((t) => t.falta),
      total: itens.reduce((s, t) => s + (t.lancado ? t.custo : 0), 0)
    };
  },

  /** Category used the last time something with this name was registered. */
  suggestCategory(userEmail, titulo) {
    const name = titulo.trim().toLowerCase();
    const same = finance
      .getTransactions(userEmail)
      .filter((t) => (t.desc || '').trim().toLowerCase() === name && CATEGORIES.gasto.includes(t.subcategoria))
      .sort((a, b) => b.data.localeCompare(a.data))[0];
    return same?.subcategoria || DEFAULT_CATEGORY;
  },

  add(userEmail, mes, titulo) {
    const now = new Date().toISOString();
    const item = {
      id: generateUUID(),
      mes,
      titulo: titulo.trim().slice(0, 200),
      categoria: this.suggestCategory(userEmail, titulo),
      feito: false,
      custo: null,
      txId: null,
      criadoEm: now,
      atualizadoEm: now,
      enviar: true
    };
    this.save(userEmail, [...this.getAll(userEmail), item]);
    this.push(userEmail);
    return item;
  },

  patch(userEmail, id, changes) {
    const list = this.getAll(userEmail).map((t) =>
      t.id === id ? { ...t, ...changes, atualizadoEm: new Date().toISOString(), enviar: true } : t
    );
    this.save(userEmail, list);
    this.push(userEmail);
  },

  /** Removes the item. An expense already registered stays in the ledger. */
  remove(userEmail, id) {
    this.save(userEmail, this.getAll(userEmail).filter((t) => t.id !== id));
    return deletions.remove(userEmail, 'tasks', id);
  },

  /** Back to pending: its expense leaves the month, the amount stays as a suggestion. */
  async reopen(userEmail, item) {
    if (item.lancado) await finance.deleteTransaction(userEmail, item.txId);
    this.patch(userEmail, item.id, { feito: false, txId: null, categoria: item.categoria, custo: item.custo || null });
  },

  /** Saves name, category and cost, and keeps the registered expense equal to them. */
  async edit(userEmail, item, { titulo, categoria, custo }) {
    const changes = { titulo: titulo.trim().slice(0, 200), categoria, custo };
    if (item.lancado) {
      const tx = finance.getTransactions(userEmail).find((t) => String(t.id) === item.txId);
      if (custo > 0) {
        await finance.updateTransaction(userEmail, item.txId, { ...tx, desc: changes.titulo, subcategoria: categoria, valor: custo });
      } else {
        await finance.deleteTransaction(userEmail, item.txId);
        changes.txId = null;
        changes.custo = 0;
      }
    }
    this.patch(userEmail, item.id, changes);
  },

  /** Day suggested for the expenses of a list: today, or the closest day inside its month. */
  defaultDate(mes) {
    const cur = curMonthKey();
    if (mes === cur) return todayKey();
    return mes < cur ? occurrenceDate(mes, 31) : `${mes}-01`;
  },

  /** Turns each cost into an expense of its category. Items without cost are closed with zero. */
  async finish(userEmail, entries, data) {
    for (const { item, custo, categoria } of entries) {
      if (custo > 0) {
        const txId = generateUUID();
        await finance.addTransaction(userEmail, { id: txId, tipo: 'gasto', data, desc: item.titulo, valor: custo, subcategoria: categoria });
        this.patch(userEmail, item.id, { txId, custo, categoria });
      } else {
        this.patch(userEmail, item.id, { txId: null, custo: 0, categoria });
      }
    }
  },

  /** Sends changed items, one batch at a time so an older state never lands last. */
  push(userEmail) {
    if (!isSupabaseConfigured || !supabase) return sending;
    sending = sending.then(() => this.sendChanged(userEmail)).catch((e) => console.warn('[Tasks] Fica para a próxima sincronização:', e));
    return sending;
  },

  async sendChanged(userEmail) {
    const email = clean(userEmail);
    const changed = this.getAll(email).filter((t) => t.enviar);
    const wanted = await deletions.withoutDeleted(email, 'tasks', changed);
    const gone = new Set(changed.filter((t) => !wanted.includes(t)).map((t) => t.id));
    if (wanted.length) {
      const { error } = await supabase.from('tasks').upsert(wanted.map((t) => toRow(t, email)));
      if (error) throw error;
    }
    const sent = new Map(wanted.map((t) => [t.id, t.atualizadoEm]));
    this.save(
      email,
      this.getAll(email)
        .filter((t) => !gone.has(t.id))
        .map(({ enviar, ...t }) => (enviar && sent.get(t.id) !== t.atualizadoEm ? { ...t, enviar } : t))
    );
  },

  async syncWithCloud(user) {
    if (!isSupabaseConfigured || !supabase || !user?.email) return;
    const email = clean(user.email);
    try {
      await deletions.flush(email, 'tasks');
      await this.push(email);
      const { data, error } = await supabase.from('tasks').select('*').eq('user_email', email);
      if (error) throw error;
      const waiting = this.getAll(email).filter((t) => t.enviar);
      const ids = new Set(waiting.map((t) => t.id));
      const cloud = deletions.withoutPending(email, 'tasks', data).map(fromRow);
      this.save(email, [...cloud.filter((t) => !ids.has(t.id)), ...waiting]);
    } catch (e) {
      console.warn('[Tasks] Erro de sincronização:', e);
    }
  }
};
