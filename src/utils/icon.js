/**
 * Icon set (Lucide, ISC license) and small HTML helpers.
 * Icons are inline SVG strings that inherit the text color.
 */
import house from 'lucide-static/icons/house.svg?raw';
import wallet from 'lucide-static/icons/wallet.svg?raw';
import trend from 'lucide-static/icons/chart-no-axes-column.svg?raw';
import target from 'lucide-static/icons/target.svg?raw';
import plus from 'lucide-static/icons/plus.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';
import pencil from 'lucide-static/icons/pencil.svg?raw';
import trash from 'lucide-static/icons/trash-2.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import refresh from 'lucide-static/icons/refresh-cw.svg?raw';
import repeat from 'lucide-static/icons/repeat.svg?raw';
import sun from 'lucide-static/icons/sun.svg?raw';
import moon from 'lucide-static/icons/moon.svg?raw';
import logout from 'lucide-static/icons/log-out.svg?raw';
import phone from 'lucide-static/icons/smartphone.svg?raw';
import chevron from 'lucide-static/icons/chevron-right.svg?raw';
import share from 'lucide-static/icons/share-2.svg?raw';
import download from 'lucide-static/icons/download.svg?raw';
import upload from 'lucide-static/icons/upload.svg?raw';
import printer from 'lucide-static/icons/printer.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import lock from 'lucide-static/icons/lock.svg?raw';
import alert from 'lucide-static/icons/triangle-alert.svg?raw';
import info from 'lucide-static/icons/info.svg?raw';
import bell from 'lucide-static/icons/bell.svg?raw';
import calendar from 'lucide-static/icons/calendar.svg?raw';
import user from 'lucide-static/icons/user.svg?raw';
import award from 'lucide-static/icons/award.svg?raw';
import gauge from 'lucide-static/icons/gauge.svg?raw';
import camera from 'lucide-static/icons/camera.svg?raw';
import handshake from 'lucide-static/icons/handshake.svg?raw';
import card from 'lucide-static/icons/credit-card.svg?raw';
import cart from 'lucide-static/icons/shopping-cart.svg?raw';
import burger from 'lucide-static/icons/hamburger.svg?raw';
import apple from 'lucide-static/icons/apple.svg?raw';
import car from 'lucide-static/icons/car.svg?raw';
import building from 'lucide-static/icons/building-2.svg?raw';
import wifi from 'lucide-static/icons/wifi.svg?raw';
import paw from 'lucide-static/icons/paw-print.svg?raw';
import bag from 'lucide-static/icons/shopping-bag.svg?raw';
import ticket from 'lucide-static/icons/ticket.svg?raw';
import tv from 'lucide-static/icons/tv.svg?raw';
import plane from 'lucide-static/icons/plane.svg?raw';
import briefcase from 'lucide-static/icons/briefcase.svg?raw';
import heart from 'lucide-static/icons/heart-pulse.svg?raw';
import book from 'lucide-static/icons/book-open.svg?raw';
import bot from 'lucide-static/icons/bot.svg?raw';
import apps from 'lucide-static/icons/layout-grid.svg?raw';
import church from 'lucide-static/icons/church.svg?raw';
import box from 'lucide-static/icons/package.svg?raw';
import shield from 'lucide-static/icons/shield.svg?raw';
import bank from 'lucide-static/icons/landmark.svg?raw';
import candles from 'lucide-static/icons/chart-candlestick.svg?raw';
import bitcoin from 'lucide-static/icons/bitcoin.svg?raw';
import sprout from 'lucide-static/icons/sprout.svg?raw';
import cash from 'lucide-static/icons/banknote.svg?raw';
import tag from 'lucide-static/icons/tag.svg?raw';
import hammer from 'lucide-static/icons/hammer.svg?raw';

const ICONS = {
  house, wallet, trend, target, plus, x, pencil, trash, search, refresh, repeat, sun, moon, logout, phone,
  chevron, share, download, upload, printer, check, lock, alert, info, calendar, user, award, gauge, camera,
  bell, handshake, card, cart, burger, apple, car, building, wifi, paw, bag, ticket, tv, plane, briefcase, heart,
  book, bot, apps, church, box, shield, bank, candles, bitcoin, sprout, cash, tag, hammer
};

export function icon(name, size = 20) {
  const raw = ICONS[name] || ICONS.tag;
  const inner = raw.slice(raw.indexOf('>', raw.indexOf('<svg')) + 1, raw.lastIndexOf('</svg>'));
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

const CATEGORY = {
  'Alimentação': 'cart', 'Lanches/Besteiras': 'burger', 'Hortifrutti': 'apple', 'Transporte': 'car',
  'Moradia': 'house', 'Condomínio': 'building', 'Internet + Tv': 'wifi', 'Celular': 'phone', 'Pets': 'paw',
  'Shoppings / Compras': 'bag', 'Lazer': 'ticket', 'Streamer': 'tv', 'Viagens': 'plane', 'Trabalho': 'briefcase',
  'Saúde': 'heart', 'Educação': 'book', 'IA': 'bot', "APP's": 'apps', 'Religião': 'church',
  'Dívidas & Empréstimos': 'card', 'Compras Parceladas': 'bag', 'Outros': 'box',
  'Reserva de Emergência': 'shield', 'Renda Fixa / CDB / Tesouro': 'bank', 'Ações / FIIs': 'candles',
  'Criptomoedas': 'bitcoin', 'Outro Investimento': 'sprout',
  // debts
  'Veículos & Transporte': 'car', 'Habitação & Reforma': 'hammer', 'Eletrônicos & Informática': 'phone',
  'Educação & Cursos': 'book', 'Saúde & Tratamentos': 'heart', 'Outros Pagamentos': 'box'
};

export const catIcon = (category, size = 20) => icon(CATEGORY[category] || 'tag', size);

const BY_TYPE = { salario: 'cash', freelance: 'briefcase', contafixa: 'house', gasto: 'bag', investimento: 'sprout' };
export const txIcon = (t, size = 20) => (t.subcategoria ? catIcon(t.subcategoria, size) : icon(BY_TYPE[t.tipo] || 'tag', size));

const BY_WALLET = { conta: 'bank', cripto: 'bitcoin', corretora: 'candles', reserva: 'box', dinheiro: 'cash', outro: 'briefcase' };
export const walletIcon = (type, size = 20) => icon(BY_WALLET[type] || 'wallet', size);

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** "R$ 1.234,56" with the cents dimmed, as in a printed statement. */
export const money = (formatted) => esc(formatted).replace(/([.,]\d{2})(?!\d)/, '<span class="cents">$1</span>');
