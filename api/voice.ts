// Vercel Function: POST /api/voice — đọc bài nghe bằng GIỌNG AI THẦN KINH (Gemini TTS) cho giống đề IELTS:
// hội thoại 2 người 2 giọng (nam/nữ), giọng Anh/Úc/Mỹ theo đề, tốc độ tự nhiên, đúng trọng âm, nối âm, ngữ điệu.
// body: { lines: [{ g: 'f'|'m', text }], accent?: string }  →  audio/wav. Trình duyệt lưu lại (Cache API) nên nghe lại không tốn lượt.
import { guard, json } from './_gemini.js';

const MODELS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts', 'gemini-2.5-pro-preview-tts'];
const VOICE = { f: 'Kore', m: 'Charon' } as const;
const ACCENT: [RegExp, string][] = [[/austral/i, 'Australian'], [/americ|\bus\b|usa|canad/i, 'North American'], [/india/i, 'Indian'], [/zealand/i, 'New Zealand'], [/irish|ireland/i, 'Irish'], [/scot/i, 'Scottish']];

/** PCM 16-bit mono → WAV */
function wav(pcm: Uint8Array, rate = 24000): Uint8Array {
  const h = new DataView(new ArrayBuffer(44)), w = (o: number, s: string) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h.buffer), 0); out.set(pcm, 44); return out;
}

export async function POST(req: Request): Promise<Response> {
  // giọng đọc không trừ lượt AI của người học (cost 0), chỉ giới hạn chống lạm dụng theo IP
  const bad = await guard(req, 300, 0); if (bad) return bad;
  let b: { lines?: { g?: string; text?: string }[]; accent?: string };
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const lines = (b.lines || []).map((l) => ({ g: l.g === 'm' ? 'm' : 'f', text: String(l.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500) })).filter((l) => l.text).slice(0, 24) as { g: 'f' | 'm'; text: string }[];
  if (!lines.length || lines.reduce((a, l) => a + l.text.length, 0) > 3000) return json({ error: 'bad_text', msg: 'Đoạn quá dài — trình duyệt tự chia nhỏ (≤22 câu, ≤2400 ký tự)' }, 400);
  const accent = (ACCENT.find(([re]) => re.test(b.accent || '')) || [null, 'British (Southern British English)'])[1];
  const genders = [...new Set(lines.map((l) => l.g))], LABEL = { f: 'Woman', m: 'Man' };
  const style = `Read this aloud exactly as an official IELTS Listening test recording. Speakers have a natural ${accent} accent, speak at a natural conversational pace (not slow, not rushed), with correct word stress, natural sentence stress, connected speech and linking between words, and natural intonation. Do not add or change any words.`;
  const text = genders.length > 1 ? `${style}\n\n${lines.map((l) => `${LABEL[l.g]}: ${l.text}`).join('\n')}` : `${style}\n\n${lines.map((l) => l.text).join(' ')}`;
  const speechConfig = genders.length > 1
    ? { multiSpeakerVoiceConfig: { speakerVoiceConfigs: genders.map((g) => ({ speaker: LABEL[g], voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE[g] } } })) } }
    : { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE[genders[0]] } } };
  let last = '';
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig } }),
      });
      if (!r.ok) { last = `${model}: ${r.status}`; if (r.status === 404 || r.status === 429 || r.status >= 500) continue; return json({ error: 'tts_' + r.status, detail: (await r.text()).slice(0, 160) }, 502); }
      const d = await r.json(), part = d?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data: string } }) => p.inlineData);
      if (!part) { last = `${model}: no audio`; continue; }
      const rate = +((part.inlineData.mimeType || '').match(/rate=(\d+)/)?.[1] || 24000);
      return new Response(wav(Uint8Array.from(atob(part.inlineData.data), (c) => c.charCodeAt(0)), rate).buffer as ArrayBuffer, { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=604800' } });
    } catch (e) { last = `${model}: ${(e as Error).message}`; /* thử model khác */ }
  }
  return json({ error: 'tts_busy', detail: last, msg: 'Giọng AI đang bận, dùng giọng máy tạm thời.' }, 503);
}
