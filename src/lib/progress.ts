// Tiến độ học: lưu trong localStorage (khóa 'ht55.progress.v1'), gộp với bản trên mây.
import { UNITS, WEEK_GOALS, type Unit } from '../data';
import { addDays, dayKey, daysBetween } from './util';
import { weekRange } from './roadmap';

export const STORE = 'ht55.progress.v1';
export const TOTAL_DAYS = 90;

export type Kind = 'vocab' | 'listen' | 'speak' | 'read' | 'write';
export type KindInfo = [kind: Kind, icon: string, name: string, desc: string];
export const KINDS: KindInfo[] = [
  ['vocab', '📚', 'Từ vựng', 'Học từ mới bằng hình + âm thanh'],
  ['listen', '🎧', 'Nghe', 'Nghe chọn nghĩa, nghe chép câu'],
  ['speak', '🗣️', 'Nói', 'Đọc to, máy chấm phát âm'],
  ['read', '📖', 'Đọc', 'Đọc đoạn văn ngắn, trả lời câu hỏi'],
  ['write', '✍️', 'Viết', 'Đánh vần, xếp câu, tự viết câu'],
];
export const SKILL_OF: Record<Kind, string> = { vocab: 'review', listen: 'listen', speak: 'speak', read: 'read', write: 'write' };
export const PLAN_KEYS = ['listen', 'speak', 'read', 'write', 'review'];

/** nw = số từ mới (kho từ) đã học trong ngày */
export interface Day { xp: number; sec: Record<string, number>; nw?: number }
/** f = file kho từ chứa từ này (không có = từ trong bài học) */
export interface SrsCard { b: number; due: string; f?: string; k?: 1; /** số lần quên */ l?: number; /** 💡 mẹo nhớ AI đã soạn */ h?: string }
export interface JournalEntry { id: number; d: string; u: string; t: string }
export interface TestResult { best: number; passed: boolean; date?: string }
/** wpd = số từ mới mỗi ngày */
export interface Settings { rate: number; voice: string; goalMin: number; wpd: number; target: string; theme: 'dark' | 'light'; /** giọng AI chuẩn IELTS cho câu/cụm (mặc định bật) */ aiVoice?: boolean; /** ✨ hiệu ứng Mèo Mai khi học (mặc định bật) */ fx?: boolean }
/** 🎯 Lộ trình: 1 từ học trong ngày (lưu kèm nghĩa để ôn ở các ngày sau) */
/** xs = 5 câu ví dụ theo tình huống (AI soạn 1 lần, lưu lại); my = câu người học tự đặt đã đạt */
export interface PlanWord { w: string; vi: string; ipa: string; ex: string; exvi: string; f: string; pos: string; xs?: WordEx[]; my?: string; fam?: WordFam[]; mq?: WordMcq[];
  /** 🔁 đồng nghĩa / ↔️ trái nghĩa (rỗng = không có từ phù hợp); sa = đã soạn xong (kể cả khi không có) */ syn?: WordRel[]; ant?: WordRel[]; /** 🧩 cụm từ thường gặp (collocation), eq = cụm đồng nghĩa */ col?: WordRel[]; sa?: number }
