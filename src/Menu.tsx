// Menu: my stencils, plans, language, restore, rate, help, legal. Sergey 17.12: "нет меню, нет моих работ, нет смены языка".
import { useState } from 'react';
import { Alert, Image, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { LANGS, lang, t } from './i18n';
import { restore } from './purchases';
import { get, set, type Recent } from './store';
import { C, s, useBack } from './ui';

const SITE = 'https://guidesdaily.com/apps/tattoostencil';
const REVIEW = Platform.OS === 'android' ? 'market://details?id=com.prisra.tattoostencil' : 'https://apps.apple.com/app/id6842594095?action=write-review';

function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [s.row, { justifyContent: 'space-between', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: C.line, opacity: pressed ? 0.6 : 1 }]}>
      <Text style={{ color: C.text, fontSize: 17 }}>{label}</Text>
      <Text style={{ color: C.dim, fontSize: 15 }}>{value ?? '›'}</Text>
    </Pressable>
  );
}

export default function Menu({ recent, onOpen, onPlans, onClose }: { recent: Recent[]; onOpen: (r: Recent) => void; onPlans: () => void; onClose: () => void }) {
  useBack(onClose);
  const [langs, setLangs] = useState(false);
  const cur = get().lang ? LANGS.find(([id]) => id === lang())?.[1] : t('langAuto');
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 12, paddingBottom: 40 }}>
      <View style={[s.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
        <Text style={{ color: C.text, fontSize: 28, fontWeight: '800' }}>{t('menu')}</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={12}>
          <Text style={{ color: C.text, fontSize: 26 }}>✕</Text>
        </Pressable>
      </View>

      {Platform.OS !== 'web' && <>
        <Text style={[s.label, { fontSize: 15 }]}>{t('myWorks')}</Text>
        {recent.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
            {recent.map((r) => (
              <Pressable key={r.id} onPress={() => onOpen(r)} accessibilityRole="button" accessibilityLabel={t('myWorks')}>
                <Image source={{ uri: r.art ?? r.uri }} style={{ width: 100, height: 100, borderRadius: 12, backgroundColor: C.paper, borderWidth: 1, borderColor: C.line }} />
              </Pressable>
            ))}
          </View>
        ) : <Text style={{ color: C.dim, marginBottom: 8 }}>{t('noWorks')}</Text>}
      </>}

      <Row label={t('plans')} onPress={onPlans} />
      <Row label={t('language')} value={`${cur} ${langs ? '˄' : '˅'}`} onPress={() => setLangs(!langs)} />
      {langs && [['', t('langAuto')] as [string, string], ...LANGS].map(([id, name]) => (
        <Pressable key={id || 'auto'} onPress={() => { set({ lang: id || undefined }); setLangs(false); }} accessibilityRole="radio"
          accessibilityState={{ selected: (get().lang ?? '') === id }} style={{ paddingVertical: 11, paddingLeft: 16 }}>
          <Text style={{ color: (get().lang ?? '') === id ? C.accent : C.text, fontSize: 16 }}>{(get().lang ?? '') === id ? '● ' : '   '}{name}</Text>
        </Pressable>
      ))}
      {Platform.OS !== 'web' && <Row label={t('restore')} onPress={() => restore().then((ok) => Alert.alert(ok ? '✓' : t('unavailable')))} />}
      {Platform.OS !== 'web' && <Row label={t('rate')} onPress={() => Linking.openURL(REVIEW).catch(() => {})} />}
      <Row label={t('support')} onPress={() => Linking.openURL(`${SITE}/support`)} />
      <Row label={t('terms')} onPress={() => Linking.openURL(`${SITE}/terms`)} />
      <Row label={t('privacyLink')} onPress={() => Linking.openURL(`${SITE}/privacy`)} />
    </ScrollView>
  );
}
