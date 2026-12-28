import Slider from '@react-native-community/slider';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, PanResponder, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { cutout, exportFile, preview, redraw, traceLayer, type Mode, type Params, type Stroke } from './api';
import * as StoreReview from 'expo-store-review';
import { deliver, saveArt, type Source } from './files';
import { mark, userId } from './purchases';
import { ShareCard, shareCard, type CardRef } from './ShareCard';
import { t, usesLetter } from './i18n';
import { offerPlans } from './limits';
import { canExport, freeLeft, get, isPaid, remember, set } from './store';
import Trace from './Trace';
import { Btn, C, s, Seg, useBack } from './ui';

type Tool = 'view' | 'erase' | 'brush';

/** Apple 5.1.2(i): ask once before any picture goes to a third-party AI. No = basic stencil forever (until reinstall). */
function consent(): Promise<boolean> {
  const cf = get().cf;
  if (cf !== undefined) return Promise.resolve(cf);
  if (Platform.OS === 'web') { const ok = window.confirm(`${t('hdTitle')}\n\n${t('hdAsk')}`); set({ cf: ok }); return Promise.resolve(ok); } // RN-web Alert has no buttons
  return new Promise((done) => Alert.alert(t('hdTitle'), t('hdAsk'), [
    { text: t('hdBasic'), style: 'cancel', onPress: () => { set({ cf: false }); done(false); } },
    { text: t('hdAllow'), onPress: () => { set({ cf: true }); done(true); } },
  ], { cancelable: false }));
}

