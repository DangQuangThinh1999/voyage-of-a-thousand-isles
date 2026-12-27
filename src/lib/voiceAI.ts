// Giọng đọc chuẩn IELTS bằng AI (api/voice → Gemini TTS): đọc cả bài nghe 1 lần với 2 giọng nam/nữ, đúng giọng vùng,
// trọng âm, nối âm. File âm thanh lưu trong Cache API của trình duyệt → nghe lại không tốn lượt AI.
// Lỗi / hết lượt / không có mạng → trả false để nơi gọi dùng giọng máy như cũ.
import { aiFetch } from './ai';
import { kokoroSay } from './kokoro';
import { isLongMode, onStopSpeaking, track } from './speech';
import { ieltsSay } from './ieltsSay';

// v2: bỏ hết file cũ (đọc sai số/mã, giọng Gemini/Kokoro cũ) → tạo lại bằng giọng đã kiểm tra
// v3: file mới có kèm thời điểm từng chữ (cắt cụm / câu đúng khung) và đã được máy nghe kiểm tra đúng chữ
const CACHE = 'ht-voice-v12'; // v12: bỏ file từ đơn Deepgram chưa kiểm tra (có file im lặng).  // v11: chỉ lưu file máy nghe xác nhận đọc ĐÚNG từng chữ (bỏ file cũ đọc lệch, vd "speak")
if (typeof caches !== 'undefined') for (const old of ['ht-voice-v1', 'ht-voice-v2', 'ht-voice-v3', 'ht-voice-v4', 'ht-voice-v5', 'ht-voice-v6', 'ht-voice-v7', 'ht-voice-v8', 'ht-voice-v9', 'ht-voice-v10', 'ht-voice-v11']) caches.delete(old).catch(() => {});
let cur: HTMLAudioElement | null = null, seq = 0, long = false, held = false;
/** Bài dài (nhiều câu): Pause giữ vị trí, Play nghe tiếp. Câu ngắn: dừng hẳn, bấm lại nghe từ đầu. */
export const canResume = () => !!cur && (long || isLongMode());
export const isHeld = () => held;
/** Pause: đang phát thì dừng giữ chỗ; đang chuyển đoạn (chưa có âm thanh) thì đoạn sau mở ra ở trạng thái dừng */
export function pauseAI() { held = true; if (cur && !cur.paused) cur.pause(); pEmit({ paused: true }); }
export function resumeAI() { if (!held) return; held = false; if (cur) cur.play().catch(() => {}); pEmit({ paused: false }); }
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


let lastErr = '';
/** Lý do lần gần nhất giọng AI lỗi (để hiện cho người dùng / báo lỗi) */
export const voiceErr = () => lastErr;
// Đã tải 1 lần là giữ luôn: bộ nhớ RAM (phát lại tức thì) → Cache API (còn sau khi tải lại trang) → mới gọi AI.
// Đang tải dở mà bấm lại → dùng chung lượt tải đó. AI lỗi → nhớ lỗi, không gọi lại ngay (dùng giọng máy luôn, khỏi chờ).
const mem = new Map<string, Blob>(), inflight = new Map<string, Promise<Blob | null>>(), failed = new Map<string, number>();
let coolUntil = 0; // AI quá tải / hết lượt → tạm nghỉ gọi AI một lúc
/** Thời điểm từng chữ trong file (giây) — máy chủ đo bằng máy nghe → cắt đúng đoạn của 1 cụm trong câu */
const times = new Map<string, number[][]>();
const setTimes = (k: string, h: string | null) => { if (h) times.set(k, h.split(';').map((x) => x.split(',').map((n) => +n / 100))); };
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
    if (hit) { setTimes(key, hit.headers.get('X-Voice-Words')); return await hit.blob(); }
    // Giọng chuẩn nhanh nhất trước: server (Gemini → ElevenLabs → Deepgram → Cartesia, cái nào hết lượt tự chuyển cái sau)
    // → tất cả lỗi thì Kokoro (chạy trên máy, Anh-Anh, đúng từng chữ) → cuối cùng mới là giọng máy
    const sv = await server(key, lines, accent, my, warn);
    if (sv) return sv;
    const kb = await kokoroSay(lines.map((l) => ({ ...l, text: ieltsSay(l.text) })), accent).catch(() => null);
    return kb; // Kokoro chỉ dùng tạm trong phiên (không lưu lâu) → lần sau vẫn thử giọng chuẩn đã kiểm tra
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
    const blob = await r.blob(), tw = r.headers.get('X-Voice-Words'); setTimes(key, tw);
    // chỉ lưu lâu dài file đã được máy nghe xác nhận đúng chữ; file chưa chắc chỉ dùng trong phiên này
    if (c && r.headers.get('X-Voice-Ok') === '1') await c.put(key, new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/wav', ...(tw ? { 'X-Voice-Words': tw } : {}) } })).catch(() => {});
    return blob;
  } catch { failed.set(key, Date.now()); return null; }
}

