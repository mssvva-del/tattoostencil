import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Editor from './src/Editor';
import { pickImage, reopen, type Source } from './src/files';
import Home from './src/Home';
import Menu from './src/Menu';
import { t } from './src/i18n';
import Paywall from './src/Paywall';
import { initPurchases, mark } from './src/purchases';
import { get, load, set, subscribe, type Recent } from './src/store';
import { C } from './src/ui';

export default function App() {
  const state = useSyncExternalStore(subscribe, get, get);
  const [src, setSrc] = useState<Source | null>(null);
  const [init, setInit] = useState<Recent | undefined>();
  const [trace, setTrace] = useState(false); // the picked picture goes straight to tracing
  const [paywall, setPaywall] = useState(false);
  const [menu, setMenu] = useState(false);
  const [picking, setPicking] = useState(false); // picker is open or the photo is still loading (iCloud, big files)
  useEffect(() => {
    load().then(() => {
      initPurchases();
      // Soft plans screen once on first launch, with "Not now" (Sergey 18.12, IMPROVEMENTS_2026-12-18 B2). Store prices load meanwhile.
      if (Platform.OS !== 'web' && !get().pro && !get().intro) { set({ intro: true }); setTimeout(() => { mark('paywall_seen'); setPaywall(true); }, 1500); }
    });
  }, []);

  async function pick(camera: boolean, toTrace = false) {
    setPicking(true);
    try {
      const s = await pickImage(camera);
      if (s) { setInit(undefined); setTrace(toTrace); setSrc(s); } else if (camera && Platform.OS !== 'web') Alert.alert(t('noCamera'));
    } catch { Alert.alert(t('error')); } finally { setPicking(false); }
  }
  async function open(r: Recent) {
    try { setMenu(false); setTrace(false); setInit(r); setSrc({ id: r.id, uri: r.uri, w: r.w, h: r.h, b64: await reopen(r.art ?? r.uri), hd: !!r.art, photo: r.art ? await reopen(r.uri) : undefined }); } catch { Alert.alert(t('error')); }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="light" />
        <View style={{ flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {src ? <Editor key={src.id} src={src} init={init} trace={trace} onBack={() => setSrc(null)} onPaywall={() => { mark('paywall_seen'); setPaywall(true); }} />
            : menu ? <Menu recent={state.recent} onOpen={open} onPlans={() => setPaywall(true)} onClose={() => setMenu(false)} />
              : <Home recent={Platform.OS === 'web' ? [] : state.recent} onPick={pick} onTrace={() => pick(false, true)} onOpen={open} onMenu={() => setMenu(true)} />}
          {picking && Platform.OS !== 'web' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#0E0E10B0', justifyContent: 'center' }]}><ActivityIndicator size="large" color={C.accent} /></View>}
          {/* over the editor, not instead of it: closing must not re-run the HD redraw */}
          {paywall && <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]}><Paywall onClose={() => setPaywall(false)} /></View>}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
