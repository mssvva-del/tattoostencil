import { getLocales } from 'expo-localization';
import { EN, TABLES, type Key } from './strings';

const loc = getLocales()[0];
const lang = loc?.languageCode && TABLES[loc.languageCode] ? loc.languageCode : 'en';

export function t(key: Key, params?: Record<string, string | number>): string {
  const s = TABLES[lang][key] ?? EN[key];
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
}

/** US/Canada (and a few others) print on Letter and think in inches. */
export const usesLetter = ['US', 'CA', 'MX', 'PH', 'CL', 'CO', 'VE'].includes(loc?.regionCode ?? '');
