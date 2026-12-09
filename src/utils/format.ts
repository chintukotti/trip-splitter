import { format } from 'date-fns';
import type { Timestamp } from 'firebase/firestore';

const SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'د.إ ',
  SGD: 'S$',
};

export function currencySymbol(code: string): string {
  return SYMBOLS[code] ?? code + ' ';
}

export function formatMoney(paise: number, currency = 'INR'): string {
  const symbol = currencySymbol(currency);
  const value = paise / 100;
  const formatted = value.toLocaleString('en-IN', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}

export function formatMoneyExact(paise: number, currency = 'INR'): string {
  const symbol = currencySymbol(currency);
  return `${symbol}${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function tsToDate(ts?: Timestamp | null): Date | null {
  if (!ts) return null;
  try {
    return ts.toDate();
  } catch {
    return null;
  }
}

export function formatDateTime(ts?: Timestamp | null): string {
  const d = tsToDate(ts);
  if (!d) return '—';
  return format(d, 'd MMM yyyy, h:mm a');
}

export function formatDate(ts?: Timestamp | null): string {
  const d = tsToDate(ts);
  if (!d) return '—';
  return format(d, 'd MMM yyyy');
}

export function formatDateStr(yyyyMmDd?: string): string {
  if (!yyyyMmDd) return '—';
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  if (!y || !m || !d) return yyyyMmDd;
  return format(new Date(y, m - 1, d), 'd MMM yyyy');
}

export function todayStr(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function avatarColor(name: string): string {
  const palette = [
    'bg-indigo-500',
    'bg-emerald-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-sky-500',
    'bg-violet-500',
    'bg-teal-500',
    'bg-orange-500',
  ];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

export function inviteLink(code: string): string {
  return `${window.location.origin}/join/${code}`;
}