/** từ đồng nghĩa / trái nghĩa kèm 1 câu ví dụ */
export interface WordRel { w: string; vi: string; ex: string; exvi: string; ipa?: string; eq?: string }
export interface WordEx { sit: string; en: string; vi: string }
/** Họ từ (danh/động/tính/trạng) */
export interface WordFam { pos: 'noun' | 'verb' | 'adjective' | 'adverb'; w: string; vi: string; ex: string; /** phiên âm Anh-Anh */ ipa?: string; /** nghĩa tiếng Việt của câu ex */ exvi?: string }
/** Trắc nghiệm luyện từ; got = đã trả lời (chỉ số đã chọn) */
export interface WordMcq { q: string; options: string[]; answer: number; why_vi: string; got?: number; /** nghĩa tiếng Việt của câu (đã điền đáp án đúng) */ vi?: string }
/** 🎯 Lộ trình: kết quả 1 ngày — step = số bước đã xong (6 = xong); v từ, g ngữ pháp, l nghe chép, t kiểm tra (%), s nói (điểm), w viết */
/** câu điền từ (thầy AI soạn hoặc câu ví dụ) — form = dạng từ trong câu */
export interface ClozeItem { w: string; form: string; en: string; vi: string; topic?: string; ai?: boolean }
/** Đoạn nghe 3 câu kiểu IELTS, giấu câu lines[gap] (0 = đầu, 2 = cuối); ctx = bối cảnh (Part 2 · A museum guide) */
export interface ListenItem { ctx: string; lines: string[]; gap: number; vi: string; ai?: boolean }
/** Lỗi sai của 1 buổi (ôn lại đầu buổi sau): w = từ điền sai lần đầu, l = câu nghe sót, wr = câu viết sai → câu đúng */
export interface DayMiss { w?: string[]; l?: string[]; wr?: { o: string; c: string; why: string }[] }
/** thẻ từ vựng chủ động (bước Nói Lộ trình 1-1) */
export interface ActCard { w: string; en: string; vi: string; r?: number }
export interface DayRes { step: number; /** đã chốt danh sách từ mới (xong bước chọn từ) */ wok?: 1; miss?: DayMiss; /** đã ôn lỗi buổi trước */ rev?: 1; /** đã ôn ngữ pháp các bài cũ đầu buổi (điểm %) */ gr?: number; /** đoạn văn ôn ngữ pháp đã sinh */ gt?: import('../components/GramText').GText; /** ngày ôn điểm yếu: bài ngữ pháp đã chốt */ wg?: string[]; /** band Speaking TB */ sb?: number; words?: PlanWord[]; cloze?: ClozeItem[]; listen?: ListenItem[]; /** 🌐 bài DailyDictation đã học: m chính, x nghe thêm, s bỏ qua (không mở được trang) */ dd?: { m?: 1; x?: 1; s?: 1 }; /** 🔁 Từ vựng chủ động: 5 từ đã chọn, câu thật về mình (en) + nghĩa tự viết (vi), r = điểm nói ngược tốt nhất 0–1 */ ac?: ActCard[]; v?: number; g?: number; l?: number; s?: number; w?: { n: number; e: number }; t?: number; d?: string }
export interface Progress {
  v: 1; xp: number; streak: number; lastDay: string;
  days: Record<string, Day>;
  units: Record<string, Partial<Record<Kind, number>>>;
  srs: Record<string, SrsCard>;
  journal: JournalEntry[];
  tests: Record<string, TestResult>;
  settings: Settings; startDate: string; updated: number; seenIntro: boolean;
  /** ngày bắt đầu học kho từ (để tính lịch từ vựng) */
  vStart?: string;
  /** câu người học tự viết cho từng từ (hiện lại khi ôn) */
  vs?: Record<string, string>;
  /** thời điểm xóa tiến độ: dữ liệu cũ hơn mốc này (ở máy khác, trên mây) bị bỏ qua khi gộp */
  resetAt?: number;
  /** tên hiển thị trên bảng xếp hạng, số lần đã đặt/đổi tên, điểm đã tiêu (đổi tên…) */
  nick?: string; nickN?: number; spent?: number;
  /** thẻ profile: hiệu ứng đã mua + đang dùng; best = band Overall thi thử cao nhất */
  card?: { own: string[]; on: string }; best?: number;
  /** 🎧 Nghe theo cụm tăng dần: bậc hiện tại (chỉ số trong STEPS) + bậc cao nhất từng đạt */
  ladder?: { step: number; best: number };
  /** 📘 Cẩm nang Task 2: checklist đã nắm + ý brainstorm đã gõ */
  t2?: { ck: number[]; bs: Record<string, string>; at: number };
  /** 📅 Thói quen riêng do người học thêm + ngày đã tích (thói quen học thì tự tính từ days) */
  habits?: { list: { id: string; ic: string; n: string }[]; done: Record<string, string[]>; at?: number };
  /** 🎧 Nghe mỗi ngày: số bước đã xong theo ngày (5 = xong cả bài) */
  ld?: Record<string, number>;
  /** khu vườn: cây, nhà, đồ trang trí (đổi bằng điểm), thời tiết đang chọn; at = lần sửa cuối (để đồng bộ) */
  /** thống kê từng kỹ năng: [đúng, tổng] */
  sk?: Record<string, [number, number]>;
  /** ngữ pháp đã học (làm đúng câu thử) */
  gram?: Record<string, number>;
  /** luyện 20 câu mỗi bài ngữ pháp: số câu đúng tốt nhất */
  drill?: Record<string, number>;
  /** đề kiểm tra có sẵn đã làm (id file trong data/exams) */
  exd?: string[];
  /** kiểm tra mốc 100 từ: điểm tốt nhất theo số mốc */
  ms?: Record<string, number>;
  /** gợi ý đã tắt / trạng thái gợi ý (vd pron: 1 = không nhắc nữa) */
  tips?: Record<string, number>;
  /** sổ lỗi sai: câu sai → câu đúng, số lần tự sửa đúng (đủ 3 lần là đã thuộc) */
  mist?: { id: number; d: string; wrong: string; right: string; why: string; ok: number }[];
  /** các lần luyện nói / viết có chấm */
  /** 🎓 Học kèm 1-1 từ số 0: điểm từng buổi (best/first %, ngày qua, số lần làm) */
  /** 🎯 Lộ trình: ngày học đã xong → [0..5] (giữ để tương thích; chi tiết ở planR) */
  plan?: Record<string, number[]>;
  planR?: Record<string, DayRes>;
  /** 🌐 bài DailyDictation đã học xong (đường dẫn bài → 1), dùng chung Lộ trình + Kho nghe */
  ddDone?: Record<string, 1>;
  zero?: Record<string, { best: number; first: number; d: string; tries: number }>;
  coach?: { d: string; k: 'speak' | 'write'; band: number; words: number; err: number }[];
  /** 📈 nhật ký band theo kỹ năng (cho Dự đoán band, lib/bandPredict.ts) */
  ib?: BandLog[];
}
/** 1 kết quả có band: k kỹ năng; s nguồn: mock = thi thử đủ phần, part = 1 phần đề IELTS, ai = AI chấm Viết/Nói, rule = máy chấm cơ bản, ex = phần Nghe/Đọc của bài kiểm tra tuần; ok/n = số câu đúng/tổng; p = phần đề (L1, R2…) */
export interface BandLog { d: string; k: 'L' | 'R' | 'W' | 'S'; b: number; s: 'mock' | 'part' | 'ai' | 'rule' | 'ex'; ok?: number; n?: number; p?: string }

