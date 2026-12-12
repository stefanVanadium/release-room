import { useSyncExternalStore } from 'react';
import { en } from '../i18n/en';
import { ro } from '../i18n/ro';

export type Lang = 'ro' | 'en';
export type TranslationKey = keyof typeof ro;
type Variables = Record<string, string | number>;
export type Translate = (key: TranslationKey, vars?: Variables) => string;

const storageKey = 'rr-lang';
const changeEvent = 'rr-lang-change';
let currentLang: Lang | undefined;

export function getLang(): Lang {
  if (currentLang) return currentLang;
  try {
    return window.localStorage.getItem(storageKey) === 'ro' ? 'ro' : 'en';
  } catch {
    return 'en';
  }
}

function setLang(lang: Lang) {
  currentLang = lang;
  try {
    window.localStorage.setItem(storageKey, lang);
  } catch {
    // Keep the selection for this tab when storage is disabled.
  }
  window.dispatchEvent(new Event(changeEvent));
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === storageKey) {
      currentLang = undefined;
      listener();
    }
  };
  window.addEventListener(changeEvent, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useLang(): [Lang, (lang: Lang) => void] {
  return [useSyncExternalStore(subscribe, getLang, () => 'en'), setLang];
}

export function locale(lang: Lang): 'en-US' | 'ro-RO' {
  return lang === 'ro' ? 'ro-RO' : 'en-US';
}

export function translate(lang: Lang, key: TranslationKey, vars?: Variables): string {
  const text = (lang === 'ro' ? ro : en)[key];
  return vars ? text.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(vars[name] ?? placeholder)) : text;
}

export function useT(): Translate {
  const [lang] = useLang();
  return (key, vars) => translate(lang, key, vars);
}
