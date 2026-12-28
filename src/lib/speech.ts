// Giọng đọc (máy đọc tiếng Anh) và nhận giọng nói (micro).

const TTS: SpeechSynthesis | undefined = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecognition = any;
const W = window as unknown as { SpeechRecognition?: new () => AnyRecognition; webkitSpeechRecognition?: new () => AnyRecognition;
  webkitAudioContext?: typeof AudioContext };
/** Có hỗ trợ nhận giọng nói không (Chrome, Edge) */
export const SR = W.SpeechRecognition || W.webkitSpeechRecognition;

export interface SpeechOptions { rate: number; voice: string; fast: boolean; /** đọc câu/cụm bằng giọng AI chuẩn IELTS */ ai?: boolean }
let getOpts: () => SpeechOptions = () => ({ rate: 0.85, voice: '', fast: false });
/** Đặt hàm lấy cài đặt giọng đọc (tốc độ, giọng, đang làm bài kiểm tra hay không) */
export function configureSpeech(fn: () => SpeechOptions) { getOpts = fn; }

/** Giọng mạng quá chậm trên máy này → chỉ dùng giọng có sẵn trên máy */
let localOnly = false;
export function englishVoices(): SpeechSynthesisVoice[] {
  return TTS ? TTS.getVoices().filter((v) => /^en[-_]/i.test(v.lang) && (!localOnly || v.localService)) : [];
}
export function pickVoice(name = getOpts().voice): SpeechSynthesisVoice | null {
  const vs = englishVoices();
  // chưa tự chọn: ưu tiên giọng Anh-Anh chất lượng cao (đề IELTS chủ yếu giọng Anh), rồi giọng Mỹ chất lượng cao
  const gb = (v: SpeechSynthesisVoice) => /en[-_]GB/i.test(v.lang), good = (v: SpeechSynthesisVoice) => /Natural|Neural|Online|Premium|Enhanced/i.test(v.name);
  return vs.find((v) => v.name === name) || vs.find((v) => gb(v) && good(v)) || vs.find((v) => gb(v) && /Google/i.test(v.name))
    || vs.find((v) => /en-US/i.test(v.lang) && (good(v) || /Google|Samantha|Aria|Jenny/i.test(v.name))) || vs.find(gb) || vs.find((v) => /en-US/i.test(v.lang)) || vs[0] || null;
}
// ---------- giọng theo vai (kiểu đề IELTS: nam / nữ, giọng Anh – Úc – Mỹ…) ----------
/** Vai đọc: giới tính + giọng vùng */
export interface Role { g: 'f' | 'm'; lang: string }
const FEMALE_V = /female|woman|zira|samantha|susan|hazel|libby|sonia|maisie|aria|jenny|michelle|karen|moira|tessa|fiona|serena|victoria|kate|emma|amy|olivia|natasha|ava|allison|catherine|clara|leah|heera|neerja/i;
const MALE_V = /\bmale|\bman\b|david|mark|george|daniel|ryan|guy|thomas|fred|alex\b|oliver|arthur|james|william|brian|christopher|eric|liam|william|connor|prabhat|ravi|gordon|lee\b/i;
const genderOfVoice = (v: SpeechSynthesisVoice): 'f' | 'm' | null => (FEMALE_V.test(v.name) ? 'f' : MALE_V.test(v.name) ? 'm' : null);
/** Chọn giọng gần với vai nhất: đúng giọng vùng + đúng giới tính. known = giới tính của giọng đã biết (khỏi chỉnh cao độ) */
function pickRoleVoice(r: Role): { v: SpeechSynthesisVoice | null; known: boolean } {
  let best: SpeechSynthesisVoice | null = null, bs = -1e9;
  for (const v of englishVoices()) {
    const g = genderOfVoice(v), lang = v.lang.replace('_', '-');
    const s = (lang === r.lang ? 4 : lang.slice(0, 2) === 'en' ? 0 : -9) + (g === r.g ? 3 : g ? -6 : 0) + (/Natural|Neural|Online|Premium|Enhanced/i.test(v.name) ? 4 : /Google/i.test(v.name) ? 2 : 0);
    if (s > bs) { bs = s; best = v; }
  }
  return { v: best, known: !!best && genderOfVoice(best) === r.g };
}
const ACCENT: [RegExp, string][] = [[/austral/i, 'en-AU'], [/americ|\bus\b|usa/i, 'en-US'], [/canad/i, 'en-CA'], [/zealand|\bnz\b/i, 'en-NZ'], [/ireland|irish/i, 'en-IE'], [/india/i, 'en-IN'], [/brit|engl|uk\b|scot/i, 'en-GB']];
export const LANG_NAME: Record<string, string> = { 'en-GB': 'giọng Anh', 'en-AU': 'giọng Úc', 'en-US': 'giọng Mỹ', 'en-CA': 'giọng Canada', 'en-NZ': 'giọng New Zealand', 'en-IE': 'giọng Ireland', 'en-IN': 'giọng Ấn' };
export const accentLang = (accent = '') => ACCENT.find(([re]) => re.test(accent))?.[1] || 'en-GB';
const F_NAMES = /^(mrs|ms|miss|woman|girl|lady|mother|mum|mom|sister|wife|aunt|she|anna|anne|mary|sarah|sara|emma|emily|lucy|kate|katie|jane|julia|laura|lisa|linda|susan|sophie|sophia|olivia|amy|rachel|helen|jessica|jenny|alice|lily|lan|mai|hoa|linh|chloe|grace|hannah|maria|nina|rose|zoe|claire|karen|ellen|diana|fiona|tina|amanda|beth|ruth|vicky|joanna|natalie|nicole|megan|lauren|anna|eva|ella|mia|ava)\b/i;
const M_NAMES = /^(mr|man|boy|father|dad|brother|husband|uncle|he|tom|john|james|david|peter|paul|mark|mike|michael|jack|sam|ben|dan|daniel|nam|minh|tuan|alex|chris|steve|george|harry|henry|adam|andrew|robert|richard|william|oliver|ryan|kevin|tony|jim|joe|bob|nick|matt|simon|frank|ed|edward|luke|max|leo|noah|ethan|liam|lucas)\b/i;
/** Tên người nói ở đầu câu "Tên: …" */
export const speakerOf = (line: string) => line.match(/^([A-Z][\w .'-]{0,20}):\s*/)?.[1] || '';
export const stripSpeaker = (line: string) => line.replace(/^[A-Z][\w .'-]{0,20}:\s*/, '');
/** Gán vai cho từng câu của bài nghe: mỗi người nói 1 giọng riêng, người sau luôn khác giới người trước (1 nam – 1 nữ), giọng vùng theo accent của bài */
export function scriptRoles(lines: string[], accent = ''): Role[] {
  const base = accentLang(accent), alt = ['en-GB', 'en-AU', 'en-US'].filter((x) => x !== base);
  const who = new Map<string, Role>();
  let lastG: 'f' | 'm' = 'm';
  return lines.map((l) => {
    const name = speakerOf(l) || '·narrator';
    let r = who.get(name);
    if (!r) {
      // người đầu: đoán theo tên; từ người thứ 2: LUÔN khác giới người trước (nghe dễ phân biệt, giống đề IELTS 1 nam 1 nữ)
      // tên lạ: đuôi -a/-i/-y/-ie/-ee thường là tên nữ (Asha, Priya, Mai…), còn lại nam (Rahul, Tuan…)
      const guess: 'f' | 'm' = F_NAMES.test(name) ? 'f' : M_NAMES.test(name) ? 'm' : /(a|i|y|ie|ee|ah)$/i.test(name.split(' ').pop() || '') ? 'f' : 'm';
      const g: 'f' | 'm' = who.size === 0 || guess !== lastG ? guess : lastG === 'f' ? 'm' : 'f';
      // người nói thứ 3 trở đi (thảo luận nhiều người, kiểu Section 3) dùng giọng vùng khác
      r = { g, lang: who.size < 2 ? base : alt[(who.size - 2) % alt.length] };
      who.set(name, r);
    }
    lastG = r.g;
    return r;
  });
}
/** Danh sách người nói của bài nghe (tên + giới tính + giọng), theo thứ tự xuất hiện */
export function scriptCast(lines: string[], accent = ''): { name: string; g: 'f' | 'm'; lang: string }[] {
  const roles = scriptRoles(lines, accent), seen = new Map<string, { name: string; g: 'f' | 'm'; lang: string }>();
  lines.forEach((l, i) => { const n = speakerOf(l) || ''; if (!seen.has(n)) seen.set(n, { name: n, ...roles[i] }); });
  return [...seen.values()];
}
/** Giọng cố định cho 1 bài (đọc đoạn văn): đổi luân phiên nam/nữ, Anh/Úc/Mỹ theo id bài để tai quen nhiều giọng */
export function roleFor(id: string): Role {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  const R: Role[] = [{ g: 'f', lang: 'en-GB' }, { g: 'm', lang: 'en-AU' }, { g: 'f', lang: 'en-US' }, { g: 'm', lang: 'en-GB' }, { g: 'f', lang: 'en-AU' }, { g: 'm', lang: 'en-US' }];
  return R[Math.abs(h) % R.length];
}

// Điện thoại (iOS Safari, Chrome Android) chỉ cho phát âm thanh sau khi người dùng chạm vào trang lần đầu,
// và hay "nuốt" câu nếu gọi speak() ngay sau cancel(). Mở khóa ở lần chạm đầu tiên.
// Máy không có giọng đọc (trình duyệt trong Zalo/Messenger, Android thiếu giọng tiếng Anh): phát file mp3 từ /api/tts.
const UA = typeof navigator !== 'undefined' ? navigator.userAgent : '';
/** Trình duyệt nhúng trong app (Zalo, Facebook, Messenger, Instagram, TikTok…) thường không có giọng đọc */
export const IN_APP = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|TikTok|; wv\)/i.test(UA);
let useAudio = !TTS || IN_APP;
let player: HTMLAudioElement | null = null;
let unlocked = false;
function unlock() {
  if (unlocked) return;
  unlocked = true;
  try { if (TTS && !useAudio) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; TTS.speak(u); } } catch { /* bỏ qua */ }
  keepAudioAwake();
  // mở khóa phát âm thanh cho đường dự phòng
  try { player = new Audio(); player.muted = true; player.play().catch(() => {}); player.pause(); player.muted = false; } catch { /* bỏ qua */ }
}
// Loa / tai nghe (nhất là Bluetooth, Windows) "ngủ" khi im lặng: mỗi lần bắt đầu phát lại bật lên từ từ → chữ đầu bị nhỏ rồi to dần.
// Giữ đường âm thanh luôn mở bằng 1 nguồn IM LẶNG (âm lượng 0) → câu nào cũng rõ ngay từ chữ đầu.
let keepCtx: AudioContext | null = null;
function keepAudioAwake() {
  try {
    const C = window.AudioContext || W.webkitAudioContext; if (!C) return;
    if (!keepCtx) { keepCtx = new C(); const g = keepCtx.createGain(); g.gain.value = 0; const o = keepCtx.createOscillator(); o.connect(g).connect(keepCtx.destination); o.start(); }
    if (keepCtx.state === 'suspended') keepCtx.resume().catch(() => {});
  } catch { /* bỏ qua */ }
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => keepAudioAwake(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && keepCtx) keepCtx.resume().catch(() => {}); });
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(ev, unlock, { capture: true, passive: true });
  if (TTS) TTS.getVoices(); // nạp sẵn danh sách giọng (Chrome tải không đồng bộ)
}
/** Cắt câu dài thành đoạn ≤ 180 ký tự (giới hạn của máy chủ đọc) */
function chunks(t: string): string[] {
  const out: string[] = []; let cur = '';
  for (const p of t.split(/(?<=[.!?;,])\s+/)) {
    if ((cur + ' ' + p).trim().length > 180) { if (cur) out.push(cur); cur = p.length > 180 ? '' : p; if (p.length > 180) out.push(...(p.match(/.{1,180}(\s|$)/g) || [p])); }
    else cur = (cur + ' ' + p).trim();
  }
  if (cur) out.push(cur);
  return out;
}
let audioSeq = 0;
/** Phát bằng file mp3 (dự phòng) */
function speakAudio(text: string, slow: boolean, role?: Role, rate?: number): Promise<void> { return track(speakAudio0(text, slow, role, rate)); }
async function speakAudio0(text: string, slow: boolean, role?: Role, rate?: number): Promise<void> {
  const my = ++audioSeq;
  if (!player) player = new Audio();
  for (const c of chunks(text)) {
    if (my !== audioSeq) return;
    await new Promise<void>((res) => {
      const a = player!;
      a.onended = a.onerror = () => res();
      a.src = `/api/tts?q=${encodeURIComponent(c)}${slow ? '&slow=1' : ''}${role ? '&tl=' + role.lang : ''}`;
      a.playbackRate = rate && !slow ? Math.min(2, rate) : 1;
      a.play().catch(() => res());
    });
  }
}
/** Đọc tiếng Anh. role = đọc theo vai (nam/nữ, giọng vùng) cho bài nghe kiểu IELTS */
/** rate = tốc độ đọc tuỳ chọn (0.5–2, vd luyện nghe tốc độ 2.0×); bỏ trống thì theo Cài đặt */
/** within = cụm này nằm trong câu nào (text) và ở chữ thứ mấy (at = [từ, đến) theo chữ của câu) → phát đúng đoạn đó trong file của cả câu */
export interface Within { text: string; at: [number, number] }
export function speak(text: string, slow = false, role?: Role, rate?: number, within?: Within): Promise<void> { return track(speak0(text, slow, role, rate, within)); }
function speak0(text: string, slow = false, role?: Role, rate?: number, within?: Within): Promise<void> {
  unlock();
  const full = within?.text.trim();
  if (getOpts().ai && full && full.length <= 400 && within!.at[1] > within!.at[0]) {
    // đếm theo lời đọc (số điện thoại, đánh vần… 1 chữ trên màn hình = nhiều chữ khi đọc)
    const my = ++aiSeq, accent = role?.lang === 'en-AU' ? 'Australian' : role?.lang === 'en-US' ? 'American' : 'British', n = sayTokens(full).map((w) => w.length);
    const from = n.slice(0, within!.at[0]).reduce((a, x) => a + x, 0), to = from + n.slice(within!.at[0], within!.at[1]).reduce((a, x) => a + x, 0);
    return import('./voiceAI').then((m) => m.speakSliceAI([{ text: full, g: role?.g || 'f' }], accent, from, to, slow ? 0.7 : rate || 1))
      .then((ok) => { if (!ok && my === aiSeq) return speak0(text, slow, role, rate); });
  }
  // Mọi câu, cụm và cả từ đơn: giọng chuẩn IELTS (chuỗi Cartesia → Deepgram → ElevenLabs → Gemini → Kokoro, lưu lại trên máy); tất cả lỗi mới dùng giọng máy
  const t = text.trim();
  if (getOpts().ai && /[a-z]{2}/i.test(t)) {
    const my = ++aiSeq, accent = role?.lang === 'en-AU' ? 'Australian' : role?.lang === 'en-US' ? 'American' : 'British';
    // đoạn văn dài → cắt theo câu (≤ ~400 ký tự / đoạn) để giọng chuẩn đọc đủ, không rơi về giọng máy
    const g = role?.g || 'f', parts = t.length <= 400 ? [t] : sentencesOf(t);
    return import('./voiceAI').then((m) => m.speakScriptAI(parts.map((x) => ({ text: x, g })), accent, undefined, slow ? 0.7 : rate || 1))
      .then((ok) => { if (!ok && my === aiSeq) return deviceSpeak(text, slow, role, rate); }).catch(() => deviceSpeak(text, slow, role, rate));
  }
  return deviceSpeak(text, slow, role, rate);
}
let aiSeq = 0;
/** Tải SẴN giọng chuẩn đúng như speak() sẽ phát (cùng cách chia câu, cùng giọng → cùng file trong bộ nhớ/Cache), không phát.
 *  Hàng đợi tối đa 2 lượt tải cùng lúc để trang nhiều nút loa không dồn API. true = có giọng chuẩn sẵn (hoặc đang dùng giọng máy theo Cài đặt). */
let qRun = 0; const qWait: (() => void)[] = [];
const slot = () => new Promise<void>((r) => { if (qRun < 2) { qRun++; r(); } else qWait.push(() => { qRun++; r(); }); });
const free = () => { qRun--; qWait.shift()?.(); };
export async function preloadSpeak(text: string, role?: Role, within?: Within, onProg?: (done: number, total: number) => void): Promise<boolean> {
  if (!getOpts().ai) return true;
  const full = within?.text.trim(), t = full && full.length <= 400 && within!.at[1] > within!.at[0] ? full : text.trim();
  if (!/[a-z]{2}/i.test(t)) return true;
  const accent = role?.lang === 'en-AU' ? 'Australian' : role?.lang === 'en-US' ? 'American' : 'British', g = role?.g || 'f';
  const parts = t.length <= 400 ? [t] : sentencesOf(t);
  await slot();
  try { return await (await import('./voiceAI')).preloadVoice(parts.map((x) => ({ text: x, g })), accent, onProg); } catch { return false; } finally { free(); }
}
/** Giọng máy ngay (bỏ qua giọng chuẩn) — dùng khi giọng chuẩn tải lỗi để nút không phải chờ */
export function speakFallback(text: string, slow = false, role?: Role): Promise<void> { return track(deviceSpeak(text, slow, role)); }
/** Cắt đoạn dài theo câu, gộp câu ngắn để mỗi phần ≤ ~400 ký tự */
function sentencesOf(t: string): string[] {
  const out: string[] = []; let cur = '';
  for (const s of t.split(/(?<=[.!?])\s+/)) { if (cur && (cur + ' ' + s).length > 400) { out.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s; }
  if (cur) out.push(cur);
  return out.flatMap((s) => (s.length <= 500 ? [s] : s.split(/(?<=[,;:])\s+/)));
}
/** Đọc bằng giọng có sẵn của máy (hoặc mp3 dự phòng) */
/** Giọng máy (không qua AI) — dùng khi giọng AI lỗi giữa bài */
export function speakDevice(text: string, g: 'f' | 'm' = 'f'): Promise<void> { return deviceSpeak(text, false, { g, lang: 'en-GB' }); }
function deviceSpeak(text0: string, slow = false, role?: Role, rate?: number): Promise<void> {
  const text = ieltsSay(text0);
  if (useAudio || !TTS) return speakAudio(text, slow, role, rate);
  const busy = TTS.speaking || TTS.pending;
  if (busy) TTS.cancel();
  return new Promise((res) => {
    const o = getOpts();
    const u = new SpeechSynthesisUtterance(text);
    const rv = role ? pickRoleVoice(role) : null, v = rv ? rv.v : pickVoice(o.voice); if (v) u.voice = v;
    u.lang = v ? v.lang : role?.lang || 'en-US';
    // máy không có giọng đúng giới tính → chỉnh cao độ để nghe ra nam / nữ
    // không có giọng đúng giới tính: chỉnh cao độ cho câu dài; câu/cụm ngắn giữ nguyên (hạ cao độ làm méo phụ âm xát /f/ → nghe như /v/)
    if (role && !rv?.known && text.length > 60) u.pitch = role.g === 'm' ? 0.8 : 1.15;
    u.rate = slow ? 0.55 : rate ? Math.min(2, Math.max(0.5, rate)) : o.fast ? Math.max(1, o.rate) : o.rate; // bài kiểm tra đọc nhanh hơn
    u.volume = 1;
    let done = false, started = false;
    const fin = () => { if (done) return; done = true; res(); };
    // giọng mạng (Google…) bắt đầu trễ SAU khi đã chuyển sang mp3 → tắt ngay, tránh đọc 1 câu 2 lần chồng nhau
    u.onstart = () => { if (done) { TTS.cancel(); return; } started = true; };
    u.onend = fin;
    u.onerror = (e) => {
      // lỗi thật (không phải do mình hủy để đọc câu khác) → chuyển sang phát mp3
      if (!started && e.error !== 'interrupted' && e.error !== 'canceled') { useAudio = true; done = true; speakAudio(text, slow, role, rate).then(res); } else fin();
    };
    const go = () => {
      TTS.speak(u);
      // không bắt đầu đọc sau 1,8 giây → máy không có giọng / bị chặn: dùng mp3 từ giờ
      // giọng mạng cần chờ lâu hơn; quá lâu thì lần sau chỉ dùng giọng có sẵn trên máy (không chuyển hẳn sang mp3 nếu máy vẫn có giọng)
      const remote = !!v && !v.localService;
      setTimeout(() => {
        if (started || done) return;
        TTS.cancel(); done = true;
        if (remote && englishVoices().some((x) => x.localService)) { localOnly = true; deviceSpeak(text, slow, role, rate).then(res); return; }
        useAudio = true; speakAudio(text, slow, role, rate).then(res);
      }, remote ? 6000 : 2500);
      // phòng trường hợp trình duyệt không gọi onend (iOS): tự kết thúc sau thời gian ước tính
      setTimeout(fin, 3000 + text.length * (slow ? 160 : 95));
    };
    // sau cancel() cần chờ một chút, nếu không Safari/Chrome mobile bỏ qua câu mới
    if (busy) setTimeout(go, 60); else go();
  });
}
const stopHooks: (() => void)[] = [];
/** Đăng ký việc cần làm khi dừng đọc (vd dừng giọng AI đang phát) */
export function onStopSpeaking(fn: () => void) { stopHooks.push(fn); }
// ---- Trạng thái "đang phát âm thanh" dùng chung: khoá các nút nghe khác, nút đang phát đổi thành ⏹ để dừng ----
let busy = 0;
const busySubs = new Set<(b: boolean) => void>();
/** Bọc 1 lần phát âm thanh: đếm đang phát, báo cho giao diện khi bắt đầu / kết thúc */
export function track<T>(p: Promise<T>): Promise<T> {
  if (busy++ === 0) busySubs.forEach((f) => f(true));
  const done = () => { busy = Math.max(0, busy - 1); if (busy === 0) busySubs.forEach((f) => f(false)); };
  p.then(done, done);
  return p;
}
export const isAudioBusy = () => busy > 0;

/** Chữ → lời đọc chuẩn băng IELTS (số điện thoại, đánh vần, giờ, mã…) — xem ieltsSay.ts */
export { ieltsSay, sayTokens } from './ieltsSay';
import { ieltsSay, sayTokens } from './ieltsSay';
import { scoreSpeech } from './text';
/** Đang phát cả 1 bài dài (nhiều câu) → nút nguồn là nút Dừng/Pause, không khoá */
let longMode = false;
export const setLongMode = (b: boolean) => { longMode = b; };
export const isLongMode = () => longMode;
export function onAudioBusy(f: (b: boolean) => void) { busySubs.add(f); return () => { busySubs.delete(f); }; }
export function stopSpeaking() { aiSeq++; if (TTS) TTS.cancel(); audioSeq++; if (player) { player.pause(); } stopHooks.forEach((f) => f()); }
/** Gọi lại khi danh sách giọng đọc thay đổi */
export function onVoicesChanged(fn: () => void) { if (TTS) TTS.onvoiceschanged = fn; }

// ---------- nhận giọng nói ----------
export interface HeardResult { alts: string[]; text: string; audio: string | null; /** độ chắc của máy nhận giọng (0–1), 0 = trình duyệt không báo */ conf: number;
  /** thời gian từ lúc bắt đầu nghe tới lúc dừng (ms) — không tính lúc máy chủ chép lại */ ms?: number }
export interface HearOptions { onText?: (t: string) => void; onLevel?: (v: number) => void; maxMs?: number; silenceMs?: number; startMs?: number; lang?: string;
  /** câu hỏi / đề đang trả lời → máy chủ chép lại bản ghi theo đúng ngữ cảnh câu hỏi (trả lời tự do) */ ctx?: string;
  /** câu mẫu cần đọc theo → máy trình duyệt nghe chưa khớp thì máy chủ nghe lại lần 2 (không gợi ý chữ, vẫn bắt lỗi phát âm thật) */ target?: string }

let REC: { stop: () => void } | null = null;
/** Dừng lượt nghe đang chạy (nếu có) */
export function stopListening() { if (REC) REC.stop(); if (CLIP) CLIP.stop(); }

// Nghe liên tục cho tới khi bạn ngừng nói (im lặng ~2 giây) hoặc bấm dừng.
// Đồng thời ghi âm để bạn nghe lại giọng mình, và đo âm lượng micro.
/** Điện thoại: không mở micro thu âm song song (tranh micro với nhận giọng nói), nghe theo từng đoạn rồi nối lại */
const MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(UA);
/** Máy chấm giọng KHÔNG tự thu âm được (điện thoại, hoặc trình duyệt không nhận giọng) → cần nút ⏺ Ghi âm riêng để nghe lại */
export const NEED_CLIP = MOBILE || !SR;
/** Máy chủ (Deepgram) chép lại bản ghi. null = lỗi mạng / máy chủ */
async function serverText(audio: string, o: HearOptions): Promise<string | null> {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
  try {
    const { aiFetch, audioPayload } = await import('./ai');
    const p = await audioPayload(audio); if (!p.audio) return null;
    const r = await aiFetch('/api/voice', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'stt', ...p, ctx: o.ctx || '', target: o.target || '' }) });
    if (!r.ok) return null;
    const d = await r.json() as { text?: string };
    return typeof d.text === 'string' ? d.text : null;
  } catch { return null; } finally { clearTimeout(t); }
}
/** Nghe người học nói. Có ctx/target → máy chủ chép lại bản ghi lần nữa cho chính xác (hiểu ngữ cảnh câu hỏi).
 *  Điện thoại + trả lời tự do: GHI ÂM liền 1 mạch rồi máy chủ chép lại (máy nghe của điện thoại nghe từng đoạn hay rơi chữ ở chỗ nối). */
