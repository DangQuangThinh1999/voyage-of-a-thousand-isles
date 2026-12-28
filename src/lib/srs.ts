// Ôn từ vựng bằng "lặp lại ngắt quãng".
import { WORDS } from '../data';
import { bankWord, ensureBank } from '../data/bank';
import type { Progress, SrsCard } from './progress';
import { addDays, dayKey, sample, shuffle } from './util';

/** sessionStorage: đường dẫn buổi Lộ trình 1-1 để quay lại sau khi 🧠 ôn trước khi quên */
export const REV_BACK = 'ht.revBack';
export const SRS_DAYS = [0, 1, 2, 4, 7, 14, 30, 60];

export const dueWords = (P: Progress): string[] => {
  const k = dayKey();
  return Object.entries(P.srs).filter(([w, v]) => !v.k && v.due <= k && (WORDS[w] || v.f)).map(([w]) => w);
};

export interface ReviewCard { w: string; dir: 'en' | 'vi'; again?: boolean }
export interface ReviewState { q: ReviewCard[]; i: number; flip: boolean; n: number }

export async function newReview(P: Progress, extra: boolean): Promise<ReviewState> {
  let words = dueWords(P);
  if (extra) words = sample(Object.keys(P.srs).filter((w) => !P.srs[w].k && (WORDS[w] || P.srs[w].f)), 10);
  words = shuffle(words).slice(0, 40);
  await ensureBank(words.map((w) => P.srs[w].f).filter((f): f is string => !!f));
  words = words.filter((w) => WORDS[w] || bankWord(w));
  return { q: words.map((w) => ({ w, dir: Math.random() < 0.5 ? 'en' : 'vi' })), i: 0, flip: false, n: 0 };
}

/** Thông tin để hiện trên thẻ ôn: từ trong bài học (có emoji) hoặc từ trong kho (có phiên âm, câu ví dụ) */
export interface CardInfo { en: string; vi: string; em?: string; ipa?: string; ex?: string; exvi?: string }
export function cardInfo(w: string): CardInfo {
  const b = bankWord(w);
  if (WORDS[w]) return { ...WORDS[w], ipa: b?.ipa, ex: b?.ex, exvi: b?.exvi };
  return b ? { en: b.w, vi: b.vi, ipa: b.ipa, ex: b.ex, exvi: b.exvi } : { en: w, vi: '' };
}

/** Chấm thẻ: nhớ thì giãn lịch ôn, quên thì ôn lại ngay. */
export function rateCard(P: Progress, R: ReviewState, ok: boolean) {
  const c = R.q[R.i], s: SrsCard = P.srs[c.w] || { b: 0, due: '' };
  if (ok) { s.b = Math.min(SRS_DAYS.length - 1, s.b + 1); s.due = addDays(dayKey(), SRS_DAYS[s.b]); R.n++; }
  else { s.b = 0; s.due = dayKey(); if (!c.again) R.q.push({ ...c, again: true }); }
  P.srs[c.w] = s;
}

/** "Từ này mình biết rồi": lưu là ĐÃ THUỘC (tính vào số từ đã học), không hiện lại ở Từ mới, không đưa vào Ôn từ */
/** Từ đã học / đã thuộc / đang nằm trong buổi Lộ trình chưa xong → không bao giờ đưa ra làm TỪ MỚI nữa */
export const seenWord = (P: Progress, w: string) => !!P.srs[w] || Object.values(P.planR || {}).some((r) => !r.d && r.words?.some((x) => x.w === w));
export const markKnown = (P: Progress, w: string, f?: string) => { P.srs[w] = { b: 5, due: addDays(dayKey(), 3650), f, k: 1 }; };
/** Từ vựng của bài vừa học xong vào thẻ ôn (ôn lại sau 1 ngày) */
export const addNewWords = (P: Progress, words: string[]) => words.forEach((en) => { if (!P.srs[en]) P.srs[en] = { b: 0, due: addDays(dayKey(), 1) }; });
/** Qua bài kiểm tra: từ vựng vào thẻ ở mức 2 (ôn lại sau 4 ngày) */
export const promoteWords = (P: Progress, words: string[]) => words.forEach((en) => { if (!P.srs[en] || P.srs[en].b < 2) P.srs[en] = { b: 2, due: addDays(dayKey(), 4) }; });
