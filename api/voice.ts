// Vercel Function: POST /api/voice — đọc bài nghe bằng GIỌNG AI THẦN KINH (Gemini TTS) cho giống đề IELTS:
// hội thoại 2 người 2 giọng (nam/nữ), giọng Anh/Úc/Mỹ theo đề, tốc độ tự nhiên, đúng trọng âm, nối âm, ngữ điệu.
// body: { lines: [{ g: 'f'|'m', text }], accent?: string }  →  audio/wav. Trình duyệt lưu lại (Cache API) nên nghe lại không tốn lượt.
import { sealed } from './_seal.js';
import { guard, json } from './_gemini.js';

const MODELS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts', 'gemini-2.5-pro-preview-tts'];
const VOICE = { f: 'Kore', m: 'Charon' } as const;
/** GET /api/voice → cho biết đang cấu hình giọng nào (để kiểm tra, không lộ khoá) */
async function GET_(): Promise<Response> {
  const now = Date.now();
  return json({ order: ENGINES, engines: ENGINES.map((e) => ({ id: e, on: on(e), resting: (rest[e] || 0) > now })) });
}
const ACCENT: [RegExp, string][] = [[/austral/i, 'Australian'], [/americ|\bus\b|usa|canad/i, 'North American'], [/india/i, 'Indian'], [/zealand/i, 'New Zealand'], [/irish|ireland/i, 'Irish'], [/scot/i, 'Scottish']];

/** PCM 16-bit mono → WAV */
function wav(pcm: Uint8Array, rate = 24000): Uint8Array {
  const h = new DataView(new ArrayBuffer(44)), w = (o: number, s: string) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h.buffer), 0); out.set(pcm, 44); return out;
}