export async function hear(o: HearOptions = {}): Promise<HeardResult> {
  const smart = o.ctx !== undefined || o.target !== undefined, t0 = Date.now();
  if (!smart) return hear0(o);
  if (MOBILE && o.target === undefined && CAN_RECORD) {
    o.onText?.('🔴 Đang ghi âm… nói xong thì im lặng hoặc bấm ⏹ Dừng');
    const audio = await recordClip({ maxMs: o.maxMs ?? 30000, onLevel: o.onLevel, silenceMs: o.silenceMs ?? 2000, startMs: o.startMs ?? 7000 });
    const ms = Date.now() - t0;
    o.onText?.('⏳ Đang chép lại lời bạn…');
    const t = await serverText(audio, o);
    if (t === null) throw 'network';
    if (!t) throw 'no-speech';
    return { alts: [t], text: t, audio, conf: 0, ms };
  }
  const h = await hear0({ ...o, keep: true }), ms = Date.now() - t0;
  if (!h.audio) { if (!h.text) throw 'no-speech'; return { ...h, ms }; }
  if (o.target !== undefined && h.text && scoreSpeech(o.target, h.alts).score >= 0.8) return { ...h, ms }; // đọc theo đã khớp → khỏi hỏi máy chủ
  o.onText?.((h.text ? h.text + ' ' : '') + '⏳');
  const t = await serverText(h.audio, o);
  if (!t) { if (!h.text) throw 'no-speech'; return { ...h, ms }; }
  if (o.target !== undefined) return { ...h, alts: [...h.alts, t], text: h.text || t, ms }; // chấm theo bản khớp câu mẫu nhất
  return { ...h, alts: [t, ...h.alts], text: t, ms };
}
function hear0({ onText, onLevel, maxMs = 30000, silenceMs = 2000, startMs = 7000, lang = 'en-US', keep = false }: HearOptions & { keep?: boolean } = {}): Promise<HeardResult> {
  // eslint-disable-next-line no-async-promise-executor
  return new Promise(async (res, rej) => {
    stopSpeaking(); stopClip();
    let stream: MediaStream | null = null, media: MediaRecorder | null = null, actx: AudioContext | null = null, raf = 0;
    const chunks: Blob[] = [];
    if (!MOBILE) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (window.MediaRecorder) { media = new MediaRecorder(stream); media.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; media.start(); }
        const AC = window.AudioContext || W.webkitAudioContext;
        if (onLevel && AC) {
          actx = new AC();
          const an = actx.createAnalyser(); an.fftSize = 512; actx.createMediaStreamSource(stream).connect(an);
          const buf = new Uint8Array(an.fftSize);
          const loop = () => { an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) sum += (v - 128) ** 2; onLevel(Math.min(1, Math.sqrt(sum / buf.length) / 40)); raf = requestAnimationFrame(loop); };
          loop();
        }
      } catch (e) {
        if (e && (e as DOMException).name === 'NotAllowedError') { rej('not-allowed'); return; }
        // không ghi âm được thì vẫn nhận giọng nói bình thường
      }
    }
    if (!SR) { rej('start-failed'); return; }
    let r: AnyRecognition = null, ended = false, halting = false, heardAny = false;
    const doneSegs: string[] = [];           // chữ của các đoạn nghe trước (điện thoại nghe từng đoạn)
    let finals: string[][] = [], interim = '', err: string | null = null, timer: ReturnType<typeof setTimeout> | undefined;
    const t0 = Date.now();
    // Một số máy không báo 'onend' sau khi dừng: tự kết thúc sau 2,5 giây để không bị kẹt
    const halt = () => { halting = true; try { r && r.stop(); } catch { /* đã dừng */ } setTimeout(() => { if (!ended) finish(); }, 2500); };
    REC = { stop: halt };
    const stopIn = (ms: number) => { clearTimeout(timer); timer = setTimeout(halt, ms); };
    const hard = setTimeout(halt, maxMs);
    const confs: number[] = [];
    const cur = () => finals.filter(Boolean).map((a) => a[0]).join(' ');
    const text = () => [...doneSegs, cur()].join(' ').replace(/\s+/g, ' ').trim();
    const finish = () => {
      if (ended) return; ended = true;
      try { r && r.abort(); } catch { /* đã dừng */ }
      clearTimeout(timer); clearTimeout(hard); cancelAnimationFrame(raf); REC = null;
      if (actx) actx.close().catch(() => {});
      const done = () => {
        if (stream) stream.getTracks().forEach((t) => t.stop());
        const audio = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: chunks[0].type || 'audio/webm' })) : null;
        const main = (text() + ' ' + interim).replace(/\s+/g, ' ').trim();
        if (!main && keep && audio) { res({ alts: [], text: '', audio, conf: 0 }); return; } // trình duyệt nghe không ra → máy chủ nghe bản ghi
        if (!main) { rej(err === 'not-allowed' || err === 'service-not-allowed' ? 'not-allowed' : err && err !== 'no-speech' && err !== 'aborted' ? err : 'no-speech'); return; }
        const segs = finals.filter(Boolean);
        const alts = !doneSegs.length && segs.length === 1 ? segs[0] : [main];
        res({ alts, text: main, audio, conf: confs.length ? confs.reduce((a, c) => a + c, 0) / confs.length : 0 });
      };
      if (media && media.state !== 'inactive') { media.onstop = done; media.stop(); } else done();
    };
    const startSession = () => {
      r = new SR();
      r.lang = lang; r.continuous = !MOBILE; r.interimResults = true; r.maxAlternatives = 3;
      r.onresult = (e: AnyRecognition) => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const x = e.results[i];
          if (x.isFinal) { finals[i] = [...x].map((a: { transcript: string }) => a.transcript); if (x[0].confidence > 0) confs.push(x[0].confidence); } else interim += x[0].transcript;
        }
        heardAny = true;
        if (onText) onText((text() + ' ' + interim).trim());
        stopIn(silenceMs);
      };
      r.onerror = (e: { error: string }) => { err = e.error; if (e.error === 'not-allowed' || e.error === 'service-not-allowed') halt(); };
      r.onend = () => {
        // điện thoại: mỗi đoạn tự dừng → lưu chữ và nghe tiếp tới khi im lặng đủ lâu / hết giờ / bấm dừng
        if (MOBILE && !halting && !ended && Date.now() - t0 < maxMs && err !== 'not-allowed' && err !== 'service-not-allowed') {
          const c = cur(); if (c) doneSegs.push(c);
          if (interim.trim() && !c) doneSegs.push(interim.trim());
          finals = []; interim = '';
          setTimeout(() => { if (!halting && !ended) { try { startSession(); } catch { finish(); } } }, 120);
          return;
        }
        finish();
      };
      r.start();
    };
    try { startSession(); } catch { rej('start-failed'); return; }
    stopIn(startMs); // chưa nói gì trong ~7 giây thì dừng
    void heardAny;
  });
}

