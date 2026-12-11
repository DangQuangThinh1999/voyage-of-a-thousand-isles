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
  const now = Date.now();
  return json({ order: ENGINES, engines: ENGINES.map((e) => ({ id: e, on: on(e), resting: (rest[e] || 0) > now })), region: process.env.AZURE_SPEECH_REGION || '' });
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
  // Thứ tự ưu tiên (chuẩn IELTS + đọc đúng từng chữ): ElevenLabs → Deepgram → Cartesia → Azure → Gemini.
  // Giọng nào hết lượt / lỗi thì nghỉ 10 phút, chuyển giọng sau. engine = tên 1 giọng để thử riêng (trang Quản lý).
  const chain = b.engine ? [b.engine] : ENGINES.filter((e) => on(e) && Date.now() >= (rest[e] || 0));
  let last = '';
  for (const e of chain) {
    const r = await RUN[e]?.(lines, accent).catch((x: Error) => `${e}: ${x.message}`);
    if (r && typeof r !== 'string') return r;
    last += (last ? ' | ' : '') + (r || `${e}: không có`);
    if (/: (401|402|403|429)\b|quota|limit/i.test(r || '')) rest[e] = Date.now() + 10 * 60e3;
  }
  return json({ error: 'tts_busy', detail: last, msg: 'Giọng AI đang bận, dùng giọng máy tạm thời.' }, 503);
}

type L = { g: 'f' | 'm'; text: string };
const ENGINES = ['elevenlabs', 'deepgram', 'cartesia', 'azure', 'gemini'] as const;
const rest: Record<string, number> = {};
const env = process.env;
function on(e: string) {
  return e === 'elevenlabs' ? !!env.ELEVENLABS_API_KEY : e === 'deepgram' ? !!env.DEEPGRAM_API_KEY : e === 'cartesia' ? !!env.CARTESIA_API_KEY : e === 'azure' ? !!(env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION) : !!env.GEMINI_API_KEY;
}
const audio = (buf: ArrayBuffer, type: string, engine: string) => new Response(buf, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=604800', 'X-Voice-Engine': engine } });
const isUS = (a: string) => /north american|canad/i.test(a), isAU = (a: string) => /austral|zealand/i.test(a);

/** Đọc từng lượt thoại bằng giọng nam/nữ rồi nối MP3 (MP3 nối trực tiếp được), tối đa 2 lượt gọi song song */
async function perTurn(lines: L[], say: (l: L) => Promise<ArrayBuffer | string>): Promise<ArrayBuffer | string> {
  const out: (ArrayBuffer | string)[] = new Array(lines.length);
  let i = 0;
  await Promise.all([0, 1].map(async () => { while (i < lines.length) { const k = i++; out[k] = await say(lines[k]); } }));
  const bad = out.find((x) => typeof x === 'string'); if (bad) return bad as string;
  const bufs = out as ArrayBuffer[], n = bufs.reduce((s, x) => s + x.byteLength, 0), u = new Uint8Array(n);
  let o = 0; for (const x of bufs) { u.set(new Uint8Array(x), o); o += x.byteLength; }
  return u.buffer;
}

// 🎙️ ElevenLabs (free 10.000 ký tự/tháng, không cần thẻ): giọng gần người thật nhất. Giọng Anh-Anh có sẵn: Alice (nữ), Daniel (nam, giọng phát thanh).
const EL: Record<'gb' | 'us' | 'au', { f: string; m: string }> = {
  gb: { f: env.ELEVENLABS_VOICE_F || 'Xb7hH8MSUJpSbSDYk0k2', m: env.ELEVENLABS_VOICE_M || 'onwK4e9ZLuTAKqWW03F9' },
  us: { f: 'EXAVITQu4vr4xnSDxMaL', m: 'nPczCjzI2devNBz1zQrb' },
  au: { f: env.ELEVENLABS_VOICE_F || 'Xb7hH8MSUJpSbSDYk0k2', m: 'IKne3meq5aSn9XLyUdCD' },
};
async function elevenTTS(lines: L[], accent: string): Promise<Response | string> {
  const V = EL[isUS(accent) ? 'us' : isAU(accent) ? 'au' : 'gb'];
  const r = await perTurn(lines, async (l) => {
    const x = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${V[l.g]}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      // multilingual_v2: ổn định, đọc đúng chữ nhất; nghỉ ngắn cuối mỗi lượt như băng thật
      body: JSON.stringify({ text: l.text + ' <break time="0.4s" />', model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true } }),
    });
    return x.ok ? x.arrayBuffer() : `elevenlabs: ${x.status} ${(await x.text()).slice(0, 140)}`;
  });
  return typeof r === 'string' ? r : audio(r, 'audio/mpeg', 'elevenlabs');
}

