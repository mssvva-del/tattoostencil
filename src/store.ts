// Local state: free-export counter, Pro flag, email session, recent stencils. Nothing leaves the device.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Params, Stroke } from './api';
import { canExportWith, FREE_EXPORTS, paid } from './limits';

const KEY = 'tattoostencil.v1';

export interface Recent { id: string; uri: string; art?: string; w: number; h: number; params: Params; strokes: Stroke[] } // art = saved HD line art
// exports = free exports used; done = all successful exports (rating prompt); stenciled = first stencil seen
// intro = plans screen already offered once (up to 1.4.1 at first launch, since 1.4.2 after the first stencil)
// pack = bought +20 HD at least once: export stays open without a plan
// lang = language picked in the menu (undefined = phone language)
// cf = user's answer to "send pictures to Cloudflare for HD lines?" (undefined = not asked yet; up to 1.4.2 it was `hd`, about Google); session = email sign-in
export interface Session { user: string; token: string; email: string }
interface State { exports: number; done: number; stenciled: boolean; rated: boolean; pro: boolean; pack?: boolean; cf?: boolean; lang?: string; intro?: boolean; session?: Session; recent: Recent[] }

let state: State = { exports: 0, done: 0, stenciled: false, rated: false, pro: false, recent: [] };
const subs = new Set<() => void>();

export const get = () => state;
export function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
}
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export async function load() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) state = { ...state, ...JSON.parse(raw) };
  } catch { /* first run */ }
  subs.forEach((f) => f());
}

export const freeLeft = () => Math.max(0, FREE_EXPORTS - state.exports);
export const canExport = () => canExportWith(state);
export const isPaid = () => paid(state);

export function remember(r: Recent) {
  set({ recent: [r, ...state.recent.filter((x) => x.id !== r.id)].slice(0, 30) });
}