const MIC_ERR: Record<string, string> = {
  'not-allowed': 'Bạn chưa cho phép dùng micro. Bấm biểu tượng 🔒 bên trái thanh địa chỉ → Micro → Cho phép, rồi tải lại trang.',
  'no-speech': 'Không nghe thấy gì. Hãy nói to, rõ hơn, hoặc vào ⚙️ Cài đặt → 🎤 Test micro để kiểm tra.',
  'audio-capture': 'Không tìm thấy micro. Hãy cắm micro/tai nghe rồi thử lại.',
  network: 'Lỗi mạng. Chấm giọng nói cần có Internet.',
  'start-failed': 'Micro đang bận. Đợi 1 giây rồi bấm lại.',
};
export const micErr = (e: unknown): string => MIC_ERR[String(e)] || 'Không nhận được giọng nói (' + String(e) + ').';

// ---------- mức âm lượng + chữ đang nghe (cập nhật liên tục, chỉ thành phần micro vẽ lại) ----------
type Live = { level: number; text: string | null };
let live: Live = { level: 0, text: null };
const liveSubs = new Set<() => void>();
const setLive = (p: Partial<Live>) => { live = { ...live, ...p }; liveSubs.forEach((f) => f()); };
export const micLive = {
  get: () => live,
  subscribe: (f: () => void) => { liveSubs.add(f); return () => { liveSubs.delete(f); }; },
  reset: () => setLive({ level: 0, text: null }),
  setLevel: (v: number) => setLive({ level: v }),
  setText: (t: string) => setLive({ text: t || '…' }),
};

