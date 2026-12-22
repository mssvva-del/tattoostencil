// Picking, saving and sharing files. Web: no recent list, exports download directly.
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/** hd = b64 is already the HD line art (reopened from Recent), no new redraw; photo = the original picture behind it. */
export interface Source { id: string; uri: string; b64: string; w: number; h: number; hd?: boolean; photo?: string }
const MAX_SIDE = 1600; // server works at 1400 px; keeps upload well under the 4 MB API limit

/** Gallery or camera (Android: with the crop screen), downsized to a JPEG the API accepts. null = cancelled/denied. */
export async function pickImage(camera: boolean): Promise<Source | null> {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) return null;
  // iOS crops to a square only: a tall sketch lost its top and bottom (found 22.12). Whole picture there, free crop on Android.
  const opts: Picker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: Platform.OS !== 'ios', quality: 1 };
  const r = camera ? await Picker.launchCameraAsync(opts) : await Picker.launchImageLibraryAsync(opts);
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > MAX_SIDE) ctx.resize(a.width >= a.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const img = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  const id = String(Date.now());
  let uri = img.uri;
  if (Platform.OS !== 'web') { // keep a private copy for the Recent list
    const keep = new File(Paths.document, `src-${id}.jpg`);
    await new File(img.uri).copy(keep);
    uri = keep.uri;
  }
  return { id, uri, b64: img.base64!, w: img.width, h: img.height };
}

export async function reopen(uri: string) {
  return new File(uri).base64();
}

/** Keep the HD line art next to the source so reopening from Recent costs no new redraw. Web: not kept. */
export async function saveArt(id: string, b64: string): Promise<string | undefined> {
  if (Platform.OS === 'web') return undefined;
  const f = new File(Paths.document, `art-${id}.png`);
  await f.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  return f.uri;
}

/** Hand the exported PDF/PNG to the share sheet (print, AirDrop, printer apps) or download it on web. */
export async function deliver(bytes: Uint8Array, ext: 'pdf' | 'png') {
  const name = `stencil-${Date.now()}.${ext}`;
  const mime = ext === 'pdf' ? 'application/pdf' : 'image/png';
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
    a.download = name;
    a.click();
    return;
  }
  const f = new File(Paths.cache, name);
  await f.write(bytes);
  await Sharing.shareAsync(f.uri, { mimeType: mime, UTI: ext === 'pdf' ? 'com.adobe.pdf' : 'public.png' });
}
