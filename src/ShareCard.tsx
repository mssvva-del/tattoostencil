// 9:16 "photo -> stencil" card for Stories/Reels, rendered off-screen and captured to PNG. Nothing is uploaded.
import * as Sharing from 'expo-sharing';
import { forwardRef, type ComponentRef } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { t } from './i18n';
import { C } from './ui';

export type CardRef = ComponentRef<typeof View>;
const W = 360, H = 640; // captured at 3x -> 1080x1920

export const ShareCard = forwardRef<CardRef, { src: string; stencil: string; aspect: number }>(({ src, stencil, aspect }, ref) => {
  const ih = Math.min(250, 300 / aspect), iw = ih * aspect; // each picture fits 300x250
  const pic = (uri: string, label: string, paper?: boolean) => (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: iw, height: ih, borderRadius: 14, overflow: 'hidden', backgroundColor: paper ? C.paper : C.card,
        borderWidth: 1, borderColor: paper ? C.accent : C.line, shadowColor: C.accent, shadowOpacity: paper ? 0.6 : 0, shadowRadius: 14 }}>
        <Image source={{ uri }} style={{ width: iw, height: ih }} resizeMode="cover" />
      </View>
      <Text style={{ color: C.dim, fontSize: 11, marginTop: 4, letterSpacing: 1 }}>{label.toUpperCase()}</Text>
    </View>
  );
  return (
    <View ref={ref} collapsable={false} style={{ position: 'absolute', left: -10000, top: 0, width: W, height: H, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: 18 }}>
      <Image source={require('../assets/pattern.png')} resizeMode="repeat" style={{ position: 'absolute', width: W, height: H, opacity: 0.08 }} />
      {pic(src, t('before'))}
      <Text style={{ color: C.accent, fontSize: 26, fontWeight: '700' }}>↓</Text>
      {pic(stencil, t('after'), true)}
      <Text style={{ color: C.text, fontSize: 17, fontWeight: '700' }}>Tattoo Stencil <Text style={{ color: C.accent }}>Maker</Text> & Tracer</Text>
    </View>
  );
});

export async function shareCard(view: CardRef | null) {
  if (!view || Platform.OS === 'web') return;
  const uri = await captureRef(view, { format: 'png', width: W * 3, height: H * 3 });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
