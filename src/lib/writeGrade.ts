// Chấm Writing IELTS: AI theo 4 tiêu chí (api/assess kind 'writing'); AI lỗi → máy chấm cơ bản (coachWriting).
import type { Assess } from '../components/TopicTalk';
import { aiFetch } from './ai';
import { coachWriting, type CoachResult } from './coach';

export interface WriteGrade { ai: Assess | null; rule: CoachResult | null }
/** Bài thi thử lưu từ bản cũ chỉ có CoachResult → coi như kết quả máy chấm cơ bản */
export const asGrade = (g?: WriteGrade | CoachResult | null): WriteGrade | null => !g ? null : 'ai' in g || 'rule' in g ? g as WriteGrade : { ai: null, rule: g as CoachResult };
export const gradeBand = (g?: WriteGrade | null): number | undefined => { const x = asGrade(g); return x?.ai?.overall ?? x?.rule?.band; };

export async function gradeWriting(task: string, text: string, minWords: number, chart?: unknown): Promise<WriteGrade> {
  try {
    const r = await aiFetch('/api/assess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'writing', task, text, minWords, data: chart ? JSON.stringify(chart) : undefined }) });
    const d = await r.json();
    if (!r.ok || d.error || !Array.isArray(d.bands) || typeof d.overall !== 'number') throw new Error('ai');
    return { ai: d, rule: null };
  } catch { return { ai: null, rule: await coachWriting(text, minWords) }; }
}
