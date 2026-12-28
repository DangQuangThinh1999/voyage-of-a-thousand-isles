// 🎯 Lộ trình kèm 1-1 từ IELTS ~2.0 (đã biết hiện tại đơn, quá khứ đơn, tiếp diễn) → band mục tiêu.
// 2 giờ/ngày · 6 ngày/tuần · nghỉ 1 ngày. Mỗi ngày học liền mạch 6 bước trong components/DayLesson.tsx.
// Ước tính thời gian: ~200 giờ học có hướng dẫn cho mỗi bậc CEFR (A1→A2→B1→B2→C1); 2 giờ × 6 ngày ≈ 50 giờ/tháng.

export interface Phase { name: string; from: string; to: string; months: string; cefr: string; focus: string[] }
export const PHASES: Phase[] = [
  { name: 'Nền tảng', from: '2.0', to: '4.0', months: 'Tháng 1–4', cefr: 'A2', focus: ['Học nốt ngữ pháp cốt lõi: hoàn thành, tương lai, so sánh, điều kiện, bị động, mệnh đề quan hệ', '1.500 từ thông dụng nhất', 'Nghe hội thoại ngắn, chép chính tả', 'Nói 2–3 câu liền về cuộc sống hằng ngày'] },
  { name: 'Làm quen IELTS', from: '4.0', to: '5.5', months: 'Tháng 5–9', cefr: 'B1', focus: ['Speaking Part 1 + Part 2 (nói 1–2 phút)', 'Reading: tìm ý chính, từ đồng nghĩa (paraphrase)', 'Listening Part 1–2 đúng format', 'Writing: đoạn văn → Task 1 và Task 2 cơ bản', '3.000 từ'] },
  { name: 'Phát triển IELTS', from: '5.5', to: '6.5', months: 'Tháng 10–15', cefr: 'B2', focus: ['Đủ 4 kỹ năng theo đề thật, có tính giờ', 'Writing Task 1 (biểu đồ, bản đồ, quy trình) + Task 2 đủ 4 dạng', 'Speaking Part 3: giải thích, so sánh, nêu ví dụ', 'Collocation + từ học thuật (AWL)'] },
  { name: 'IELTS nâng cao', from: '6.5', to: '7.5–8.0', months: 'Tháng 16–24', cefr: 'C1', focus: ['Độ chính xác: câu phức không lỗi', 'Từ vựng ít gặp, dùng tự nhiên', 'Phân tích lỗi sai từng đề thi thử', 'Thi thử full đề mỗi tuần'] },
];

export interface PlanDay {
  n: number; week: number; title: string;
  /** bài ngữ pháp trong Thư viện (đúng tên) */
  gram: string[];
  /** đề nói của thầy (1–10) */
  speak: number;
  /** ngày lẻ đọc, ngày chẵn viết; task = đề cụ thể */
  rw: { kind: 'read' | 'write'; task: string };
  test?: boolean;
  /** ngày ôn điểm yếu: bài ngữ pháp chọn tự động từ điểm thấp nhất (1 = trong tháng 1, 2 = mọi bài đã học) */
  weak?: 1 | 2;
}

const g = (n: number, week: number, title: string, gram: string[], speak: number, rw: PlanDay['rw'], test = false, weak?: 1 | 2): PlanDay =>
  ({ n, week, title, gram, speak, rw, test, weak });
const R = (task = '1 bài đọc hiểu mức A2: đọc lướt lấy ý chính trước, rồi mới làm câu hỏi'): PlanDay['rw'] => ({ kind: 'read', task });
const W = (task: string): PlanDay['rw'] => ({ kind: 'write', task });

