// Paywall for app and web: Starter / Pro / Studio, month or year, +20 HD pack (ТЗ v3, Sergey 13.12 «Как в ТЗ»).
// App: App Store / Google Play via RevenueCat, email sign-in optional (brings a web plan here). Web: email sign-in, then Dodo.
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { t } from './i18n';
import { deleteAccount, hasTrial, price, purchase, restore, sendCode, session, signIn, signOut, type Plan } from './purchases';
import { Btn, C, s, useBack } from './ui';

const SITE = 'https://guidesdaily.com/apps/tattoostencil';
const WEB = Platform.OS === 'web';
const TIERS = [
  { id: 'starter', name: 'Starter', hd: 100, m: '$12.99', y: '$99' },
  { id: 'pro', name: 'Pro', hd: 300, m: '$24.99', y: '$199' },
  { id: 'studio', name: 'Studio', hd: 900, m: '$59.99', y: '$499', sub: 'studioSub' as const },
];
const num = (p: string) => Number(p.slice(1));
const input = { color: C.text, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 17, backgroundColor: C.card } as const;
const link = { color: C.dim, fontSize: 12, textDecorationLine: 'underline' } as const;

function confirm(msg: string, yes: () => void) {
  if (WEB) { if (window.confirm(msg)) yes(); return; }
  Alert.alert(msg, '', [{ text: t('close'), style: 'cancel' }, { text: t('deleteAccount'), style: 'destructive', onPress: yes }]);
}

