// 🎙️ Gọi giọng Kokoro (chạy trên máy, trong Web Worker). Lỗi (máy quá yếu / trình duyệt cũ) → trả null để dùng giọng khác.
// onKokoroProgress: % tải bộ giọng lần đầu (~90 MB) để hiện thanh tiến độ.
type Line = { text: string; g: 'f' | 'm' };
let w: Worker | null = null, n = 0, broken = false, pct = -1;
const wait = new Map<number, (r: { wav?: ArrayBuffer; error?: string; ok?: boolean }) => void>();
const subs = new Set<(p: number) => void>();
export const kokoroPct = () => pct;
export function onKokoroProgress(cb: (p: number) => void) { subs.add(cb); return () => { subs.delete(cb); }; }
/** Tắt bằng localStorage 'ht.voice.local' = '0' (vd máy yếu) */
export const kokoroOn = () => !broken && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && localStorage.getItem('ht.voice.local') !== '0';

function worker(): Worker {
  if (w) return w;
  w = new Worker(new URL('./kokoroWorker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e) => {
    const d = e.data;
    if (typeof d.progress === 'number') { pct = d.progress; subs.forEach((f) => f(pct)); return; }
    const f = wait.get(d.id); if (f) { wait.delete(d.id); f(d); }
  };
  w.onerror = () => { broken = true; wait.forEach((f) => f({ error: 'worker' })); wait.clear(); };
  return w;
}
function ask(msg: object): Promise<{ wav?: ArrayBuffer; error?: string; ok?: boolean }> {
  const id = ++n; return new Promise((res) => { wait.set(id, res); worker().postMessage({ id, ...msg }); });
}
export let kokoroErr = '';
/** Đọc 1 đoạn hội thoại → WAV (null nếu lỗi) */
export async function kokoroSay(lines: Line[], accent: string): Promise<Blob | null> {
  if (!kokoroOn()) return null;
  const r = await ask({ lines, accent });
  if (r.wav) return new Blob([r.wav], { type: 'audio/wav' });
  kokoroErr = r.error || 'lỗi'; if (/memory|wasm|worker|backend|onnx/i.test(kokoroErr)) broken = true;
  return null;
}
/** Tải sẵn bộ giọng (gọi lúc rảnh) */
export const kokoroWarm = () => (kokoroOn() ? ask({ warm: true }).then((r) => !!r.ok) : Promise.resolve(false));
