// 🎙️ Giọng đọc IELTS chạy NGAY TRÊN MÁY (Kokoro-82M, mã nguồn mở Apache-2.0): miễn phí mãi, không cần khoá, không tốn lượt.
// Chạy trong Web Worker để không làm đứng giao diện. Bộ giọng (~90 MB) tải 1 lần, trình duyệt tự lưu lại.
// Nhận { id, lines: [{ text, g }], accent } → trả WAV: mỗi lượt thoại 1 giọng (nữ / nam) như băng IELTS, nghỉ ngắn giữa các lượt.
import { KokoroTTS } from 'kokoro-js';

type Line = { text: string; g: 'f' | 'm' };
type Msg = { id: number; lines: Line[]; accent: string } | { id: number; warm: true };

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
// Giọng Anh-Anh tốt nhất của Kokoro: Emma (nữ), George (nam). Đề giọng Mỹ: Heart / Michael.
const VOICE = { British: { f: 'bf_emma', m: 'bm_george' }, American: { f: 'af_heart', m: 'am_michael' } } as const;
const SR = 24000, GAP_TURN = 0.45, GAP_SENT = 0.12; // giây nghỉ giữa 2 lượt thoại / giữa 2 câu

let tts: Promise<KokoroTTS> | null = null;
const load = () => (tts ??= KokoroTTS.from_pretrained(MODEL, {
  dtype: 'q8', device: 'wasm',
  progress_callback: (p: { status?: string; loaded?: number; total?: number; file?: string }) => {
    if (p.status === 'progress' && p.total && /onnx/.test(p.file || '')) postMessage({ progress: Math.round(((p.loaded || 0) / p.total) * 100) });
  },
}).then((t) => { postMessage({ progress: 100 }); return t; }));

/** Câu dài → chia theo câu (≤ ~280 ký tự) để mô hình đọc đủ, không cắt chữ */
function sentences(t: string): string[] {
  const out: string[] = []; let cur = '';
  for (const s of t.split(/(?<=[.!?])\s+/)) {
    if (cur && (cur + ' ' + s).length > 280) { out.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s;
  }
  if (cur) out.push(cur);
  // câu đơn vẫn quá dài → cắt ở dấu phẩy
  return out.flatMap((s) => (s.length <= 320 ? [s] : s.split(/(?<=[,;:])\s+/)));
}

function wav(pcm: Float32Array): ArrayBuffer {
  const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return b;
}

let queue = Promise.resolve();
onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  queue = queue.then(async () => {
    try {
      const t = await load();
      if ('warm' in m) { postMessage({ id: m.id, ok: true }); return; }
      const V = /americ|\bus\b|usa|canad/i.test(m.accent) ? VOICE.American : VOICE.British;
      const out: Float32Array[] = [];
      for (let i = 0; i < m.lines.length; i++) {
        if (i) out.push(new Float32Array(Math.round(SR * GAP_TURN)));
        const ss = sentences(m.lines[i].text);
        for (let j = 0; j < ss.length; j++) {
          if (j) out.push(new Float32Array(Math.round(SR * GAP_SENT)));
          const a = await t.generate(ss[j], { voice: V[m.lines[i].g] as never, speed: 1 });
          out.push(a.audio as Float32Array);
        }
      }
      const n = out.reduce((s, x) => s + x.length, 0), pcm = new Float32Array(n);
      let o = 0; for (const x of out) { pcm.set(x, o); o += x.length; }
      const buf = wav(pcm);
      (postMessage as (m: unknown, t: Transferable[]) => void)({ id: m.id, wav: buf }, [buf]);
    } catch (err) { postMessage({ id: m.id, error: String((err as Error)?.message || err) }); }
  });
};
