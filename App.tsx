import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Platform, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Editor from './src/Editor';
import { pickImage, reopen, type Source } from './src/files';
import Home from './src/Home';
import { t } from './src/i18n';
import Paywall from './src/Paywall';
import { initPurchases, mark } from './src/purchases';
import { get, load, subscribe, type Recent } from './src/store';
import { C } from './src/ui';

export default function App() {
  const state = useSyncExternalStore(subscribe, get, get);
  const [src, setSrc] = useState<Source | null>(null);
  const [init, setInit] = useState<Recent | undefined>();
  const [paywall, setPaywall] = useState(false);
  useEffect(() => { load().then(initPurchases); }, []);

  async function pick(camera: boolean) {
    try {
      const s = await pickImage(camera);
      if (s) { setInit(undefined); setSrc(s); } else if (camera && Platform.OS !== 'web') Alert.alert(t('noCamera'));
    } catch { Alert.alert(t('error')); }
  }
  async function open(r: Recent) {
    try { setInit(r); setSrc({ id: r.id, uri: r.uri, w: r.w, h: r.h, b64: await reopen(r.art ?? r.uri), hd: !!r.art }); } catch { Alert.alert(t('error')); }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="light" />
        <View style={{ flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {paywall ? <Paywall onClose={() => setPaywall(false)} />
            : src ? <Editor key={src.id} src={src} init={init} onBack={() => setSrc(null)} onPaywall={() => { mark('paywall_seen'); setPaywall(true); }} />
              : <Home recent={Platform.OS === 'web' ? [] : state.recent} onPick={pick} onOpen={open} />}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