// ---- Thanh tua (PlayerBar): bài đang phát dài → kéo / lùi 5s / tới 5s để nghe lại đúng chỗ chưa nghe được ----
export interface PlayerState { on: boolean; t: number; dur: number; paused: boolean; marks: number[]; rate: number }
let pst: PlayerState = { on: false, t: 0, dur: 0, paused: false, marks: [], rate: 1 };
let marks: number[] = []; // giây bắt đầu từng CÂU trong file đang phát (để ⏮ / ⏭ nhảy câu)
const pSubs = new Set<(s: PlayerState) => void>();
const pEmit = (x: Partial<PlayerState>) => { pst = { ...pst, ...x }; pSubs.forEach((f) => f(pst)); };
export function onPlayer(cb: (s: PlayerState) => void) { pSubs.add(cb); cb(pst); return () => { pSubs.delete(cb); }; }
/** Tua tới giây t của file đang phát (giữ nguyên đang phát / đang dừng) */
export function seekAI(t: number) { if (!cur || !isFinite(cur.duration)) return; cur.currentTime = Math.max(0, Math.min(cur.duration - 0.05, t)); pEmit({ t: cur.currentTime }); }
export const skipAI = (d: number) => { if (cur) seekAI(cur.currentTime + d); };
/** ⏮ về đầu câu đang nghe (đã nghe > 1.2s thì về đầu câu này, không thì câu trước) · ⏭ sang câu sau */
export function prevLineAI() { if (!cur) return; const t = cur.currentTime; const m = [...marks].reverse().find((x) => x < t - 1.2); seekAI(m ?? 0); }
export function nextLineAI() { if (!cur) return; const m = marks.find((x) => x > cur!.currentTime + 0.2); if (m !== undefined) seekAI(m); }
export function setRateAI(r: number) { if (cur) cur.playbackRate = r; pEmit({ rate: r }); }
export function togglePlayAI() { if (!cur) return; if (held || cur.paused) { held = true; resumeAI(); } else pauseAI(); pEmit({ paused: held }); }
onStopSpeaking(() => pEmit({ on: false, paused: false }));

