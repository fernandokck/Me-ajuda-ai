/** Turns bill reminders on or off and tells the person what happened. */
import { reminders } from '../services/reminders.js';
import { showToast } from './toast.js';
import { confirmDialog } from './confirmDialog.js';

export const REMINDER_HINT = {
  on: 'Você é avisado na véspera e no dia do vencimento, às 9h',
  off: 'Receba um aviso na véspera e no dia do vencimento, às 9h',
  install: 'No iPhone, instale o app na Tela de Início para receber avisos',
  denied: 'As notificações estão bloqueadas nos ajustes do aparelho',
  unsupported: 'Este navegador não recebe notificações'
};

export async function toggleReminders(email) {
  const status = reminders.status(email);
  if (status === 'install') {
    await confirmDialog({
      title: 'Instale o app primeiro',
      text: 'O iPhone só envia avisos de apps instalados. No Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Depois abra o app pelo ícone novo e ative os lembretes.',
      confirmLabel: 'Entendi'
    });
    return status;
  }
  if (status === 'denied' || status === 'unsupported') {
    showToast(status === 'denied' ? 'Libere as notificações do Me ajuda aí nos ajustes do aparelho e tente de novo.' : REMINDER_HINT.unsupported, 'error');
    return status;
  }
  try {
    if (status === 'on') {
      await reminders.disable(email);
      showToast('Lembretes desativados neste aparelho.', 'info');
    } else {
      const result = await reminders.enable(email);
      if (result.status === 'on') {
        showToast(result.sent ? 'Lembretes ativados. Enviamos um aviso de teste.' : 'Lembretes ativados neste aparelho.', 'success');
      } else {
        showToast('Sem a permissão, o app não consegue avisar você.', 'error');
      }
    }
  } catch (e) {
    console.warn('[Reminders]', e);
    showToast('Não foi possível mudar os lembretes agora. Confira a internet e tente de novo.', 'error');
  }
  return reminders.status(email);
}
