import { useSyncExternalStore } from 'react';
import { getLang, locale } from './i18n';

export type Currency = 'USD' | 'EUR' | 'RON';

export const CURRENCIES: readonly Currency[] = ['USD', 'EUR', 'RON'] as const;

const STORAGE_KEY = 'rr-currency';
const CHANGE_EVENT = 'rr-currency-change';

function isCurrency(value: unknown): value is Currency {
  return value === 'USD' || value === 'EUR' || value === 'RON';
}

export function getCurrency(): Currency {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isCurrency(stored)) return stored;
  } catch {
    // ignore storage access errors
  }
  return 'USD';
}

export function setCurrency(next: Currency): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore storage access errors
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}

export function useCurrency(): [Currency, (next: Currency) => void] {
  const currency = useSyncExternalStore<Currency>(subscribe, getCurrency, () => 'USD');
  return [currency, setCurrency];
}

export interface FormatMoneyOptions {
  currency?: Currency;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

export function formatMoney(amount: number, opts?: FormatMoneyOptions): string {
  const currency = opts?.currency ?? getCurrency();
  const maxFrac = opts?.maximumFractionDigits ?? (Number.isInteger(amount) ? 0 : 2);
  const minFrac = opts?.minimumFractionDigits ?? (Number.isInteger(amount) ? 0 : Math.min(2, maxFrac));
  return new Intl.NumberFormat(locale(getLang()), {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  }).format(amount);
}
