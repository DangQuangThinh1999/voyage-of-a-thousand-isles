// Vercel Function: POST /api/gen — tạo bài luyện MỚI mỗi lần (Gemini, gói miễn phí) theo kỹ năng, cấp độ, chủ đề IELTS.
// kind: reading | listening | speaking | writing. Đáp án phải có căn cứ trong bài; giải thích bằng tiếng Việt.
import { sealed } from './_seal.js';
import { gemini, guard, json } from './_gemini.js';
import { db, quotaOn } from './_quota.js';

const BASE = `Bạn là người ra đề IELTS giàu kinh nghiệm, soạn bài cho người Việt luyện thi.
- Viết đúng trình độ CEFR được yêu cầu (từ vựng, độ dài câu, ngữ pháp). A1–A2 dùng câu ngắn, từ thông dụng; B2–C2 dùng văn phong học thuật như đề thật.
- Nội dung thực tế, hiện đại, đúng sự thật, không bịa số liệu gây hiểu lầm; tên người và địa điểm có thể hư cấu.
- Tiếng Việt (vi) tự nhiên, đủ dấu. Mọi đáp án phải suy ra được từ chính bài, không cần kiến thức ngoài.
- Mỗi lần tạo bài khác hẳn: góc nhìn, nhân vật, chi tiết mới.`;