export const fresh = (): Progress => ({ v: 1, xp: 0, streak: 0, lastDay: '', days: {}, units: {}, srs: {}, journal: [], tests: {},
  settings: { rate: 0.85, voice: '', goalMin: 210, wpd: 30, target: '5.5', theme: 'dark' }, startDate: dayKey(), updated: 0, seenIntro: false });

/** Xóa tiến độ một lần cho mọi máy: 26/11/2026, các bài kiểm tra lúc app còn dang dở không tính */
export const RESET_AT = 1795664612984;
/** Tiến độ mới, chỉ giữ cài đặt (giọng đọc, tốc độ, mục tiêu) */
export const freshKeep = (P: Progress, at: number): Progress => ({ ...fresh(), settings: { ...fresh().settings, ...(P.settings || {}) }, seenIntro: true, resetAt: at, updated: Date.now() });

// Chế độ KHÁCH (chưa đăng nhập): tiến độ chỉ giữ trong sessionStorage → đóng trang là mất.
// Đã đăng nhập: lưu localStorage (bộ nhớ đệm) + lên mây.
let guest = false;
export function setGuest(on: boolean) { guest = on; }

export function load(): Progress {
  try {
    let raw = localStorage.getItem(STORE);
    // không có bản lưu của người đã đăng nhập trên máy → coi là khách ngay từ đầu (chờ Firebase xác nhận)
    if (!raw) { guest = true; try { raw = sessionStorage.getItem(STORE); } catch { /* bỏ qua */ } }
    const o = JSON.parse(raw || 'null');
    if (o && o.v === 1) {
      const P: Progress = { ...fresh(), ...o, settings: { ...fresh().settings, ...(o.settings || {}) } };
      if ((P.resetAt || 0) < RESET_AT) { const n = freshKeep(P, RESET_AT); persist(n); return n; }
      // 1 lần: từ bấm "Đã biết" ở Lộ trình bản v1.22 (23/12/2026) bị lưu nhầm là "ôn sau 4 ngày" → chuyển thành đã thuộc
      if (!P.tips?.mk) { for (const [w, c] of Object.entries(P.srs)) if (c.b === 2 && c.f && !c.k && (c.due === '2026-12-26' || c.due === '2026-12-27')) P.srs[w] = { ...c, b: 5, due: addDays(dayKey(), 3650), k: 1 }; P.tips = { ...(P.tips || {}), mk: 1 }; }
      return P;
    }
  } catch { /* bộ nhớ trình duyệt bị chặn */ }
  return fresh();
}
export function persist(P: Progress) {
  const data = JSON.stringify(P);
  try {
    if (guest) { sessionStorage.setItem(STORE, data); localStorage.removeItem(STORE); }
    else { localStorage.setItem(STORE, data); sessionStorage.removeItem(STORE); }
  } catch { /* bỏ qua */ }
}