// ---------- ghi âm thuần (không nhận giọng) để tự nghe lại và so với giọng mẫu — chạy được cả trên điện thoại ----------
export const CAN_RECORD = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window !== 'undefined' && !!window.MediaRecorder;
let CLIP: { stop: () => void } | null = null;
/** Dừng bản ghi đang chạy (nếu có) */
export function stopClip() { if (CLIP) CLIP.stop(); }
/** Ghi âm tới khi gọi stopClip() hoặc hết maxMs. Trả về URL của bản ghi. */
/** silenceMs: đã nói rồi im lặng chừng này thì tự dừng; startMs: chưa nói gì chừng này thì dừng (báo 'no-speech') */
export function recordClip({ maxMs = 8000, onLevel, silenceMs, startMs }: { maxMs?: number; onLevel?: (v: number) => void; silenceMs?: number; startMs?: number } = {}): Promise<string> {
  return new Promise(async (res, rej) => { // eslint-disable-line no-async-promise-executor
    stopSpeaking(); stopClip(); stopListening();
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { rej((e as DOMException)?.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture'); return; }
    let media: MediaRecorder;
    try { media = new MediaRecorder(stream, { audioBitsPerSecond: 32000 }); } catch { media = new MediaRecorder(stream); } // nhẹ: 2 phút ≈ 0,5 MB
    const chunks: Blob[] = [], t0 = Date.now();
    let actx: AudioContext | null = null, raf = 0, voiced = false, quiet = false, lastV = t0;
    const AC = window.AudioContext || W.webkitAudioContext;
    const watch = (v: number) => { // tự dừng theo âm lượng (như máy nghe): có tiếng nói → đếm im lặng
      if (!silenceMs) return; const now = Date.now();
      if (v > 0.12) { voiced = true; lastV = now; }
      else if (voiced ? now - lastV > silenceMs : now - t0 > (startMs || 7000)) { quiet = !voiced; stop(); }
    };
    if ((onLevel || silenceMs) && AC) {
      actx = new AC();
      const an = actx.createAnalyser(); an.fftSize = 512; actx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const loop = () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; const lv = Math.min(1, Math.sqrt(s / buf.length) / 40); onLevel?.(lv); watch(lv); raf = requestAnimationFrame(loop); };
      loop();
    }
    media.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    media.onstop = () => {
      cancelAnimationFrame(raf); if (actx) actx.close().catch(() => {});
      stream.getTracks().forEach((t) => t.stop()); CLIP = null;
      if (!chunks.length || quiet) { rej('no-speech'); return; }
      res(URL.createObjectURL(new Blob(chunks, { type: chunks[0].type || 'audio/webm' })));
    };
    const hard = setTimeout(() => stop(), maxMs);
    const stop = () => { clearTimeout(hard); if (media.state !== 'inactive') media.stop(); };
    CLIP = { stop };
    media.start();
  });
}
