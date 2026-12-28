// 📈 DỰ ĐOÁN BAND: ước tính band IELTS từng kỹ năng (Nghe/Đọc/Viết/Nói) theo từng tuần (thứ Hai → Chủ nhật, giờ máy)
// từ kết quả bài làm trong app. File thuần logic (không đụng React/DOM/store) → kiểm tra được bằng node.
//
// ── NGUỒN DỮ LIỆU và cách quy đổi (3 tầng, tầng trên nặng hơn hẳn tầng dưới) ─────────────────────
// Tầng 1 · ĐỀ IELTS (P.ib, s = 'mock' | 'part'):
//   - mock: Thi thử đủ 40 câu Nghe/Đọc → bảng quy đổi chính thức /40 (lib/band.ts: BAND_L cho Listening, BAND_R cho Academic Reading).
//   - part: 1 phần đề (≈10 câu): đổi tỉ lệ đúng ra thang 40 rồi tra bảng; vì 10 câu dao động rất mạnh nên trọng số chỉ 0.35 (≈ 1/3 đề đủ)
//     và độ tin cậy tối đa "vừa". Part 1 Listening / Passage 1 Reading dễ nhất đề → trừ 0.5 band để không khen quá tay.
// Tầng 2 · BÀI CÓ CHẤM BAND Viết/Nói:
//   - P.ib s='ai' (AI chấm theo 4 tiêu chí IELTS: Đề IELTS Writing/Speaking, Thi thử Writing, bài kiểm tra tuần) — trọng số 1.
//   - P.coach (Viết bài / Nói theo chủ đề / Hỏi đáp giám khảo; lẫn AI và máy chấm cơ bản) — trọng số 0.7.
//   - P.planR[ngày].sb (band TB các câu trả lời Part 1 ngắn trong bài học Lộ trình, AI chấm) — trọng số 0.5.
//   - P.ib s='rule' (máy chấm cơ bản khi AI lỗi) — trọng số 0.4.
// Tầng 3 · LUYỆN TẬP (độ chính xác %, KHÔNG phải định dạng IELTS) → quy đổi dè dặt: band = 1.5 + 3 × tỉ lệ đúng, tối đa 4.5
//   (100% → 4.5, 80% → 3.9, 50% → 3.0, 0% → 1.5). Lý do: chép chính tả / trắc nghiệm ngắn chỉ chứng minh nền tảng, chưa chứng minh band cao.
//   - Nghe chép ngày Lộ trình (planR.l %) → Nghe; điểm đọc theo/nói ngày Lộ trình (planR.s, chỉ khi không có sb) → Nói;
//     bài viết ngày Lộ trình planR.w {n từ, e lỗi}: tỉ lệ = 1 − 10·e/n (1 lỗi/10 từ = 0) → Viết (chỉ khi ≥ 20 từ và đã chấm);
//     phần Nghe/Đọc ngắn của bài kiểm tra tuần (P.ib s='ex', ok/n) → Nghe/Đọc. Mỗi mục trọng số 0.25.
//   - P.sk (tổng đúng/sai từng kỹ năng, KHÔNG có ngày) chỉ dùng khi kỹ năng đó không có dữ liệu nào khác, đặt ở tuần hiện tại,
//     cần ≥ 10 lượt, tối đa band 4.0, luôn "thấp".
//
// ── CÁCH GỘP ────────────────────────────────────────────────────────────────────────────────────
// Ước tính của tuần W dùng mọi bằng chứng tới hết tuần W; bằng chứng cũ giảm dần (chu kỳ bán rã 21 ngày, bỏ qua nếu cũ hơn 84 ngày).
// Mỗi tầng t: khối lượng m_t = Σ trọng số × suy giảm, trung bình μ_t có trọng số.
// Gộp: band = Σ T_t·s(m_t)·μ_t / Σ T_t·s(m_t), với T = {ielts 6, graded 3, practice 1}, s(m) = m / (m + 0.5) (bão hoà: làm 50 bài
// luyện tập vẫn không lấn át 1 đề IELTS thật). Band kỹ năng làm tròn tới 0.5 gần nhất.
// Overall = trung bình 4 band kỹ năng, làm tròn kiểu IELTS (x.25 → x.5, x.75 → x+1; dưới .25 → xuống); chỉ có khi đủ 4 kỹ năng.
//
// ── ĐỘ TIN CẬY ──────────────────────────────────────────────────────────────────────────────────
// điểm = 6·m_ielts + 3·m_graded + 1·m_practice (đã suy giảm).
//   cao  : có đề IELTS đủ (mock) với khối lượng ≥ 0.6 VÀ điểm ≥ 6
//   vừa  : (m_ielts + m_graded) ≥ 0.6 VÀ điểm ≥ 2.5
//   thấp : còn lại (chỉ có luyện tập thì luôn "thấp")
import type { Progress } from './progress';
import { bandOf } from './band';
import { addDays, dayKey, daysBetween } from './util';

