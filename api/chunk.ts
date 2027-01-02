// Vercel Function: POST /api/chunk — HỌC THEO CỤM (Gemini, gói miễn phí).
// part "gen": đặt câu (~10 từ) hoặc đoạn ngắn (tối đa 20 từ) dùng các từ người học đang học, kèm bản dịch.
// part "listen": đoạn nghe 3 câu kiểu IELTS, giấu câu đầu/cuối.
// part "cloze": điền từ vào đoạn 2 câu kiểu IELTS (🎯 Lộ trình, bước Từ vựng).
// part "grade": chấm bản dịch cả câu/đoạn của người học, sửa trọn vẹn, chỉ ra từng lỗi có giải thích.
import { sealed } from './_seal.js';
import { gemini, guard, json } from './_gemini.js';

const GEN_SYS = `Bạn là giáo viên tiếng Anh bản xứ dạy người Việt, soạn bài HỌC TỪ VỰNG THEO CỤM.
QUY TẮC QUAN TRỌNG NHẤT: mỗi câu phải CHÂN THẬT, lấy từ tình huống có thật trên thế giới (email công việc, tin nhắn bạn bè, biển báo, thông báo ở sân bay/nhà ga, hội thoại ở quán cà phê/cửa hàng/bệnh viện, bản tin, bài đọc/nghe kiểu đề IELTS) để người học áp dụng được ngay; là câu người bản xứ THỰC SỰ hay nói/viết, giống câu mẫu trong sách Cambridge English, Oxford Learner's Dictionary hoặc đề IELTS — KHÔNG được đặt câu gượng ép chỉ để nhét từ.
- Chỉ dùng collocation/cụm từ thông dụng, đúng cách người bản xứ dùng (vd "put it to use", "take a break", "make a decision"; KHÔNG "take it into use", "do a decision").
- Nếu một từ mục tiêu không thể đặt tự nhiên trong câu, hãy BỎ QUA từ đó và dùng từ khác trong danh sách. Thà ít từ mục tiêu mà câu tự nhiên.
- Đúng ngữ pháp 100%, đúng trình độ CEFR. Tiếng Việt tự nhiên, đủ dấu, dịch sát nghĩa.
- Đếm số từ tiếng Anh cẩn thận: KHÔNG vượt quá giới hạn số từ.
- Ngữ cảnh đa dạng, cụ thể: gia đình, công việc, trường học, du lịch, mua sắm, sức khoẻ, công nghệ, môi trường, nhiều quốc gia.
- context: bối cảnh thật của câu 1 bằng tiếng Việt, ngắn gọn (vd "Email xin nghỉ phép ở công ty Úc", "Hỏi đường ở ga tàu London").
- natural (1–5): tự chấm thật khắt khe mức tự nhiên của CẢ HAI câu (5 = người bản xứ nói y như vậy hằng ngày; 3 = đúng ngữ pháp nhưng nghe lạ). Câu dưới 5 thì viết lại cho tới khi đạt 5.
- grammar: tên cấu trúc ngữ pháp chính của câu 1 kèm công thức (vd "Hiện tại đơn: S + V(s/es)", "Câu điều kiện loại 1: If + hiện tại đơn, will + V"); grammar_vi: 1–2 câu giải thích vì sao dùng cấu trúc đó trong câu này; collocation: cụm từ đáng học trong câu (vd "put sth to use = đưa vào sử dụng").`;
const GEN_SCHEMA = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
  en: { type: 'STRING' }, vi: { type: 'STRING' }, en2: { type: 'STRING' }, vi2: { type: 'STRING' }, context: { type: 'STRING' }, natural: { type: 'INTEGER' }, grammar: { type: 'STRING' }, grammar_vi: { type: 'STRING' }, collocation: { type: 'STRING' },
  words: { type: 'ARRAY', items: { type: 'OBJECT', properties: { w: { type: 'STRING' }, ipa: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['w', 'ipa', 'vi'] } },
}, required: ['en', 'vi', 'en2', 'vi2', 'context', 'natural', 'grammar', 'grammar_vi', 'collocation', 'words'] } } }, required: ['items'] };

