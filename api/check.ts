// Vercel Function: POST /api/check — chấm một câu tiếng Anh bằng Gemini (gói miễn phí của Google AI Studio).
// Cần biến môi trường GEMINI_API_KEY trên Vercel. Có thể đổi model bằng GEMINI_MODEL (mặc định gemini-3.8-flash, có dự phòng).
// Trả về JSON: status (correct | unnatural | context | incorrect), câu sửa, cách nói tự nhiên hơn, giải thích tiếng Việt.

const SYSTEM = `Bạn là giáo viên tiếng Anh giỏi, chấm câu cho người Việt trình độ A1–B1 đang luyện IELTS.
Nhiệm vụ: đánh giá MỘT câu tiếng Anh người học tự viết.
Quy tắc bắt buộc:
- Không đánh dấu câu đúng ngữ pháp thành sai chỉ vì có cách diễn đạt tự nhiên hơn. Khi đó dùng status "unnatural".
- Phân biệt lỗi ngữ pháp/chính tả/dùng từ (status "incorrect") với lỗi diễn đạt chưa tự nhiên ("unnatural").
- Nếu câu đúng hay không phụ thuộc ngữ cảnh (ví dụ a/the, thì), dùng "context" và giải thích từng ngữ cảnh.
- Nếu câu đúng và tự nhiên: status "correct", correction để chuỗi rỗng, KHÔNG tự sửa câu.
- Nếu có từ mục tiêu, kiểm tra người học dùng từ đó đúng ngữ pháp và có nghĩa hợp lý chưa.
- TỪ NHIỀU NGHĨA / NHIỀU TỪ LOẠI (rất quan trọng): "nghĩa" đi kèm từ mục tiêu chỉ là nghĩa GỢI Ý, KHÔNG phải nghĩa bắt buộc. Người học dùng BẤT KỲ nghĩa hoặc từ loại nào có trong từ điển chuẩn (Oxford/Cambridge) mà đúng ngữ pháp, hợp ngữ cảnh câu, thì usesWordCorrectly = true và KHÔNG được chấm sai.
  Ví dụ: "break" gợi ý "làm vỡ" nhưng "take a thirty-minute break" (danh từ: giờ nghỉ) là ĐÚNG; "light" gợi ý "ánh sáng" nhưng "a light bag" (nhẹ) là ĐÚNG; "book" gợi ý "quyển sách" nhưng "book a table" (đặt chỗ) là ĐÚNG; cụm động từ (break down, take off…) cũng là cách dùng hợp lệ.
  Khi người học dùng nghĩa khác nghĩa gợi ý: khen họ, ghi rõ trong explanation/notes rằng đây là nghĩa khác của từ (nêu nghĩa + từ loại), và có thể thêm 1 câu ví dụ nghĩa gợi ý trong "better" để học thêm. Chỉ chấm sai khi từ bị dùng sai ngữ pháp, sai từ loại trong câu, hoặc câu vô nghĩa.
- Giải thích bằng tiếng Việt đơn giản, ngắn gọn (tối đa 3 câu), có so sánh với tiếng Việt nếu giúp dễ hiểu.
- "better": 1–2 câu tiếng Anh tự nhiên hơn hoặc cách nói khác cùng ý (có thể rỗng nếu câu đã tốt).
- "errors": mỗi lỗi gồm phần sai, phần đúng, lý do tiếng Việt ngắn. Rỗng nếu không có lỗi.
- "meaning": dịch câu (đã sửa nếu có) sang tiếng Việt tự nhiên.
- "tip": một mẹo nhớ ngắn tiếng Việt để lần sau không sai.
Giải thích chi tiết kiểu giáo viên (dễ hiểu cho người A1–A2):
- "analysis": phân tích phần quan trọng của câu: mỗi mục gồm part (từ/cụm trong câu) và role_vi (nó là gì: mạo từ, tính từ, danh từ, động từ…, và nó làm gì / sai ở đâu).
- "fixes": các cách sửa đúng (1–3 câu), mỗi cách kèm vi (nghĩa) — nếu câu đã đúng thì để các cách nói khác.
- "rules": quy tắc cần nhớ: formula (công thức, ví dụ "a/an + tính từ + danh từ") và examples (1–2 câu ví dụ có nghĩa).
- "notes": lưu ý thêm (chính tả, viết hoa tên riêng/thương hiệu như iPhone, cách nói tự nhiên…). Có thể rỗng.
- MỞ RỘNG ĐỂ HỌC (khi có từ mục tiêu): trong "notes" LUÔN thêm 2–3 mục "📚 Nghĩa khác của <từ>": mỗi mục gồm từ loại + nghĩa tiếng Việt + 1 câu ví dụ ngắn kèm nghĩa (vd: "break (danh từ) giờ nghỉ: Let's take a break. = Mình nghỉ chút nhé."), ưu tiên nghĩa/cụm từ hay dùng trong IELTS (collocation, phrasal verb). Nghĩa nào người học đã dùng thì không lặp lại. Thêm 1 mục "🧩 Cụm từ hay đi kèm": 2–3 collocation thông dụng của từ (kèm cụm đồng nghĩa nếu có, vd leisure time = free time) và nghĩa.
- "conclusion": kết luận 1 câu tiếng Việt.
- "lessons": tên các bài ngữ pháp liên quan, CHỈ chọn trong danh sách được cung cấp (0–3 bài).`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    status: { type: 'STRING', enum: ['correct', 'unnatural', 'context', 'incorrect'] },
    correction: { type: 'STRING' },
    better: { type: 'ARRAY', items: { type: 'STRING' } },
    explanation: { type: 'STRING' },
    errors: { type: 'ARRAY', items: { type: 'OBJECT', properties: { wrong: { type: 'STRING' }, right: { type: 'STRING' }, why: { type: 'STRING' } }, required: ['wrong', 'right', 'why'] } },
    meaning: { type: 'STRING' },
    tip: { type: 'STRING' },
    usesWordCorrectly: { type: 'BOOLEAN' },
    analysis: { type: 'ARRAY', items: { type: 'OBJECT', properties: { part: { type: 'STRING' }, role_vi: { type: 'STRING' } }, required: ['part', 'role_vi'] } },
    fixes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['en', 'vi'] } },
    rules: { type: 'ARRAY', items: { type: 'OBJECT', properties: { formula: { type: 'STRING' }, examples: { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: { type: 'STRING' }, vi: { type: 'STRING' } }, required: ['en', 'vi'] } } }, required: ['formula', 'examples'] } },
    notes: { type: 'ARRAY', items: { type: 'STRING' } },
    conclusion: { type: 'STRING' },
    lessons: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['status', 'correction', 'better', 'explanation', 'errors', 'meaning', 'tip', 'usesWordCorrectly', 'analysis', 'fixes', 'rules', 'notes', 'conclusion', 'lessons'],
};