const QUESTION = {
  type: 'OBJECT',
  properties: {
    type: { type: 'STRING', enum: ['mcq', 'tfng', 'gap'] },
    q: { type: 'STRING' }, q_vi: { type: 'STRING' },
    options: { type: 'ARRAY', items: { type: 'STRING' } },
    answer: { type: 'INTEGER' },
    evidence: { type: 'STRING' }, why_vi: { type: 'STRING' },
  },
  required: ['type', 'q', 'q_vi', 'options', 'answer', 'evidence', 'why_vi'],
};
const SENT = { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['en', 'vi'] } };
const VOCAB = { type: 'ARRAY', items: { type: 'OBJECT', properties: { w: { type: 'STRING' }, ipa: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['w', 'ipa', 'vi'] } };

const SPEC: Record<string, { rule: string; schema: unknown }> = {
  reading: {
    rule: `Soạn bài ĐỌC HIỂU kiểu IELTS: đoạn văn (mảng câu, mỗi câu kèm dịch) dài theo trình độ (A1: 6–8 câu ngắn; B1: 10–14 câu; C1–C2: 14–20 câu).
5–7 câu hỏi trộn các dạng: "mcq" (4 lựa chọn), "tfng" (options đúng là ["True","False","Not Given"]), "gap" (câu có ____, 4 lựa chọn từ).
answer là chỉ số (0-based) trong options. evidence là câu nguyên văn trong bài chứa căn cứ (với Not Given: câu gần nhất liên quan). why_vi giải thích ngắn vì sao.
vocab: 6–8 từ/cụm từ đáng học trong bài, có phiên âm Anh (British) dạng /.../.`,
    schema: { type: 'OBJECT', properties: { title: { type: 'STRING' }, passage: SENT, questions: { type: 'ARRAY', items: QUESTION }, vocab: VOCAB }, required: ['title', 'passage', 'questions', 'vocab'] },
  },
  listening: {
    rule: `Soạn bài NGHE kiểu IELTS (hội thoại hoặc độc thoại tự nhiên, có thể có 2 người nói, ghi tên người nói ở đầu câu như "Anna: ...").
script: mảng câu nói kèm dịch (A1: 6–8 câu; B1: 10–12; C1–C2: 12–16). gaps: 3–4 câu lấy từ script với một từ/cụm quan trọng thay bằng ____, kèm đáp án đúng (nhiều cách viết ngăn bằng |) và dịch.
questions: 4–5 câu "mcq" hoặc "tfng" giống phần đọc, evidence là câu trong script.
vocab: 5–7 từ đáng học có phiên âm.`,
    schema: { type: 'OBJECT', properties: { title: { type: 'STRING' }, script: SENT,
      gaps: { type: 'ARRAY', items: { type: 'OBJECT', properties: { sentence: { type: 'STRING' }, answer: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['sentence', 'answer', 'vi'] } },
      questions: { type: 'ARRAY', items: QUESTION }, vocab: VOCAB }, required: ['title', 'script', 'gaps', 'questions', 'vocab'] },
  },
  speaking: {
    rule: `Soạn bộ câu hỏi SPEAKING kiểu IELTS về chủ đề đã cho: part1 (4 câu ngắn về bản thân), part2 (cue card "Describe..." + 4 gợi ý "You should say"), part3 (4 câu thảo luận sâu hơn).
Mỗi câu có dịch. sample: một câu trả lời mẫu cho part1 câu đầu, đúng trình độ, 2–3 câu. useful: 6 cụm từ hữu ích kèm nghĩa.`,
    schema: { type: 'OBJECT', properties: {
      part1: SENT, part2: { type: 'OBJECT', properties: { cue: { type: 'STRING' }, vi: { type: 'STRING' }, points: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['cue', 'vi', 'points'] },
      part3: SENT, sample: { type: 'STRING' }, useful: SENT }, required: ['part1', 'part2', 'part3', 'sample', 'useful'] },
  },
  writing: {
    rule: `Soạn một ĐỀ VIẾT. A1–A2: viết đoạn ngắn đời thường (60–100 từ). B1 trở lên: IELTS Writing Task 2 (250 từ) hoặc Task 1 dạng thư/mô tả (150 từ).
Có prompt (tiếng Anh), vi (dịch), minWords, ideas (4 ý tưởng gợi ý bằng tiếng Việt), useful (6 cụm từ/cấu trúc hữu ích tiếng Anh), outline (dàn ý 4 bước tiếng Việt).`,
    schema: { type: 'OBJECT', properties: { prompt: { type: 'STRING' }, vi: { type: 'STRING' }, minWords: { type: 'INTEGER' }, ideas: { type: 'ARRAY', items: { type: 'STRING' } },
      useful: { type: 'ARRAY', items: { type: 'STRING' } }, outline: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['prompt', 'vi', 'minWords', 'ideas', 'useful', 'outline'] },
  },
};

SPEC.sample = {
  rule: `Viết BÀI MẪU cho đề viết được cung cấp, đúng trình độ đã cho (A1–A2: câu ngắn, từ đơn giản; B1+: đúng chuẩn IELTS, đủ số từ yêu cầu).
sample: bài mẫu tiếng Anh (chia đoạn bằng dòng trống). vi: bản dịch tiếng Việt.
notes: 4–6 ghi chú tiếng Việt vì sao bài tốt (cấu trúc đoạn, từ nối, câu phức, từ vựng hay), mỗi ghi chú trích ví dụ từ bài.
vocab: 5–8 từ/cụm hay trong bài có phiên âm Anh /.../ và nghĩa.`,
  schema: { type: 'OBJECT', properties: { sample: { type: 'STRING' }, vi: { type: 'STRING' }, notes: { type: 'ARRAY', items: { type: 'STRING' } }, vocab: VOCAB }, required: ['sample', 'vi', 'notes', 'vocab'] },
};

async function POST_(req: Request): Promise<Response> {
  const bad = await guard(req, 60); if (bad) return bad;
  let b: { kind?: string; cefr?: string; band?: string; topic?: string; avoid?: string[]; text?: string; words?: { w?: string; pos?: string; vi?: string }[]; items?: { w?: string; ex?: string }[]; w?: string; vi?: string; gram?: string[] };
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  // Câu kiểu đề IELTS Listening cho "Nghe theo cụm": 20 câu mới, đa dạng Section/chủ đề, có đáp án cần ghi + bẫy
  if (b.kind === 'chunks') {
    const avoid = (Array.isArray(b.avoid) ? b.avoid : []).slice(0, 15).map((x) => String(x).slice(0, 90));
    const rule = `Soạn đúng 20 câu NGHE kiểu đề IELTS Listening thật (băng thu âm chính thức, tiếng Anh-Anh tự nhiên, câu nói, không phải câu văn viết):
- Trộn đều: ~7 câu Section 1 (gọi điện, điền form: đánh vần tên kiểu "That's B-R-O-W-N", số điện thoại, mã bưu điện, ngày, giờ, giá, địa chỉ), ~5 Section 2 (độc thoại: tour, cơ sở vật chất, bản đồ, lịch trình), ~4 Section 3 (sinh viên–giảng viên bàn bài tập, nghiên cứu), ~4 Section 4 (bài giảng học thuật).
- Mỗi câu 8–22 từ, chủ đề/tên người/con số/địa điểm KHÁC NHAU, tự nhiên như người bản xứ nói. Ít nhất 6 câu có bẫy IELTS (người nói tự sửa, thông tin cũ/mới, hai con số dễ nhầm, từ đồng nghĩa).
- key: từ/số/cụm (1–3 từ) thí sinh phải ghi, xuất hiện NGUYÊN VĂN trong t. tip: ghi chú bẫy bằng tiếng Việt (bắt buộc với câu có bẫy). vi: dịch tự nhiên, đủ dấu. sec: 1–4.
${avoid.length ? `Không lặp lại các câu sau: ${avoid.join(' | ')}` : ''}
Mã ngẫu nhiên: ${Math.random().toString(36).slice(2, 8)}.`;
    const item = { type: 'OBJECT', properties: { sec: { type: 'INTEGER' }, t: { type: 'STRING' }, vi: { type: 'STRING' }, key: { type: 'STRING' }, tip: { type: 'STRING' } }, required: ['sec', 't', 'vi', 'key'] };
    return gemini(BASE, rule, { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: item } }, required: ['items'] }, 0.95);
  }
  // 📚 Từ mới Lộ trình: mỗi từ 5 câu ví dụ theo 5 TÌNH HUỐNG khác nhau để người học quen cách dùng trước khi tự đặt câu
  if (b.kind === 'wordex') {
    const ws = (Array.isArray(b.words) ? b.words : []).slice(0, 10).map((x) => ({ w: String(x.w || '').slice(0, 40), pos: String(x.pos || '').slice(0, 30), vi: String(x.vi || '').slice(0, 80) })).filter((x) => x.w);
    if (!ws.length) return json({ error: 'bad_words' }, 400);
    const cefr = String(b.cefr || 'A2').slice(0, 4);
    const rule = `Người học Việt Nam trình độ ${cefr} (IELTS khoảng 2.0–4.0) vừa học các từ mới dưới đây. Với MỖI từ, viết đúng 5 câu ví dụ tiếng Anh, mỗi câu một tình huống theo đúng thứ tự:
1 "🏠 Đời sống": ở nhà, gia đình, sinh hoạt hằng ngày.
2 "🏫 Học tập / công việc": trường lớp hoặc nơi làm việc.
3 "✈️ Đi lại / mua sắm": du lịch, ra ngoài, mua bán, nhà hàng.
4 "🗣️ IELTS Speaking": câu trả lời tự nhiên ngôi thứ nhất như khi thi nói (I…, In my opinion…, To be honest…).
5 "✍️ IELTS Writing": văn phong trang trọng hơn như bài viết IELTS (xã hội, giáo dục, môi trường, công nghệ…).
Quy tắc bắt buộc:
- Dùng từ ĐÚNG NGHĨA đã cho (vi) và đúng từ loại (pos); có thể chia dạng (số nhiều, thì) nhưng phải thấy rõ từ đó trong câu.
- Câu ngắn 7–16 từ, đúng ngữ pháp 100%, tự nhiên như người bản xứ, chính tả Anh-Anh, ngữ pháp đúng trình độ (chủ yếu hiện tại đơn, quá khứ đơn, hiện tại tiếp diễn, will, can).
- 5 câu dùng 5 cấu trúc / collocation KHÁC nhau để người học thấy nhiều cách dùng.
- vi: dịch tự nhiên, đủ dấu. sit: đúng nhãn tình huống ở trên.
THÊM cho mỗi từ:
- mcq: mỗi câu có vi = dịch CẢ CÂU (đã điền đáp án đúng vào chỗ ____) sang tiếng Việt tự nhiên đủ dấu.
- fam: mỗi dạng có ipa = phiên âm IPA giọng Anh-Anh chuẩn (dạng /.../, có dấu trọng âm ˈ, không có r cuối), exvi = dịch câu ex sang tiếng Việt tự nhiên đủ dấu.
- fam (HỌ TỪ): các dạng CÓ THẬT và thông dụng của từ: danh từ / động từ / tính từ / trạng từ (pos ghi đúng 1 trong: "noun", "verb", "adjective", "adverb"), gồm cả chính từ đó; w là từ, vi nghĩa ngắn, ex 1 câu rất ngắn (5–9 từ) dùng dạng đó. KHÔNG bịa dạng không tồn tại; từ chỉ có 1 dạng thì fam chỉ có 1 mục. Tối đa 4 mục.
- mcq: đúng 3 câu trắc nghiệm, câu KHÁC HẲN 5 câu ví dụ ở trên: (1) điền DẠNG TỪ đúng vào chỗ ____ (options là các dạng trong họ từ hoặc dạng sai hợp lý); (2) chọn từ đúng nghĩa trong ngữ cảnh (q có ____, options là 4 từ tiếng Anh khác nhau, 1 là từ đang học); (3) câu nào dùng từ ĐÚNG (q là câu hỏi tiếng Việt "Câu nào dùng “từ” đúng?", options là 4 câu tiếng Anh ngắn, chỉ 1 câu đúng). options đúng 4 mục, answer là chỉ số 0–3 (vị trí đáp án đúng khác nhau giữa các câu), why_vi giải thích ngắn bằng tiếng Việt vì sao đúng.
Các từ: ${ws.map((x) => `${x.w} (${x.pos}: ${x.vi})`).join('; ')}`;
    const ex = { type: 'OBJECT', properties: { sit: { type: 'STRING' }, en: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['sit', 'en', 'vi'] };
    const fam = { type: 'OBJECT', properties: { pos: { type: 'STRING', enum: ['noun', 'verb', 'adjective', 'adverb'] }, w: { type: 'STRING' }, ipa: { type: 'STRING' }, vi: { type: 'STRING' }, ex: { type: 'STRING' }, exvi: { type: 'STRING' } }, required: ['pos', 'w', 'ipa', 'vi', 'ex', 'exvi'] };
    const mcq = { type: 'OBJECT', properties: { q: { type: 'STRING' }, options: { type: 'ARRAY', items: { type: 'STRING' } }, answer: { type: 'INTEGER' }, why_vi: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['q', 'options', 'answer', 'why_vi', 'vi'] };
    const item = { type: 'OBJECT', properties: { w: { type: 'STRING' }, ex: { type: 'ARRAY', items: ex }, fam: { type: 'ARRAY', items: fam }, mcq: { type: 'ARRAY', items: mcq } }, required: ['w', 'ex', 'fam', 'mcq'] };
    return gemini(BASE, rule, { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: item } }, required: ['items'] }, 0.6);
  }
  // 🧬 bổ sung phiên âm + nghĩa câu ví dụ cho HỌ TỪ đã soạn từ trước (bài cũ chưa có ipa / exvi)
  if (b.kind === 'famvi') {
    const it = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map((x: { w?: string; ex?: string }) => ({ w: String(x?.w || '').slice(0, 40), ex: String(x?.ex || '').slice(0, 200) })).filter((x: { w: string }) => x.w);
    if (!it.length) return json({ error: 'empty' }, 400);
    const rule = `Cho từng mục (từ tiếng Anh + câu ví dụ), trả về đúng thứ tự, cùng số mục: ipa = phiên âm IPA giọng Anh-Anh chuẩn của TỪ (dạng /.../, có dấu trọng âm ˈ, không có r cuối), exvi = dịch câu ví dụ sang tiếng Việt tự nhiên, đủ dấu.\n${it.map((x: { w: string; ex: string }, i: number) => `${i + 1}. ${x.w} — ${x.ex}`).join('\n')}`;
    return gemini(BASE, rule, { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { ipa: { type: 'STRING' }, exvi: { type: 'STRING' } }, required: ['ipa', 'exvi'] } } }, required: ['items'] }, 0.2, true);
  }
  // 🔁 Từ đồng nghĩa / trái nghĩa (nếu có) cho từ mới của buổi Lộ trình, mỗi từ 1 câu ví dụ
  if (b.kind === 'synant') {
    const ws = (Array.isArray(b.words) ? b.words : []).slice(0, 10).map((x) => ({ w: String(x.w || '').slice(0, 40), pos: String(x.pos || '').slice(0, 30), vi: String(x.vi || '').slice(0, 80) })).filter((x) => x.w);
    if (!ws.length) return json({ error: 'bad_words' }, 400);
    const rule = `Người học Việt Nam trình độ A2–B1 (IELTS 2.0–4.5). Với MỖI từ dưới đây (đúng nghĩa vi và từ loại pos đã cho), trả về đúng thứ tự, cùng số mục:
- w: chính từ đó.
- syn: ĐỦ các từ đồng nghĩa THÔNG DỤNG mà từ điển đồng nghĩa uy tín (Oxford / Cambridge Thesaurus) ghi cho ĐÚNG nghĩa đó và cùng từ loại, tối đa 3, xếp từ thông dụng nhất trước; nên có cả 1 từ trang trọng hơn hay dùng trong IELTS Writing nếu có (vd "start" → begin, commence; "big" → large, huge). Được dùng cụm động từ / cụm từ cố định ngắn nếu đó là cách nói chuẩn. Không đưa dạng khác của chính từ đó (họ từ), không đưa từ chỉ liên quan hay khác sắc thái rõ rệt, không đưa từ hiếm / cổ / lóng. Thật sự không có → mảng rỗng.
- ant: 0–2 TỪ TRÁI NGHĨA TRỰC TIẾP với nghĩa ĐÓ, cùng từ loại, thông dụng. Chỉ có từ ngược ý gián tiếp (vd decide ↔ hesitate) hoặc không có cặp trái nghĩa rõ ràng (vd "table", "eat") → mảng rỗng, TUYỆT ĐỐI không bịa. Từ trái nghĩa tạo bằng tiền tố phủ định (appear ↔ disappear, happy ↔ unhappy, possible ↔ impossible, agree ↔ disagree) LÀ trái nghĩa trực tiếp: PHẢI đưa vào nếu có, xếp trước.
- col: 3–4 CỤM TỪ THƯỜNG GẶP (collocation) chứa đúng từ đó với ĐÚNG nghĩa đã cho, lấy theo Oxford Collocations Dictionary / Cambridge, xếp thông dụng nhất trước, ưu tiên cụm hay dùng trong IELTS Speaking/Writing (vd "leisure" → leisure time, leisure activities, at your leisure; "decision" → make a decision; "heavy" → heavy rain, heavy traffic). Mỗi cụm thêm eq = cụm/từ ĐỒNG NGHĨA thông dụng nếu có (vd leisure time → "free time"), không có thì chuỗi rỗng. Chỉ cụm người bản xứ thật sự dùng, không tự ghép.
- Mỗi mục (syn, ant, col): w (từ hoặc cụm, viết thường trừ danh từ riêng), ipa (IPA Anh-Anh dạng /.../, có ˈ, không r cuối), vi (nghĩa ngắn tiếng Việt), ex (1 câu ví dụ 6–12 từ, tự nhiên, đúng ngữ pháp 100%, chính tả Anh-Anh, PHẢI chứa đúng từ đó hoặc dạng chia của nó), exvi (dịch câu ex tự nhiên đủ dấu).
Các từ: ${ws.map((x) => `${x.w} (${x.pos}: ${x.vi})`).join('; ')}`;
    const rel = { type: 'OBJECT', properties: { w: { type: 'STRING' }, ipa: { type: 'STRING' }, vi: { type: 'STRING' }, ex: { type: 'STRING' }, exvi: { type: 'STRING' } }, required: ['w', 'ipa', 'vi', 'ex', 'exvi'] };
    const col = { type: 'OBJECT', properties: { ...rel.properties, eq: { type: 'STRING' } }, required: [...rel.required, 'eq'] };
    const item = { type: 'OBJECT', properties: { w: { type: 'STRING' }, syn: { type: 'ARRAY', items: rel }, ant: { type: 'ARRAY', items: rel }, col: { type: 'ARRAY', items: col } }, required: ['w', 'syn', 'ant', 'col'] };
    return gemini(BASE, rule, { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: item } }, required: ['items'] }, 0.3);
  }
  // 💡 Mẹo nhớ cho từ hay quên (trang Ôn tập): liên tưởng âm / hình ảnh tiếng Việt + 1 cụm từ thông dụng
  if (b.kind === 'hook') {
    const w = String(b.w || '').slice(0, 40).trim(), vi = String(b.vi || '').slice(0, 160);
    if (!w) return json({ error: 'empty' }, 400);
    const rule = `Từ tiếng Anh: "${w}" (nghĩa: ${vi}). Viết MẸO NHỚ cho người Việt trình độ A2:
- hook: 1–2 câu tiếng Việt (tối đa 35 chữ), dùng liên tưởng ÂM THANH giống một từ tiếng Việt hoặc một HÌNH ẢNH vui, dễ hình dung, gắn ĐÚNG nghĩa của từ. Không bịa nghĩa sai, không thô tục, không chính trị.
- phrase: 1 cụm từ tiếng Anh rất thông dụng chứa từ này (collocation chuẩn Anh-Anh, tối đa 6 từ). phrase_vi: nghĩa tiếng Việt của cụm.`;
    return gemini(BASE, rule, { type: 'OBJECT', properties: { hook: { type: 'STRING' }, phrase: { type: 'STRING' }, phrase_vi: { type: 'STRING' } }, required: ['hook', 'phrase', 'phrase_vi'] }, 0.7, true);
  }
  // 🔁 Ôn ngữ pháp đầu buổi: 1 đoạn văn liền mạch có chỗ trống, mỗi chỗ ôn 1 bài ngữ pháp đã học
  if (b.kind === 'gramtext') {
    const gram = (Array.isArray(b.gram) ? b.gram : []).slice(0, 8).map((x) => String(x).slice(0, 60)).filter(Boolean);
    if (!gram.length) return json({ error: 'empty' }, 400);
    const cefr = String(b.cefr || 'A2').slice(0, 4);
    const rule = `Các bài ngữ pháp người học ĐÃ học: ${gram.join('; ')}. Trình độ ${cefr}.
Viết 1 ĐOẠN VĂN tiếng Anh-Anh (British English) liền mạch, tự nhiên, 70–110 từ, chủ đề đời sống quen thuộc kiểu IELTS (gia đình, học tập, du lịch, công việc, quê hương…), có ${Math.min(Math.max(gram.length, 5), 7)} chỗ trống.
- Mỗi chỗ trống viết đúng dạng "[1] (gợi ý)", "[2] (gợi ý)"… trong text; gợi ý trong ngoặc là động từ nguyên mẫu / tính từ gốc / từ cần biến đổi, sao cho ĐÁP ÁN CHỈ CÓ 1 cách đúng theo ngữ cảnh (có trạng từ thời gian rõ ràng: yesterday, since 2020, at the moment, tomorrow…).
- Mỗi chỗ trống kiểm tra 1 bài trong danh sách (trải đều các bài, ưu tiên bài đầu danh sách). Không kiểm tra kiến thức chưa học.
- gaps: n (số thứ tự), a (đáp án; nếu có dạng viết tắt tương đương thì nối bằng "|", vd "has gone|'s gone"), lesson (tên bài, chép đúng như danh sách), why_vi (giải thích ngắn tiếng Việt: dấu hiệu nào → cấu trúc gì).
- vi: dịch cả đoạn (đã điền đáp án) sang tiếng Việt tự nhiên. title: tiêu đề ngắn tiếng Anh.`;
    const gap = { type: 'OBJECT', properties: { n: { type: 'INTEGER' }, a: { type: 'STRING' }, lesson: { type: 'STRING' }, why_vi: { type: 'STRING' } }, required: ['n', 'a', 'lesson', 'why_vi'] };
    return gemini(BASE, rule, { type: 'OBJECT', properties: { title: { type: 'STRING' }, text: { type: 'STRING' }, gaps: { type: 'ARRAY', items: gap }, vi: { type: 'STRING' } }, required: ['title', 'text', 'gaps', 'vi'] }, 0.6);
  }
  // Kiểm tra hiểu bài cho bài người học vừa đọc (Đọc báo → đọc toàn bài): câu hỏi dựa HOÀN TOÀN vào văn bản gửi lên
  if (b.kind === 'quiz') {
    const text = String(b.text || '').slice(0, 9000), cefr = String(b.cefr || 'B1').slice(0, 4);
    if (text.length < 200) return json({ error: 'bad_text' }, 400);
    const rule = `Dưới đây là BÀI ĐỌC người học vừa đọc. Soạn đúng 6 câu kiểm tra hiểu bài kiểu IELTS ở mức ${cefr} (câu hỏi rõ, ngắn):
- 1 câu "mcq" về Ý CHÍNH của bài; 2 câu "mcq" về CHI TIẾT; 2 câu "tfng" (options đúng là ["True","False","Not Given"], có ít nhất 1 câu Not Given); 1 câu "mcq" hỏi NGHĨA CỦA 1 TỪ/CỤM TỪ khó trong ngữ cảnh (options là 4 nghĩa tiếng Anh ngắn).
- mcq có 4 lựa chọn, đáp án sai phải hợp lý; vị trí đáp án đúng đa dạng. answer là chỉ số 0-based.
- evidence: câu NGUYÊN VĂN trong bài làm căn cứ. why_vi: giải thích ngắn bằng tiếng Việt vì sao đúng/sai. q_vi: dịch câu hỏi.
- Chỉ dùng thông tin trong bài.
BÀI ĐỌC:
<<<${text}>>>`;
    return gemini(BASE, rule, { type: 'OBJECT', properties: { questions: { type: 'ARRAY', items: QUESTION } }, required: ['questions'] }, 0.3);
  }
  const spec = SPEC[String(b.kind)];
  if (!spec) return json({ error: 'bad_kind' }, 400);
  const cefr = String(b.cefr || 'A2').slice(0, 4), band = String(b.band || '').slice(0, 8), topic = String(b.topic || 'daily life').slice(0, b.kind === 'sample' ? 600 : 60);
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).slice(0, 10).map((x) => String(x).slice(0, 80));
  const user = `Trình độ: ${cefr}${band ? ` (IELTS ${band})` : ''}. ${b.kind === 'sample' ? 'Đề viết' : 'Chủ đề'}: ${topic}.${avoid.length ? `\nTránh lặp lại các bài đã làm có tiêu đề/ý: ${avoid.join('; ')}` : ''}\n${spec.rule}`;
  return gemini(BASE, user, spec.schema, b.kind === 'sample' ? 0.5 : 0.9);
}

