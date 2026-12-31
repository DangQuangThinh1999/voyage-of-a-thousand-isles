// Chấm Writing IELTS: AI theo 4 tiêu chí (api/assess kind 'writing'); AI lỗi → máy chấm cơ bản (coachWriting).
import type { Assess } from '../components/TopicTalk';
import { aiFetch } from './ai';
import { coachWriting, type CoachResult } from './coach';

export interface WriteGrade { ai: Assess | null; rule: CoachResult | null }
/** Bài thi thử lưu từ bản cũ chỉ có CoachResult → coi như kết quả máy chấm cơ bản */
export const asGrade = (g?: WriteGrade | CoachResult | null): WriteGrade | null => !g ? null : 'ai' in g || 'rule' in g ? g as WriteGrade : { ai: null, rule: g as CoachResult };
export const gradeBand = (g?: WriteGrade | null): number | undefined => { const x = asGrade(g); return x?.ai?.overall ?? x?.rule?.band; };
/** Band CHƯA làm tròn của 1 task (trung bình 4 tiêu chí) → gộp Task 1 + 2×Task 2 rồi mới làm tròn 1 lần (tránh lệch 0.5 do làm tròn 2 lần) */
export const gradeMean = (g?: WriteGrade | null): number | undefined => { const b = asGrade(g)?.ai?.bands; return b?.length ? b.reduce((a, x) => a + x.band, 0) / b.length : gradeBand(g); };

/** Chỉ AI chấm (api/assess writing); lỗi / bận → null */
/** learn = Lộ trình 1-1 (chế độ học): 6–8 từ nâng cấp có nghĩa câu, bài mẫu dài hơn ~1.5 lần, đánh dấu **từ nâng cấp**, có bản dịch */
export async function assessWriting(task: string, text: string, minWords: number, chart?: unknown, learn = false): Promise<Assess | null> {
  try {
    const r = await aiFetch('/api/assess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'writing', task, text, minWords, learn: learn || undefined, data: chart ? JSON.stringify(chart) : undefined }) });
    const d = await r.json();
    return r.ok && !d.error && Array.isArray(d.bands) && typeof d.overall === 'number' ? d : null;
  } catch { return null; }
}

export async function gradeWriting(task: string, text: string, minWords: number, chart?: unknown): Promise<WriteGrade> {
  const ai = await assessWriting(task, text, minWords, chart);
  return ai ? { ai, rule: null } : { ai: null, rule: await coachWriting(text, minWords) };
}
