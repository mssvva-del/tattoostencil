// Tracing mode: live camera with the stencil on top as a see-through layer. Phone stands over the paper, the user draws the lines.
import Slider from '@react-native-community/slider';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, Image, Linking, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from './i18n';
import { gesture, START, type Pose, type Touch } from './pose';
import { Btn, C, s, useBack } from './ui';

const fingers = (e: GestureResponderEvent): Touch[] =>
  (e.nativeEvent.touches?.length ? e.nativeEvent.touches : [e.nativeEvent]).slice(0, 2).map((x) => ({ x: x.pageX, y: x.pageY }));

/** uri = stencil with transparent paper (black lines only); aspect = w / h. */
export default function Trace({ uri, aspect, onClose }: { uri: string; aspect: number; onClose: () => void }) {
  useBack(() => (locked ? setLocked(false) : onClose()));
  const [perm, ask] = useCameraPermissions();
  const [pose, setPose] = useState<Pose>(START);
  const [opacity, setOpacity] = useState(0.6);
  const [locked, setLocked] = useState(false);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    activateKeepAwakeAsync('trace').catch(() => {}); // browser may refuse: tracing still works
    return () => { deactivateKeepAwake('trace').catch(() => {}); };
  }, []);
  useEffect(() => { if (perm && !perm.granted && perm.canAskAgain) ask(); }, [perm?.granted]);

  const poseRef = useRef(pose); poseRef.current = pose;
  const from = useRef<{ pose: Pose; touches: Touch[] } | null>(null);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { from.current = { pose: poseRef.current, touches: fingers(e) }; },
    onPanResponderMove: (e) => {
      const now = fingers(e);
      if (from.current?.touches.length !== now.length) from.current = { pose: poseRef.current, touches: now }; // finger added or lifted: no jump
      setPose(gesture(from.current!.pose, from.current!.touches, now));
    },
    onPanResponderRelease: () => { from.current = null; },
    onPanResponderTerminate: () => { from.current = null; },
  }), []);

  const w = Math.min(area.w * 0.8, area.h * 0.7 * aspect);
  const denied = (perm && !perm.granted) || failed; // also shown behind the system question
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {perm?.granted && !failed && <CameraView style={StyleSheet.absoluteFill} facing="back" onMountError={() => setFailed(true)} />}
      {w > 0 && !denied && <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <Image source={{ uri }} accessibilityLabel={t('after')} style={{ width: w, height: w / aspect, opacity, tintColor: C.trace,
          transform: [{ translateX: pose.x }, { translateY: pose.y }, { rotate: `${pose.r}rad` }, { scale: pose.k }] }} />
      </View>}
      {!locked && !denied && <View style={[StyleSheet.absoluteFill, { touchAction: 'none' } as object]} {...pan.panHandlers} />}

      {denied && <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        <Text style={{ color: C.text, fontSize: 16, textAlign: 'center' }}>{t('traceCam')}</Text>
        {perm?.canAskAgain && !failed ? <View style={s.row}><Btn primary label={t('hdAllow')} onPress={() => ask()} /></View>
          : Platform.OS !== 'web' && <View style={s.row}><Btn primary label={t('openSettings')} onPress={() => Linking.openSettings()} /></View>}
      </View>}

      <View style={{ position: 'absolute', top: 12, left: 12, right: 12, gap: 8 }} pointerEvents="box-none">
        <View style={[s.row, { justifyContent: 'space-between' }]} pointerEvents="box-none">
          {locked ? <View /> : <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12} style={st.pill}><Text style={st.pillText}>‹ {t('back')}</Text></Pressable>}
          {!denied && <Pressable onPress={() => setLocked(!locked)} accessibilityRole="switch" accessibilityState={{ checked: locked }} hitSlop={12} style={[st.pill, locked && { backgroundColor: C.accent }]}>
            <Text style={st.pillText}>{t(locked ? 'unlock' : 'lock')}</Text>
          </Pressable>}
        </View>
        {!locked && !denied && <Text style={st.hint}>{t('traceHint')}</Text>}
      </View>

      {!locked && !denied && <View style={st.panel}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={{ color: C.text, fontSize: 14 }}>{t('opacity')}</Text>
          <Pressable onPress={() => setPose(START)} accessibilityRole="button" hitSlop={12}><Text style={{ color: C.text, fontSize: 14, textDecorationLine: 'underline' }}>{t('reset')}</Text></Pressable>
        </View>
        <Slider minimumValue={0.1} maximumValue={1} value={opacity} onValueChange={setOpacity} accessibilityLabel={t('opacity')}
          minimumTrackTintColor={C.accent} maximumTrackTintColor={C.dim} thumbTintColor={C.accent} />
      </View>}
    </View>
  );
}

const st = StyleSheet.create({
  pill: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(14,14,16,0.75)' },
  pillText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  hint: { alignSelf: 'center', color: '#fff', fontSize: 13, textAlign: 'center', overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(14,14,16,0.75)' },
  panel: { position: 'absolute', left: 12, right: 12, bottom: 16, padding: 14, borderRadius: 16, backgroundColor: 'rgba(14,14,16,0.8)' },
});
