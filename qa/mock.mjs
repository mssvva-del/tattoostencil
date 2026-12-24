// QA server: HD redraw is played from a file (no Gemini, no RevenueCat), everything else goes to the real API.
// GET /limit = free HD used up, GET /ok = HD available, GET /down = server unavailable, GET /log = requests seen.
import http from 'node:http';
import { readFileSync } from 'node:fs';
const HD = readFileSync(new URL('./hd.png', import.meta.url));
const REAL = 'https://tattoostencil-api.vercel.app/api/stencil';
let state = 'ok'; const log = [];
http.createServer(async (q, r) => {
  if (q.method === 'GET') { if (q.url !== '/log') state = q.url.slice(1); return r.end(q.url === '/log' ? log.join('\n') : state); }
  const chunks = []; for await (const c of q) chunks.push(c);
  const body = Buffer.concat(chunks), j = JSON.parse(body);
  let code = 200, out, head = { 'Content-Type': 'image/png' };
  if (state === 'down') { code = 503; out = 'down'; }
  else if (j.op === 'redraw') { if (state === 'limit') { code = 402; out = 'free'; } else { await new Promise((f) => setTimeout(f, 1500)); out = HD; } }
  else {
    // The runner's network can drop a kept-alive connection (EPIPE): retry instead of taking the whole server down.
    const ask = () => fetch(REAL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const x = await ask().catch((e) => { console.log('retry', e.cause?.code); return ask(); }).catch((e) => new Response(String(e.cause?.code), { status: 502 }));
    code = x.status; out = Buffer.from(await x.arrayBuffer());
    for (const k of ['content-type', 'x-width-cm']) if (x.headers.get(k)) head[k] = x.headers.get(k);
  }
  const { image, photo, strokes, ...rest } = j;
  log.push(JSON.stringify({ state, code, bytes: out.length, photo: !!photo, strokes: strokes?.length, ...rest })); console.log(log.at(-1));
  r.writeHead(code, head); r.end(out);
}).listen(8787);