export function today(P: Progress): Day {
  const k = dayKey();
  if (!P.days[k]) P.days[k] = { xp: 0, sec: {} };
  return P.days[k];
}
export const streakNow = (P: Progress) => (P.lastDay === dayKey() || P.lastDay === addDays(dayKey(), -1) ? P.streak : 0);
/** Cộng XP và cập nhật chuỗi ngày (chưa lưu) */
export function addXPTo(P: Progress, n: number) {
  const k = dayKey();
  if (P.lastDay !== k) { P.streak = P.lastDay === addDays(k, -1) ? P.streak + 1 : 1; P.lastDay = k; }
  P.xp += n; today(P).xp += n;
}
/** Số từ trong kho đã học (có trong thẻ ôn) */
let blCache = { p: null as Progress | null, u: -1, n: 0 };
export function bankLearned(P: Progress) {
  if (blCache.p !== P || blCache.u !== P.updated) blCache = { p: P, u: P.updated, n: Object.values(P.srs).filter((c) => c.f).length };
  return blCache.n;
}
/** Từ vựng của tuần w: số từ tăng theo trình độ (xem roadmap), học theo thứ tự trong kho nên tuần w = đoạn [start, end) */
export function vocabWeek(P: Progress, w: number) {
  const [start, end] = weekRange(P, w), size = end - start;
  return { size, start, done: Math.max(0, Math.min(size, bankLearned(P) - start)) };
}
/** Số từ đáng lẽ đã học tới hôm nay trừ số đã học (dương = đang chậm) */
export const vocabBehind = (P: Progress) => (P.vStart ? (daysBetween(P.vStart, dayKey()) + 1) * P.settings.wpd - bankLearned(P) : 0);
export const weekNow = (P: Progress) => Math.ceil(dayNumber(P) / 7);
export const newWordsToday = (P: Progress) => (P.days[dayKey()] || { nw: 0 }).nw || 0;
/** Các mức mục tiêu IELTS người học chọn được */
export const TARGETS = ['4.0', '4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'];
/** Cộng 1 lượt trả lời vào thống kê kỹ năng */
/** Ghi 1 kết quả band vào nhật ký (mới nhất ở đầu, giữ 120 dòng; chưa lưu) */
export function logBand(P: Progress, e: Omit<BandLog, 'd'> & { d?: string }) {
  if (!Number.isFinite(e.b)) return;
  (P.ib || (P.ib = [])).unshift({ ...e, d: e.d || dayKey() }); P.ib.length = Math.min(P.ib.length, 120);
}
export function tallySkill(P: Progress, skill: string, ok: boolean) {
  const sk = P.sk || (P.sk = {}), v = sk[skill] || (sk[skill] = [0, 0]);
  v[1]++; if (ok) v[0]++;
}
/** Lưu một lỗi sai vào sổ (bỏ qua nếu đã có câu sai giống hệt) */
export function addMistake(P: Progress, wrong: string, right: string, why: string) {
  if (!right || right.trim() === wrong.trim()) return;
  const L = P.mist || (P.mist = []);
  if (L.some((x) => x.wrong === wrong)) return;
  L.unshift({ id: Date.now(), d: dayKey(), wrong, right, why, ok: 0 });
  if (L.length > 300) L.length = 300;
}
export const unitProg = (P: Progress, id: string) => P.units[id] || (P.units[id] = {});
export const doneCount = (P: Progress, id: string) => KINDS.filter(([k]) => (P.units[id] || {})[k]).length;
export const minutesToday = (P: Progress) => Math.floor(Object.values(today(P).sec || {}).reduce((a, b) => a + b, 0) / 60);
export const dayNumber = (P: Progress) => Math.min(TOTAL_DAYS, daysBetween(P.startDate, dayKey()) + 1);
export const weekUnits = (w: number) => UNITS.filter((u) => u.week === w);
export const weekDone = (P: Progress, w: number) => { const us = weekUnits(w); return us.length > 0 && us.every((u) => doneCount(P, u.id) === 5); };