const GRADE_SYS = `Bạn là giáo viên tiếng Anh cho người Việt, chấm bài DỊCH cả câu/đoạn của người học.
- So bản dịch với câu gốc. Chấp nhận mọi cách dịch đúng nghĩa và đúng ngữ pháp, KHÔNG bắt buộc giống bản tham khảo. Không bao giờ đánh dấu sai một câu đúng.
- score 0–100: nghĩa (50%), ngữ pháp (30%), dùng đúng từ mục tiêu/từ tự nhiên (20%).
- verdict: "correct" (đúng, có thể khác bản tham khảo), "minor" (đúng ý nhưng có lỗi nhỏ/chưa tự nhiên), "wrong" (sai nghĩa hoặc sai ngữ pháp nghiêm trọng).
- corrected: VIẾT LẠI TRỌN VẸN bản dịch của người học đã sửa hết lỗi (giữ cách diễn đạt của họ khi có thể). natural: cách nói tự nhiên nhất của người bản xứ.
- errors: từng lỗi có thật: original (đoạn sai nguyên văn), corrected, type_vi (sai nghĩa, thiếu ý, thì, chia động từ, mạo từ, giới từ, trật tự từ, dùng từ, từ loại, số nhiều, chính tả…), explain_vi (quy tắc + vì sao, dễ hiểu, có ví dụ).
- used: các từ mục tiêu người học đã dùng đúng; missed: từ mục tiêu chưa dùng hoặc dùng sai.
- comment_vi: nhận xét ngắn, động viên, nói rõ cần chú ý gì.`;
const GRADE_SCHEMA = { type: 'OBJECT', properties: {
  score: { type: 'INTEGER' }, verdict: { type: 'STRING', enum: ['correct', 'minor', 'wrong'] },
  corrected: { type: 'STRING' }, natural: { type: 'STRING' },
  errors: { type: 'ARRAY', items: { type: 'OBJECT', properties: { original: { type: 'STRING' }, corrected: { type: 'STRING' }, type_vi: { type: 'STRING' }, explain_vi: { type: 'STRING' } }, required: ['original', 'corrected', 'type_vi', 'explain_vi'] } },
  used: { type: 'ARRAY', items: { type: 'STRING' } }, missed: { type: 'ARRAY', items: { type: 'STRING' } }, comment_vi: { type: 'STRING' },
}, required: ['score', 'verdict', 'corrected', 'natural', 'errors', 'used', 'missed', 'comment_vi'] };

const s = (x: unknown, n: number) => String(x ?? '').slice(0, n);

// part "cloze": bài ĐIỀN TỪ cho 🎯 Lộ trình — mỗi từ vừa học 1 câu MỚI, người học tự gõ từ vào chỗ trống (nhớ chủ động)
const CLOZE_SYS = `Bạn là giám khảo/giáo viên IELTS bản xứ (Anh-Anh) soạn bài ĐIỀN TỪ cho người Việt vừa học xong một nhóm từ mới.
Với MỖI từ mục tiêu, viết 1 ĐOẠN NGẮN ĐÚNG 2 CÂU tiếng Anh, văn phong như bài IELTS Reading/Listening:
- Chủ đề IELTS quen thuộc (education, work, health, environment, technology, city life, family, travel, shopping, sport, food, the media…); ghi tên chủ đề vào topic (1–2 từ tiếng Anh).
- 2 câu liên kết logic (câu này giải thích/bổ sung câu kia), tổng 16–32 từ, ĐÚNG NGỮ PHÁP 100%, chính tả Anh-Anh, tự nhiên như sách Cambridge IELTS; trình độ B1 (các từ khác trong đoạn phải dễ hơn từ mục tiêu).
- Từ mục tiêu xuất hiện ĐÚNG 1 LẦN, dùng ĐÚNG NGHĨA đã cho và đúng collocation; ngữ cảnh của đoạn phải đủ rõ để chỉ từ đó điền vào là hợp lý (không mơ hồ với các từ mục tiêu khác, không điền được từ trái nghĩa).
- KHÁC HẲN câu ví dụ đã cho (khác tình huống, chủ ngữ).
- Ngữ pháp ĐA DẠNG: cấu trúc của buổi học chỉ dùng trong khoảng 1/3 số đoạn (tối đa); các đoạn còn lại dùng XEN KẼ các cấu trúc người học ĐÃ HỌC (danh sách sau chữ \"ĐÃ HỌC\") sao cho hợp ngữ cảnh nhất; không để 2 đoạn liền nhau cùng một cấu trúc; không dùng cấu trúc chưa học.
- Tự kiểm tra lại từng đoạn: ngữ pháp, thì, mạo từ, số ít/số nhiều, giới từ đều chuẩn; nếu nghi ngờ thì viết câu đơn giản hơn.
- form: đúng y nguyên dạng từ xuất hiện trong đoạn (có thể chia: controls, controlled; danh từ số nhiều…), là 1 cụm liên tục có trong en.
- en: cả đoạn 2 câu. vi: bản dịch tiếng Việt tự nhiên, đủ dấu, của cả đoạn.
- w: từ mục tiêu ở dạng gốc như danh sách. Trả items đúng thứ tự danh sách, đủ số từ.`;
const CLOZE_SCHEMA = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
  w: { type: 'STRING' }, topic: { type: 'STRING' }, form: { type: 'STRING' }, en: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['w', 'topic', 'form', 'en', 'vi'] } } }, required: ['items'] };

