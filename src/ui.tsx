import { useEffect, useRef } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export const C = { bg: '#0E0E10', card: '#1A1A1F', line: '#2A2A31', text: '#F2F2F4', dim: '#9A9AA5', accent: '#8B6CFF', paper: '#FFFFFF', trace: '#5B21FF' };

/** Android system Back closes this screen instead of the whole app. The screen opened last gets it first. */
export function useBack(close: () => void) {
  const f = useRef(close); f.current = close;
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { f.current(); return true; });
    return () => sub.remove();
  }, []);
}

export function Btn({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, primary && s.primary, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={[s.btnText, primary && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Segmented control: one of several options. */
export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup">
      {options.map((o) => (
        <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ selected: o.id === value }}
          onPress={() => onChange(o.id)} style={[s.segItem, o.id === value && s.segOn]}>
          <Text style={[s.segText, o.id === value && { color: '#fff' }]} numberOfLines={1}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { flex: 1, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.card, alignItems: 'center', borderWidth: 1, borderColor: C.line },
  primary: { backgroundColor: C.accent, borderColor: C.accent, shadowColor: C.accent, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  btnText: { color: C.text, fontSize: 16, fontWeight: '600' },
  seg: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: C.line },
  segItem: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 8 },
  segOn: { backgroundColor: C.accent },
  segText: { color: C.dim, fontSize: 14, fontWeight: '600' },
  label: { color: C.dim, fontSize: 13, marginTop: 12, marginBottom: 4 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