/** Tháng 1: 24 ngày học (4 tuần × 6 ngày). Ngày 6 mỗi tuần = ôn + kiểm tra. */
export const MONTH1: PlanDay[] = [
  g(1, 1, 'Kiểm tra lại 3 thì đã biết', ['Hiện tại đơn', 'Quá khứ đơn', 'Hiện tại tiếp diễn'], 1, R('1 bài đọc hiểu mức A2 để biết mình đang ở đâu (ghi lại điểm)')),
  g(2, 1, 'Câu hỏi & phủ định', ['Câu hỏi có từ để hỏi', 'Câu phủ định với do/does/did'], 1, W('Viết 6 câu hỏi về quê của bạn (Where…? What…? How…?) rồi tự trả lời')),
  g(3, 1, 'Tương lai gần: be going to', ['Tương lai gần'], 5, R()),
  g(4, 1, 'Tương lai đơn: will', ['Tương lai đơn'], 5, W('Viết 80 từ: kế hoạch cuối tuần của bạn (dùng be going to + will)')),
  g(5, 1, 'can / must / should', ['Động từ khuyết thiếu'], 2, R()),
  g(6, 1, 'Ôn tuần 1 + kiểm tra', ['Tương lai gần', 'Tương lai đơn', 'Động từ khuyết thiếu'], 2, W('Viết 100 từ: công việc của bạn (bạn làm gì, phải làm gì, sắp tới định làm gì)'), true),
  g(7, 2, 'Hiện tại hoàn thành', ['Hiện tại hoàn thành'], 6, R()),
  g(8, 2, 'for / since', ['for / since với hiện tại hoàn thành'], 6, W('Viết 80 từ: những nơi bạn đã từng đến (I have been to…, I have lived in … since …)')),
  g(9, 2, 'So sánh hơn', ['So sánh hơn'], 1, R()),
  g(10, 2, 'So sánh nhất + so sánh bằng', ['So sánh nhất', 'So sánh bằng'], 1, W('Viết 80 từ so sánh Đà Nẵng với Huế (bigger, more beautiful, the best, as … as)')),
  g(11, 2, 'Liên từ: and, but, because, so, when', ['Liên từ', 'Liên từ: when'], 8, R()),
  g(12, 2, 'Ôn tuần 2 + kiểm tra', ['Hiện tại hoàn thành', 'So sánh hơn', 'Liên từ'], 8, W('Viết 100 từ về một người bạn thân, nối câu bằng because / so / when'), true),
  g(13, 3, 'There is / are · much / a little', ['There is / There are', 'much / a little + danh từ không đếm được'], 4, R()),
  g(14, 3, 'Động từ + to V / V-ing', ['Động từ + to V', 'Động từ + V-ing'], 4, W('Viết 80 từ: món ăn bạn thích (I enjoy eating…, I want to try…)')),
  g(15, 3, 'to V chỉ mục đích · giới từ + V-ing', ['to V chỉ mục đích', 'Giới từ + V-ing'], 3, R()),
  g(16, 3, 'Câu điều kiện loại 0 và 1', ['Câu điều kiện loại 0', 'Câu điều kiện loại 1'], 3, W('Viết 80 từ: nếu ngày mai trời mưa bạn sẽ làm gì (If it rains, I will…)')),
  g(17, 3, 'Mệnh đề quan hệ: who / which / that', ['Mệnh đề quan hệ', 'Mệnh đề quan hệ với that'], 7, R()),
  g(18, 3, 'Ôn tuần 3 + kiểm tra', ['Câu điều kiện loại 1', 'Mệnh đề quan hệ', 'Động từ + to V'], 7, W('Viết 100 từ về một bộ phim / cuốn sách bạn thích (dùng who / which)'), true),
  g(19, 4, 'Câu bị động', ['Câu bị động'], 10, R()),
  g(20, 4, 'have to · used to', ['have to + V', 'used to + V'], 9, W('Viết 80 từ: hồi nhỏ bạn từng làm gì mà giờ không làm nữa (I used to…)')),
  g(21, 4, 'Giới từ in / on / at', ['Giới từ in', 'Giới từ on', 'Giới từ at'], 9, R()),
  g(22, 4, 'Câu điều kiện loại 2', ['Câu điều kiện loại 2'], 10, W('Viết 80 từ: nếu bạn có nhiều tiền, bạn sẽ làm gì (If I had…, I would…)')),
  g(23, 4, 'Quá khứ tiếp diễn · quá khứ hoàn thành', ['Quá khứ tiếp diễn', 'Quá khứ hoàn thành'], 6, R()),
  g(24, 4, 'Kiểm tra tháng 1', ['Hiện tại hoàn thành', 'Câu bị động', 'Câu điều kiện loại 2'], 2, W('Viết 120 từ: giới thiệu bản thân, công việc và kế hoạch học tiếng Anh của bạn'), true),
];

const RB = (task = '1 bài đọc mức A2–B1: đọc lướt lấy ý chính, gạch chân từ nối (although, however, first, then…)'): PlanDay['rw'] => ({ kind: 'read', task });
const WEAK: string[] = [];