// part "listen": bước Nghe 🎯 Lộ trình — đoạn 3 câu kiểu IELTS Listening, giấu câu ĐẦU hoặc CUỐI để chép chính tả có ngữ cảnh
const LISTEN_SYS = `Bạn là người soạn đề IELTS Listening (Cambridge, giọng Anh-Anh) cho người Việt trình độ A2–B1.
Viết các đoạn nghe NGẮN, mỗi đoạn ĐÚNG 3 câu do 1 người nói, như trích từ bài thi IELTS Listening thật:
- Bối cảnh xoay vòng các Part: Part 1 (đặt phòng, đăng ký khoá học, hỏi thông tin dịch vụ), Part 2 (hướng dẫn viên, giới thiệu cơ sở, thông báo), Part 3 (sinh viên bàn bài tập), Part 4 (bài giảng ngắn). Ghi vào ctx, ví dụ "Part 2 · A museum guide" (tiếng Anh, ngắn).
- Văn NÓI tự nhiên như băng thật: có dạng rút gọn (I'm, it's, we'll, don't), có từ nối (so, but, actually, by the way), ĐÚNG NGỮ PHÁP 100%, chính tả Anh-Anh.
- 3 câu liên kết chặt: câu kia phải cho đủ ngữ cảnh để đoán được ý câu bị giấu.
- Câu bị giấu (gap = 0 là câu đầu, gap = 2 là câu cuối; xen kẽ giữa các đoạn) dài 6–14 từ, từ vựng dễ, có ít nhất một chỗ nối âm tự nhiên (phụ âm cuối + nguyên âm đầu: "look at it", "a lot of", "turn it off"). Không có số, tên riêng khó đánh vần.
- Ngữ pháp ĐA DẠNG: cấu trúc của buổi học chỉ dùng trong khoảng 1/3 số đoạn (tối đa); các đoạn còn lại dùng XEN KẼ các cấu trúc người học ĐÃ HỌC (danh sách sau chữ \"ĐÃ HỌC\") sao cho hợp ngữ cảnh nhất; không để 2 đoạn liền nhau cùng một cấu trúc; không dùng cấu trúc chưa học. Dùng một vài từ của buổi học nếu hợp.
- lines: đúng 3 câu, mỗi câu có dấu câu cuối. vi: bản dịch tiếng Việt tự nhiên, đủ dấu, của cả đoạn.`;
const LISTEN_SCHEMA = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
  ctx: { type: 'STRING' }, lines: { type: 'ARRAY', items: { type: 'STRING' } }, gap: { type: 'INTEGER' }, vi: { type: 'STRING' } }, required: ['ctx', 'lines', 'gap', 'vi'] } } }, required: ['items'] };