// ---------- BÀI CỦA GIỜ NÀY: mỗi giờ, mỗi loại bài + trình độ có 1 bài mới, soạn 1 lần dùng chung cho mọi người ----------
// GET /api/gen?hourly=1&kind=reading&cefr=B1 → bài của giờ hiện tại (giờ Việt Nam). Chưa có thì soạn (không trừ lượt người học).
const ANGLES = ['a job interview at a tech company in Singapore', 'climate policy in a Nordic country', 'street food culture in Bangkok', 'a study on sleep and memory', 'remote work in Canada', 'overtourism in Venice', 'rice farming in the Mekong Delta', 'public transport in Tokyo',
  'a university lecture on marine biology', 'mental health at work in the UK', 'renewable energy in Germany', 'a customer complaint at a hotel in Sydney', 'volunteering in South Africa', 'e-sports in South Korea', 'housing costs for young people in Ireland', 'learning a second language as an adult',
  'food waste in supermarkets', 'the four-day work week', 'smart cities and privacy', 'a museum tour in Paris', 'healthy eating habits in Japan', 'coral reef restoration in Australia', 'a podcast about saving money', 'cycling in Amsterdam', 'a family tradition at Lunar New Year',
  'studying abroad in New Zealand', 'fake news and media literacy', 'a team meeting at a startup in India', 'coffee production in Brazil and Vietnam', 'ageing populations', 'space tourism', 'a radio interview with a young entrepreneur in Kenya', 'online shopping habits', 'a weekend trip in the Scottish Highlands'];