import { sealed } from './_seal.js';
import { gemini, guard, json } from './_gemini.js';

async function POST_(req: Request): Promise<Response> {
  const bad = await guard(req); if (bad) return bad;
  let body: { sentence?: string; word?: string; meaning?: string; context?: string; lessons?: string[] };
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const sentence = String(body.sentence || '').trim().slice(0, 500);
  if (!sentence) return json({ error: 'empty' }, 400);
  const word = String(body.word || '').slice(0, 40), meaning = String(body.meaning || '').slice(0, 120), context = String(body.context || '').slice(0, 300);
  const user = `Câu của người học: "${sentence}"${word ? `\nTừ mục tiêu cần dùng: "${word}"${meaning ? ` (nghĩa: ${meaning})` : ''}` : ''}${context ? `\nNgữ cảnh / đề bài: ${context}` : ''}`;
  const list = (Array.isArray(body.lessons) ? body.lessons : []).slice(0, 60).map((x) => String(x).slice(0, 60));
  return gemini(SYSTEM, user + (list.length ? `\nDanh sách bài ngữ pháp có sẵn (chọn "lessons" trong đây): ${list.join(' | ')}` : ''), SCHEMA);
}

// 🔒 che nội dung gửi/nhận (api/_seal.ts)
export const POST = sealed(POST_);