async function POST_(req: Request): Promise<Response> {
  // giọng đọc không trừ lượt AI của người học (cost 0), chỉ giới hạn chống lạm dụng theo IP
  const bad = await guard(req, 300, 0); if (bad) return bad;
  let b: { lines?: { g?: string; text?: string }[]; accent?: string; engine?: string; kind?: string; audio?: string; mime?: string; ctx?: string; target?: string };
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  if (b.kind === 'stt') return stt(b);
  const lines = (b.lines || []).map((l) => ({ g: l.g === 'm' ? 'm' : 'f', text: String(l.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500) })).filter((l) => l.text).slice(0, 24) as { g: 'f' | 'm'; text: string }[];
  if (!lines.length || lines.reduce((a, l) => a + l.text.length, 0) > 3000) return json({ error: 'bad_text', msg: 'Đoạn quá dài — trình duyệt tự chia nhỏ (≤22 câu, ≤2400 ký tự)' }, 400);
  const accent = (ACCENT.find(([re]) => re.test(b.accent || '')) || [null, 'British (Southern British English)'])[1];
  // Thứ tự do người học nghe so sánh và chọn (2026-12-12): Gemini → ElevenLabs (nối âm, trọng âm giống băng IELTS nhất)
  // → Deepgram → Cartesia. Mọi file đều qua máy nghe kiểm tra đúng chữ; giọng hết lượt tự chuyển giọng sau.
  // Giọng nào hết lượt / lỗi thì nghỉ 10 phút, chuyển giọng sau. engine = tên 1 giọng để thử riêng (trang Quản lý).
  let chain: string[] = b.engine ? [b.engine] : ENGINES.filter((e) => on(e) && Date.now() >= (rest[e] || 0));
  // Đọc lại để KIỂM TRA: máy nghe (Deepgram) chép lại file vừa tạo, so từng chữ với bài. Thừa / thiếu / sai chữ → đọc lại bằng giọng sau.
  // (đã đo: cụm ngắn / từ đơn giọng AI hay tự thêm chữ, vd "boat trip, which" → "level at boat trip which")
  const toks = lines.flatMap((l) => l.text.split(/\s+/).filter(Boolean)), short = toks.length <= 4, tiny = toks.length <= 2;
  // Ưu tiên Gemini cho MỌI thứ (từ đơn, câu, bài) — người học chọn 2026-12-27. Từ đơn: Gemini → Deepgram → ElevenLabs → Deepgram lần 2.
  // KHÔNG còn đường "tin luôn" không kiểm tra: đã đo Deepgram thỉnh thoảng trả file IM LẶNG (vd "general") hoặc đọc lệch âm đầu (figure → bigger).
  if (tiny && !b.engine) chain = [...chain.filter((e) => e === 'gemini'), ...chain.filter((e) => e === 'deepgram'), ...chain.filter((e) => e !== 'deepgram' && e !== 'gemini'), ...chain.filter((e) => e === 'deepgram')];
  else if (short && chain.length && !b.engine) chain.push(chain[0]);
  if (!b.engine && !tiny && chain.includes('deepgram')) chain.push('deepgram'); // tất cả chưa đạt → Deepgram thử lại 1 lần (lệch 1 chữ thường là ngẫu nhiên)
  const tol = Math.floor(toks.length / 10);
  let last = '', best: { r: Response; buf: ArrayBuffer; err: number; times: string } | null = null;
  for (const e of chain) {
    const r = await RUN[e]?.(lines, accent).catch((x: Error) => `${e}: ${x.message}`);
    if (r && typeof r !== 'string') {
      const buf = await r.arrayBuffer(), chk = await check(buf, r.headers.get('Content-Type') || 'audio/mpeg', toks);
      if (!chk) return withTimes(r, buf, r.headers.get('X-Voice-Words') || '', -1); // không kiểm tra được (thiếu Deepgram) → dùng luôn
      const times = r.headers.get('X-Voice-Words') || chk.times; // mốc của chính giọng đọc (nếu có) chính xác hơn máy nghe
      if (!chk.heard) { last += (last ? ' | ' : '') + `${e}: im lặng`; continue; } // file không có tiếng → bỏ, không bao giờ phát
      if (!best || chk.err < best.err) best = { r, buf, err: chk.err, times };
      if (chk.err <= tol) break; // đúng (câu ≤ 9 chữ: phải đúng 100%; dài hơn cho máy nghe lệch ≤ 1 chữ / 10 chữ)
      last += (last ? ' | ' : '') + `${e}: sai ${chk.err} chữ`;
      continue;
    }
    last += (last ? ' | ' : '') + (r || `${e}: không có`);
    if (/: (401|402|403|429)\b|quota|limit/i.test(r || '')) rest[e] = Date.now() + 10 * 60e3;
  }
  if (best) return withTimes(best.r, best.buf, best.times, best.err, best.err <= tol);
  return json({ error: 'tts_busy', detail: last, msg: 'Giọng AI đang bận, dùng giọng máy tạm thời.' }, 503);
}

