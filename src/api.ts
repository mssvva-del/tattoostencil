// Talks to the stencil server (../server). Images are sent per request and never stored there.
export const API = process.env.EXPO_PUBLIC_API ?? 'https://tattoostencil-api.vercel.app/api/stencil';

export type Mode = 'outline' | 'shade' | 'bold';
/** Eraser (e=1) or brush (e=0) stroke; w and p are fractions of the image width/height. */
export interface Stroke { e: 0 | 1; w: number; p: number[] }
/** photo = original picture behind an HD line art: Shading takes the shadows from it. */
export interface Params { mode: Mode; detail: number; thick: number; photo?: string }

async function post(body: object): Promise<{ bytes: Uint8Array; widthCm?: number }> {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`api ${r.status}`);
  return { bytes: new Uint8Array(await r.arrayBuffer()), widthCm: Number(r.headers.get('X-Width-Cm')) || undefined };
}

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Stencil preview (no strokes: those are drawn on top locally). Returns a PNG data URI. */
export async function preview(image: string, p: Params): Promise<string> {
  const { bytes } = await post({ image, ...p });
  return `data:image/png;base64,${toBase64(bytes)}`;
}

/** HD line art (image model, once per picked image). ai 'cf' = this user agreed to Cloudflare, not Google (server/_redraw.py). b64 = PNG to use as the new source;
 *  limit = quota used up; nothing = no user / network / model error -> caller keeps the basic stencil. */
export async function redraw(image: string, user: string | null): Promise<{ b64?: string; limit?: 'free' | 'pro' }> {
  if (!user) return {};
  try {
    const anon = user.startsWith('web:'); // anonymous web: guidesdaily counts 3 free per device / 6 per IP a day
    const r = await fetch(anon ? 'https://tattoostencil-web.vercel.app/api/ts' : API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(anon ? { op: 'free', ai: 'cf', device: user.slice(4), image } : { op: 'redraw', ai: 'cf', image, user }) });
    if (r.status === 402) return { limit: (await r.text()) === 'pro' ? 'pro' : 'free' };
    if (!r.ok) return {};
    return { b64: toBase64(new Uint8Array(await r.arrayBuffer())) };
  } catch { return {}; }
}

/** HD line art without everything around the photo's main subject. Free. Returns PNG base64. */
export async function cutout(image: string, photo: string): Promise<string> {
  return toBase64((await post({ op: 'cutout', image, photo })).bytes);
}

/** Stencil with transparent paper for the tracing layer. Returns a PNG data URI. */
export async function traceLayer(image: string, p: Params, strokes: Stroke[]): Promise<string> {
  const { bytes } = await post({ image, ...p, strokes, out: 'clear' });
  return `data:image/png;base64,${toBase64(bytes)}`;
}

export function exportFile(image: string, p: Params, strokes: Stroke[], out: 'png' | 'pdf', widthCm: number, paper: 'a4' | 'letter', mirror: boolean) {
  return post({ image, ...p, strokes, out: out === 'png' ? 'print' : out, width_cm: widthCm, paper, mirror: mirror ? 1 : 0, tight: 1 });
}
