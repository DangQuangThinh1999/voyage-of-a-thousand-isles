// Giọng đọc chuẩn IELTS bằng AI (api/voice → Gemini TTS): đọc cả bài nghe 1 lần với 2 giọng nam/nữ, đúng giọng vùng,
// trọng âm, nối âm. File âm thanh lưu trong Cache API của trình duyệt → nghe lại không tốn lượt AI.
// Lỗi / hết lượt / không có mạng → trả false để nơi gọi dùng giọng máy như cũ.
import { aiFetch } from './ai';
import { kokoroSay } from './kokoro';
import { isLongMode, onStopSpeaking, track } from './speech';
import { ieltsSay } from './ieltsSay';

// v2: bỏ hết file cũ (đọc sai số/mã, giọng Gemini/Kokoro cũ) → tạo lại bằng giọng đã kiểm tra
const CACHE = 'ht-voice-v2';
if (typeof caches !== 'undefined') caches.delete('ht-voice-v1').catch(() => {});
let cur: HTMLAudioElement | null = null, seq = 0, long = false, held = false;
/** Bài dài (nhiều câu): Pause giữ vị trí, Play nghe tiếp. Câu ngắn: dừng hẳn, bấm lại nghe từ đầu. */
export const canResume = () => !!cur && (long || isLongMode());
export const isHeld = () => held;
/** Pause: đang phát thì dừng giữ chỗ; đang chuyển đoạn (chưa có âm thanh) thì đoạn sau mở ra ở trạng thái dừng */
export function pauseAI() { held = true; if (cur && !cur.paused) cur.pause(); }
export function resumeAI() { if (!held) return; held = false; if (cur) cur.play().catch(() => {}); }
onStopSpeaking(() => { seq++; held = false; if (cur) { const a = cur; cur = null; a.pause(); a.dispatchEvent(new Event('ended')); } });

/** Đang chờ tải giọng AI (chưa có trong máy) → nút nghe hiện "⏳ Đang tải giọng…" và khoá */
let loading = false; const loadSubs = new Set<(on: boolean) => void>();
export const isVoiceLoading = () => loading;
export function onVoiceLoading(cb: (on: boolean) => void) { loadSubs.add(cb); return () => { loadSubs.delete(cb); }; }
const setLoading = (on: boolean) => { if (loading === on) return; loading = on; loadSubs.forEach((f) => f(on)); };
onStopSpeaking(() => setLoading(false));

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); };

/** Chia bài dài thành đoạn (≤ 22 lượt thoại, ≤ 2400 ký tự ~ 3 phút) để giọng AI đọc ĐỦ từng chữ, không bị cắt cuối bài */
type Line = { text: string; g: 'f' | 'm' };
function split(lines: Line[]): Line[][] {
  const out: Line[][] = []; let cur: Line[] = [], n = 0;
  for (const l of lines) {
    if (cur.length && (cur.length >= 22 || n + l.text.length > 2400)) { out.push(cur); cur = []; n = 0; }
    cur.push(l); n += l.text.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Có file đã lưu sẵn cho bài này chưa (để biết bấm nghe có phải chờ tạo giọng không) */
export async function hasAIVoice(lines: Line[], accent = ''): Promise<boolean> {
  try { const c = await caches.open(CACHE); for (const p of split(lines)) if (!(await c.match(`/voice-cache/${hash(JSON.stringify([p, accent]))}`))) return false; return true; } catch { return false; }
}

let lastErr = '';
/** Lý do lần gần nhất giọng AI lỗi (để hiện cho người dùng / báo lỗi) */
export const voiceErr = () => lastErr;
// Đã tải 1 lần là giữ luôn: bộ nhớ RAM (phát lại tức thì) → Cache API (còn sau khi tải lại trang) → mới gọi AI.
// Đang tải dở mà bấm lại → dùng chung lượt tải đó. AI lỗi → nhớ lỗi, không gọi lại ngay (dùng giọng máy luôn, khỏi chờ).
const mem = new Map<string, Blob>(), inflight = new Map<string, Promise<Blob | null>>(), failed = new Map<string, number>();
let coolUntil = 0; // AI quá tải / hết lượt → tạm nghỉ gọi AI một lúc
const keep = (k: string, b: Blob) => { mem.delete(k); mem.set(k, b); if (mem.size > 80) mem.delete(mem.keys().next().value!); };
/** Lấy file giọng của 1 đoạn (có sẵn thì lấy luôn, chưa có thì gọi AI 1 lần rồi lưu) */
function fetchVoice(lines: Line[], accent: string, my: number, warn: boolean): Promise<Blob | null> {
  const key = `/voice-cache/${hash(JSON.stringify([lines, accent]))}`;
  const m = mem.get(key); if (m) return Promise.resolve(m);
  const run = inflight.get(key); if (run) return run;
  const p = fetchVoice0(key, lines, accent, my, warn).then((b) => { inflight.delete(key); if (b) keep(key, b); return b; });
  inflight.set(key, p); return p;
}
async function fetchVoice0(key: string, lines: Line[], accent: string, my: number, warn: boolean): Promise<Blob | null> {
  try {
    const c = typeof caches !== 'undefined' ? await caches.open(CACHE) : null;
    const hit = c && (await c.match(key));
    if (hit) return await hit.blob();
    // Giọng chuẩn nhanh nhất trước: server (Cartesia → Deepgram → ElevenLabs → Gemini, cái nào hết lượt tự chuyển cái sau)
    // → tất cả lỗi thì Kokoro (chạy trên máy, Anh-Anh, đúng từng chữ) → cuối cùng mới là giọng máy
    const sv = await server(key, lines, accent, my, warn);
    if (sv) return sv;
    const kb = await kokoroSay(lines.map((l) => ({ ...l, text: ieltsSay(l.text) })), accent).catch(() => null);
    if (kb && c) await c.put(key, new Response(kb, { headers: { 'Content-Type': 'audio/wav' } })).catch(() => {});
    return kb;
  } catch { failed.set(key, Date.now()); return null; }
}
async function server(key: string, lines: Line[], accent: string, my: number, warn: boolean): Promise<Blob | null> {
  const c = typeof caches !== 'undefined' ? await caches.open(CACHE).catch(() => null) : null;
  try {
    const now = Date.now();
    if (now < coolUntil || now - (failed.get(key) || 0) < 10 * 60e3) return null; // vừa lỗi → khỏi gọi lại, dùng giọng máy ngay
    const t = warn ? setTimeout(() => { if (my === seq) dispatchEvent(new CustomEvent('ai-voice-wait')); }, 1200) : 0;
    const r = await aiFetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines: lines.map((l) => ({ ...l, text: ieltsSay(l.text) })), accent }) }).finally(() => clearTimeout(t));
    if (!r.ok || !(r.headers.get('content-type') || '').includes('audio')) {
      const d = await r.json().catch(() => ({})); lastErr = `${r.status} ${d.error || ''}${d.detail ? ' · ' + d.detail : ''}`.trim();
      failed.set(key, Date.now()); if ([401, 403, 429].includes(r.status) || r.status >= 500) coolUntil = Date.now() + 2 * 60e3;
      return null;
    }
    const blob = await r.blob();
    if (c) await c.put(key, new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/wav' } })).catch(() => {});
    return blob;
  } catch { failed.set(key, Date.now()); return null; }
}

