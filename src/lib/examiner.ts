// Giám khảo IELTS Speaking (api/talk): sửa lỗi + câu trả lời tốt hơn dựa trên ý người học; sample = chưa nói → câu trả lời mẫu.
import { aiFetch } from './ai';

export interface Talk { echo: boolean; reply: string; feedback_vi: string; better: string; better_vi: string; errors: { wrong: string; right: string; why: string }[]; band?: number; used_vi?: string; crit?: { name: string; band: number; tip_vi: string }[] }
/** Người học chỉ đọc lại câu hỏi? (≥70% từ của câu trả lời nằm trong câu hỏi) */
export function isEcho(q: string, a: string) {
  const w = (s: string) => s.toLowerCase().replace(/what's/g, 'what is').replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
  const Q = new Set(w(q)), A = w(a);
  return A.length > 0 && A.filter((x) => Q.has(x)).length / A.length >= 0.7;
}
/** Hỏi giám khảo AI (Gemini). Không có mạng / chưa cài khóa → null */
export async function askExaminer(question: string, answer: string, cefr: string, part: string, sample = false, use = ''): Promise<Talk | null> {
  if (!answer.trim() && !sample) return null;
  try {
    const r = await aiFetch('/api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, answer, cefr, part, sample, use }) });
    const d = await r.json(); return r.ok && d.reply ? d : null;
  } catch { return null; }
}
