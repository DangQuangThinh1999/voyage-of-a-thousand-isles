// 🎯 Lộ trình kèm 1-1 từ IELTS ~2.0 (đã biết hiện tại đơn, quá khứ đơn, tiếp diễn) → band mục tiêu.
// 2 giờ/ngày · 6 ngày/tuần · nghỉ 1 ngày. Mỗi ngày 6 khối cố định; mỗi khối có VIỆC CỤ THỂ + mở thẳng đúng bài trong app.
// Ước tính thời gian: ~200 giờ học có hướng dẫn cho mỗi bậc CEFR (A1→A2→B1→B2→C1); 2 giờ × 6 ngày ≈ 50 giờ/tháng.

export interface Phase { name: string; from: string; to: string; months: string; cefr: string; focus: string[] }
export const PHASES: Phase[] = [
  { name: 'Nền tảng', from: '2.0', to: '4.0', months: 'Tháng 1–4', cefr: 'A2', focus: ['Học nốt ngữ pháp cốt lõi: hoàn thành, tương lai, so sánh, điều kiện, bị động, mệnh đề quan hệ', '1.500 từ thông dụng nhất', 'Nghe hội thoại ngắn, chép chính tả', 'Nói 2–3 câu liền về cuộc sống hằng ngày'] },
  { name: 'Làm quen IELTS', from: '4.0', to: '5.5', months: 'Tháng 5–9', cefr: 'B1', focus: ['Speaking Part 1 + Part 2 (nói 1–2 phút)', 'Reading: tìm ý chính, từ đồng nghĩa (paraphrase)', 'Listening Part 1–2 đúng format', 'Writing: đoạn văn → Task 1 và Task 2 cơ bản', '3.000 từ'] },
  { name: 'Phát triển IELTS', from: '5.5', to: '6.5', months: 'Tháng 10–15', cefr: 'B2', focus: ['Đủ 4 kỹ năng theo đề thật, có tính giờ', 'Writing Task 1 (biểu đồ, bản đồ, quy trình) + Task 2 đủ 4 dạng', 'Speaking Part 3: giải thích, so sánh, nêu ví dụ', 'Collocation + từ học thuật (AWL)'] },
  { name: 'IELTS nâng cao', from: '6.5', to: '7.5–8.0', months: 'Tháng 16–24', cefr: 'C1', focus: ['Độ chính xác: câu phức không lỗi', 'Từ vựng ít gặp, dùng tự nhiên', 'Phân tích lỗi sai từng đề thi thử', 'Thi thử full đề mỗi tuần'] },
];

/** Lịch cố định mỗi ngày (phút) */
export const BLOCKS = [
  { k: 'vocab', ic: '📗', name: 'Từ vựng', min: 20 },
  { k: 'gram', ic: '📐', name: 'Ngữ pháp', min: 25 },
  { k: 'listen', ic: '🎧', name: 'Nghe', min: 25 },
  { k: 'speak', ic: '🗣️', name: 'Nói', min: 20 },
  { k: 'rw', ic: '📖', name: 'Đọc / Viết', min: 20 },
  { k: 'review', ic: '🔁', name: 'Ôn & sổ lỗi', min: 10 },
] as const;

export interface PlanDay {
  n: number; week: number; title: string;
  /** bài ngữ pháp trong Thư viện (đúng tên) */
  gram: string[];
  /** đề nói của thầy (1–10) */
  speak: number;
  /** ngày lẻ đọc, ngày chẵn viết; task = đề cụ thể */
  rw: { kind: 'read' | 'write'; task: string };
  listen: 'ladder' | 'listen';
  test?: boolean;
}

const g = (n: number, week: number, title: string, gram: string[], speak: number, rw: PlanDay['rw'], test = false): PlanDay =>
  ({ n, week, title, gram, speak, rw, listen: n % 2 ? 'ladder' : 'listen', test });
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

/** Việc cụ thể của từng khối trong ngày d → [mô tả, đường dẫn mở bài, nhãn nút][] */
export function tasksOf(d: PlanDay): Record<string, { task: string; links: [path: string, label: string][] }> {
  const sp = `/giao-tiep/de-cua-thay?de=${d.speak}`;
  return {
    vocab: { task: 'Học 10 từ mới (1 nhóm), mỗi từ đặt 1 câu của riêng bạn. Rồi ôn các từ đến hạn.', links: [['/tu-moi/hoc-tu', '📗 Học từ'], ['/on-tu', '🔁 Ôn từ']] },
    gram: { task: d.n === 1 ? 'Mỗi bài: đọc lại công thức, làm phần luyện 20 câu. Dưới 16/20 thì học lại bài đó trước khi đi tiếp.' : 'Đọc bài: công thức → câu đúng / câu sai. Làm phần luyện 20 câu, cần đúng ≥ 16/20. Rồi tự đặt 3 câu về bạn.',
      links: d.gram.map((x) => [`/ngu-phap/thu-vien?l=${encodeURIComponent(x)}`, '📐 ' + x]) },
    listen: d.listen === 'ladder'
      ? { task: 'Nghe theo cụm: nghe → nói lại từng cụm, lên thêm ít nhất 2 bậc. Chưa nghe rõ thì bấm 🐢 chậm.', links: [['/ky-nang/nghe-theo-cum', '🎧 Nghe theo cụm']] }
      : { task: '1 bài nghe hiểu mức A2: nghe 2 lần KHÔNG nhìn chữ, trả lời câu hỏi, rồi mới mở lời thoại xem nghe sót chữ nào.', links: [['/ky-nang/nghe-hieu', '🎧 Nghe hiểu']] },
    speak: { task: `Đề của thầy số ${d.speak}: đọc bài mẫu to 2 lần, rồi ghi âm tự trả lời 3 câu Part 1 (mỗi câu 2–3 câu). Nghe lại, ghi lỗi vào sổ.`, links: [[sp, `🗣️ Đề ${d.speak}`]] },
    rw: d.rw.kind === 'read' ? { task: d.rw.task, links: [['/ky-nang/doc-hieu', '📖 Đọc hiểu'], ['/ky-nang/doc-bao', '📰 Đọc báo']] }
      : { task: d.rw.task + '. Dùng ngữ pháp hôm nay. Nộp để máy chấm, sửa hết lỗi rồi chép lại bản đúng.', links: [['/viet/viet-bai', '✍️ Viết & chấm']] },
    review: { task: d.test ? 'Ngày kiểm tra: làm lại phần luyện 20 câu của các bài trong tuần (không xem bài). Bài nào < 16/20 → tuần sau học lại.' : 'Ôn lại từ hôm nay + xem sổ lỗi sai, tự sửa lại 3 lỗi.', links: [['/ngu-phap/so-loi-sai', '📒 Sổ lỗi sai'], ['/on-tu', '🔁 Ôn từ']] },
  };
}

/** Ngày học hiện tại = ngày đầu tiên chưa xong đủ 6 khối */
export const planDone = (done: Record<string, number[]> | undefined, n: number) => (done?.[n] || []).length >= BLOCKS.length;