export default function Editor({ src, init, trace, onBack, onPaywall }: {
  src: Source; trace?: boolean; init?: { params: Params; strokes: Stroke[]; art?: string }; onBack: () => void; onPaywall: () => void;
}) {
  const [params, setParams] = useState<Params>(init?.params ?? { mode: 'outline', detail: 0.5, thick: 0 });
  const [strokes, setStrokes] = useState<Stroke[]>(init?.strokes ?? []);
  const [live, setLive] = useState<number[] | null>(null); // stroke being drawn
  const [tool, setTool] = useState<Tool>('view');
  const [brush, setBrush] = useState(0.02);
  const [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [unit, setUnit] = useState<'cm' | 'in'>(usesLetter ? 'in' : 'cm');
  const [width, setWidth] = useState(usesLetter ? '4' : '10');
  const [paper, setPaper] = useState<'a4' | 'letter'>(usesLetter ? 'letter' : 'a4');
  const [mirror, setMirror] = useState(true);
  const card = useRef<CardRef>(null);
  // Working source: HD line art once per picked image (server quota), else the original -> basic stencil.
  const [b64, setB64] = useState(src.hd ? src.b64 : '');
  const art = useRef<string | undefined>(init?.art);
  const [gen, setGen] = useState(0); // bump = draw a new HD version (costs 1 HD)
  const [limit, setLimit] = useState(false);
  const orig = src.photo ?? src.b64; // the user's picture; b64 is the HD line art once it is drawn
  const isHd = !!b64 && b64 !== orig;
  const sent = isHd && params.mode === 'shade' ? { ...params, photo: orig } : params;
  const [layer, setLayer] = useState<string | null>(null); // tracing mode is open with this image
  const autoTrace = useRef(!!trace); // came from "Trace with camera": open it once the first stencil is ready
  const [full, setFull] = useState(''); // HD line art before "Remove background" (tap again = back to it)
  const b64Prev = useRef(''); // shown again if a new HD version can't be drawn

  useEffect(() => {
    if (b64) return;
    let on = true;
    setBusy(true);
    userId().then(async (u) => (u && await consent()) ? redraw(orig, u) : {}).then(async (r: Awaited<ReturnType<typeof redraw>>) => {
      if (r.limit) { setNote(t(r.limit === 'pro' ? 'basicPro' : 'basicFree')); setLimit(true); }
      if (r.limit === 'free') onPaywall(); // free HD used up: show plans now, not only after the 3rd export
      if (r.b64) art.current = await saveArt(`${src.id}${gen ? `-${gen}` : ''}`, r.b64).catch(() => undefined);
      if (on) setB64(r.b64 ?? (gen ? b64Prev.current : src.b64));
    });
    return () => { on = false; };
  }, [gen]);
  const go = () => { setLimit(false); setNote(''); b64Prev.current = b64; setFull(''); setB64(''); setGen((g) => g + 1); };
  const paid = isPaid();
  useEffect(() => { if (paid && limit) go(); }, [paid]); // paid on the plans screen: draw the HD this picture was waiting for
  function newHd() {
    if (limit) return go(); // the basic stencil is on screen, nothing to lose
    Alert.alert(t('newHdAsk'), '', [{ text: t('close'), style: 'cancel' }, { text: t('yes'), onPress: go }]);
  }
  function back() {
    if (img) remember({ id: src.id, uri: src.uri, art: art.current, w: src.w, h: src.h, params, strokes });
    onBack();
  }

  async function toggleBg() {
    setBusy(true); setErr('');
    try {
      const next = full || await cutout(b64, orig);
      art.current = await saveArt(`${src.id}-bg${Date.now()}`, next).catch(() => art.current);
      setFull(full ? '' : b64); setB64(next); mark('cutout');
    } catch { setErr(t('error')); setBusy(false); }
  }

  async function openTrace() {
    setBusy(true); setErr('');
    try { setLayer(await traceLayer(b64, sent, strokes)); mark('traced'); } catch { setErr(t('error')); } finally { setBusy(false); }
  }
  useEffect(() => { if (img && b64 && autoTrace.current) { autoTrace.current = false; openTrace(); } }, [img, b64]);

  useBack(back);

  useEffect(() => {
    if (!b64) return;
    let on = true;
    setBusy(true); setErr('');
    preview(b64, sent).then((u) => {
      if (!get().stenciled) { set({ stenciled: true }); mark('first_stencil'); }
      if (on) setImg(u);
    }).catch(() => on && setErr(t('error'))).finally(() => on && setBusy(false));
    return () => { on = false; };
  }, [b64, params]);

  // The first stencil is on screen: offer the plans once, after 4 quiet seconds. Any edit, export or tracing restarts the wait.
  useEffect(() => {
    if (!img || busy || live || layer || Platform.OS === 'web' || !offerPlans(get())) return;
    const id = setTimeout(onPaywall, 4000);
    return () => clearTimeout(id);
  }, [img, busy, live, layer, strokes, tool, brush, width, unit, paper, mirror]);

  // Fit the image into the available area, keep its aspect.
  const box = useMemo(() => {
    const k = Math.min(area.w / src.w, area.h / src.h) || 0;
    return { w: src.w * k, h: src.h * k };
  }, [area, src]);

  const toolRef = useRef(tool); toolRef.current = tool;
  const boxRef = useRef(box); boxRef.current = box;
  const brushRef = useRef(brush); brushRef.current = brush;
  const cur = useRef<number[]>([]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => toolRef.current !== 'view',
    onMoveShouldSetPanResponder: () => toolRef.current !== 'view',
    onPanResponderGrant: (e) => { cur.current = pt(e.nativeEvent); setLive([...cur.current]); },
    onPanResponderMove: (e) => { cur.current.push(...pt(e.nativeEvent)); setLive([...cur.current]); },
    onPanResponderRelease: () => {
      const p = cur.current;
      if (p.length) setStrokes((x) => [...x, { e: toolRef.current === 'erase' ? 1 : 0, w: brushRef.current, p }]);
      cur.current = []; setLive(null);
    },
  }), []);
  function pt(n: { locationX: number; locationY: number }) {
    const b = boxRef.current;
    return [Math.min(1, Math.max(0, n.locationX / b.w)), Math.min(1, Math.max(0, n.locationY / b.h))];
  }

  async function doExport(out: 'pdf' | 'png') {
    if (!canExport()) return onPaywall();
    const req = (parseFloat(width.replace(',', '.')) || 10) * (unit === 'in' ? 2.54 : 1);
    setBusy(true); setErr(''); setNote('');
    try {
      const r = await exportFile(b64, sent, strokes, out, req, paper, mirror);
      if (out === 'pdf' && r.widthCm && r.widthCm < req - 0.05) setNote(t('fitted', { w: r.widthCm }));
      await deliver(r.bytes, out);
      const done = get().done + 1;
      set({ done, exports: isPaid() ? get().exports : get().exports + 1 });
      mark('exports', done);
      remember({ id: src.id, uri: src.uri, art: art.current, w: src.w, h: src.h, params, strokes });
      if (done === 2 && !get().rated) { // after the 2nd good result, never at launch; OS limits how often it shows
        set({ rated: true });
        StoreReview.isAvailableAsync().then((ok) => { if (ok) return StoreReview.requestReview(); }).catch(() => {});
      }
      if (!canExport() || (done === 1 && !isPaid())) onPaywall(); // first stencil in hand (Sergey 18.12: offer at the moment of success) or last free export used
    } catch { setErr(t('error')); } finally { setBusy(false); }
  }

  const line = (p: number[]) => p.reduce((a, v, i) => a + (i % 2 ? `${v * box.h} ` : `${v * box.w},`), '');
  const all = live ? [...strokes, { e: tool === 'erase' ? 1 : 0, w: brush, p: live } as Stroke] : strokes;
  const p = (patch: Partial<Params>) => setParams((x) => ({ ...x, ...patch }));

  return (
    <View style={{ flex: 1 }}>
      <Image source={require('../assets/pattern.png')} resizeMode="repeat" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: 0.07 }} />
      <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 }]}>
        <Pressable onPress={back} accessibilityRole="button" hitSlop={12}><Text style={{ color: C.text, fontSize: 16 }}>‹ {t('back')}</Text></Pressable>
        {!paid && <Text style={{ color: C.dim, fontSize: 13 }}>{t('freeLeft', { n: freeLeft() })}</Text>}
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginHorizontal: 12 }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <View style={{ width: box.w, height: box.h, backgroundColor: C.paper, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: C.line }} {...pan.panHandlers}>
          {img && <Image source={{ uri: img }} style={{ width: box.w, height: box.h }} resizeMode="stretch" />}
          <Svg width={box.w} height={box.h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
            {all.map((k, i) => (
              <Polyline key={i} points={line(k.p)} fill="none" stroke={k.e ? '#fff' : '#000'}
                strokeWidth={Math.max(1, k.w * box.w)} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </Svg>
          {busy && <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff8' }}>
            <ActivityIndicator color={C.accent} size="large" />
            <Text style={{ marginTop: 8, color: '#333' }}>{t('working')}</Text>
          </View>}
        </View>
      </View>
      {!!err && <Text style={{ color: C.accent, textAlign: 'center', margin: 8 }}>{err}</Text>}
      {!!note && <Text style={{ color: C.dim, textAlign: 'center', margin: 4 }}>{note}</Text>}
      {limit && !get().pro && <Pressable onPress={onPaywall} accessibilityRole="button" style={{ alignSelf: 'center', marginBottom: 4 }}>
        <Text style={{ color: C.accent, fontWeight: '700', textDecorationLine: 'underline' }}>{t('getHd')}</Text>
      </Pressable>}

      <ScrollView style={{ maxHeight: '37%', backgroundColor: 'rgba(14,14,16,0.92)', borderTopWidth: 1, borderTopColor: C.line }} contentContainerStyle={{ padding: 16, paddingTop: 8 }}>
        <Seg<Mode> value={params.mode} onChange={(mode) => p({ mode })}
          options={[{ id: 'outline', label: t('outline') }, { id: 'shade', label: t('shade') }, { id: 'bold', label: t('bold') }]} />
        {((!!art.current && Platform.OS !== 'web') || (limit && paid)) && <View style={[s.row, { marginTop: 10 }]}>
          <Btn label={t('newHd')} onPress={newHd} disabled={busy} />
        </View>}
        {isHd && <View style={[s.row, { marginTop: 10 }]}>
          <Btn label={t(full ? 'keepBg' : 'cutBg')} onPress={toggleBg} disabled={busy} />
        </View>}
        {(!isHd || params.mode === 'shade') && <>
          <Text style={s.label}>{t('detail')}</Text>
          <Slider minimumValue={0} maximumValue={1} step={0.05} value={params.detail} onSlidingComplete={(detail) => p({ detail })}
            minimumTrackTintColor={C.accent} maximumTrackTintColor={C.line} thumbTintColor={C.accent} />
        </>}
        <Text style={s.label}>{t('thickness')}</Text>
        <Slider minimumValue={0} maximumValue={10} step={1} value={params.thick} onSlidingComplete={(thick) => p({ thick })}
          minimumTrackTintColor={C.accent} maximumTrackTintColor={C.line} thumbTintColor={C.accent} />

        <View style={{ marginTop: 14 }}>
          <Seg<Tool> value={tool} onChange={setTool}
            options={[{ id: 'view', label: t('view') }, { id: 'erase', label: t('erase') }, { id: 'brush', label: t('brush') }]} />
        </View>
        {tool !== 'view' && <>
          <Text style={s.label}>{t('brushSize')}</Text>
          <Slider minimumValue={0.004} maximumValue={0.08} value={brush} onValueChange={setBrush}
            minimumTrackTintColor={C.accent} maximumTrackTintColor={C.line} thumbTintColor={C.accent} />
        </>}
        {strokes.length > 0 && <View style={[s.row, { marginTop: 8 }]}>
          <Btn label={t('undo')} onPress={() => setStrokes((x) => x.slice(0, -1))} />
        </View>}

        <Text style={s.label}>{t('width')}</Text>
        <View style={s.row}>
          <TextInput value={width} onChangeText={setWidth} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={t('width')}
            style={{ flex: 1, minWidth: 0, color: C.text, backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, padding: 10, fontSize: 16 }} />
          <View style={{ flex: 1 }}><Seg value={unit} onChange={setUnit} options={[{ id: 'cm', label: 'cm' }, { id: 'in', label: 'in' }]} /></View>
        </View>
        <View style={[s.row, { marginTop: 12 }]}>
          <View style={{ flex: 1 }}><Seg value={paper} onChange={setPaper} options={[{ id: 'a4', label: 'A4' }, { id: 'letter', label: 'Letter' }]} /></View>
          <View style={[s.row, { flex: 1, justifyContent: 'flex-end' }]}>
            <Text style={{ color: C.text }}>{t('mirror')}</Text>
            <Switch value={mirror} onValueChange={setMirror} trackColor={{ true: C.accent, false: C.line }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)}accessibilityLabel={t('mirror')} />
          </View>
        </View>
        <View style={[s.row, { marginTop: 16 }]}>
          <Btn label={t('trace')} onPress={openTrace} disabled={busy || !img} />
        </View>
        {Platform.OS !== 'web' && <View style={[s.row, { marginTop: 10 }]}>
          <Btn label={t('share')} onPress={() => shareCard(card.current).catch(() => {})} disabled={busy || !img} />
        </View>}
      </ScrollView>
      {/* outside the scroll: export was below the screen edge and easy to miss. overflow: the button's glow must not show under the plans screen */}
      <View style={[s.row, { overflow: 'hidden', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: 'rgba(14,14,16,0.92)', borderTopWidth: 1, borderTopColor: C.line }]}>
        <Btn primary label={t('pdf')} onPress={() => doExport('pdf')} disabled={busy || !img} />
        <Btn label={t('png')} onPress={() => doExport('png')} disabled={busy || !img} />
      </View>
      {layer && <Trace uri={layer} aspect={src.w / src.h} onClose={() => setLayer(null)} />}
      {img && <ShareCard ref={card} src={src.uri} stencil={img} aspect={src.w / src.h} />}
    </View>
  );
}
