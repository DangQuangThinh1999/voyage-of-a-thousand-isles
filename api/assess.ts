// Vercel Function: POST /api/assess — chấm một bài NÓI dài theo chủ đề, hoặc bài VIẾT IELTS (kind: 'writing') (Gemini): điểm 4 tiêu chí IELTS,
// từng câu sai (câu gốc → câu sửa → loại lỗi → giải thích), từ vựng đã dùng / nên dùng, bài đã sửa, bài mẫu nâng cấp.
import { sealed } from './_seal.js';
import { gemini, guard, json, wholeBands, wholeResp } from './_gemini.js';

const SYSTEM = `Bạn là giám khảo IELTS Speaking và giáo viên tiếng Anh cho người Việt. Chấm bài NÓI dài của người học (chữ do máy nhận giọng nói, có thể thiếu dấu câu và đôi chỗ nghe nhầm; đừng trừ điểm dấu câu/viết hoa, và nếu một từ rõ ràng do máy nghe nhầm thì ghi chú "có thể do máy nghe nhầm").
Chấm đúng theo mô tả band IELTS, công bằng, so với trình độ mục tiêu.
QUY TẮC CHỮ MÁY NGHE (rất quan trọng): chữ của người học là do MÁY NGHE chép lại nên có thể nghe nhầm từ đồng âm/gần âm (vd 'hometown' → 'home town', 'hobby' → 'happy', 'job' → 'jog'). Trước khi chấm, hiểu câu trả lời theo nghĩa HỢP NGỮ CẢNH câu hỏi nhất: nếu có từ gần âm làm câu hợp với câu hỏi thì coi người học đã nói từ đó. KHÔNG kết luận lạc đề / không hiểu câu hỏi / sai ngữ pháp chỉ vì 1–2 từ có thể do máy nghe nhầm; chỉ ghi lỗi khi chắc chắn là người học nói sai.
- bands: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy — mỗi tiêu chí là SỐ NGUYÊN 0–9 như giám khảo thật (band descriptors chỉ có band nguyên; 0.5 chỉ có ở điểm tổng) + comment_vi cụ thể, có trích ví dụ từ bài. Pronunciation không chấm được từ chữ, bỏ qua (app tự thêm từ độ rõ giọng nói).
- overall: trung bình 3 tiêu chí, làm tròn tới 0.5 gần nhất.
- errors: liệt kê TẤT CẢ lỗi, từng câu: original (nguyên văn câu có lỗi), corrected (câu đã sửa), type (một trong: tense, agreement, article, preposition, word order, word choice, word form, plural, missing word, extra word, collocation, other), type_vi (tên loại lỗi tiếng Việt), explain_vi (giải thích dễ hiểu vì sao sai và quy tắc đúng).
- used_vocab: các từ trong danh sách gợi ý mà người học đã dùng đúng. missed_vocab: từ gợi ý chưa dùng.
- upgrade_vocab: 5 từ/cụm nâng cao thay cho từ đơn giản người học đã dùng (w, ipa Anh /.../, vi, replaces, example).
- corrected: toàn bộ bài đã sửa lỗi nhưng giữ ý và văn phong người học.
- model: bài mẫu nâng cấp lên khoảng 1 band cao hơn, giữ ý chính của người học.
- strengths_vi: 2–3 điểm mạnh. next_vi: 3 việc cụ thể cần luyện tiếp.`;