const GENRE: Record<string, string[]> = {
  reading: ['news article', 'research summary', 'magazine feature', 'blog post', 'opinion column', 'company report', 'IELTS-style academic passage'],
  listening: ['conversation between two friends', 'university lecture', 'radio interview', 'podcast segment', 'customer service phone call', 'team meeting', 'tour guide talk'],
  speaking: ['IELTS speaking test'], writing: ['IELTS writing task'],
};
const BANDS: Record<string, string> = { A1: '2.0–3.0', A2: '3.5–4.0', B1: '4.5–5.5', B2: '6.0–6.5', C1: '7.0–8.0', C2: '8.5–9.0' };
const vnHour = () => { const d = new Date(Date.now() + 7 * 3600_000); return d.toISOString().slice(0, 13).replace('T', '-'); };
const making = new Map<string, Promise<unknown>>();

async function GET_(req: Request): Promise<Response> {
  const u = new URL(req.url), kind = String(u.searchParams.get('kind')), cefr = String(u.searchParams.get('cefr') || 'B1').slice(0, 2);
  if (!u.searchParams.has('hourly') || !SPEC[kind] || kind === 'sample' || !BANDS[cefr]) return json({ error: 'bad_request' }, 400);
  if (!quotaOn()) return json({ error: 'not_configured' }, 503);
  const slot = vnHour(), id = `${kind}_${cefr}_${slot}`, ref = db().collection('hourly').doc(id);
  const have = await ref.get();
  if (have.exists) return json({ slot, ...(JSON.parse(have.get('data')) as object) });
  // chưa có: soạn (cần đăng nhập, không trừ lượt), mỗi máy chủ chỉ soạn 1 lần cho cùng một giờ
  const bad = await guard(req, 120, 0); if (bad) return bad;
  if (!making.has(id)) making.set(id, (async () => {
    const h = parseInt(slot.slice(-2), 10) + parseInt(slot.slice(8, 10), 10) * 24;
    const angle = ANGLES[(h * 7 + kind.length * 3 + cefr.charCodeAt(1)) % ANGLES.length], genres = GENRE[kind], genre = genres[h % genres.length];
    const spec = SPEC[kind];
    const user = `Trình độ: ${cefr} (IELTS ${BANDS[cefr]}). Chủ đề: ${angle} (genre: ${genre}).\nTình huống phải chân thật, sát đời sống/đề thi thật, áp dụng được ngay.\n${spec.rule}`;
    const r = await gemini(BASE, user, spec.schema, 0.8);
    const d = await r.json() as Record<string, unknown>;
    if (!r.ok || d.error) throw new Error(String(d.error || r.status));
    const data = { ...d, _topic: angle, _genre: genre };
    await ref.set({ kind, cefr, slot, data: JSON.stringify(data), created: Date.now() });
    // dọn bài cũ hơn 2 ngày để database gọn
    try { const old = await db().collection('hourly').where('created', '<', Date.now() - 48 * 3600_000).limit(30).get(); await Promise.all(old.docs.map((x) => x.ref.delete())); } catch { /* bỏ qua */ }
    return data;
  })().finally(() => setTimeout(() => making.delete(id), 60_000)));
  try { const data = await making.get(id); return json({ slot, ...(data as object) }); }
  catch (e) { return json({ error: (e as Error).message === 'quota' ? 'quota' : 'busy' }, 503); }
}

// 🔒 che nội dung gửi/nhận (api/_seal.ts)
export const GET = sealed(GET_);
export const POST = sealed(POST_);