/** Tháng 2: ngày 25–48 (tuần 5–8). Tăng dần A2 → B1, 1 bài mới/ngày. Ngày "Ôn điểm yếu" tự chọn 3 bài điểm thấp nhất. */
export const MONTH2: PlanDay[] = [
  g(25, 5, 'Tính từ -ed / -ing', ['Tính từ đuôi -ed / -ing'], 1, RB()),
  g(26, 5, 'Trạng từ cách thức', ['Trạng từ cách thức'], 1, W('Viết 100 từ: một ngày làm việc của bạn (dùng quickly, carefully, well…)')),
  g(27, 5, 'too / enough', ['too / enough'], 5, RB()),
  g(28, 5, 'some / any', ['some / any', 'much / a little + danh từ không đếm được'], 5, W('Viết 100 từ: trong tủ lạnh / căn bếp nhà bạn có gì (some, any, much, a little)')),
  g(29, 5, 'Hiện tại hoàn thành tiếp diễn', ['Hiện tại hoàn thành tiếp diễn'], 6, RB()),
  g(30, 5, 'Ôn tuần 5 + kiểm tra', ['Tính từ đuôi -ed / -ing', 'too / enough', 'Hiện tại hoàn thành tiếp diễn'], 6, W('Viết 120 từ: bạn đã học tiếng Anh bao lâu rồi, có gì thú vị / chán (I have been learning…, interesting, bored)'), true),
  g(31, 6, 'Ôn điểm yếu tháng 1', WEAK, 2, RB(), false, 1),
  g(32, 6, 'although / however', ['although / however'], 2, W('Viết 100 từ: ưu và nhược điểm khi sống ở thành phố (although, however)')),
  g(33, 6, 'so / such … that', ['so / such … that'], 8, RB()),
  g(34, 6, 'V-ing làm chủ ngữ', ['Danh động từ làm chủ ngữ'], 8, W('Viết 100 từ: sở thích của bạn (Reading is…, Playing football helps me…)')),
  g(35, 6, 'Bị động với can / must / should', ['Câu bị động với động từ khuyết thiếu'], 10, RB()),
  g(36, 6, 'Ôn tuần 6 + kiểm tra', ['although / however', 'so / such … that', 'Câu bị động với động từ khuyết thiếu'], 10, W('Viết 120 từ: ô nhiễm ở thành phố bạn, cần làm gì (should be reduced, although…)'), true),
  g(37, 7, 'Câu tường thuật', ['Câu tường thuật'], 3, RB()),
  g(38, 7, 'Câu hỏi gián tiếp', ['Câu hỏi gián tiếp'], 3, W('Viết 100 từ: kể lại một cuộc nói chuyện với đồng nghiệp (He said that…, She asked me if…)')),
  g(39, 7, 'Câu điều kiện loại 3', ['Câu điều kiện loại 3'], 4, RB()),
  g(40, 7, 'Câu ước với wish', ['Câu ước với wish'], 4, W('Viết 100 từ: 3 điều bạn ước (I wish I had…, I wish I had studied…)')),
  g(41, 7, 'Nêu ý kiến: I think that…', ['Mệnh đề that sau think / believe'], 7, RB()),
  g(42, 7, 'Ôn tuần 7 + kiểm tra', ['Câu tường thuật', 'Câu điều kiện loại 3', 'Câu ước với wish'], 7, W('Viết 120 từ: một quyết định trong quá khứ, nếu làm khác thì sao (If I had…, I wish…)'), true),
  g(43, 8, 'Ôn điểm yếu', WEAK, 9, RB(), false, 2),
  g(44, 8, 'Từ nối trình tự', ['Từ nối trình tự'], 9, W('Viết 120 từ: cách nấu một món ăn Việt Nam (First, Then, After that, Finally)')),
  g(45, 8, 'So sánh kép', ['So sánh kép'], 1, RB()),
  g(46, 8, 'Mệnh đề quan hệ có dấu phẩy', ['Mệnh đề quan hệ không xác định'], 1, W('Viết 120 từ: giới thiệu quê bạn (Huế, which is…; my mother, who…)')),
  g(47, 8, 'Ôn điểm yếu tháng 2', WEAK, 5, RB(), false, 2),
  g(48, 8, 'Kiểm tra tháng 2', ['Hiện tại hoàn thành tiếp diễn', 'although / however', 'Câu điều kiện loại 3'], 2, W('Viết 150 từ: Some people prefer to live in the countryside. Do you agree? (although, I believe that…, if…)'), true),
];

/** Cả lộ trình đã soạn (tháng 1 + tháng 2) */
export const PLAN: PlanDay[] = [...MONTH1, ...MONTH2];
/** tháng của ngày n: mỗi tháng 24 ngày học (4 tuần × 6 ngày) */
export const monthOf = (n: number) => Math.ceil(n / 24);
/** các tháng của lộ trình (tự chia theo PLAN, thêm tháng chỉ cần thêm ngày) */
export const MONTHS = [...new Set(PLAN.map((d) => monthOf(d.n)))].map((m) => { const days = PLAN.filter((d) => monthOf(d.n) === m); return { m, days, weeks: [...new Set(days.map((d) => d.week))] }; });

/** Bài ngữ pháp yếu nhất trước ngày này: điểm luyện 20 câu (P.drill) thấp nhất; chưa luyện thì lấy điểm ngữ pháp của buổi học bài đó */
export function weakGram(day: PlanDay, drill: Record<string, number> = {}, planR: Record<number, { g?: number } | undefined> = {}, k = 3): string[] {
  // weak 1 = bài của THÁNG TRƯỚC; weak 2 = mọi bài đã học (ngày 47: chỉ tháng 2)
  const pool = PLAN.filter((d) => d.n < day.n && !d.weak && (day.weak === 2 || monthOf(d.n) === monthOf(day.n) - 1) && (day.n !== 47 || d.n > 24));
  const score = new Map<string, number>();
  for (const d of pool) for (const x of d.gram) if (!score.has(x)) score.set(x, drill[x] !== undefined ? drill[x] * 5 : planR[d.n]?.g ?? 50);
  return [...score.entries()].sort((a, b) => a[1] - b[1]).slice(0, k).map((e) => e[0]);
}
/** Ngày học đã gắn bài ngữ pháp thật (ngày ôn điểm yếu: dùng danh sách đã chốt khi bắt đầu, nếu có) */
export function resolveDay(day: PlanDay, drill?: Record<string, number>, planR?: Record<number, { g?: number; wg?: string[] } | undefined>): PlanDay {
  if (!day.weak) return day;
  return { ...day, gram: planR?.[day.n]?.wg || weakGram(day, drill, planR) };
}