const SYSTEM_W = `Bạn là giám khảo IELTS Writing và giáo viên tiếng Anh cho người Việt. Chấm bài VIẾT theo đúng mô tả band công khai của IELTS (public band descriptors), công bằng, nghiêm như giám khảo thật.
- bands: đúng 4 tiêu chí theo thứ tự: "Task Achievement" (Task 1) hoặc "Task Response" (Task 2), "Coherence and Cohesion", "Lexical Resource", "Grammatical Range and Accuracy" — mỗi tiêu chí là SỐ NGUYÊN 0–9 (band descriptors chỉ có band nguyên; 0.5 chỉ có ở điểm tổng) + comment_vi cụ thể, trích ví dụ từ bài.
- Task 1 (thang TA theo band descriptors 2023): band 7 cần overview RÕ về xu hướng/khác biệt/giai đoạn chính; band 6 có overview, thông tin chọn lọc phù hợp; band 5 kể chi tiết máy móc, KHÔNG có overview rõ, có thể thiếu số liệu minh hoạ → KHÔNG có overview thì TA tối đa 5. Kiểm tra số liệu đúng với dữ liệu biểu đồ được cung cấp, có so sánh; không nêu ý kiến cá nhân. Task 2: trả lời đủ mọi phần của đề, quan điểm rõ ràng xuyên suốt, ý được phát triển và có ví dụ.
- Thiếu số từ tối thiểu → trừ TA/TR tương ứng mức thiếu như giám khảo thật và nói rõ trong comment_vi.
- Lạc đề theo band descriptors: trả lời tối thiểu / lệch hướng (tangential) → TA/TR tối đa 4; không phần nào của đề được trả lời đủ / hiểu sai đề → 3; nội dung gần như không liên quan đề → 2; hoàn toàn không liên quan hoặc ≤ 20 từ → band 1 cho CẢ 4 tiêu chí.
- KHÔNG tính các câu/cụm chép lại nguyên văn từ đề vào số từ và vào điểm ngôn ngữ. Đoạn văn học thuộc (memorised, không gắn với đề) bị trừ điểm như descriptors.
- overall: trung bình 4 tiêu chí, làm tròn tới 0.5 gần nhất.
- errors: liệt kê TẤT CẢ lỗi, từng câu: original (nguyên văn câu có lỗi), corrected, type (tense, agreement, article, preposition, word order, word choice, word form, plural, missing word, extra word, collocation, punctuation, other), type_vi, explain_vi.
- used_vocab, missed_vocab: để mảng rỗng.
- upgrade_vocab: 5 từ/cụm học thuật thay cho từ đơn giản người học đã dùng (w, ipa Anh /.../, vi, replaces, example).
- corrected: toàn bài đã sửa lỗi, giữ ý và bố cục người học. model: bài nâng cấp cao hơn khoảng 1 band, giữ ý chính, đủ số từ.
- strengths_vi: 2–3 điểm mạnh. next_vi: 3 việc cụ thể cần luyện tiếp.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    overall: { type: 'NUMBER' },
    bands: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, band: { type: 'NUMBER' }, comment_vi: { type: 'STRING' } }, required: ['name', 'band', 'comment_vi'] } },
    errors: { type: 'ARRAY', items: { type: 'OBJECT', properties: { original: { type: 'STRING' }, corrected: { type: 'STRING' }, type: { type: 'STRING' }, type_vi: { type: 'STRING' }, explain_vi: { type: 'STRING' } }, required: ['original', 'corrected', 'type', 'type_vi', 'explain_vi'] } },
    used_vocab: { type: 'ARRAY', items: { type: 'STRING' } },
    missed_vocab: { type: 'ARRAY', items: { type: 'STRING' } },
    upgrade_vocab: { type: 'ARRAY', items: { type: 'OBJECT', properties: { w: { type: 'STRING' }, ipa: { type: 'STRING' }, vi: { type: 'STRING' }, replaces: { type: 'STRING' }, example: { type: 'STRING' } }, required: ['w', 'ipa', 'vi', 'replaces', 'example'] } },
    corrected: { type: 'STRING' }, model: { type: 'STRING' },
    strengths_vi: { type: 'ARRAY', items: { type: 'STRING' } }, next_vi: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['overall', 'bands', 'errors', 'used_vocab', 'missed_vocab', 'upgrade_vocab', 'corrected', 'model', 'strengths_vi', 'next_vi'],
};

/** ✍️ Lộ trình 1-1 (chế độ HỌC): thêm nghĩa câu ví dụ của từ nâng cấp + bản dịch bài mẫu */
const SCHEMA_L = JSON.parse(JSON.stringify(SCHEMA));
SCHEMA_L.properties.upgrade_vocab.items.properties.example_vi = { type: 'STRING' };
SCHEMA_L.properties.upgrade_vocab.items.required.push('example_vi');
SCHEMA_L.properties.model_vi = { type: 'STRING' };
SCHEMA_L.required.push('model_vi');
const LEARN = (min: number) => `
CHẾ ĐỘ HỌC (bài viết hằng ngày của người học trình độ A2, mục tiêu học thêm từ và câu hay; vẫn chấm band trung thực như trên):
- upgrade_vocab: 6–8 mục. replaces = NGUYÊN VĂN từ/cụm ĐƠN GIẢN người học ĐÃ dùng trong bài (vd "very good", "a lot of", "think", "bad"); w = từ/cụm tốt hơn, ĐÚNG nghĩa trong ngữ cảnh đó, thông dụng mức B1–B2 (không quá hàn lâm, không hiếm), ưu tiên collocation tự nhiên Anh-Anh; ipa của w; vi; example = câu của chính người học viết lại có dùng w (đúng ngữ pháp 100%); example_vi = dịch câu đó.
- model: bài mẫu DÀI KHOẢNG ${Math.min(Math.max(Math.round(min * 1.5) + 20, 100), 330)} từ (dài hơn bài người học để học thêm), giữ ý chính và bố cục của người học rồi PHÁT TRIỂN thêm lý do, ví dụ, chi tiết; câu rõ ràng mức B1 (cao hơn bài khoảng 1 band), dùng TẤT CẢ từ trong upgrade_vocab và đánh dấu mỗi chỗ dùng bằng **từ** (2 dấu sao). Chia đoạn bằng xuống dòng nếu đề cần.
- model_vi: dịch cả bài mẫu sang tiếng Việt tự nhiên (không có dấu **).`;

/** Chuẩn IELTS: mỗi tiêu chí là band NGUYÊN; overall = trung bình làm tròn tới 0.5 (AI lỡ cho 5.5 ở 1 tiêu chí thì sửa lại) */
export const whole = (r: Response) => wholeResp(r, (d) => wholeBands(d, 'bands', 'overall'));

async function POST_(req: Request): Promise<Response> {
  const bad = await guard(req, 40); if (bad) return bad;
  let b: { clips?: { audio?: string; mime?: string; label?: string }[]; audio?: string; mime?: string; task?: string; text?: string; cefr?: string; vocab?: string[]; seconds?: number; kind?: string; minWords?: number; data?: string; learn?: boolean };
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const text = String(b.text || '').slice(0, 6000);
  // 🗣️ Thi thử Speaking: AI NGHE các bản ghi (Part 2 long turn + Part 3), tự chép lời và chấm đủ 4 tiêu chí như giám khảo
  if (b.kind === 'speaking-test') {
    const clips = (Array.isArray(b.clips) ? b.clips : []).slice(0, 6).map((c) => ({ mimeType: String(c.mime || '').split(';')[0], data: typeof c.audio === 'string' ? c.audio : '', label: String(c.label || '').slice(0, 300) }))
      .filter((c) => /^audio\/[a-z0-9.+-]+$/i.test(c.mimeType) && c.data);
    if (!clips.length || clips.reduce((a, c) => a + c.data.length, 0) > 4_000_000) return json({ error: 'bad_audio' }, 400);
    const user = `Bài thi Speaking. Các file ghi âm gửi kèm theo đúng thứ tự:\n${clips.map((c, i) => `${i + 1}. ${c.label}`).join('\n')}\nTrình độ mục tiêu: ${String(b.cefr || 'B1').slice(0, 4)}.`;
    return whole(await gemini(SYSTEM_T, user, SCHEMA, 0.2, false, 60_000, 120_000, clips.map(({ mimeType, data }) => ({ mimeType, data }))));
  }
  if (text.trim().split(/\s+/).length < 5) return json({ error: 'too_short' }, 400);
  if (b.kind === 'writing') {
    const min = Number(b.minWords) || 250, wc = text.trim().split(/\s+/).length;
    const task = String(b.task || ''), daily = b.learn && !/Task\s*[12]/i.test(task);
    // bài luyện hằng ngày (kể chuyện, giới thiệu…): không phải đề IELTS đầy đủ → không chấm như Task 1 biểu đồ
    const uw = `${daily ? `Bài viết luyện tập hằng ngày (đoạn văn ngắn theo đề, KHÔNG phải đề IELTS Task 1/Task 2 đầy đủ: tiêu chí 1 gọi là "Task Response", chấm mức đáp ứng đề), yêu cầu khoảng ${min} từ` : `Writing Task ${min <= 150 ? 1 : 2}, yêu cầu tối thiểu ${min} từ`}; bài có ${wc} từ.
