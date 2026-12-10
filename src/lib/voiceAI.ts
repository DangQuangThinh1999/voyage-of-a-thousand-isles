// Giọng đọc chuẩn IELTS bằng AI (api/voice → Gemini TTS): đọc cả bài nghe 1 lần với 2 giọng nam/nữ, đúng giọng vùng,
// trọng âm, nối âm. File âm thanh lưu trong Cache API của trình duyệt → nghe lại không tốn lượt AI.
// Lỗi / hết lượt / không có mạng → trả false để nơi gọi dùng giọng máy như cũ.
import { aiFetch } from './ai';
import { onStopSpeaking, track } from './speech';

const CACHE = 'ht-voice-v1';
let cur: HTMLAudioElement | null = null, seq = 0, long = false, held = false;
/** Bài dài (nhiều câu): Pause giữ vị trí, Play nghe tiếp. Câu ngắn: dừng hẳn, bấm lại nghe từ đầu. */
export const canResume = () => !!cur && long;
export const isHeld = () => held;
export function pauseAI() { if (cur && !cur.paused) { held = true; cur.pause(); } }
export function resumeAI() { if (cur && held) { held = false; cur.play().catch(() => {}); } }
onStopSpeaking(() => { seq++; held = false; if (cur) { const a = cur; cur = null; a.pause(); a.dispatchEvent(new Event('ended')); } });

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); };

/** Có file đã lưu sẵn cho bài này chưa (để biết bấm nghe có phải chờ tạo giọng không) */
export async function hasAIVoice(lines: { text: string; g: 'f' | 'm' }[], accent = ''): Promise<boolean> {
  try { return !!(await (await caches.open(CACHE)).match(`/voice-cache/${hash(JSON.stringify([lines, accent]))}`)); } catch { return false; }
}

/** Đọc cả bài bằng giọng AI. onReady gọi khi bắt đầu phát. Trả true nếu phát xong, false nếu không dùng được (để fallback). */
export function speakScriptAI(lines: { text: string; g: 'f' | 'm' }[], accent = '', onReady?: () => void, rate = 1): Promise<boolean> { return track(speakScriptAI0(lines, accent, onReady, rate)); }
async function speakScriptAI0(lines: { text: string; g: 'f' | 'm' }[], accent = '', onReady?: () => void, rate = 1): Promise<boolean> {
  const my = ++seq, key = `/voice-cache/${hash(JSON.stringify([lines, accent]))}`;
  let blob: Blob | null = null;
  try {
    const c = typeof caches !== 'undefined' ? await caches.open(CACHE) : null;
    const hit = c && (await c.match(key));
    if (hit) blob = await hit.blob();
    else {
      const t = setTimeout(() => { if (my === seq) dispatchEvent(new CustomEvent('ai-voice-wait')); }, 1200);
      const r = await aiFetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines, accent }) });
      clearTimeout(t);
      if (!r.ok || !(r.headers.get('content-type') || '').includes('audio')) return false;
      blob = await r.blob();
      if (c) await c.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/wav' } })).catch(() => {});
    }
  } catch { return false; }
  if (my !== seq || !blob) return my !== seq; // đã bấm dừng trong lúc chờ: coi như xong, không fallback
  const url = URL.createObjectURL(blob), a = new Audio(url); cur = a; a.playbackRate = rate; held = false;
  long = lines.length > 1 || lines.reduce((n, l) => n + l.text.length, 0) > 160;
  return new Promise((res) => {
    const end = (ok: boolean) => { URL.revokeObjectURL(url); if (cur === a) cur = null; res(ok); };
    a.onended = () => end(true); a.onerror = () => end(false); a.onpause = () => { if (!a.ended && !held) end(true); };
    a.play().then(() => onReady?.()).catch(() => end(false));
  });
}