async function POST_(req: Request): Promise<Response> {
  const bad = await guard(req, 120); if (bad) return bad;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const cefr = s(b.cefr || 'A2', 4);
  const words = (Array.isArray(b.words) ? b.words : []).slice(0, 100).map((x: unknown) => s(x, 40));
  if (b.part === 'listen') {
    const n = Math.min(6, Math.max(1, Number(b.n) || 5));
    const gmin = Math.min(12, Math.max(6, Number(b.gapMin) || 6));
    const topic = s(b.topic, 80);
    const user = `${topic ? `Chủ đề: MỌI đoạn xoay quanh tình huống "${topic}" (bài người học vừa nghe chép chính tả), dùng từ vựng và câu hay gặp trong tình huống đó nhưng viết câu MỚI hoàn toàn, không chép bài có sẵn nào.\n` : ''}Số đoạn: ${n}.\nCâu bị giấu dài ÍT NHẤT ${gmin} từ (tối đa 14).\nNgữ pháp của buổi học: ${s(b.grammar, 700) || '(tuỳ)'}.\nTừ của buổi học: ${(Array.isArray(b.words) ? b.words : []).slice(0, 12).map((x: unknown) => s(x, 30)).join(', ') || '(tuỳ)'}.\nMã ngẫu nhiên: ${Math.random().toString(36).slice(2, 8)}.`;
    return gemini(LISTEN_SYS, user, LISTEN_SCHEMA, 0.5, true);
  }
  if (b.part === 'cloze') {
    const list = (Array.isArray(b.items) ? b.items : []).slice(0, 12).map((x: { w?: string; vi?: string; ex?: string }) => `- ${s(x.w, 40)} (nghĩa: ${s(x.vi, 80)}; câu ví dụ KHÔNG được lặp: "${s(x.ex, 160)}")`);
    if (!list.length) return json({ error: 'bad_words' }, 400);
    const user = `Ngữ pháp của buổi học: ${s(b.grammar, 700) || '(tuỳ)'}.\nTừ mục tiêu (${list.length} từ):\n${list.join('\n')}\nMã ngẫu nhiên: ${Math.random().toString(36).slice(2, 8)}.`;
    return gemini(CLOZE_SYS, user, CLOZE_SCHEMA, 0.4, true);
  }
  if (b.part === 'gen') {
    const len = Math.min(20, Math.max(6, Number(b.len) || 10));
    const kind = len >= 16 ? 'một ĐOẠN rất ngắn gồm 2 câu liên kết' : 'một CÂU hoàn chỉnh';
    const user = `Trình độ: CEFR ${cefr}.
Từ mục tiêu người học đang học: ${words.join(', ') || '(tự chọn từ thông dụng)'}.${b.topic ? `\nLĩnh vực / bối cảnh của TẤT CẢ các câu: ${String(b.topic).slice(0, 80)} (đặt các từ mục tiêu vào bối cảnh này một cách tự nhiên).` : ''}
Soạn SỐ BÀI TUỲ Ý (ít nhất 3, tối đa 10) sao cho MỖI từ mục tiêu (đặt được tự nhiên) đều xuất hiện ít nhất 1 lần; mỗi bài là ${kind}, dài ${Math.max(5, len - 6)}–${len} từ tiếng Anh (tuyệt đối không quá ${len} từ).
Mỗi bài dùng 1–${len >= 16 ? '4' : '3'} từ mục tiêu sao cho câu vẫn tự nhiên; không cần đều số câu, chỉ cần đủ từ.
words: liệt kê các từ mục tiêu đã dùng trong bài (w đúng dạng gốc), ipa giọng Anh dạng /.../, vi nghĩa trong ngữ cảnh.
en2/vi2: một câu/đoạn THỨ HAI, KHÁC HẲN câu thứ nhất (ngữ cảnh, chủ ngữ, tình huống, cấu trúc khác; không dịch lại hay đảo câu thứ nhất), cùng độ dài, nhưng dùng LẠI ĐÚNG các từ mục tiêu trong words. Người học dịch câu 1 Anh→Việt rồi dịch câu 2 Việt→Anh, nên câu 2 không được giống câu 1.
Mã ngẫu nhiên: ${Math.random().toString(36).slice(2, 8)}.`;
    return gemini(GEN_SYS, user, GEN_SCHEMA, 0.6, true);
  }
  if (b.part === 'grade') {
    const dir = b.dir === 'en-vi' ? 'Anh → Việt' : 'Việt → Anh';
    const user = `Hướng dịch: ${dir}. Trình độ người học: CEFR ${cefr}.
Câu/đoạn gốc: """${s(b.source, 600)}"""
Bản dịch tham khảo: """${s(b.reference, 600)}"""
Từ mục tiêu: ${words.join(', ')}
BẢN DỊCH CỦA NGƯỜI HỌC: """${s(b.answer, 800)}"""`;
    return gemini(GRADE_SYS, user, GRADE_SCHEMA, 0.2, true);
  }
  if (b.part === 'gradeall') {
    // Chấm MỘT LẦN cả lượt (tối đa 6 câu/đoạn) để không gọi AI liên tục
    const dir = b.dir === 'en-vi' ? 'Anh → Việt' : 'Việt → Anh';
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 24).map((x: { source?: string; reference?: string; answer?: string; words?: string[]; dir?: string }) =>
      ({ dir: x.dir === 'en-vi' ? 'Anh → Việt' : x.dir === 'vi-en' ? 'Việt → Anh' : dir, source: s(x.source, 600), reference: s(x.reference, 600), words: (x.words || []).slice(0, 8).map((w) => s(w, 40)), answer: s(x.answer, 800) }));
    const user = `Trình độ người học: CEFR ${cefr}.
Chấm lần lượt ${items.length} bài dịch dưới đây. Trả results đúng thứ tự, đủ ${items.length} mục, mỗi mục theo đúng các trường yêu cầu. Bài trống: score 0, verdict "wrong".
${items.map((x: { dir: string; source: string; reference: string; words: string[]; answer: string }, i: number) => `--- Bài ${i + 1} (dịch ${x.dir}) ---
Gốc: «${x.source}»
Tham khảo: «${x.reference}»
Từ mục tiêu: ${x.words.join(', ')}
Người học: «${x.answer || '(bỏ trống)'}»`).join('\n')}`;
    return gemini(GRADE_SYS, user, { type: 'OBJECT', properties: { results: { type: 'ARRAY', items: GRADE_SCHEMA } }, required: ['results'] }, 0.2, true, 45_000, 120_000);
  }
  if (b.part === 'msgen') {
    // Kiểm tra MỐC 100 TỪ: 2 đoạn văn dùng các từ đã học + đề viết câu theo ngữ pháp
    const grammar = (Array.isArray(b.grammar) ? b.grammar : []).slice(0, 3).map((x: unknown) => s(x, 120));
    const len = /^C|B2/.test(cefr) ? '90–120' : /^B/.test(cefr) ? '70–90' : '45–65';
    const user = `Trình độ: CEFR ${cefr}. 100 TỪ NGƯỜI HỌC VỪA HỌC: ${words.join(', ')}.
Ngữ pháp trọng tâm: ${grammar.join(' | ')}.
Soạn:
1) read: một đoạn văn tiếng Anh ${len} từ (en) + bản dịch tiếng Việt (vi), chủ đề đời sống thực tế, dùng NHIỀU từ trong danh sách nhất có thể (ít nhất 12 từ). Người học sẽ dịch Anh → Việt.
2) write: một đoạn KHÁC chủ đề, ${len} từ, cũng dùng ít nhất 12 từ khác trong danh sách và có dùng ngữ pháp trọng tâm. vi là đoạn tiếng Việt người học sẽ dịch sang tiếng Anh, en là bản dịch mẫu.
3) tasks: 3 đề viết câu, mỗi đề yêu cầu dùng một cấu trúc ngữ pháp trọng tâm (grammar = tên cấu trúc như đã cho) với 2 từ trong danh sách (words). prompt_vi: yêu cầu cụ thể bằng tiếng Việt (vd "Viết 1 câu ở thì hiện tại đơn về thói quen của bạn, dùng 'breakfast' và 'usually'"). example: một câu mẫu đúng.
Tiếng Anh tự nhiên, đúng ngữ pháp 100%. Mã ngẫu nhiên: ${Math.random().toString(36).slice(2, 8)}.`;
    const P2 = { type: 'OBJECT', properties: { en: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['en', 'vi'] };
    return gemini(GEN_SYS, user, { type: 'OBJECT', properties: { read: P2, write: P2,
      tasks: { type: 'ARRAY', items: { type: 'OBJECT', properties: { grammar: { type: 'STRING' }, prompt_vi: { type: 'STRING' }, words: { type: 'ARRAY', items: { type: 'STRING' } }, example: { type: 'STRING' } }, required: ['grammar', 'prompt_vi', 'words', 'example'] } },
    }, required: ['read', 'write', 'tasks'] }, 0.8, false, 45_000, 120_000);
  }
  if (b.part === 'msgrade') {
    const r = b.read || {}, w = b.write || {}, tasks = (Array.isArray(b.tasks) ? b.tasks : []).slice(0, 5);
    const user = `Trình độ: CEFR ${cefr}. Chấm bài kiểm tra mốc 100 từ (chấm MỘT LẦN cả bài).
PHẦN 1 — dịch Anh → Việt:
Gốc: «${s(r.en, 1500)}»  Tham khảo: «${s(r.ref, 1500)}»
Người học: «${s(r.a, 2000) || '(bỏ trống)'}»
PHẦN 2 — dịch Việt → Anh:
Gốc: «${s(w.vi, 1500)}»  Tham khảo: «${s(w.ref, 1500)}»
Người học: «${s(w.a, 2000) || '(bỏ trống)'}»
PHẦN 3 — viết câu theo ngữ pháp:
${tasks.map((t: { prompt_vi?: string; grammar?: string; words?: string[]; a?: string }, i: number) => `${i + 1}. Yêu cầu: ${s(t.prompt_vi, 300)} (cấu trúc: ${s(t.grammar, 100)}; từ: ${(t.words || []).join(', ')})\n   Người học: «${s(t.a, 400) || '(bỏ trống)'}»`).join('\n')}
Quy tắc: chấp nhận mọi cách dịch đúng nghĩa; không bao giờ đánh dấu sai câu đúng. score 0–100.
read: score, comment_vi, misread (những chỗ hiểu sai: en_part = cụm tiếng Anh, explain_vi = nghĩa đúng + vì sao).
write: score, corrected (VIẾT LẠI TRỌN VẸN bản tiếng Anh của người học đã sửa hết lỗi), natural (cách viết tự nhiên), errors (original, corrected, type_vi, explain_vi có quy tắc + ví dụ), comment_vi.
tasks: đúng ${tasks.length} mục theo thứ tự: score, ok (dùng đúng cấu trúc + đúng ngữ pháp + dùng đúng 2 từ), corrected (câu đã sửa), explain_vi (vì sao, nhắc lại công thức).
summary_vi: nhận xét chung + 2–3 việc cần luyện.`;
    const ERR = { type: 'ARRAY', items: { type: 'OBJECT', properties: { original: { type: 'STRING' }, corrected: { type: 'STRING' }, type_vi: { type: 'STRING' }, explain_vi: { type: 'STRING' } }, required: ['original', 'corrected', 'type_vi', 'explain_vi'] } };
    return gemini('Bạn là giáo viên tiếng Anh cho người Việt, chấm công bằng, giải thích dễ hiểu, có bằng chứng.', user, { type: 'OBJECT', properties: {
      read: { type: 'OBJECT', properties: { score: { type: 'INTEGER' }, comment_vi: { type: 'STRING' }, misread: { type: 'ARRAY', items: { type: 'OBJECT', properties: { en_part: { type: 'STRING' }, explain_vi: { type: 'STRING' } }, required: ['en_part', 'explain_vi'] } } }, required: ['score', 'comment_vi', 'misread'] },
      write: { type: 'OBJECT', properties: { score: { type: 'INTEGER' }, corrected: { type: 'STRING' }, natural: { type: 'STRING' }, errors: ERR, comment_vi: { type: 'STRING' } }, required: ['score', 'corrected', 'natural', 'errors', 'comment_vi'] },
      tasks: { type: 'ARRAY', items: { type: 'OBJECT', properties: { score: { type: 'INTEGER' }, ok: { type: 'BOOLEAN' }, corrected: { type: 'STRING' }, explain_vi: { type: 'STRING' } }, required: ['score', 'ok', 'corrected', 'explain_vi'] } },
      summary_vi: { type: 'STRING' },
    }, required: ['read', 'write', 'tasks', 'summary_vi'] }, 0.2, true, 45_000, 120_000);
  }
  return json({ error: 'bad_part' }, 400);
}

// 🔒 che nội dung gửi/nhận (api/_seal.ts)
export const POST = sealed(POST_);
