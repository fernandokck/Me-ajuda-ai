/**
 * Entries already paid, whatever their date: installments and finished tasks. An expense
 * dated on a future due date is only "to come" when it is not one of these.
 */
import { debtService } from './debt.js';
import { taskService } from './tasks.js';

export function paidTxIds(email) {
  const ids = debtService.getDebts(email).flatMap((d) => d.historico.map((h) => h.txId));
  taskService.getAll(email).forEach((t) => ids.push(t.txId));
  return new Set(ids.filter(Boolean).map(String));
}
