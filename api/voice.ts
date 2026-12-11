// Vercel Function: POST /api/voice — đọc bài nghe bằng GIỌNG AI THẦN KINH (Gemini TTS) cho giống đề IELTS:
// hội thoại 2 người 2 giọng (nam/nữ), giọng Anh/Úc/Mỹ theo đề, tốc độ tự nhiên, đúng trọng âm, nối âm, ngữ điệu.
// body: { lines: [{ g: 'f'|'m', text }], accent?: string }  →  audio/wav. Trình duyệt lưu lại (Cache API) nên nghe lại không tốn lượt.
import { guard, json } from './_gemini.js';

const MODELS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts', 'gemini-2.5-pro-preview-tts'];
const VOICE = { f: 'Kore', m: 'Charon' } as const;
// 🎙️ Giọng chính: Azure Speech (giọng thần kinh Microsoft, gói miễn phí F0 500k ký tự/tháng) — giọng chuẩn IELTS theo vùng
const AZ: Record<string, [string, string]> = {
  British: ['en-GB-SoniaNeural', 'en-GB-RyanNeural'], Australian: ['en-AU-NatashaNeural', 'en-AU-WilliamNeural'],
  'North American': ['en-US-JennyNeural', 'en-US-GuyNeural'], Canadian: ['en-CA-ClaraNeural', 'en-CA-LiamNeural'],
  Indian: ['en-IN-NeerjaNeural', 'en-IN-PrabhatNeural'], 'New Zealand': ['en-NZ-MollyNeural', 'en-NZ-MitchellNeural'],
  Irish: ['en-IE-EmilyNeural', 'en-IE-ConnorNeural'], Scottish: ['en-GB-SoniaNeural', 'en-GB-RyanNeural'],
};
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
/** Gemini vừa hết lượt / lỗi → tạm bỏ qua Gemini một lúc, đi thẳng Azure cho nhanh */
let geminiOffUntil = 0;

async function azureTTS(lines: { g: 'f' | 'm'; text: string }[], accent: string): Promise<Response | string> {
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) return 'azure: chưa cấu hình';
  const k = Object.keys(AZ).find((a) => accent.startsWith(a)) || 'British', [vf, vm] = AZ[k];
  const lang = vf.slice(0, 5);
  // mỗi lượt thoại 1 thẻ <voice> (nam/nữ thay phiên như băng thật), nghỉ ngắn giữa các lượt
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}">${lines.map((l) => `<voice name="${l.g === 'm' ? vm : vf}">${esc(l.text)}<break time="350ms"/></voice>`).join('')}</speak>`;
  try {
    const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST', body: ssml,
      headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3', 'User-Agent': 'hai-trinh' },
    });
    if (!r.ok) return `azure: ${r.status} ${(await r.text()).slice(0, 120)}`;
    const buf = await r.arrayBuffer();
    if (buf.byteLength < 500) return 'azure: empty audio';
    return new Response(buf, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=604800', 'X-Voice-Engine': 'azure' } });
  } catch (e) { return `azure: ${(e as Error).message}`; }
}

/** GET /api/voice → cho biết đang cấu hình giọng nào (để kiểm tra, không lộ khoá) */
export async function GET(): Promise<Response> {
  return json({ gemini: !!process.env.GEMINI_API_KEY, azure: !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION), region: process.env.AZURE_SPEECH_REGION || '', geminiResting: geminiOffUntil > Date.now() });
}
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
  let b: { lines?: { g?: string; text?: string }[]; accent?: string; engine?: string };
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
  // Azure là giọng CHÍNH (đọc đúng từng chữ transcript, giọng vùng cố định — khớp đáp án như băng IELTS thật);
  // Gemini là dự phòng khi Azure lỗi / hết 500k ký tự tháng. engine = 'azure' | 'gemini' để thử riêng (trang Quản lý)
  const azOn = !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);
  if (b.engine === 'azure' || (b.engine !== 'gemini' && (azOn || Date.now() < geminiOffUntil))) {
    const a = await azureTTS(lines, accent); if (typeof a !== 'string') return a; last = a;
    if (b.engine === 'azure') return json({ error: 'tts_busy', detail: last, msg: 'Giọng Azure lỗi.' }, 503);
  }
  for (const model of (Date.now() < geminiOffUntil && b.engine !== 'gemini' ? [] : MODELS)) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig } }),
      });
      if (!r.ok) { last = `${model}: ${r.status}`; if (r.status === 429) geminiOffUntil = Date.now() + 10 * 60e3; if (r.status === 404 || r.status === 429 || r.status >= 500) continue; last += ' ' + (await r.text()).slice(0, 160); break; } // lỗi khác (khoá, nội dung…) → sang Azure
      const d = await r.json(), part = d?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data: string } }) => p.inlineData);
      if (!part) { last = `${model}: no audio`; continue; }
      const rate = +((part.inlineData.mimeType || '').match(/rate=(\d+)/)?.[1] || 24000);
      return new Response(wav(Uint8Array.from(atob(part.inlineData.data), (c) => c.charCodeAt(0)), rate).buffer as ArrayBuffer, { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=604800', 'X-Voice-Engine': 'gemini' } });
    } catch (e) { last = `${model}: ${(e as Error).message}`; /* thử model khác */ }
  }
  // Chưa cấu hình Azure mà Gemini lỗi → thử Azure lần cuối (nếu chưa thử ở trên)
  if (b.engine !== 'gemini' && !last.startsWith('azure')) { const a = await azureTTS(lines, accent); if (typeof a !== 'string') return a; last += ' | ' + a; }
  return json({ error: 'tts_busy', detail: last, msg: 'Giọng AI đang bận, dùng giọng máy tạm thời.' }, 503);
}