// 🎙️ Cartesia Sonic (free 20.000 ký tự/tháng, không cần thẻ). Tự chọn giọng Anh-Anh nam/nữ từ thư viện giọng (hoặc đặt CARTESIA_VOICE_F/M).
let cvoices: Promise<Record<string, string>> | null = null;
function cartesiaVoices(): Promise<Record<string, string>> {
  return (cvoices ??= fetch('https://api.cartesia.ai/voices?limit=100', { headers: { 'X-API-Key': env.CARTESIA_API_KEY!, 'Cartesia-Version': '2025-04-16' } })
    .then((r) => r.json()).then((d) => {
      const list: { id: string; name?: string; description?: string; gender?: string; language?: string }[] = Array.isArray(d) ? d : d.data || [];
      const pick = (re: RegExp, g: 'f' | 'm') => list.find((v) => (v.language || 'en').startsWith('en') && re.test(`${v.name} ${v.description}`) && (v.gender ? (g === 'f' ? /fem|woman/i : /^male|^masc|man\b/i).test(v.gender) : (g === 'f' ? /\b(woman|female|lady|girl)\b/i : /\b(man|male|guy|gentleman)\b/i).test(`${v.description}`)))?.id || '';
      return { gbf: pick(/brit|\buk\b|english accent|london/i, 'f'), gbm: pick(/brit|\buk\b|english accent|london/i, 'm'), usf: pick(/americ/i, 'f'), usm: pick(/americ/i, 'm'), auf: pick(/austral/i, 'f'), aum: pick(/austral/i, 'm') };
    }).catch(() => { cvoices = null; return {}; }));
}
async function cartesiaTTS(lines: L[], accent: string): Promise<Response | string> {
  const vs = await cartesiaVoices(), reg = isUS(accent) ? 'us' : isAU(accent) ? 'au' : 'gb';
  const id = (g: 'f' | 'm') => (g === 'f' ? env.CARTESIA_VOICE_F : env.CARTESIA_VOICE_M) || vs[reg + g] || vs['gb' + g];
  if (!id('f') || !id('m')) return 'cartesia: không tìm được giọng Anh (đặt CARTESIA_VOICE_F / CARTESIA_VOICE_M)';
  const r = await perTurn(lines, async (l) => {
    const x = await fetch('https://api.cartesia.ai/tts/bytes', {
      method: 'POST', headers: { 'X-API-Key': env.CARTESIA_API_KEY!, 'Cartesia-Version': '2025-04-16', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model_id: env.CARTESIA_MODEL || 'sonic-2', transcript: l.text, voice: { mode: 'id', id: id(l.g) }, language: 'en', output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 } }),
    });
    return x.ok ? x.arrayBuffer() : `cartesia: ${x.status} ${(await x.text()).slice(0, 140)}`;
  });
  return typeof r === 'string' ? r : audio(r, 'audio/mpeg', 'cartesia');
}

// 🎙️ Gemini TTS (free, ít lượt): 1 lần gọi đọc cả hội thoại 2 giọng
async function geminiTTS(lines: L[], accent: string): Promise<Response | string> {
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
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY! },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig } }),
      });
      if (!r.ok) { last = `gemini: ${r.status} ${model}`; if (r.status === 404 || r.status === 429 || r.status >= 500) continue; return last + ' ' + (await r.text()).slice(0, 140); }
      const d = await r.json(), part = d?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data: string } }) => p.inlineData);
      if (!part) { last = `gemini: no audio ${model}`; continue; }
      const rate = +((part.inlineData.mimeType || '').match(/rate=(\d+)/)?.[1] || 24000);
      return audio(wav(Uint8Array.from(atob(part.inlineData.data), (c) => c.charCodeAt(0)), rate).buffer as ArrayBuffer, 'audio/wav', 'gemini');
    } catch (e) { last = `gemini: ${(e as Error).message}`; }
  }
  return last;
}
// 🎙️ Deepgram Aura (tặng 200 USD ≈ 6 triệu ký tự, không cần thẻ, không hết hạn): giọng rõ, đọc chính xác số / tên.
// Tự chọn giọng Anh-Anh (hoặc Úc/Mỹ theo đề) từ danh sách model; đặt DEEPGRAM_VOICE_F / DEEPGRAM_VOICE_M để chọn tay.
let dvoices: Promise<Record<string, string>> | null = null;
function deepgramVoices(): Promise<Record<string, string>> {
  return (dvoices ??= fetch('https://api.deepgram.com/v1/models', { headers: { Authorization: 'Token ' + env.DEEPGRAM_API_KEY } }).then((r) => r.json()).then((d) => {
    type M = { canonical_name?: string; name?: string; architecture?: string; languages?: string[]; metadata?: { accent?: string; tags?: string[] } };
    const list: M[] = (d.tts || []).filter((m: M) => /^aura-2-.*-en$/.test(m.canonical_name || ''));
    const pick = (acc: RegExp, g: 'f' | 'm') => list.find((m) => acc.test(m.metadata?.accent || '') && (g === 'f' ? /fem|woman/i : /\bmasc|\bman\b/i).test((m.metadata?.tags || []).join(' ')))?.canonical_name || '';
    return { gbf: pick(/brit|english/i, 'f'), gbm: pick(/brit|english/i, 'm'), auf: pick(/austral/i, 'f'), aum: pick(/austral/i, 'm'), usf: pick(/americ/i, 'f'), usm: pick(/americ/i, 'm') };
  }).catch(() => { dvoices = null; return {}; }));
}
async function deepgramTTS(lines: L[], accent: string): Promise<Response | string> {
  const vs = await deepgramVoices(), reg = isUS(accent) ? 'us' : isAU(accent) ? 'au' : 'gb';
  const id = (g: 'f' | 'm') => (g === 'f' ? env.DEEPGRAM_VOICE_F : env.DEEPGRAM_VOICE_M) || vs[reg + g] || vs['gb' + g] || (g === 'f' ? 'aura-2-pandora-en' : 'aura-2-draco-en');
  const r = await perTurn(lines, async (l) => {
    const x = await fetch(`https://api.deepgram.com/v1/speak?model=${id(l.g)}&encoding=mp3`, {
      method: 'POST', headers: { Authorization: 'Token ' + env.DEEPGRAM_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: l.text }),
    });
    return x.ok ? x.arrayBuffer() : `deepgram: ${x.status} ${(await x.text()).slice(0, 140)}`;
  });
  return typeof r === 'string' ? r : audio(r, 'audio/mpeg', 'deepgram');
}
const RUN: Record<string, (l: L[], a: string) => Promise<Response | string>> = { elevenlabs: elevenTTS, deepgram: deepgramTTS, cartesia: cartesiaTTS, azure: azureTTS, gemini: geminiTTS };