export type SkillK = 'L' | 'R' | 'W' | 'S';
export const SKILLS: SkillK[] = ['L', 'R', 'W', 'S'];
export const SKILL_VI: Record<SkillK, string> = { L: 'Nghe', R: 'Đọc', W: 'Viết', S: 'Nói' };
export type Conf = 'low' | 'medium' | 'high';
type Tier = 'ielts' | 'graded' | 'practice';
export interface Evidence { d: string; k: SkillK; band: number; w: number; tier: Tier; full?: boolean; src: string }
export interface SkillEst { band: number | null; raw: number | null; conf: Conf | null; /** số bằng chứng có ngày trong tuần này */ fresh: number; /** chỉ từ P.sk (không ngày) */ tally?: boolean }
export interface WeekEst { wk: string; sk: Record<SkillK, SkillEst>; overall: number | null }
export interface Prediction { weeks: WeekEst[]; cur: WeekEst; prev: WeekEst | null; missing: SkillK[]; weakest: SkillK | null; target: number; any: boolean }

const TIER_W: Record<Tier, number> = { ielts: 6, graded: 3, practice: 1 };
const HALF_LIFE = 21, HORIZON = 84, PRACTICE_W = 0.25;
const EPS = 1e-9;

/** Làm tròn Overall kiểu IELTS: .25 → .5, .75 → lên 1 (dưới .25 thì xuống) */
export function ieltsRound(x: number): number {
  const f = Math.floor(x + EPS), r = x - f;
  return r < 0.25 - EPS ? f : r < 0.75 - EPS ? f + 0.5 : f + 1;
}
/** Band 1 kỹ năng: tròn tới 0.5 gần nhất */
export const halfRound = (x: number) => Math.round(x * 2 + EPS) / 2;
/** Luyện tập % → band (dè dặt, tối đa 4.5) */
export const practiceBand = (p: number, cap = 4.5) => Math.min(cap, 1.5 + 3 * Math.max(0, Math.min(1, p)));
/** Thứ Hai của tuần chứa ngày k (YYYY-MM-DD, giờ máy) */
export const weekOf = (k: string) => { const d = new Date(k + 'T00:00:00'); return addDays(k, -((d.getDay() + 6) % 7)); };
const okDate = (d?: string) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Gom mọi bằng chứng có ngày từ tiến độ */
export function evidence(P: Progress): Evidence[] {
  const out: Evidence[] = [];
  const add = (e: Evidence) => { if (okDate(e.d) && Number.isFinite(e.band) && e.w > 0) out.push({ ...e, band: Math.max(0, Math.min(9, e.band)) }); };
  for (const x of P.ib || []) {
    if (x.s === 'mock' || x.s === 'part') {
      if ((x.k === 'L' || x.k === 'R') && x.n && x.ok !== undefined && x.s === 'part') {
        const easy = x.p === 'L1' || x.p === 'R1';
        add({ d: x.d, k: x.k, band: Math.max(0, bandOf(x.ok, x.n, x.k) - (easy ? 0.5 : 0)), w: 0.35, tier: 'ielts', src: 'part' });
      } else add({ d: x.d, k: x.k, band: x.n && x.ok !== undefined && (x.k === 'L' || x.k === 'R') ? bandOf(x.ok, x.n, x.k) : x.b, w: x.s === 'mock' ? 1 : 0.35, tier: 'ielts', full: x.s === 'mock', src: x.s });
    } else if (x.s === 'ai') add({ d: x.d, k: x.k, band: x.b, w: 1, tier: 'graded', src: 'ai' });
    else if (x.s === 'rule') add({ d: x.d, k: x.k, band: x.b, w: 0.4, tier: 'graded', src: 'rule' });
    else if (x.s === 'ex' && x.n) add({ d: x.d, k: x.k, band: practiceBand(x.ok! / x.n), w: PRACTICE_W, tier: 'practice', src: 'ex' });
  }
  for (const c of P.coach || []) add({ d: c.d, k: c.k === 'speak' ? 'S' : 'W', band: c.band, w: 0.7, tier: 'graded', src: 'coach' });
  for (const R of Object.values(P.planR || {})) {
    if (!R || !okDate(R.d)) continue;
    if (typeof R.l === 'number') add({ d: R.d!, k: 'L', band: practiceBand(R.l / 100), w: PRACTICE_W, tier: 'practice', src: 'dict' });
    if (typeof R.sb === 'number' && R.sb > 0) add({ d: R.d!, k: 'S', band: R.sb, w: 0.5, tier: 'graded', src: 'day-sb' });
    else if (typeof R.s === 'number') add({ d: R.d!, k: 'S', band: practiceBand(R.s / 100), w: PRACTICE_W, tier: 'practice', src: 'day-s' });
    if (R.w && R.w.e >= 0 && R.w.n >= 20) add({ d: R.d!, k: 'W', band: practiceBand(1 - (10 * R.w.e) / R.w.n), w: PRACTICE_W, tier: 'practice', src: 'day-w' });
  }
  return out;
}

