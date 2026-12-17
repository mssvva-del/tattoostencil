import { getLocales } from 'expo-localization';
import { get } from './store';
import { EN, TABLES, type Key } from './strings';

const loc = getLocales()[0];
const phone = loc?.languageCode && TABLES[loc.languageCode] ? loc.languageCode : 'en';
/** Language picked in the menu, else the phone's (if we have it), else English. */
export const lang = () => (get().lang && TABLES[get().lang!] ? get().lang! : phone);
export const LANGS: [string, string][] = [['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français'],
  ['it', 'Italiano'], ['pl', 'Polski'], ['nl', 'Nederlands'], ['tr', 'Türkçe'], ['ja', '日本語']];

export function t(key: Key, params?: Record<string, string | number>): string {
  const s = TABLES[lang()][key] ?? EN[key];
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
}

/** US/Canada (and a few others) print on Letter and think in inches. */
export const usesLetter = ['US', 'CA', 'MX', 'PH', 'CL', 'CO', 'VE'].includes(loc?.regionCode ?? '');