type L = { g: 'f' | 'm'; text: string };
/** Gắn thời điểm từng chữ (X-Voice-Words: "bắt đầu,kết thúc" tính bằng 1/100 giây, mỗi chữ của bài 1 cặp, cách nhau ;) */
/** X-Voice-Ok: 1 = máy nghe xác nhận đọc đúng → trình duyệt được LƯU lâu dài; không có = chỉ dùng tạm (lần sau tải lại) */
function withTimes(r: Response, buf: ArrayBuffer, times: string, err: number, ok = false): Response {
  const h = new Headers(r.headers); if (times) h.set('X-Voice-Words', times); h.set('X-Voice-Check', String(err)); if (ok) h.set('X-Voice-Ok', '1');
  return new Response(buf, { headers: h });
}
const nk = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, '').replace(/^'+|'+$/g, '');
const near = (a: string, b: string) => { if (a === b) return true; if (Math.min(a.length, b.length) < 7) return false; /* từ ngắn (speak, read…) phải khớp tuyệt đối */ let d = 0, i = 0, j = 0; while (i < a.length || j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return true; };
/** Máy nghe chép lại file giọng → số chữ sai (thừa + thiếu + khác) và thời điểm từng chữ của bài */
async function check(buf: ArrayBuffer, type: string, toks: string[]): Promise<{ err: number; times: string; heard: number } | null> {
  if (!env.DEEPGRAM_API_KEY) return null;
  // đơn vị so: chữ có gạch nối tách ra (twenty-second → twenty second), giữ chỉ số chữ gốc
  const U: { w: string; t: number }[] = []; toks.forEach((t, i) => t.split(/[-–—]/).map(nk).filter(Boolean).forEach((w) => U.push({ w, t: i })));
  const q = new URLSearchParams({ model: 'nova-3', language: 'en', numerals: 'false', smart_format: 'false', punctuate: 'false' });
  // gợi ý cho máy nghe CHỈ tên riêng / số (Quang Thinh, Hue…). Từ thường KHÔNG gợi ý: gợi ý làm máy nghe "nghe ra" đúng chữ
  // dù giọng đọc sai (vd "speak" đọc lệch vẫn được chấm đúng) → để máy nghe nghe thật mới bắt được lỗi phát âm.
  if (U.length <= 2) U.forEach((u) => q.append('keyterm', u.w)); // từ đơn: gợi ý luôn (không gợi ý thì máy nghe hay ra rỗng)
  else if (U.length <= 12) [...new Set(toks.filter((t) => /^[A-Z0-9]/.test(t.replace(/^[^A-Za-z0-9]+/, '')) && !/^(I|A|The|She|He|It|We|They|You|My|Her|His|Our|Their|This|That|There|What|When|Where|Why|How|Who|In|On|At|If|But|And|So)$/.test(t.replace(/[^A-Za-z0-9']/g, ''))).flatMap((t) => t.split(/[-–—]/).map(nk)).filter(Boolean))].forEach((w) => q.append('keyterm', w));
  try {
    const r = await fetch('https://api.deepgram.com/v1/listen?' + q, { method: 'POST', headers: { Authorization: 'Token ' + env.DEEPGRAM_API_KEY, 'Content-Type': type }, body: buf });
    if (!r.ok) return null;
    const d = await r.json(), H: { w: string; s: number; e: number }[] = (d?.results?.channels?.[0]?.alternatives?.[0]?.words || []).flatMap((x: { word: string; start: number; end: number }) => x.word.split(/[-–]/).map(nk).filter(Boolean).map((w) => ({ w, s: x.start, e: x.end })));
    // so khớp kiểu Levenshtein: U (bài) với H (máy nghe được)
    const n = U.length, m = H.length, D = Array.from({ length: n + 1 }, (_, i) => Float64Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (near(U[i - 1].w, H[j - 1].w) ? 0 : 1));
    const S = new Array(toks.length).fill(-1), E = new Array(toks.length).fill(-1);
    for (let i = n, j = m; i > 0 || j > 0;) {
      if (i && j && D[i][j] === D[i - 1][j - 1] + (near(U[i - 1].w, H[j - 1].w) ? 0 : 1)) { const t = U[i - 1].t; S[t] = S[t] < 0 ? H[j - 1].s : Math.min(S[t], H[j - 1].s); E[t] = Math.max(E[t], H[j - 1].e); i--; j--; }
      else if (i && D[i][j] === D[i - 1][j] + 1) i--; else j--;
    }
    // chữ không khớp được (dấu câu…) → nội suy giữa 2 chữ bên cạnh
    for (let t = 0; t < toks.length; t++) if (S[t] < 0) { let p = t - 1; while (p >= 0 && E[p] < 0) p--; let q2 = t + 1; while (q2 < toks.length && S[q2] < 0) q2++; S[t] = p >= 0 ? E[p] : 0; E[t] = q2 < toks.length ? S[q2] : (p >= 0 ? E[p] : 0); }
    return { heard: m, err: D[n][m], times: S.map((s, t) => `${Math.round(s * 100)},${Math.round(E[t] * 100)}`).join(';') };
  } catch { return null; }
}
const VN = ['Vietnam', 'Vietnamese', 'Hanoi', 'Hue', 'Da Nang', 'Ho Chi Minh City', 'Saigon', 'Hai Phong', 'Can Tho', 'Nha Trang', 'Hoi An', 'Da Lat', 'Ha Long', 'Phu Quoc', 'Vung Tau', 'Tet', 'pho', 'banh mi', 'ao dai', 'Lan', 'Linh', 'Mai', 'Nam', 'Minh', 'Huong', 'Trang', 'Thinh'];
const STOP = new Set('about above after again also because been before being below between both could does doing down during each from further have having here into itself just more most much myself other over really same should some such than that their them then there these they this those through under until very what when where which while with would your yours describe explain tell talk think thing things like people'.split(' '));
/** kind 'stt': máy chủ (Deepgram nova-3) chép lại GIỌNG NGƯỜI HỌC — chính xác hơn máy nghe của trình duyệt.
 *  ctx (câu hỏi đề) → gợi ý các từ nội dung của câu hỏi để máy nghe hiểu ĐÚNG NGỮ CẢNH (hometown, hobby, tên riêng…).
 *  target (câu mẫu cần đọc theo) → KHÔNG gợi ý (chỉ tên riêng) để vẫn bắt được lỗi phát âm thật. */
async function stt(b: { audio?: string; mime?: string; ctx?: string; target?: string }): Promise<Response> {
  if (!env.DEEPGRAM_API_KEY) return json({ error: 'no_stt' }, 503);
  const raw = String(b.audio || ''); if (!raw || raw.length > 2_600_000) return json({ error: 'bad_audio' }, 400);
  const buf = Buffer.from(raw, 'base64'), mime = /^audio\/[\w.+-]+$/.test(String(b.mime)) ? String(b.mime) : 'audio/webm';
  const q = new URLSearchParams({ model: 'nova-3', language: 'en', smart_format: 'true', punctuate: 'true', numerals: 'false', filler_words: 'false' });
  const ctx = String(b.ctx || '').slice(0, 400), target = String(b.target || '').slice(0, 400);
  const toks = (target || ctx).match(/[A-Za-z][A-Za-z'-]*/g) || [];
  const names = target ? toks.filter((t, i) => i > 0 && /^[A-Z]/.test(t) && !/^I$/.test(t)) : toks.filter((t) => t.length >= 4 && !STOP.has(t.toLowerCase()));
  [...new Set(names.map((t) => t.toLowerCase()))].slice(0, 20).forEach((t) => q.append('keyterm', t));
  // người học Việt hay nói tên quê / món ăn / tên người Việt → máy nghe dễ chép thành chữ Anh (Hue → Hugh, Lan → Lynn)
  if (!target) VN.forEach((t) => q.append('keyterm', t));
  try {
    const r = await fetch('https://api.deepgram.com/v1/listen?' + q, { method: 'POST', headers: { Authorization: 'Token ' + env.DEEPGRAM_API_KEY, 'Content-Type': mime }, body: buf });
    if (!r.ok) return json({ error: 'stt_fail', status: r.status }, 502);
    const d = await r.json(), a = d?.results?.channels?.[0]?.alternatives?.[0];
    return json({ text: String(a?.transcript || '').trim(), conf: Number(a?.confidence) || 0 });
  } catch { return json({ error: 'stt_fail' }, 502); }
}
const ENGINES = ['gemini', 'elevenlabs', 'deepgram', 'cartesia'] as const;
const rest: Record<string, number> = {};
const env = process.env;
function on(e: string) {
  return e === 'elevenlabs' ? !!env.ELEVENLABS_API_KEY : e === 'deepgram' ? !!env.DEEPGRAM_API_KEY : e === 'cartesia' ? !!env.CARTESIA_API_KEY : !!env.GEMINI_API_KEY;
}
const audio = (buf: ArrayBuffer, type: string, engine: string) => new Response(buf, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=604800', 'X-Voice-Engine': engine } });
const isUS = (a: string) => /north american|canad/i.test(a), isAU = (a: string) => /austral|zealand/i.test(a);

/** Đọc từng lượt thoại bằng giọng nam/nữ rồi nối MP3 (MP3 nối trực tiếp được), tối đa 2 lượt gọi song song */
async function perTurn(lines: L[], say: (l: L) => Promise<ArrayBuffer | string>): Promise<ArrayBuffer | string> {
  const out: (ArrayBuffer | string)[] = new Array(lines.length);
  let i = 0;
  await Promise.all([0, 1].map(async () => { while (i < lines.length) { const k = i++; out[k] = await say(lines[k]); } }));
  const bad = out.find((x) => typeof x === 'string'); if (bad) return bad as string;
  // bỏ thẻ ID3 đầu mỗi đoạn (trừ đoạn đầu) để nối MP3 liền mạch, không bị tiếng lạ giữa các lượt
  const bufs = (out as ArrayBuffer[]).map((b, k) => { const a = new Uint8Array(b); if (k && a[0] === 0x49 && a[1] === 0x44 && a[2] === 0x33) { const sz = ((a[6] & 127) << 21) | ((a[7] & 127) << 14) | ((a[8] & 127) << 7) | (a[9] & 127); return a.subarray(10 + sz); } return a; });
  const n = bufs.reduce((s, x) => s + x.byteLength, 0), u = new Uint8Array(n);
  let o = 0; for (const x of bufs) { u.set(x, o); o += x.byteLength; }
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
  const body = (t: string) => JSON.stringify({ text: t, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: +(env.ELEVENLABS_SPEED || 0.95) } });
  // 1 câu: lấy kèm mốc thời gian từng ký tự (with-timestamps) → mốc từng chữ chính xác để cắt cụm
  if (lines.length === 1) {
    const x = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${V[lines[0].g]}/with-timestamps?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json' }, body: body(lines[0].text),
    });
    if (!x.ok) return `elevenlabs: ${x.status} ${(await x.text()).slice(0, 140)}`;
    const d = await x.json(), al = d.alignment as { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } | undefined;
    if (!d.audio_base64) return 'elevenlabs: no audio';
    const res = audio(Uint8Array.from(atob(d.audio_base64), (c) => c.charCodeAt(0)).buffer as ArrayBuffer, 'audio/mpeg', 'elevenlabs');
    if (al?.characters?.join('') === lines[0].text) {
      // ký tự → chữ (tách theo khoảng trắng như phía trình duyệt)
      const T: string[] = []; let st = -1, en = 0;
      al.characters.forEach((c, i) => { if (/\s/.test(c)) { if (st >= 0) T.push(`${Math.round(st * 100)},${Math.round(en * 100)}`); st = -1; } else { if (st < 0) st = al.character_start_times_seconds[i]; en = al.character_end_times_seconds[i]; } });
      if (st >= 0) T.push(`${Math.round(st * 100)},${Math.round(en * 100)}`);
      if (T.length === lines[0].text.split(/\s+/).filter(Boolean).length) res.headers.set('X-Voice-Words', T.join(';'));
    }
    return res;
  }
  const r = await perTurn(lines, async (l) => {
    const x = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${V[l.g]}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: body(l.text),
    });
    return x.ok ? x.arrayBuffer() : `elevenlabs: ${x.status} ${(await x.text()).slice(0, 140)}`;
  });
  return typeof r === 'string' ? r : audio(r, 'audio/mpeg', 'elevenlabs');
}

// 🎙️ Cartesia Sonic-3 (free 20.000 ký tự/tháng, không cần thẻ; sonic-2 đã ngừng). Giọng Anh-Anh Cora/Clive, đề Úc/Mỹ tự chọn giọng bản xứ (hoặc đặt CARTESIA_VOICE_F/M).
let cvoices: Promise<Record<string, string>> | null = null;
// Giọng Anh-Anh rõ ràng, mạch lạc nhất (đã nghe thử): Cora (nữ, articulate), Clive (nam, measured, giọng nội dung giáo dục)
const CART_DEF: Record<string, string> = { gbf: 'c46cf1f6-49a1-4d67-9a57-ff859a4046d3', gbm: 'b24f41fd-00a3-4cd8-992a-a0c9f13f3ef1' };
function cartesiaVoices(): Promise<Record<string, string>> {
  const get = (g: string) => fetch(`https://api.cartesia.ai/voices?limit=100&gender=${g}`, { headers: { 'X-API-Key': env.CARTESIA_API_KEY!, 'Cartesia-Version': '2025-04-16' } }).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : d.data || []) as { id: string; country?: string; accents?: { locale?: string; is_native?: boolean }[] }[]);
  return (cvoices ??= Promise.all([get('feminine'), get('masculine')]).then(([F, M]) => {
    const pick = (L: typeof F, cc: string) => L.find((v) => v.country === cc && (v.accents || []).some((x) => x.is_native && x.locale?.startsWith('en')))?.id || '';
    return { ...CART_DEF, auf: pick(F, 'AU'), aum: pick(M, 'AU'), usf: pick(F, 'US'), usm: pick(M, 'US') };
  }).catch(() => { cvoices = null; return CART_DEF; }));
}
async function cartesiaTTS(lines: L[], accent: string): Promise<Response | string> {
  const vs = await cartesiaVoices(), reg = isUS(accent) ? 'us' : isAU(accent) ? 'au' : 'gb';
  const id = (g: 'f' | 'm') => (g === 'f' ? env.CARTESIA_VOICE_F : env.CARTESIA_VOICE_M) || vs[reg + g] || vs['gb' + g];
  // câu / đoạn ngắn: lấy kèm MỐC THỜI GIAN TỪNG CHỮ do chính giọng đọc tạo (chính xác tuyệt đối) → cắt cụm đúng từng khung
  if (lines.length === 1 && lines[0].text.length <= 600) {
    const x = await fetch('https://api.cartesia.ai/tts/sse', {
      method: 'POST', headers: { 'X-API-Key': env.CARTESIA_API_KEY!, 'Cartesia-Version': '2025-04-16', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model_id: env.CARTESIA_MODEL || 'sonic-3', transcript: lines[0].text, voice: { mode: 'id', id: id(lines[0].g) }, language: 'en', generation_config: { speed: +(env.CARTESIA_SPEED || 0.65) }, output_format: { container: 'raw', encoding: 'pcm_s16le', sample_rate: 44100 }, add_timestamps: true }),
    });
    if (!x.ok) return `cartesia: ${x.status} ${(await x.text()).slice(0, 140)}`;
    const ev = (await x.text()).split('\n').filter((l) => l.startsWith('data:')).map((l) => { try { return JSON.parse(l.slice(5)); } catch { return {}; } });
    const pcm = ev.filter((e) => e.type === 'chunk' && e.data).map((e) => Uint8Array.from(atob(e.data), (c) => c.charCodeAt(0)));
    const W: { w: string; s: number; e: number }[] = ev.filter((e) => e.type === 'timestamps' && e.word_timestamps).flatMap((e) => e.word_timestamps.words.map((w: string, i: number) => ({ w, s: e.word_timestamps.start[i], e: e.word_timestamps.end[i] })));
    // 0,2 giây im lặng đầu file: loa/tai nghe kịp "thức dậy" → chữ đầu (vd "In") không bị nhỏ rồi mới to dần
    const PAD = Math.round(0.2 * 44100) * 2, n = pcm.reduce((a, c) => a + c.length, 0), all = new Uint8Array(PAD + n); let o = PAD; for (const c of pcm) { all.set(c, o); o += c.length; }
    if (!n) return 'cartesia: no audio';
    const toks = lines[0].text.split(/\s+/).filter(Boolean), res = audio(wav(all, 44100).buffer as ArrayBuffer, 'audio/wav', 'cartesia');
    if (W.length === toks.length) res.headers.set('X-Voice-Words', W.map((w) => `${Math.round(w.s * 100) + 20},${Math.round(w.e * 100) + 20}`).join(';'));
    return res;
  }
    const r = await perTurn(lines, async (l) => {
    const x = await fetch('https://api.cartesia.ai/tts/bytes', {
      method: 'POST', headers: { 'X-API-Key': env.CARTESIA_API_KEY!, 'Cartesia-Version': '2025-04-16', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model_id: env.CARTESIA_MODEL || 'sonic-3', transcript: l.text, voice: { mode: 'id', id: id(l.g) }, language: 'en', generation_config: { speed: +(env.CARTESIA_SPEED || 0.65) }, output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 } }),
    });
    return x.ok ? x.arrayBuffer() : `cartesia: ${x.status} ${(await x.text()).slice(0, 140)}`;
  });
  return typeof r === 'string' ? r : audio(r, 'audio/mpeg', 'cartesia');
}

