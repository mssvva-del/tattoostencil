// RevenueCat on iOS/Android; web = email sign-in + Dodo; QA uses a mock. Empty SDK key = store not connected yet: nothing is sold.
import { Platform } from 'react-native';
import RC, { INTRO_ELIGIBILITY_STATUS, PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { API } from './api';
import { t } from './i18n';
import { get, set } from './store';

// Plans (ТЗ v3, Sergey 13.12 «Как в ТЗ»). App: RevenueCat packages ($rc_monthly/$rc_annual = Starter, kept for old app versions);
// web: Dodo products of the same names (web/api/_ts_dodo.json).
export type WebPlan = 'starter_month' | 'starter_year' | 'pro_month' | 'pro_year' | 'studio_month' | 'studio_year' | 'pack20';
export type Plan = WebPlan;

const KEYS = { ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '', android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '' };
const ENTITLEMENT = 'pro'; // any paid plan; HD caps per tier are counted on the server
const pkgOf = (p: PurchasesPackage): Plan | null =>
  p.packageType === PACKAGE_TYPE.MONTHLY ? 'starter_month' : p.packageType === PACKAGE_TYPE.ANNUAL ? 'starter_year'
    : (['pro_month', 'pro_year', 'studio_month', 'studio_year', 'pack20'] as string[]).includes(p.identifier) ? p.identifier as Plan : null;
const WEB = Platform.OS === 'web';
const MOCK = process.env.EXPO_PUBLIC_QA === '1';
const key = Platform.OS === 'ios' ? KEYS.ios : KEYS.android;
const pkgs: Partial<Record<Plan, PurchasesPackage>> = {};
const active = (ci: CustomerInfo) => !!ci.entitlements.active[ENTITLEMENT];
// pack20 is our only one-time product. A pack bought on the web is known only to the server (refreshWeb), so keep it while signed in.
const sync = (ci: CustomerInfo) => set({ pro: active(ci), pack: ci.nonSubscriptionTransactions.length > 0 || (!!get().session && !!get().pack) });

// ---- Email sign-in (web and app): 6-digit code via /api/ts -> RevenueCat customer u_<hmac>. The app logs RevenueCat in with it,
// so a plan bought on the web or in the other store works everywhere. Web pays with Dodo. Design: DESIGN_WEB_V3.md.
const GD = 'https://tattoostencil-web.vercel.app/api/ts'; // own Vercel project (../web)
export const session = () => get().session ?? null;
function device(): string {
  let d = localStorage.getItem('ts_d');
  if (!d) { d = crypto.randomUUID(); localStorage.setItem('ts_d', d); }
  return d;
}
async function gd(body: object): Promise<Response> {
  return fetch(GD, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
export async function sendCode(email: string): Promise<boolean> {
  try { return (await gd({ op: 'code', email })).ok; } catch { return false; }
}
export async function signIn(email: string, code: string): Promise<boolean> {
  try {
    const r = await gd({ op: 'verify', email, code });
    if (!r.ok) return false;
    const me = { ...(await r.json()), email: email.trim().toLowerCase() };
    if (!WEB && !MOCK && key) sync((await RC.logIn(me.user)).customerInfo); // store purchases move to this account
    set({ session: me });
    await refreshWeb();
    return true;
  } catch { return false; }
}
export async function signOut() {
  set({ session: undefined, pro: false, pack: false });
  if (!WEB && !MOCK && key) await RC.logOut().then(sync).catch(() => {});
}
/** App Store 5.1.1(v): delete the account (RevenueCat customer + server rows). Store subscriptions are cancelled in the store. */
export async function deleteAccount(): Promise<boolean> {
  const s = session();
  if (!s) return false;
  try { if (!(await gd({ op: 'delete', token: s.token })).ok) return false; } catch { return false; }
  await signOut();
  return true;
}
/** Plan and pack from the server quota. In the app the plan comes from the store SDK, only the pack is taken here. */
export async function refreshWeb(): Promise<{ left: number; paid: boolean; pack?: boolean } | null> {
  const s = session();
  if (!s) return null;
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'quota', user: s.user }) });
    if (!r.ok) return null;
    const q = await r.json();
    set(WEB ? { pro: q.paid, pack: !!q.pack } : { pack: !!q.pack || get().pack });
    return q;
  } catch { return null; }
}
export async function checkout(plan: WebPlan): Promise<boolean> {
  const s = session();
  if (!s) return false;
  try {
    const r = await gd({ op: 'checkout', token: s.token, plan, s: new URLSearchParams(location.search).get('s') ?? '' });
    if (!r.ok) return false;
    location.href = (await r.json()).url;
    return true;
  } catch { return false; }
}
/** Back from Dodo (?paid=plan): the webhook may land a few seconds later. */
async function afterPay() {
  if (!new URLSearchParams(location.search).get('paid')) return;
  for (let i = 0; i < 8; i++) {
    const q = await refreshWeb();
    if (q?.paid || q?.pack) break;
    await new Promise((r) => setTimeout(r, 3000));
  }
  history.replaceState(null, '', location.pathname);
}