/** Phát 1 file; trả true khi phát hết (hoặc bị bấm dừng), false nếu lỗi */
function playBlob(blob: Blob, rate: number, onReady?: () => void, at = 0, onTime?: (t: number) => void): Promise<boolean> {
  const url = URL.createObjectURL(blob), a = new Audio(url); cur = a; a.playbackRate = rate;
  if (at > 0) a.currentTime = at;
  const bar = () => { if (cur === a && isFinite(a.duration)) pEmit({ on: a.duration > 8, t: a.currentTime, dur: a.duration, paused: held || a.paused, marks, rate: a.playbackRate }); };
  a.onloadedmetadata = bar; a.onplay = bar;
  a.ontimeupdate = () => { onTime?.(a.currentTime); bar(); };
  return new Promise((res) => {
    const end = (ok: boolean) => { URL.revokeObjectURL(url); if (cur === a) { cur = null; pEmit({ on: false }); } res(ok); };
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

/** onLine(i) = đang đọc câu thứ i (để câu sáng lên đúng lúc); from = bắt đầu từ câu thứ mấy */
export interface ScriptOpts { onLine?: (i: number) => void; from?: number }
const spokenCount = (t: string) => ieltsSay(t).split(/\s+/).filter(Boolean).length;
export function speakScriptAI(lines: Line[], accent = '', onReady?: () => void, rate = 1, o: ScriptOpts = {}): Promise<boolean> { return track(speakScriptAI0(lines, accent, onReady, rate, o)); }
/** Phát đúng 1 câu (thứ i) của bài bằng chính file của cả bài (cùng giọng, ngữ điệu như lúc nghe cả bài) */
export function speakLineAI(lines: Line[], accent: string, i: number, rate = 1): Promise<boolean> {
  const parts = split(lines); let base = 0;
  for (const p of parts) {
    if (i < base + p.length) { const k = i - base, n = p.map((l) => spokenCount(l.text)), from = n.slice(0, k).reduce((a, x) => a + x, 0); return speakSliceAI(p, accent, from, from + n[k], rate); }
    base += p.length;
  }
  return Promise.resolve(false);
}
/** Đọc cả bài: đoạn 1 tải xong là phát, đồng thời tải trước đoạn sau → nghe liền mạch, đủ 100% lời thoại */
async function speakScriptAI0(lines: Line[], accent = '', onReady?: () => void, rate = 1, o: ScriptOpts = {}): Promise<boolean> {
  if (!isLongMode()) held = false;
  // bấm nghe cái mới → tắt hẳn âm thanh đang phát (không cho 2 giọng chồng lên nhau)
  if (cur) { const a = cur; cur = null; a.pause(); a.dispatchEvent(new Event('ended')); }
  const my = ++seq, parts = split(lines), got: Promise<Blob | null>[] = [], have: boolean[] = [];
  long = lines.length > 1 || lines.reduce((n, l) => n + l.text.length, 0) > 160;
  const get = (i: number) => (got[i] ??= fetchVoice(parts[i], accent, my, i === 0).then((b) => { have[i] = true; return b; }));
  const first = parts.map((p) => p.length).reduce<number[]>((a, n) => [...a, a[a.length - 1] + n], [0]); // câu đầu của mỗi đoạn
  const startPart = Math.max(0, first.findIndex((f, k) => (o.from || 0) < f + (parts[k]?.length || 0)));
  for (let i = startPart; i < parts.length; i++) {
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
    // mốc bắt đầu từng câu trong file (từ thời điểm từng chữ) → câu đang đọc sáng lên đúng lúc; bắt đầu giữa bài thì tua tới câu đó
    const T = times.get(`/voice-cache/${hash(JSON.stringify([parts[i], accent]))}`), n = parts[i].map((l) => spokenCount(l.text));
    const starts = T ? n.map((_, k) => T[n.slice(0, k).reduce((a, x) => a + x, 0)]?.[0] ?? 0) : [];
    const k0 = i === startPart ? Math.max(0, (o.from || 0) - first[i]) : 0;
    let lastL = -1; const onTime = o.onLine && starts.length ? (t: number) => { let L = 0; while (L + 1 < starts.length && starts[L + 1] <= t + 0.05) L++; if (L !== lastL) { lastL = L; o.onLine!(first[i] + L); } } : undefined;
    if (o.onLine) { lastL = k0; o.onLine(first[i] + k0); }
    // mốc đầu từng CÂU (cả câu trong cùng 1 lượt thoại) cho nút ⏮ ⏭ của thanh tua
    marks = []; if (T) { let w = 0; for (const l of parts[i]) for (const sen of l.text.match(/[^.!?]+[.!?]*/g) || [l.text]) { const at = T[w]?.[0]; if (at !== undefined && sen.trim()) marks.push(at); w += spokenCount(sen); } }
    const ok = await playBlob(blob, rate, i === 0 ? onReady : undefined, k0 && starts[k0] ? Math.max(0, starts[k0] - 0.1) : 0, onTime);
    if (my !== seq) return true;
    if (!ok && i === 0) return false;
  }
  return true;
}

// ---- Cắt 1 cụm từ CHÍNH file âm thanh của cả câu: cùng giọng, cùng ngữ điệu, nối âm như lúc nghe cả câu (khớp từng khung) ----
const decoded = new Map<string, AudioBuffer>();
let actx: AudioContext | null = null;
function wavOf(b: AudioBuffer, s0: number, s1: number): Blob {
  const ch = b.getChannelData(0), n = Math.max(0, s1 - s0), out = new DataView(new ArrayBuffer(44 + n * 2)), w = (o: number, t: string) => [...t].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, b.sampleRate, true); out.setUint32(28, b.sampleRate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 2, true);
  const fade = Math.min(n >> 1, Math.round(b.sampleRate * 0.012)); // 12ms vào/ra cho khỏi tiếng "tách"
  for (let i = 0; i < n; i++) { const g = Math.min(1, i / (fade || 1), (n - 1 - i) / (fade || 1)); out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, ch[s0 + i] * g)) * 0x7fff, true); }
  return new Blob([out.buffer], { type: 'audio/wav' });
}
/** Phát chữ thứ [from, to) (đếm theo lời đọc) trong file của cả bài `lines`. false = không cắt được (nơi gọi tự đọc riêng) */
export function speakSliceAI(lines: Line[], accent: string, from: number, to: number, rate = 1): Promise<boolean> { return track(speakSlice0(lines, accent, from, to, rate)); }
async function speakSlice0(lines: Line[], accent: string, from: number, to: number, rate: number): Promise<boolean> {
  if (split(lines).length !== 1) return false;
  if (cur) { const a = cur; cur = null; a.pause(); a.dispatchEvent(new Event('ended')); }
  held = false;
  const my = ++seq, key = `/voice-cache/${hash(JSON.stringify([lines, accent]))}`;
  const t = setTimeout(() => { if (my === seq) setLoading(true); }, 150);
  const blob = await fetchVoice(lines, accent, my, true); clearTimeout(t);
  if (my === seq) setLoading(false);
  const T = times.get(key); if (my !== seq) return true;
  if (!blob || !T || to > T.length || from >= to) return false;
  try {
    let b = decoded.get(key);
    if (!b) { actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); b = await actx.decodeAudioData(await blob.arrayBuffer()); decoded.set(key, b); if (decoded.size > 20) decoded.delete(decoded.keys().next().value!); }
    // ranh giới: giữa chữ trước và chữ đầu cụm, giữa chữ cuối cụm và chữ sau (không lấy âm của chữ bên cạnh)
    const a0 = T[from][0], a1 = T[to - 1][1];
    // cắt ở chỗ NHỎ TIẾNG NHẤT quanh ranh giới 2 chữ (khe tự nhiên giữa 2 âm) → không mất chữ nối, không lấn sang chữ bên cạnh
    const ch = b.getChannelData(0), sr = b.sampleRate, rms = (t: number) => { const i0 = Math.max(0, Math.round((t - 0.005) * sr)), i1 = Math.min(ch.length, Math.round((t + 0.005) * sr)); let e = 0; for (let i = i0; i < i1; i++) e += ch[i] * ch[i]; return e / Math.max(1, i1 - i0); };
    const snap = (lo: number, hi: number, at: number) => { let bt = at, be = Infinity; for (let t = Math.max(0, lo); t <= Math.min(b.duration, hi); t += 0.004) { const e = rms(t) * (1 + 4 * Math.abs(t - at)); if (e < be) { be = e; bt = t; } } return bt; };
    const st = from > 0 ? snap(Math.max((T[from - 1][0] + T[from - 1][1]) / 2, a0 - 0.06), a0 + 0.03, a0) : Math.max(0, a0 - 0.15);
    const en = to < T.length ? snap(a1 - 0.03, Math.min((T[to][0] + T[to][1]) / 2, a1 + 0.12), a1) : Math.min(b.duration, a1 + 0.35);
    if (my !== seq) return true;
    return await playBlob(wavOf(b, Math.round(st * b.sampleRate), Math.min(b.length, Math.round(en * b.sampleRate))), rate);
  } catch { return false; }
}