// Trình độ ước tính = tuần cao nhất đã xong liên tục từ tuần 1
export function levelNow(P: Progress): string {
  let lv: string | null = null;
  for (const w of Object.keys(WEEK_GOALS).map(Number).sort((a, b) => a - b)) {
    if (weekDone(P, w)) lv = WEEK_GOALS[w].band; else break;
  }
  return lv || 'dưới 2.0';
}

export function nextTask(P: Progress): { u: Unit; k: KindInfo } | null {
  for (let i = 0; i < UNITS.length; i++) {
    const k = KINDS.find(([k]) => !(P.units[UNITS[i].id] || {})[k]);
    if (k) return { u: UNITS[i], k };
  }
  return null;
}

// Gộp tiến độ trên mây với tiến độ trên máy (không mất bài nào đã làm)
export function mergeProgress(P: Progress, r: Progress | null | undefined): Progress | null {
  if (!r || r.v !== 1) return null;
  // Bên nào cũ hơn lần xóa tiến độ gần nhất thì bỏ, không gộp
  const rs = Math.max(P.resetAt || 0, r.resetAt || 0, RESET_AT);
  if ((r.updated || 0) < rs) return null;
  if ((P.updated || 0) < rs) return { ...fresh(), ...r, settings: { ...fresh().settings, ...(r.settings || {}) } };
  const newer = (r.updated || 0) > (P.updated || 0) ? r : P, older = newer === r ? P : r;
  const m: Progress = { ...fresh(), ...newer, settings: { ...fresh().settings, ...(newer.settings || {}) } };
  m.xp = Math.max(P.xp || 0, r.xp || 0);
  m.startDate = [P.startDate, r.startDate].filter(Boolean).sort()[0] || dayKey();
  m.vStart = [P.vStart, r.vStart].filter(Boolean).sort()[0];
  m.vs = { ...(older.vs || {}), ...(newer.vs || {}) };
  m.ddDone = { ...(older.ddDone || {}), ...(newer.ddDone || {}) };
  m.gram = { ...(older.gram || {}), ...(newer.gram || {}) };
  m.ms = { ...(older.ms || {}) };
  for (const [k, v] of Object.entries(newer.ms || {})) m.ms[k] = Math.max(v, m.ms[k] || 0);
  m.tips = { ...(older.tips || {}), ...(newer.tips || {}) };
  m.exd = [...new Set([...(older.exd || []), ...(newer.exd || [])])];
  m.drill = { ...(older.drill || {}) };
  for (const [k, v] of Object.entries(newer.drill || {})) m.drill[k] = Math.max(v, m.drill[k] || 0);
  // Tên: lấy bên đã đổi nhiều lần hơn; điểm đã tiêu không bao giờ giảm khi đồng bộ
  m.nickN = Math.max(P.nickN || 0, r.nickN || 0); m.nick = ((P.nickN || 0) >= (r.nickN || 0) ? P.nick : r.nick) || P.nick || r.nick;
  m.spent = Math.max(P.spent || 0, r.spent || 0);
  if (P.card || r.card) m.card = { own: [...new Set([...(P.card?.own || []), ...(r.card?.own || [])])], on: P.card?.on || r.card?.on || 'none' };
  if (P.best || r.best) m.best = Math.max(P.best || 0, r.best || 0);
  { const a = P.habits, b = r.habits; if (a || b) { const newer2 = (a?.at || 0) >= (b?.at || 0) ? a : b; const done: Record<string, string[]> = {};
    for (const src of [a?.done || {}, b?.done || {}]) for (const [k, v] of Object.entries(src)) done[k] = [...new Set([...(done[k] || []), ...v])];
    m.habits = { list: newer2?.list || [], done, at: Math.max(a?.at || 0, b?.at || 0) }; } }
  m.t2 = (P.t2?.at || 0) >= (r.t2?.at || 0) ? P.t2 : r.t2;
  if (P.ladder || r.ladder) m.ladder = (P.ladder?.best || 0) >= (r.ladder?.best || 0) ? P.ladder : r.ladder;
  m.plan = { ...(r.plan || {}) }; for (const [k, v] of Object.entries(P.plan || {})) m.plan[k] = [...new Set([...(m.plan[k] || []), ...v])];
  m.planR = { ...(older.planR || {}) }; for (const [k, v] of Object.entries(newer.planR || {})) { const o = m.planR[k]; m.planR[k] = !o || v.step >= o.step ? { ...o, ...v } : o; }
  m.zero = { ...(r.zero || {}) }; for (const [k, v] of Object.entries(P.zero || {})) { const o = m.zero[k]; m.zero[k] = !o ? v : { best: Math.max(v.best, o.best), first: o.first, d: [v.d, o.d].filter(Boolean).sort()[0] || '', tries: Math.max(v.tries, o.tries) }; }
  m.ld = { ...(r.ld || {}) }; for (const [k, v] of Object.entries(P.ld || {})) m.ld[k] = Math.max(v, m.ld[k] || 0);
  { const byId = new Map<number, NonNullable<Progress['mist']>[number]>(); for (const x of [...(older.mist || []), ...(newer.mist || [])]) { const o = byId.get(x.id); if (!o || x.ok >= o.ok) byId.set(x.id, x); } m.mist = [...byId.values()].sort((a, b) => b.id - a.id).slice(0, 300); }
  m.sk = { ...(older.sk || {}) };
  for (const [k, v] of Object.entries(newer.sk || {})) { const o = m.sk[k] || [0, 0]; m.sk[k] = v[1] >= o[1] ? v : o; }
  m.ib = [...(newer.ib || []), ...(older.ib || [])].filter((c, i, a) => a.findIndex((x) => x.d === c.d && x.k === c.k && x.s === c.s && x.b === c.b && x.ok === c.ok && x.p === c.p) === i).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 120);
  m.coach = [...(newer.coach || []), ...(older.coach || [])].filter((c, i, a) => a.findIndex((x) => x.d === c.d && x.k === c.k && x.words === c.words) === i).slice(0, 60);
  m.resetAt = Math.max(P.resetAt || 0, r.resetAt || 0) || undefined;
  m.units = { ...(older.units || {}) };
  for (const [id, v] of Object.entries(newer.units || {})) m.units[id] = { ...(m.units[id] || {}), ...v };
  m.days = { ...(older.days || {}) };
  for (const [k, d] of Object.entries(newer.days || {})) {
    const o = m.days[k] || { xp: 0, sec: {} }, sec = { ...(o.sec || {}) };
    for (const [s, v] of Object.entries(d.sec || {})) sec[s] = Math.max(sec[s] || 0, v);
    m.days[k] = { xp: Math.max(o.xp || 0, d.xp || 0), sec, nw: Math.max(o.nw || 0, d.nw || 0) };
  }
  m.tests = { ...(older.tests || {}) };
  for (const [k, v] of Object.entries(newer.tests || {})) { const o = m.tests[k] || ({} as Partial<TestResult>); m.tests[k] = { ...v, best: Math.max(o.best || 0, v.best || 0), passed: !!(o.passed || v.passed) }; }
  m.srs = { ...(older.srs || {}) };
  for (const [w, v] of Object.entries(newer.srs || {})) if (!m.srs[w] || v.b >= m.srs[w].b) m.srs[w] = v;
  const ids = new Set<number>(), j: JournalEntry[] = [];
  for (const e of [...(newer.journal || []), ...(older.journal || [])]) if (!ids.has(e.id)) { ids.add(e.id); j.push(e); }
  m.journal = j.sort((a, b) => b.id - a.id);
  return m;
}
