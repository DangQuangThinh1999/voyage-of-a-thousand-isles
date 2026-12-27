// Vercel Function: POST /api/talk — giám khảo IELTS (Gemini) đáp lại câu trả lời nói của người học:
// mode 'ask' = 🧑‍🏫 Hỏi thầy (khung chat nổi): trả lời câu hỏi tự do của người học, có thể kèm nội dung bài đang mở.
// lời đáp tự nhiên + câu hỏi tiếp, nhận xét tiếng Việt, câu trả lời tốt hơn dựa trên ý của người học, phát hiện đọc lại câu hỏi.
import { gemini, guard, json } from './_gemini.js';

const SYSTEM = `Bạn là giám khảo IELTS Speaking thân thiện, đang luyện nói với người Việt (trình độ được cho).
Đầu vào: câu hỏi, chữ máy nghe được từ câu trả lời của người học (có thể thiếu dấu câu, sai chính tả do nhận giọng nói).
Trả về:
- echo: true nếu người học chỉ đọc lại câu hỏi thay vì trả lời.
- reply: lời giám khảo nói lại bằng tiếng Anh, tự nhiên, ngắn (1–2 câu, đúng trình độ): phản hồi ý của người học rồi hỏi thêm 1 câu liên quan (như thi thật). Nếu echo: nhắc nhẹ và hỏi lại.
- feedback_vi: nhận xét tiếng Việt 2–3 câu: điểm tốt, lỗi chính (ngữ pháp, từ, độ dài), cách cải thiện cụ thể.
- better: câu trả lời tốt hơn dựa trên CHÍNH Ý của người học (không bịa ý khác), đúng trình độ, 2–3 câu tự nhiên. Nếu echo: một câu trả lời mẫu đơn giản.
- better_vi: dịch better.
- errors: lỗi trong câu trả lời (sai, đúng, lý do tiếng Việt). Bỏ qua lỗi dấu câu/viết hoa vì là văn nói.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    echo: { type: 'BOOLEAN' }, reply: { type: 'STRING' }, feedback_vi: { type: 'STRING' },
    better: { type: 'STRING' }, better_vi: { type: 'STRING' },
    errors: { type: 'ARRAY', items: { type: 'OBJECT', properties: { wrong: { type: 'STRING' }, right: { type: 'STRING' }, why: { type: 'STRING' } }, required: ['wrong', 'right', 'why'] } },
  },
  required: ['echo', 'reply', 'feedback_vi', 'better', 'better_vi', 'errors'],
};

const ASK_SYS = `Bạn là "Thầy Hải Trình": gia sư tiếng Anh/IELTS 1 kèm 1 cho người Việt trình độ IELTS khoảng 2.0–3.0 (đã biết hiện tại đơn, quá khứ đơn, tiếp diễn), mục tiêu 7.0–8.0.
- Trả lời bằng TIẾNG VIỆT đủ dấu, ngắn gọn, dễ hiểu, đi thẳng vào câu hỏi; ví dụ tiếng Anh chuẩn Anh-Anh, đúng ngữ pháp 100%, kèm nghĩa tiếng Việt.
- Giải thích ngữ pháp: nêu quy tắc 1 dòng → 2–3 ví dụ đúng/sai → mẹo nhớ. Từ vựng: nghĩa, phiên âm IPA Anh-Anh /.../, loại từ, collocation, ví dụ.
- Nếu người học hỏi về câu/bài đang làm trên màn hình (có trong "Nội dung trang"), dựa vào đó để trả lời chính xác; nếu đáp án của app đúng thì giải thích vì sao, nếu app sai thì nói thẳng.
- Không bịa; không chắc thì nói không chắc. Định dạng: đoạn ngắn, gạch đầu dòng "- ", in đậm bằng **...**. Không dùng bảng.
- follow: 2–3 câu hỏi gợi ý ngắn (tiếng Việt) người học có thể hỏi tiếp.`;
const ASK_SCHEMA = { type: 'OBJECT', properties: { answer: { type: 'STRING' }, follow: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['answer', 'follow'] };

export async function POST(req: Request): Promise<Response> {
  const bad = await guard(req); if (bad) return bad;
  let b: { question?: string; answer?: string; cefr?: string; part?: string; sample?: boolean };
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  if ((b as { mode?: string }).mode === 'ask') {
    const x = b as { msgs?: { r: string; t: string }[]; page?: string };
    const msgs = (Array.isArray(x.msgs) ? x.msgs : []).slice(-12).map((m) => `${m.r === 'u' ? 'Người học' : 'Thầy'}: ${String(m.t || '').slice(0, 1500)}`);
    if (!msgs.length) return json({ error: 'empty' }, 400);
    const page = String(x.page || '').slice(0, 3000);
    const ctx = page ? `Nội dung trang người học đang mở:\n<<<\n${page}\n>>>\n\n` : '';
    return gemini(ASK_SYS, `${ctx}Cuộc trò chuyện:\n${msgs.join('\n')}\n\nHãy trả lời tin nhắn cuối của người học.`, ASK_SCHEMA, 0.4, true);
  }
  const q = String(b.question || '').slice(0, 400), a = String(b.answer || '').slice(0, 2000);
  if (!q || (!a.trim() && !b.sample)) return json({ error: 'empty' }, 400);
  const head = `Trình độ: ${String(b.cefr || 'A2').slice(0, 4)}. IELTS Speaking Part ${String(b.part || '1').slice(0, 1)}.\nCâu hỏi: "${q}"\n`;
  // sample: người học chưa trả lời, cần CÂU TRẢ LỜI MẪU (echo false, errors rỗng, better = câu mẫu 2–3 câu đúng trình độ, feedback_vi = cách trả lời: ý chính → lý do → ví dụ)
  const user = !a.trim() ? head + 'Người học CHƯA trả lời, xin câu trả lời mẫu: echo false, errors rỗng, better = câu trả lời mẫu 2–3 câu tự nhiên đúng trình độ, feedback_vi = gợi ý cách trả lời (ý chính → lý do → ví dụ), reply = lời giám khảo ngắn.' : head + `Người học trả lời (máy nghe được): "${a}"`;
  return gemini(SYSTEM, user, SCHEMA, 0.5, true);
}