const TALLY: Record<SkillK, string> = { L: 'listen', R: 'read', W: 'write', S: 'speak' };

/** Ước tính 1 kỹ năng tại ngày cuối `end` từ danh sách bằng chứng của kỹ năng đó */
function estimate(ev: Evidence[], end: string, wkStart: string): SkillEst {
  const m: Record<Tier, number> = { ielts: 0, graded: 0, practice: 0 }, sum: Record<Tier, number> = { ielts: 0, graded: 0, practice: 0 };
  let full = 0, fresh = 0;
  for (const e of ev) {
    const age = daysBetween(e.d, end);
    if (age < 0 || age > HORIZON) continue;
    if (e.d >= wkStart) fresh++;
    const w = e.w * Math.pow(0.5, age / HALF_LIFE);
    m[e.tier] += w; sum[e.tier] += w * e.band; if (e.full) full += w;
  }
  let num = 0, den = 0;
  for (const t of ['ielts', 'graded', 'practice'] as Tier[]) if (m[t] > 0) { const s = TIER_W[t] * (m[t] / (m[t] + 0.5)); num += s * (sum[t] / m[t]); den += s; }
  if (den < EPS || m.ielts + m.graded + m.practice < 0.03) return { band: null, raw: null, conf: null, fresh };
  const raw = num / den, pts = 6 * m.ielts + 3 * m.graded + m.practice;
  const conf: Conf = full >= 0.6 && pts >= 6 ? 'high' : m.ielts + m.graded >= 0.6 && pts >= 2.5 ? 'medium' : 'low';
  return { band: halfRound(raw), raw, conf, fresh };
}

/** Dự đoán band: tối đa `maxWeeks` tuần gần nhất (tính tới tuần chứa `today`) */
export function predictBands(P: Progress, today = dayKey(), maxWeeks = 12): Prediction {
  const ev = evidence(P).filter((e) => e.d <= today);
  const curWk = weekOf(today);
  const first = ev.length ? weekOf(ev.reduce((a, e) => (e.d < a ? e.d : a), today)) : curWk;
  const wks: string[] = [];
  for (let w = curWk; wks.length < maxWeeks && w >= first; w = addDays(w, -7)) wks.unshift(w);
  const by: Record<SkillK, Evidence[]> = { L: [], R: [], W: [], S: [] };
  for (const e of ev) by[e.k].push(e);
  const weeks: WeekEst[] = wks.map((wk) => {
    const end = wk === curWk ? today : addDays(wk, 6);
    const sk = Object.fromEntries(SKILLS.map((k) => [k, estimate(by[k], end, wk)])) as Record<SkillK, SkillEst>;
    return { wk, sk, overall: null };
  });
  const cur = weeks[weeks.length - 1];
  // P.sk (không có ngày) chỉ bù cho kỹ năng chưa có dữ liệu nào, ở tuần hiện tại
  for (const k of SKILLS) {
    const t = P.sk?.[TALLY[k]];
    if (cur.sk[k].band === null && t && t[1] >= 10) { const raw = practiceBand(t[0] / t[1], 4); cur.sk[k] = { band: halfRound(raw), raw, conf: 'low', fresh: 0, tally: true }; }
  }
  for (const w of weeks) { const bs = SKILLS.map((k) => w.sk[k].band); w.overall = bs.every((b) => b !== null) ? ieltsRound((bs as number[]).reduce((a, b) => a + b, 0) / 4) : null; }
  const have = SKILLS.filter((k) => cur.sk[k].band !== null);
  const weakest = have.length ? have.reduce((a, k) => (cur.sk[k].band! < cur.sk[a].band! ? k : a), have[0]) : null;
  return { weeks, cur, prev: weeks.length > 1 ? weeks[weeks.length - 2] : null, missing: SKILLS.filter((k) => cur.sk[k].band === null), weakest,
    target: parseFloat(P.settings?.target) || 5.5, any: weeks.some((w) => SKILLS.some((k) => w.sk[k].band !== null)) };
}

/** Chênh lệch so với tuần trước (null nếu thiếu 1 trong 2) */
export const delta = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null ? null : Math.round((a - b) * 2) / 2);
/** Nhãn tuần ngắn: "15/12" */
export const wkLabel = (wk: string) => `${+wk.slice(8, 10)}/${+wk.slice(5, 7)}`;