// 🎙️ Gemini TTS (free, ít lượt): 1 lần gọi đọc cả hội thoại 2 giọng
async function geminiTTS(lines: L[], accent: string): Promise<Response | string> {
  const genders = [...new Set(lines.map((l) => l.g))], LABEL = { f: 'Woman', m: 'Man' };
  let style = `Read this aloud exactly as an official IELTS Listening test recording. Speakers have a natural ${accent} accent, speak at a natural conversational pace (not slow, not rushed), with correct word stress, natural sentence stress, connected speech and linking between words, and natural intonation. Do not add or change any words.`;
  const one = lines.length === 1 && lines[0].text.split(/\s+/).length <= 2;
  if (one) style = `Say the following English word clearly, once, exactly like a Cambridge dictionary pronunciation recording, in a natural ${accent} accent, with the correct word stress. Say only this word, nothing before or after it.`;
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
/** Từ đơn: viết hoa chữ đầu + dấu chấm → Deepgram đọc trọn âm đầu (đã đo 19/30 → 25/30 đúng) */
const dgText = (t: string) => (t.split(/\s+/).length <= 2 && !/[.!?]$/.test(t) ? t[0].toUpperCase() + t.slice(1) + '.' : t);
async function deepgramTTS(lines: L[], accent: string): Promise<Response | string> {
  const vs = await deepgramVoices(), reg = isUS(accent) ? 'us' : isAU(accent) ? 'au' : 'gb';
  const id = (g: 'f' | 'm') => (g === 'f' ? env.DEEPGRAM_VOICE_F : env.DEEPGRAM_VOICE_M) || vs[reg + g] || vs['gb' + g] || (g === 'f' ? 'aura-2-pandora-en' : 'aura-2-draco-en');
  const r = await perTurn(lines, async (l) => {
    const x = await fetch(`https://api.deepgram.com/v1/speak?model=${id(l.g)}&encoding=mp3&speed=${env.DEEPGRAM_SPEED || 1}`, {
      method: 'POST', headers: { Authorization: 'Token ' + env.DEEPGRAM_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: dgText(l.text) }),
    });
    return x.ok ? x.arrayBuffer() : `deepgram: ${x.status} ${(await x.text()).slice(0, 140)}`;
  });
  return typeof r === 'string' ? r : audio(r, 'audio/mpeg', 'deepgram');
}
const RUN: Record<string, (l: L[], a: string) => Promise<Response | string>> = { elevenlabs: elevenTTS, deepgram: deepgramTTS, cartesia: cartesiaTTS, gemini: geminiTTS };

// 🔒 che nội dung gửi/nhận (api/_seal.ts)
export const GET = sealed(GET_);
export const POST = sealed(POST_);