Đề: ${task.slice(0, 1200)}${b.data ? `\nDữ liệu biểu đồ (để kiểm tra số liệu): ${String(b.data).slice(0, 2000)}` : ''}
Bài viết: "${text}"`;
    return whole(await gemini(SYSTEM_W + (b.learn ? LEARN(min) : ''), uw, b.learn ? SCHEMA_L : SCHEMA, 0.2, true));
  }
  const user = `Trình độ mục tiêu: ${String(b.cefr || 'A2').slice(0, 4)}.
Đề: ${String(b.task || '').slice(0, 600)}
Từ vựng gợi ý: ${(Array.isArray(b.vocab) ? b.vocab : []).slice(0, 12).join(', ')}
Thời gian nói: ${Math.round(Number(b.seconds) || 0)} giây.
Bài nói (máy nghe được): "${text}"`;
  // có FILE GHI ÂM → Gemini nghe thật và chấm thêm Pronunciation (tiêu chí thứ 4) như giám khảo; không có → 3 tiêu chí (app tự ước lượng P)
  const mime = String(b.mime || '').split(';')[0], audio = typeof b.audio === 'string' && /^audio\/[a-z0-9.+-]+$/i.test(mime) && b.audio.length < 4_000_000 ? b.audio : '';
  if (audio) {
    const r = await gemini(SYSTEM + SYSTEM_P, user + '\n(Có kèm file ghi âm bài nói này.)', SCHEMA, 0.2, false, 40_000, 80_000, { mimeType: mime, data: audio });
    if (r.ok) return whole(r); // Gemini không nhận file (định dạng / quá tải) → chấm theo chữ như cũ, không làm hỏng lượt chấm
  }
  return whole(await gemini(SYSTEM, user, SCHEMA, 0.2, true));
}
/** Thi thử Speaking: chỉ có âm thanh → AI nghe, chép lời, chấm 4 tiêu chí */
const SYSTEM_T = `Bạn là giám khảo IELTS Speaking được đào tạo, chấm bài thi Speaking của người Việt từ CÁC FILE GHI ÂM (Part 2 long turn + câu trả lời Part 3), nghiêm và công bằng theo band descriptors công khai của IELTS.
- Nghe kỹ từng file, tự chép lại lời người học (giữ nguyên lỗi). File im lặng / không phải tiếng Anh → chấm thấp tương ứng và nói rõ.
- bands: đúng 4 tiêu chí theo thứ tự "Fluency and Coherence", "Lexical Resource", "Grammatical Range and Accuracy", "Pronunciation" — mỗi tiêu chí SỐ NGUYÊN 0–9 + comment_vi cụ thể có trích dẫn lời người học. Pronunciation chấm từ ÂM THANH (âm cuối, /θ ð ʃ ʒ/, nguyên âm dài/ngắn, trọng âm từ & câu, ngữ điệu, nối âm, độ dễ hiểu), nêu 2–4 từ cụ thể phát âm chưa đúng (→ IPA Anh-Anh).
- Fluency: độ dài lượt nói Part 2 (đủ 1–2 phút chưa), ngập ngừng, tự sửa, từ nối; Part 3: có mở rộng, giải thích, ví dụ không.
- overall: trung bình 4 tiêu chí, làm tròn tới 0.5.
- errors: lỗi trong lời đã chép (original, corrected, type, type_vi, explain_vi). used_vocab, missed_vocab: mảng rỗng.
- upgrade_vocab: 5 từ/cụm nâng cấp. corrected: lời đã chép (gộp các file, ghi "Part 2:", "Part 3 – câu n:") đã sửa lỗi. model: câu trả lời mẫu Part 2 cao hơn khoảng 1 band, giữ ý người học.
- strengths_vi: 2–3 điểm mạnh. next_vi: 3 việc cụ thể cần luyện tiếp.`;
/** Thêm khi có file ghi âm: chấm Pronunciation từ ÂM THANH (không phải từ chữ) */
const SYSTEM_P = `
- CÓ FILE GHI ÂM: nghe kỹ toàn bộ. bands có thêm tiêu chí THỨ 4 "Pronunciation" (số NGUYÊN 0–9) chấm theo band descriptors IELTS từ ÂM THANH: phát âm từng âm (âm cuối, /θ ð ʃ ʒ/, nguyên âm dài/ngắn), trọng âm từ, trọng âm câu, ngữ điệu, nối âm, độ dễ hiểu và mức ảnh hưởng của giọng Việt. comment_vi của Pronunciation nêu 2–4 TỪ CỤ THỂ phát âm chưa đúng (từ → cách đọc đúng IPA Anh-Anh) và 1 mẹo sửa. overall: trung bình 4 tiêu chí.
- Dùng âm thanh để hiểu đúng lời người học nếu chữ máy nghe bị sai; không trừ điểm ngữ pháp vì lỗi của máy nghe.`;

// 🔒 che nội dung gửi/nhận (api/_seal.ts)
export const POST = sealed(POST_);