export default function Paywall({ onClose }: { onClose: () => void }) {
  useBack(onClose);
  const small = useWindowDimensions().height < 720; // "Not now" is below the fold there
  const [me, setMe] = useState(session());
  const [year, setYear] = useState(true);
  const [tier, setTier] = useState('pro');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [login, setLogin] = useState(WEB); // app: sign-in is optional, hidden behind a link
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function run(f: () => Promise<boolean>, fail: string) {
    setBusy(true); setMsg('');
    const ok = await f().catch(() => false);
    setBusy(false);
    if (!ok) setMsg(fail);
    return ok;
  }
  const plan = (tier === 'pack' ? 'pack20' : `${tier}_${year ? 'year' : 'month'}`) as Plan;
  const trial = !WEB && hasTrial(plan);
  const buy = async () => { if (await run(() => purchase(plan), t('unavailable')) && !WEB) onClose(); };
  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 28, gap: 12 }}>
      {small && <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('close')} hitSlop={12} style={{ position: 'absolute', top: 8, right: 16, zIndex: 1 }}>
        <Text style={{ color: C.dim, fontSize: 24 }}>✕</Text>
      </Pressable>}
      <Text style={{ color: C.text, fontSize: 28, fontWeight: '800', textAlign: 'center' }}>{t('webTitle')}</Text>
      <Text style={{ color: C.dim, textAlign: 'center' }}>{t('webHd')}</Text>
      <View style={[s.row, { justifyContent: 'center', gap: 8 }]}>
        {[false, true].map((y) => (
          <Pressable key={String(y)} onPress={() => setYear(y)} accessibilityRole="radio" accessibilityState={{ selected: year === y }}
            style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: year === y ? C.accent : C.card }}>
            <Text style={{ color: year === y ? C.bg : C.text, fontWeight: '700' }}>{t(y ? 'yearly' : 'monthly')}</Text>
          </Pressable>
        ))}
      </View>
      {TIERS.map((p) => (
        <Pressable key={p.id} onPress={() => setTier(p.id)} accessibilityRole="radio" accessibilityState={{ selected: tier === p.id }}
          style={{ padding: 16, borderRadius: 14, borderWidth: 2, borderColor: tier === p.id ? C.accent : C.line, backgroundColor: C.card }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>{p.name}</Text>
            <Text style={{ color: C.text, fontSize: 17 }}>
              {year ? `${price(`${p.id}_year` as Plan, p.y)} ${t('perYear')}` : `${price(`${p.id}_month` as Plan, p.m)} ${t('perMonth')}`}
            </Text>
          </View>
          <Text style={{ color: C.accent, marginTop: 4 }}>{t('hdMonth', { n: p.hd })}{p.sub ? ` · ${t(p.sub)}` : ''}
            {year ? `  −${Math.round((1 - num(p.y) / (num(p.m) * 12)) * 100)}%` : ''}</Text>
          {year && !WEB && hasTrial(`${p.id}_year` as Plan) && <Text style={{ color: C.text, fontWeight: '800', marginTop: 4 }}>✓ {t('trialBadge')}</Text>}
        </Pressable>
      ))}
      <Pressable onPress={() => setTier('pack')} accessibilityRole="radio" accessibilityState={{ selected: tier === 'pack' }}
        style={{ padding: 12, borderRadius: 14, borderWidth: 2, borderColor: tier === 'pack' ? C.accent : C.line }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={{ color: C.text }}>{t('pack')}</Text><Text style={{ color: C.text }}>{price('pack20', '$2.99')}</Text>
        </View>
      </Pressable>

      {(me || !WEB) && <View style={s.row}><Btn primary label={t(trial ? 'trialBtn' : 'subscribe')} disabled={busy} onPress={buy} /></View>}
      {me ? (
        <Text style={{ color: C.dim, fontSize: 13, textAlign: 'center' }}>
          {t('signedAs', { e: me.email })}  <Text onPress={() => { signOut(); setMe(null); }} style={{ textDecorationLine: 'underline' }}>{t('signOut')}</Text>
          {'  '}<Text onPress={() => confirm(t('deleteAsk'), async () => { if (await run(deleteAccount, t('unavailable'))) setMe(null); })}
            style={{ textDecorationLine: 'underline' }}>{t('deleteAccount')}</Text>
        </Text>
      ) : !login ? (
        <Pressable onPress={() => setLogin(true)} hitSlop={10} style={{ alignSelf: 'center' }}><Text style={{ color: C.dim, textDecorationLine: 'underline' }}>{t('signInHave')}</Text></Pressable>
      ) : (
        <>
          <Text style={{ color: C.text, fontSize: 16, marginTop: 8 }}>{t(WEB ? 'signInAsk' : 'signInHave')}</Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="you@email.com" placeholderTextColor={C.dim} inputMode="email"
            autoComplete="email" autoCapitalize="none" style={input} accessibilityLabel="Email" editable={!sent} />
          {sent && <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="123456" placeholderTextColor={C.dim}
            inputMode="numeric" autoComplete="one-time-code" style={input} accessibilityLabel={t('codeLabel')} />}
          <View style={s.row}>
            {sent
              ? <Btn primary={WEB} label={t('signInBtn')} disabled={busy || code.length !== 6} onPress={async () => {
                  if (await run(() => signIn(email, code), t('badCode'))) setMe(session());
                }} />
              : <Btn primary={WEB} label={t('sendCode')} disabled={busy || !email.includes('@')} onPress={async () => {
                  if (await run(() => sendCode(email), t('unavailable'))) { setSent(true); setMsg(t('codeSent')); }
                }} />}
          </View>
        </>
      )}
      {trial && <Text style={{ color: C.dim, fontSize: 13, textAlign: 'center' }}>{t('trialTerms', { p: price(plan, TIERS.find((x) => plan.startsWith(x.id))!.y) })}</Text>}
      {!!msg && <Text style={{ color: C.accent, textAlign: 'center' }}>{msg}</Text>}
      <View style={[s.row, { justifyContent: WEB ? 'center' : 'space-between', marginTop: 6 }]}>
        {!WEB && <Pressable onPress={() => run(restore, t('unavailable')).then((ok) => ok && onClose())} hitSlop={10}><Text style={{ color: C.dim }}>{t('restore')}</Text></Pressable>}
        <Pressable onPress={onClose} hitSlop={10}><Text style={{ color: C.dim }}>{t('close')}</Text></Pressable>
      </View>
      <Text style={{ color: C.dim, fontSize: 12, marginTop: 10 }}>{t(WEB ? 'webRenew' : 'autoRenew')}</Text>
      <View style={[s.row, { gap: 18 }]}>
        <Pressable onPress={() => Linking.openURL(`${SITE}/terms`)} accessibilityRole="link"><Text style={link}>{t('terms')}</Text></Pressable>
        <Pressable onPress={() => Linking.openURL(`${SITE}/privacy`)} accessibilityRole="link"><Text style={link}>{t('privacyLink')}</Text></Pressable>
      </View>
    </ScrollView>
  );
}