export function initPurchases() {
  if (WEB) { refreshWeb().then(afterPay); return; }
  if (MOCK || !key) return;
  RC.configure({ apiKey: key });
  RC.addCustomerInfoUpdateListener(sync);
  RC.getCustomerInfo().then(sync).catch(() => {}); // offline: keep the saved flag
  refreshWeb(); // signed in: a pack bought on the web
  RC.getOfferings().then(async (o) => {
    for (const p of o.current?.availablePackages ?? []) { const id = pkgOf(p); if (id) pkgs[id] = p; }
    // 7-day free trial on yearly plans (Sergey 18.12). Android lists only offers the user can still get; iOS asks eligibility.
    const free = (Object.keys(pkgs) as Plan[]).filter((k) => pkgs[k]!.product.introPrice?.price === 0);
    const ok = Platform.OS === 'ios' ? await RC.checkTrialOrIntroductoryPriceEligibility(free.map((k) => pkgs[k]!.product.identifier)).catch(() => ({})) : null;
    for (const k of free) {
      if (!ok || (ok as Record<string, { status: INTRO_ELIGIBILITY_STATUS }>)[pkgs[k]!.product.identifier]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) trials.add(k);
    }
  }).catch(() => {});
}
const trials = new Set<Plan>();
/** This plan starts with 7 free days for this user (store says so). Web: never. */
export const hasTrial = (p: Plan) => trials.has(p);

/** Funnel step on the anonymous RevenueCat customer (install = customer created, purchase = RevenueCat itself).
 *  Only counters and dates, no images or personal data. */
export function mark(step: 'first_stencil' | 'exports' | 'paywall_seen' | 'traced' | 'cutout', value: string | number = new Date().toISOString()) {
  if (WEB || MOCK || !key) return;
  RC.setAttributes({ [step]: String(value) }).catch(() => {});
}

/** Who the server counts HD for: RevenueCat id (app, or web after sign-in); "web:<device>" = anonymous web (3 free,
 *  counted by guidesdaily); null = no store (QA) -> basic stencil only. */
export async function userId(): Promise<string | null> {
  if (WEB) return session()?.user ?? `web:${device()}`;
  if (MOCK) return process.env.EXPO_PUBLIC_API ? 'qa' : null; // qa/mock.mjs plays the HD server
  if (!key) return null;
  try { return await RC.getAppUserID(); } catch { return null; }
}

/** Store price in the user's currency (app), else the US price from the paywall. */
export const price = (p: Plan, usd: string) => pkgs[p]?.product.priceString ?? usd;

export async function purchase(id: Plan): Promise<boolean> {
  if (WEB) return checkout(id);
  if (MOCK) { set(id === 'pack20' ? { pack: true } : { pro: true }); return true; }
  const p = pkgs[id];
  if (!p) return false;
  try {
    const { customerInfo } = await RC.purchasePackage(p);
    sync(customerInfo);
    return id === 'pack20' || active(customerInfo); // pack: +20 HD are credited by the server on the next HD
  } catch { return false; } // cancelled or store error
}

export async function restore(): Promise<boolean> {
  if (MOCK || !key) return false;
  try { const ci = await RC.restorePurchases(); sync(ci); return active(ci) || ci.nonSubscriptionTransactions.length > 0; } catch { return false; }
}