/** Phát 1 file; trả true khi phát hết (hoặc bị bấm dừng), false nếu lỗi */
function playBlob(blob: Blob, rate: number, onReady?: () => void): Promise<boolean> {
  const url = URL.createObjectURL(blob), a = new Audio(url); cur = a; a.playbackRate = rate;
  return new Promise((res) => {
    const end = (ok: boolean) => { URL.revokeObjectURL(url); if (cur === a) cur = null; res(ok); };
    a.onended = () => end(true); a.onerror = () => end(false); a.onpause = () => { if (!a.ended && !held) end(true); };
    if (held) return; // đang Pause từ trước → chờ bấm Play (resumeAI)
    a.play().then(() => onReady?.()).catch(() => end(false));
  });
}

/** Tải TRƯỚC toàn bộ âm thanh của bài (lần lượt từng đoạn, lưu Cache) → báo tiến độ; true = đủ giọng AI */
export async function preloadVoice(lines: Line[], accent = '', onProg?: (done: number, total: number) => void): Promise<boolean> {
  const parts = split(lines); let ok = true;
  onProg?.(0, parts.length);
  for (let i = 0; i < parts.length; i++) { if (!(await fetchVoice(parts[i], accent, -1, false))) { ok = false; break; } onProg?.(i + 1, parts.length); }
  return ok;
}

export function speakScriptAI(lines: Line[], accent = '', onReady?: () => void, rate = 1): Promise<boolean> { return track(speakScriptAI0(lines, accent, onReady, rate)); }
/** Đọc cả bài: đoạn 1 tải xong là phát, đồng thời tải trước đoạn sau → nghe liền mạch, đủ 100% lời thoại */
async function speakScriptAI0(lines: Line[], accent = '', onReady?: () => void, rate = 1): Promise<boolean> {
  if (!isLongMode()) held = false;
  const my = ++seq, parts = split(lines), got: Promise<Blob | null>[] = [], have: boolean[] = [];
  long = lines.length > 1 || lines.reduce((n, l) => n + l.text.length, 0) > 160;
  const get = (i: number) => (got[i] ??= fetchVoice(parts[i], accent, my, i === 0).then((b) => { have[i] = true; return b; }));
  for (let i = 0; i < parts.length; i++) {
    const p = get(i);
    // file có sẵn trong máy thì xong ngay; quá 150ms chưa có mới báo "đang tải" (tránh nháy nút)
    const t = have[i] ? 0 : setTimeout(() => { if (my === seq && !have[i]) setLoading(true); }, 150);
    const blob = await p; clearTimeout(t);
    if (my === seq) setLoading(false);
    if (i + 1 < parts.length) get(i + 1); // tải trước đoạn kế tiếp
    if (my !== seq) return true; // đã bấm dừng
    if (!blob) {
      if (i === 0) return false; // đoạn đầu lỗi → nơi gọi đọc cả bài bằng giọng máy
      // đoạn giữa lỗi → đọc tiếp phần còn lại bằng giọng máy, KHÔNG bỏ sót câu nào
      const { speakDevice } = await import('./speech');
      for (const p of parts.slice(i)) for (const l of p) { if (my !== seq) return true; await speakDevice(l.text, l.g); }
      return true;
    }
    const ok = await playBlob(blob, rate, i === 0 ? onReady : undefined);
    if (my !== seq) return true;
    if (!ok && i === 0) return false;
  }
  return true;
}
