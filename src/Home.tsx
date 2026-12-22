import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Recent } from './store';
import { t } from './i18n';
import { Btn, C, s } from './ui';

const PATTERN = require('../assets/pattern.png');
const BEFORE = require('../assets/hero_before.jpg');
const AFTER = require('../assets/hero_after.jpg');

/** Looping wipe: colour flash on the left of the line, our stencil on the right. */
function Hero() {
  const [w, setW] = useState(0);
  const win = useWindowDimensions();
  const x = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const go = (to: number) => Animated.timing(x, { toValue: to, duration: 1800, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
    const loop = Animated.loop(Animated.sequence([go(0.12), Animated.delay(900), go(0.88), Animated.delay(900)]));
    loop.start();
    return () => loop.stop();
  }, [x]);
  const left = x.interpolate({ inputRange: [0, 1], outputRange: [0, w] });
  return (
    // small phones: the picture gives way so that "Choose photo" stays on the first screen
    <View style={[h.card, { width: Math.min(win.width - 40, 680, Math.max(180, (win.height - 330) * 0.75)) }]} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`${t('before')} → ${t('after')}`}>
      {w > 0 && <>
        <Image source={AFTER} style={{ width: w, height: w * 4 / 3 }} />
        <Animated.View style={[StyleSheet.absoluteFill, { width: left, overflow: 'hidden' }]}>
          <Image source={BEFORE} style={{ width: w, height: w * 4 / 3 }} />
        </Animated.View>
        <Animated.View style={[h.divider, { left }]} />
        <Text style={[h.chip, { left: 12 }]}>{t('before')}</Text>
        <Text style={[h.chip, h.chipOn, { right: 12 }]}>{t('after')}</Text>
      </>}
    </View>
  );
}

export default function Home({ recent, onPick, onTrace, onOpen, onMenu }: { recent: Recent[]; onPick: (camera: boolean) => void; onTrace: () => void; onOpen: (r: Recent) => void; onMenu: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Image source={PATTERN} resizeMode="repeat" style={[StyleSheet.absoluteFill, { opacity: 0.07, width: '100%', height: '100%' }]} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 28, paddingBottom: 40 }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={h.title}>Tattoo<Text style={{ color: C.accent }}>Stencil</Text></Text>
          <Pressable onPress={onMenu} accessibilityRole="button" accessibilityLabel={t('menu')} hitSlop={12} style={h.menu}>
            <Text style={{ color: C.text, fontSize: 22, lineHeight: 24 }}>☰</Text>
          </Pressable>
        </View>
        <Text style={h.tagline}>{t('tagline')}</Text>

        <Hero />

        <View style={[s.row, { marginTop: 20 }]}>
          <Btn primary label={t('pick')} onPress={() => onPick(false)} />
        </View>
        {Platform.OS !== 'web' && <View style={[s.row, { marginTop: 10 }]}><Btn label={t('camera')} onPress={() => onPick(true)} /></View>}
        <View style={[s.row, { marginTop: 10 }]}><Btn label={t('trace')} onPress={onTrace} /></View>

        <View style={{ marginTop: 22, gap: 12 }}>
          {(['f1', 'f2', 'f3'] as const).map((k, i) => (
            <View key={k} style={h.feature}>
              <Text style={h.dot}>{['1:1', '⇋', '✎'][i]}</Text>
              <Text style={h.featureText}>{t(k)}</Text>
            </View>
          ))}
        </View>
        <Text style={{ color: C.dim, fontSize: 12, marginTop: 18, textAlign: 'center' }}>{t('privacy')}</Text>

        {recent.length > 0 && <>
          <Text style={[s.label, { marginTop: 28, fontSize: 15 }]}>{t('myWorks')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {recent.map((r) => (
              <Pressable key={r.id} onPress={() => onOpen(r)} accessibilityRole="button" accessibilityLabel={t('myWorks')}>
                <Image source={{ uri: r.art ?? r.uri }} style={{ width: 100, height: 100, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }} />
              </Pressable>
            ))}
          </View>
        </>}
      </ScrollView>
    </View>
  );
}

const h = StyleSheet.create({
  title: { color: C.text, fontSize: 34, fontWeight: '900', letterSpacing: -0.5 },
  tagline: { color: C.dim, fontSize: 16, lineHeight: 22, marginTop: 6, marginBottom: 20 },
  card: { alignSelf: 'center', aspectRatio: 3 / 4, borderRadius: 22, overflow: 'hidden', backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
    shadowColor: C.accent, shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  divider: { position: 'absolute', top: 0, bottom: 0, width: 3, marginLeft: -1.5, backgroundColor: '#fff',
    shadowColor: C.accent, shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  chip: { position: 'absolute', bottom: 12, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
    backgroundColor: 'rgba(14,14,16,0.75)', color: '#fff', fontSize: 13, fontWeight: '700' },
  chipOn: { backgroundColor: C.accent },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: 'rgba(26,26,31,0.9)', borderWidth: 1, borderColor: C.line },
  dot: { width: 38, height: 38, lineHeight: 38, borderRadius: 19, textAlign: 'center', overflow: 'hidden', backgroundColor: 'rgba(139,108,255,0.18)', color: C.accent, fontWeight: '800', fontSize: 14 },
  menu: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  featureText: { color: C.text, fontSize: 15, fontWeight: '600', flex: 1 },
});
