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
// ── Tháng 3–6 (ngày 49–144, tuần 9–24) ─────────────────────────────────────────
// Dán vào src/data/plan2.ts NGAY SAU MONTH2 (dùng lại g, W, WEAK, PlanDay đã có trong file).
// Nhịp độ theo PHASES:
//   Tháng 3–4 = "Nền tảng" (A2 → B1): học nốt ngữ pháp cốt lõi; IELTS chỉ làm quen nhẹ
//              (Speaking Part 1, đoạn văn ngắn kiểu Task 1/Task 2, dạng câu hỏi Reading đơn giản).
//   Tháng 5–6 = "Làm quen IELTS" (B1): Speaking Part 2 cue card, Task 1 đủ ≥150 từ (từ tháng 5),
//              Task 2 tăng dần 150 → 200 → 230 → đủ ≥250 từ ở 2 tuần cuối tháng 6.
// Ngày ôn điểm yếu: weak: 1 = bài yếu nhất của THÁNG TRƯỚC (đầu mỗi tháng) · weak: 2 = bài yếu nhất của MỌI bài đã học (gần cuối tháng).
//
// ⚠️ 27 bài ngữ pháp MỚI (chưa có trong LESSONS của src/lib/grammarLessons.ts) được liệt kê trong NEW_GRAM_KEYS ở cuối file.
// Phải viết các bài đó vào LESSONS (cùng dạng formula/simple/ok/bad/note/quiz) TRƯỚC khi bật tháng 3–6.
// Ngữ pháp B2/C1 (đảo ngữ, câu chẻ, điều kiện hỗn hợp, mệnh đề phân từ…) KHÔNG đưa vào đây: để tháng 7+ (xem missing-lessons.md).
//
// Lưu ý cho WriteStep: số từ cần viết = số ĐẦU TIÊN đứng ngay trước chữ " từ" → mọi đề viết đều bắt đầu bằng "Viết … N từ".

/** Đọc mức A2–B1 (tháng 3–4): bài ngắn, dạng câu hỏi IELTS đơn giản */
const RC = (task = 'Reading mức A2–B1: 1 đoạn ~350 từ, đọc lướt 2 phút lấy ý chính trước, rồi làm 5 câu hỏi'): PlanDay['rw'] => ({ kind: 'read', task });
/** Đọc theo format IELTS Academic Reading (tháng 5–6): ghi rõ dạng câu hỏi chính thức + thời gian */
const RD = (task: string): PlanDay['rw'] => ({ kind: 'read', task: `IELTS Academic Reading · ${task}` });

const T1_RUBRIC = 'Summarise the information by selecting and reporting the main features, and make comparisons where relevant.';
/** Writing Task 1 đầy đủ: 20 phút, ít nhất 150 từ, phải có overview, không nêu ý kiến cá nhân */
const T1 = (prompt: string, data: string): PlanDay['rw'] =>
  W(`Viết ít nhất 150 từ (20 phút) · IELTS Academic Writing Task 1 · ${prompt} ${T1_RUBRIC} Write at least 150 words. · Số liệu: ${data} · (Mở bài paraphrase → Overview 2 đặc điểm chính → 2 đoạn chi tiết có số liệu; KHÔNG nêu ý kiến cá nhân.)`);
/** Luyện từng phần Task 1 (chưa viết đủ bài) */
const T1p = (words: number, part: string, prompt: string, data: string): PlanDay['rw'] =>
  W(`Viết ${words} từ: ${part} · Đề IELTS Writing Task 1: ${prompt} ${T1_RUBRIC} · Số liệu: ${data}`);
/** Writing Task 2 đầy đủ: 40 phút, ít nhất 250 từ, đúng câu lệnh chuẩn của đề thi */
const T2 = (topic: string, q: string, note = ''): PlanDay['rw'] =>
  W(`Viết ít nhất 250 từ (40 phút) · IELTS Writing Task 2 · Write about the following topic: ${topic} ${q} Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.${note ? ' · ' + note : ''}`);
/** Luyện Task 2 ngắn hơn chuẩn (từng phần, hoặc cả bài nhưng chưa đủ 250 từ) */
const T2p = (words: number, part: string, topic: string, q: string): PlanDay['rw'] =>
  W(`Viết ${words} từ: ${part} · Đề IELTS Writing Task 2: ${topic} ${q} Give reasons for your answer and include any relevant examples from your own knowledge or experience.`);

// Đề tự soạn (không chép sách Cambridge). Câu lệnh cuối theo đúng các dạng đề Task 2 chính thức.
const Q_AGREE = 'To what extent do you agree or disagree?';
const Q_BOTH = 'Discuss both these views and give your own opinion.';
const Q_ADV = 'Do the advantages of this outweigh the disadvantages?';
const Q_POSNEG = 'Is this a positive or negative development?';
const P_UNI = 'Some people think that all university students should study at least one subject outside their main field, such as art or music.';
const P_ROADS = 'Some people believe that building more roads is the best way to reduce traffic in cities. Others think that improving public transport is more effective.';
const P_HOME = 'These days, more and more people work from home rather than travelling to an office every day.';
// Số liệu Task 1 (tự soạn, chỉ để luyện tập)
const D_MUSEUM = ['The graph below shows the number of visitors to three museums in a city between 2000 and 2020.', 'visitors per year, in thousands — Museum A: 2000 120, 2005 150, 2010 210, 2015 260, 2020 180 · Museum B: 200, 190, 170, 150, 140 · Museum C: 50, 60, 90, 140, 230'] as const;
const D_TRAVEL = ['The chart below shows the percentage of adults in one country who used five ways of travelling to work in 2005 and 2025.', '2005 → 2025 (%) — car 45 → 38 · bus 20 → 24 · bicycle 15 → 10 · train 10 → 20 · walking 10 → 8'] as const;
const D_SPEND = ['The pie charts below show how the average household in one country spent its money in 1995 and 2025.', '1995 → 2025 (%) — housing 25 → 35 · food 35 → 20 · transport 15 → 18 · entertainment 10 → 15 · other 15 → 12'] as const;
const D_DEVICE = ['The chart below shows the percentage of households in one country that owned three types of computer device in 2010, 2015, 2020 and 2025.', '% of households — desktop computer: 60, 55, 40, 30 · laptop: 30, 50, 65, 70 · tablet: 5, 25, 45, 50'] as const;

/** Tháng 3: ngày 49–72 (tuần 9–12). Nền tảng A2 → B1: danh từ – mạo từ, động từ, khuyết thiếu, điều kiện; cuối tháng làm quen format IELTS + Speaking Part 1. */
export const MONTH3: PlanDay[] = [
  g(49, 9, 'Ôn điểm yếu tháng 2', WEAK, 1, RC('Đọc lại 1 bài đọc tháng 2 đã sai nhiều nhất; tìm câu chứa đáp án và gạch chân các cặp từ đồng nghĩa (paraphrase) giữa câu hỏi và bài'), false, 1),
  g(50, 9, 'Mạo từ a / an / the · khi nào không dùng', ['Mạo từ an', 'Mạo từ the', 'Không dùng mạo từ'], 1, W('Viết 120 từ: kể một chuyến đi (dùng đúng a / an / the; nói chung chung thì không dùng mạo từ: Tourists love…, Nature is…)')),
  g(51, 9, 'Danh từ không đếm được: information, advice, news', ['Danh từ đếm được / không đếm được nâng cao', 'Danh từ số nhiều'], 5, RC('Reading mức A2–B1: 1 đoạn ~300 từ về sức khỏe; làm 5 câu Multiple choice (chọn A, B, C hoặc D)')),
  g(52, 9, 'each / every / all / both / either / neither', ['Lượng từ: each / every / all / both / either / neither'], 5, W('Viết 120 từ: giới thiệu các thành viên trong gia đình (Both of my parents…, Each of us…, Neither of my brothers…)')),
  g(53, 9, 'Hòa hợp chủ ngữ – động từ', ['Hòa hợp chủ ngữ – động từ nâng cao'], 8, RC('Reading mức A2–B1: 1 đoạn ~300 từ; làm quen dạng TRUE / FALSE / NOT GIVEN (5 câu). NOT GIVEN = bài không nói tới, đừng đoán theo hiểu biết riêng')),
  g(54, 9, 'Ôn tuần 9 + kiểm tra', ['Không dùng mạo từ', 'Danh từ đếm được / không đếm được nâng cao', 'Hòa hợp chủ ngữ – động từ nâng cao'], 8, W('Viết 150 từ: lời khuyên cho người mới học tiếng Anh (advice, information, equipment không có số nhiều; Everyone needs…, One of the best ways is…)'), true),

  g(55, 10, 'Tương lai tiếp diễn: will be + V-ing', ['Tương lai tiếp diễn'], 2, RC('Reading mức A2–B1: 1 đoạn ~300 từ về cuộc sống năm 2050; làm 5 câu Short-answer questions (Choose NO MORE THAN TWO WORDS from the passage for each answer)')),
  g(56, 10, 'Nói về tương lai: will / going to / hiện tại tiếp diễn', ['Tương lai đơn', 'Tương lai gần', 'Hiện tại tiếp diễn'], 2, W('Viết 120 từ: kế hoạch tháng tới của bạn (I\'m meeting… on Friday, I\'m going to…, I think I will…, This time next month I will be…)')),
  g(57, 10, 'stop / remember / try + to V hay V-ing', ['Động từ + to V / V-ing đổi nghĩa'], 6, RC()),
  g(58, 10, 'used to · be used to · get used to', ['used to + V', 'be / get used to + V-ing'], 6, W('Viết 120 từ: lần đầu bạn sống / làm việc ở một nơi mới (At first I wasn\'t used to…, I soon got used to…, I used to…)')),
  g(59, 10, 'Cụm động từ thông dụng: look for, give up, find out…', ['Cụm động từ thông dụng (phrasal verbs)'], 3, RC('Reading mức A2–B1: 1 đoạn ~350 từ; gạch chân các cụm động từ, rồi làm 5 câu Sentence completion (Choose ONE WORD ONLY from the passage for each answer)')),
  g(60, 10, 'Ôn tuần 10 + kiểm tra', ['Tương lai tiếp diễn', 'Động từ + to V / V-ing đổi nghĩa', 'be / get used to + V-ing'], 3, W('Viết 150 từ: một thói quen bạn đã bỏ và một thói quen mới bạn đang tập (I stopped…, I\'m trying to…, I\'m getting used to…)'), true),

  g(61, 11, 'Suy đoán: must / might / can\'t', ['Động từ khuyết thiếu chỉ suy đoán'], 4, RC()),
  g(62, 11, 'Tiếc nuối: should have / could have + V3', ['should have / could have + V3'], 4, W('Viết 120 từ: kể một sai lầm nhỏ của bạn và điều lẽ ra nên làm (I should have…, I shouldn\'t have…, I could have…)')),
  g(63, 11, 'unless / as long as / provided that', ['Điều kiện với unless / as long as / provided that'], 7, RC('Reading mức A2–B1: 1 đoạn ~350 từ; làm 5 câu Multiple choice, ghi lại từ đồng nghĩa giữa đáp án đúng và bài')),
  g(64, 11, 'Chỉ mục đích: so that / in order to', ['Chỉ mục đích: so that / in order to', 'to V chỉ mục đích'], 7, W('Viết 120 từ: bạn học tiếng Anh để làm gì (I study every day so that I can…, in order to…)')),
  g(65, 11, 'Ôn câu điều kiện loại 1 – 2 – 3', ['Câu điều kiện loại 1', 'Câu điều kiện loại 2', 'Câu điều kiện loại 3'], 9, RC()),
  g(66, 11, 'Ôn tuần 11 + kiểm tra', ['Động từ khuyết thiếu chỉ suy đoán', 'should have / could have + V3', 'Điều kiện với unless / as long as / provided that'], 9, W('Viết 150 từ: lời khuyên để sống khỏe (You won\'t feel better unless…, as long as…, Last year I should have…)'), true),

  g(67, 12, 'Giới từ đi kèm: interested in, depend on…', ['Giới từ đi kèm tính từ / động từ'], 10, RC('Reading mức B1: 1 đoạn ~350 từ; làm 6 câu Note completion (Choose ONE WORD ONLY from the passage for each answer); chú ý giới từ đi sau động từ / tính từ')),
  g(68, 12, 'Câu hỏi đuôi: …, isn\'t it?', ['Câu hỏi đuôi'], 10, W('Viết 120 từ: một đoạn hội thoại làm quen với đồng nghiệp mới (You\'re from Hue, aren\'t you? It\'s hot today, isn\'t it?)')),
  g(69, 12, 'Ôn điểm yếu', WEAK, 1, RC('Làm lại các câu đọc sai trong tuần 9–11; ghi 10 cặp từ đồng nghĩa (paraphrase) vào sổ'), false, 2),
  g(70, 12, 'Nối câu đúng dấu câu', ['Dấu câu: nối câu đúng', 'Liên từ'], 2, W('Viết 150 từ: 1 đoạn văn trả lời "Should children start learning English at primary school?" (I believe that… → because… → For example,… → câu kết; không nối hai câu bằng dấu phẩy)')),
  g(71, 12, 'Làm quen IELTS + Speaking Part 1', ['Câu hỏi có từ để hỏi', 'Câu hỏi Yes/No', 'Trạng từ tần suất → hiện tại đơn'], 5, RC('Làm quen cấu trúc bài thi IELTS Academic: Listening 4 phần, 40 câu, khoảng 30 phút · Reading 3 bài, 40 câu, 60 phút · Writing Task 1 + Task 2, 60 phút · Speaking 3 phần, 11–14 phút (Part 1 hỏi về bản thân, 4–5 phút). Sau đó đọc 1 đoạn ~350 từ, làm 5 câu TRUE / FALSE / NOT GIVEN')),
  g(72, 12, 'Kiểm tra tháng 3', ['Danh từ đếm được / không đếm được nâng cao', 'Động từ + to V / V-ing đổi nghĩa', 'Điều kiện với unless / as long as / provided that'], 2, W('Viết 150 từ: 1 đoạn văn trả lời "Is it better to live in a city or in the countryside?" (câu chủ đề → 2 lý do → ví dụ → câu kết)'), true),
];

/** Tháng 4: ngày 73–96 (tuần 13–16). Hoàn thành nền tảng B1: tường thuật, bị động, vị trí, số liệu, đoạn văn lập luận. Làm quen nhẹ Task 1 / Task 2 bằng đoạn ngắn. */
export const MONTH4: PlanDay[] = [
  g(73, 13, 'Ôn điểm yếu tháng 3', WEAK, 3, RC('Reading mức B1: 1 đoạn ~400 từ; 5 câu TRUE / FALSE / NOT GIVEN, rồi làm lại câu sai của tháng 3'), false, 1),
  g(74, 13, 'Động từ tường thuật: advise, suggest, warn…', ['Động từ tường thuật'], 3, W('Viết 120 từ: kể lại lời khuyên của bác sĩ / sếp / thầy cô (He advised me to…, She suggested going…, They warned me not to…)')),
  g(75, 13, 'Tường thuật câu hỏi & yêu cầu', ['Câu tường thuật', 'Câu hỏi gián tiếp'], 8, RC()),
  g(76, 13, 'Nhờ người khác làm: have / get something done', ['Câu nhờ vả: have / get something done'], 8, W('Viết 120 từ: những việc bạn thường nhờ / thuê người khác làm (I have my hair cut every month, I get my motorbike repaired…)')),
  g(77, 13, 'Ôn mệnh đề quan hệ: who, which, whose, where', ['Mệnh đề quan hệ', 'Mệnh đề quan hệ không xác định'], 7, RC('Reading mức B1: 1 đoạn ~400 từ, 4 đoạn nhỏ; làm quen Matching headings: chọn tiêu đề cho 4 đoạn từ danh sách 6 tiêu đề')),
  g(78, 13, 'Ôn tuần 13 + kiểm tra', ['Động từ tường thuật', 'Câu nhờ vả: have / get something done', 'Mệnh đề quan hệ không xác định'], 7, W('Viết 150 từ: kể về một người thầy / người sếp đã giúp bạn (Mr Nam, who…, He advised me to…, He suggested…)'), true),

  g(79, 14, 'Bị động hoàn thành: has been built', ['Câu bị động ở thì hoàn thành và tiếp diễn'], 10, RC()),
  g(80, 14, 'Bị động mô tả các bước làm', ['Câu bị động trong quy trình', 'Từ nối trình tự'], 10, W('Viết 100 từ: cách pha một ly cà phê phin, dùng bị động (First, the coffee is put into…, Then hot water is poured…, Finally, ice is added…)')),
  g(81, 14, 'Giới từ vị trí: next to, opposite, in the north of', ['Giới từ chỉ vị trí và phương hướng'], 1, RC('Reading mức B1: 1 đoạn ~350 từ tả một khu phố; vẽ sơ đồ theo bài, rồi làm 5 câu Short-answer questions (NO MORE THAN TWO WORDS)')),
  g(82, 14, 'Tả nơi chốn trước – sau', ['Câu bị động ở thì hoàn thành và tiếp diễn', 'Giới từ chỉ vị trí và phương hướng'], 1, W('Viết 120 từ: khu bạn ở 10 năm trước và bây giờ (A new market has been built next to…, The old cinema has been replaced by…, opposite…)')),
  g(83, 14, 'Từ quy chiếu: this / these / it / they', ['Từ quy chiếu: this / these / it / they'], 2, RC()),
  g(84, 14, 'Ôn tuần 14 + kiểm tra', ['Câu bị động trong quy trình', 'Câu bị động ở thì hoàn thành và tiếp diễn', 'Giới từ chỉ vị trí và phương hướng'], 2, W('Viết 150 từ: trường / công ty của bạn đã thay đổi thế nào (has been built, has been moved, is being repaired; next to, in the north of)'), true),

  g(85, 15, 'Từ vựng xu hướng: tăng, giảm, giữ nguyên', ['Ngôn ngữ mô tả xu hướng'], 6, RC('Đọc 1 biểu đồ đường đơn giản + đoạn mô tả ~200 từ; trả lời 6 Short-answer questions (năm nào cao nhất, tăng hay giảm, tăng bao nhiêu)')),
  g(86, 15, 'Làm quen Task 1: câu mở bài + xu hướng chính', ['Ngôn ngữ mô tả xu hướng', 'Quá khứ đơn'], 6, T1p(80, 'CHỈ viết 1 câu mở bài (viết lại đề bằng từ của mình) + 2–3 câu nêu xu hướng chính, chưa cần số liệu', D_MUSEUM[0], D_MUSEUM[1])),
  g(87, 15, 'So sánh số liệu: twice as many, half, a third', ['So sánh số liệu & tỉ lệ', 'So sánh hơn'], 4, RC()),
  g(88, 15, 'whereas / while: so sánh hai nhóm', ['Từ nối so sánh – đối lập: whereas / while / in contrast'], 4, T1p(100, 'viết 1 câu mở bài + 4–5 câu so sánh năm 2005 với 2025 (dùng whereas, while, twice as many)', D_TRAVEL[0], D_TRAVEL[1])),
  g(89, 15, 'Speaking Part 1: trả lời 2–3 câu (ý – lý do – ví dụ)', ['Liên từ', 'Mệnh đề that sau think / believe'], 5, RC()),
  g(90, 15, 'Ôn tuần 15 + kiểm tra', ['Ngôn ngữ mô tả xu hướng', 'So sánh số liệu & tỉ lệ', 'Từ nối so sánh – đối lập: whereas / while / in contrast'], 5, T1p(120, 'viết mở bài + overview (2 thay đổi lớn nhất) + 1 đoạn chi tiết có số liệu', D_SPEND[0], D_SPEND[1]), true),

  g(91, 16, 'Từ nối lập luận: Firstly, Moreover, For example', ['Từ nối lập luận: Firstly, Moreover, For example'], 9, RC()),
  g(92, 16, 'Đoạn văn nêu ý kiến kiểu Task 2', ['Từ nối lập luận: Firstly, Moreover, For example', 'Mệnh đề that sau think / believe'], 9, T2p(120, '1 đoạn văn nêu ý kiến (câu chủ đề → lý do → ví dụ → câu kết)', 'Some people think that children should learn to cook at school.', Q_AGREE)),
  g(93, 16, 'Nói mềm hơn: tend to, may, most people', ['Ngôn ngữ rào đón (hedging)'], 3, RC('Reading mức B1: 1 đoạn ~400 từ nêu ý kiến; làm 5 câu Multiple choice; gạch chân may, tend to, most')),
  g(94, 16, 'Đoạn văn ưu – nhược điểm', ['although / however', 'Từ nối lập luận: Firstly, Moreover, For example'], 6, T2p(150, '2 đoạn ngắn: 1 đoạn ưu điểm, 1 đoạn nhược điểm (chưa cần mở bài, kết bài)', P_HOME, Q_ADV)),
  g(95, 16, 'Ôn điểm yếu', WEAK, 8, RC('Làm lại 3 bài đọc sai nhiều nhất của tháng 3–4; ghi tên dạng câu hỏi nào mình hay sai nhất'), false, 2),
  g(96, 16, 'Kiểm tra tháng 4', ['Động từ tường thuật', 'Câu bị động ở thì hoàn thành và tiếp diễn', 'Ngôn ngữ mô tả xu hướng'], 1, T1p(120, 'viết mở bài + overview + 1 đoạn chi tiết có số liệu', D_DEVICE[0], D_DEVICE[1]), true),
];

/** Tháng 5: ngày 97–120 (tuần 17–20). Bắt đầu đúng format IELTS ở mức B1: Task 1 đủ ≥150 từ, Speaking Part 2 cue card, các dạng câu hỏi Reading; cuối tháng làm quen Task 2. */
export const MONTH5: PlanDay[] = [
  g(97, 17, 'Ôn điểm yếu tháng 4', WEAK, 6, RD('TRUE / FALSE / NOT GIVEN: 1 bài ~600 từ, 7 câu, 15 phút'), false, 1),
  g(98, 17, 'Task 1 đầy đủ đầu tiên: biểu đồ đường', ['Ngôn ngữ mô tả xu hướng', 'So sánh số liệu & tỉ lệ'], 6, T1(D_MUSEUM[0], D_MUSEUM[1])),
  g(99, 17, 'Speaking Part 2: đọc cue card, 1 phút ghi chú, nói 1–2 phút', ['Từ nối trình tự', 'Quá khứ đơn'], 6, RD('Sentence completion: 1 bài ~600 từ, 6 câu (Choose NO MORE THAN TWO WORDS from the passage for each answer), 15 phút')),
  g(100, 17, 'Task 1: biểu đồ cột', ['So sánh số liệu & tỉ lệ', 'Từ nối so sánh – đối lập: whereas / while / in contrast'], 7, T1(D_TRAVEL[0], D_TRAVEL[1])),
  g(101, 17, 'Số liệu dự báo: is expected to', ['Ngôn ngữ dự báo: is expected / projected to'], 7, RD('Matching headings: 1 bài ~650 từ, 6 đoạn, chọn tiêu đề từ danh sách i–ix, 18 phút')),
  g(102, 17, 'Ôn tuần 17 + kiểm tra', ['Ngôn ngữ mô tả xu hướng', 'So sánh số liệu & tỉ lệ', 'Ngôn ngữ dự báo: is expected / projected to'], 8, T1('The graph below shows the population of a city in three age groups from 2000 to 2020, with projections to 2040.', 'in thousands (2030 and 2040 are projections) — aged 0–14: 2000 300, 2010 280, 2020 250, 2030 220, 2040 200 · aged 15–64: 900, 1000, 1050, 1040, 1000 · aged 65 and over: 100, 140, 200, 280, 350'), true),

  g(103, 18, 'Speaking Part 2: tả một người', ['Mệnh đề quan hệ không xác định', 'Tính từ đuôi -ed / -ing'], 8, RD('Multiple choice: 1 bài ~650 từ, 5 câu, 15 phút')),
  g(104, 18, 'Task 1: biểu đồ tròn', ['So sánh số liệu & tỉ lệ', 'Hòa hợp chủ ngữ – động từ nâng cao'], 4, T1(D_SPEND[0], D_SPEND[1])),
  g(105, 18, 'Speaking Part 2: tả một nơi chốn', ['Mệnh đề quan hệ', 'There is / There are'], 1, RD('Summary completion: 1 bài ~700 từ; điền tóm tắt bằng từ trong bài (ONE WORD ONLY), 6 câu, 18 phút')),
  g(106, 18, 'Task 1: bảng số liệu', ['So sánh nhất', 'Từ nối so sánh – đối lập: whereas / while / in contrast'], 1, T1('The table below shows the average number of hours per week that people in four age groups spent on three free-time activities in 2024.', 'social media / watching TV / doing sport — aged 16–24: 18 / 6 / 5 · aged 25–44: 10 / 9 / 4 · aged 45–64: 5 / 14 / 3 · aged 65 and over: 2 / 20 / 2')),
  g(107, 18, 'Speaking Part 2: kể một trải nghiệm', ['Quá khứ tiếp diễn', 'Quá khứ hoàn thành'], 7, RD('Matching information ("Which paragraph contains the following information?"): 1 bài ~700 từ, 6 câu, 18 phút')),
  g(108, 18, 'Ôn tuần 18 + kiểm tra', ['So sánh nhất', 'Hòa hợp chủ ngữ – động từ nâng cao', 'Từ nối so sánh – đối lập: whereas / while / in contrast'], 3, T1(D_DEVICE[0], D_DEVICE[1]), true),

  g(109, 19, 'Đọc hiểu quy trình', ['Câu bị động trong quy trình', 'Từ nối trình tự'], 10, RD('Flow-chart completion: 1 bài ~700 từ mô tả một quy trình, 6 câu (Choose NO MORE THAN TWO WORDS from the passage for each answer), 18 phút')),
  g(110, 19, 'Task 1: quy trình (process)', ['Câu bị động trong quy trình', 'Từ nối trình tự'], 10, T1('The diagram below shows how used glass bottles are recycled to make new bottles.', 'các bước trong sơ đồ — 1 bottles are collected from homes and recycling bins · 2 transported to a recycling plant · 3 sorted by colour (clear, green, brown) · 4 washed · 5 crushed into small pieces · 6 melted in a furnace · 7 shaped into new bottles in moulds · 8 filled and delivered to shops')),
  g(111, 19, 'Speaking Part 2 → Part 3: giải thích lý do', ['Liên từ', 'so / such … that'], 9, RD('Diagram label completion: 1 bài ~700 từ mô tả một công trình, 5 câu (ONE WORD ONLY), 18 phút')),
  g(112, 19, 'Task 1: bản đồ (maps)', ['Câu bị động ở thì hoàn thành và tiếp diễn', 'Giới từ chỉ vị trí và phương hướng'], 9, T1('The maps below show the village of Seaview in 2000 and today.', 'năm 2000: small fishing port in the north, rows of fishermen\'s houses along the beach, farmland in the east, one narrow road from the south · hiện nay: the port has been replaced by a marina for tourist boats, two hotels have been built along the beach, the farmland has been turned into a golf course, the road has been widened and a car park has been added next to the beach')),
  g(113, 19, 'Speaking Part 3: so sánh xưa và nay', ['used to + V', 'So sánh hơn', 'Hiện tại hoàn thành'], 5, RD('Short-answer questions + TRUE / FALSE / NOT GIVEN: 1 bài ~750 từ, 11 câu, 20 phút')),
  g(114, 19, 'Ôn tuần 19 + kiểm tra', ['Câu bị động trong quy trình', 'Câu bị động ở thì hoàn thành và tiếp diễn', 'Giới từ chỉ vị trí và phương hướng'], 5, T1('The diagram below shows how rainwater is collected and used in a house.', 'các bước trong sơ đồ — 1 rain falls on the roof · 2 it flows into gutters · 3 it goes down a pipe · 4 leaves and dirt are removed by a filter · 5 the water is stored in an underground tank · 6 it is pumped back into the house · 7 it is used for flushing toilets and watering the garden'), true),

  g(115, 20, 'Task 2 là gì: các dạng đề + phân tích đề', ['Từ nối lập luận: Firstly, Moreover, For example'], 2, RD('TRUE / FALSE / NOT GIVEN + Note completion: 1 bài ~750 từ, 12 câu, 20 phút')),
  g(116, 20, 'Mở bài Task 2: viết lại đề + nêu quan điểm', ['Mệnh đề that sau think / believe', 'Từ quy chiếu: this / these / it / they'], 2, T2p(60, 'CHỈ viết mở bài (câu 1 viết lại đề bằng từ của mình, câu 2 nêu rõ quan điểm)', P_UNI, Q_AGREE)),
  g(117, 20, 'Speaking Part 3: nêu ý kiến mềm + ví dụ', ['Ngôn ngữ rào đón (hedging)', 'Câu điều kiện loại 1'], 3, RD('YES / NO / NOT GIVEN (làm quen): bài nêu quan điểm tác giả ~700 từ, 6 câu, 18 phút. YES / NO / NOT GIVEN hỏi quan điểm (views / claims) của tác giả; TRUE / FALSE / NOT GIVEN hỏi thông tin (information)')),
  g(118, 20, 'Thân bài Task 2: ý chính → giải thích → ví dụ', ['Ngôn ngữ rào đón (hedging)', 'Từ nối lập luận: Firstly, Moreover, For example'], 2, T2p(150, 'viết mở bài + 1 đoạn thân bài (câu chủ đề → giải thích → ví dụ → câu kết đoạn)', P_UNI, Q_AGREE)),
  g(119, 20, 'Ôn điểm yếu', WEAK, 4, RD('Làm lại dạng câu hỏi sai nhiều nhất trong tháng 5: 1 bài ~700 từ, 20 phút'), false, 2),
  g(120, 20, 'Kiểm tra tháng 5', ['Ngôn ngữ mô tả xu hướng', 'Câu bị động trong quy trình', 'Từ nối lập luận: Firstly, Moreover, For example'], 6, T1('The chart below shows the number of international students at universities in four countries in 2015 and 2025.', 'in thousands, 2015 → 2025 — Country A 120 → 160 · Country B 80 → 150 · Country C 60 → 55 · Country D 30 → 90'), true),
];

/** Tháng 6: ngày 121–144 (tuần 21–24). Đủ 4 kỹ năng đúng format và thời gian thi (B1). Task 2: 200 → 220 → 230 từ, đủ ≥250 từ ở tuần 23–24. Mỗi tuần cuối 1 buổi thi thử. */
export const MONTH6: PlanDay[] = [
  g(121, 21, 'Ôn điểm yếu tháng 5', WEAK, 7, RD('1 passage ~750 từ, 13 câu, 20 phút; ưu tiên dạng câu hỏi tháng 5 hay sai'), false, 1),
  g(122, 21, 'Task 2 dạng Opinion (bản ngắn 200 từ)', ['Từ nối lập luận: Firstly, Moreover, For example', 'Mệnh đề that sau think / believe'], 2, T2p(200, 'viết đủ bài: mở bài → 2 đoạn thân bài → kết bài', P_UNI, Q_AGREE)),
  g(123, 21, 'Speaking full test lần 1 (Part 1 → 2 → 3, 11–14 phút)', ['Câu điều kiện loại 2', 'Động từ khuyết thiếu chỉ suy đoán'], 8, RD('Matching headings + Sentence completion: 1 bài ~800 từ, 13 câu, 20 phút')),
  g(124, 21, 'Task 2 dạng Discuss both views (200 từ)', ['although / however', 'Từ nối so sánh – đối lập: whereas / while / in contrast'], 1, T2p(200, 'viết đủ bài: mở bài → đoạn quan điểm 1 → đoạn quan điểm 2 → kết bài (nêu ý kiến của bạn)', P_ROADS, Q_BOTH)),
  g(125, 21, 'Kết bài Task 2 + sửa lỗi câu', ['Dấu câu: nối câu đúng', 'Hòa hợp chủ ngữ – động từ nâng cao'], 3, RD('Summary completion (chọn từ trong khung A–H) + Multiple choice: 1 bài ~800 từ, 13 câu, 20 phút')),
  g(126, 21, 'Ôn tuần 21 + kiểm tra: Task 1 có tính giờ', ['Ngôn ngữ dự báo: is expected / projected to', 'Từ nối lập luận: Firstly, Moreover, For example', 'Dấu câu: nối câu đúng'], 10, T1('The graph below shows the percentage of electricity produced from coal, solar power and wind in one country from 2010 to 2025, with projections to 2040.', '% of all electricity (2030 and 2040 are projections) — coal: 2010 60, 2015 50, 2020 35, 2025 25, 2030 18, 2040 10 · solar: 2, 5, 10, 18, 28, 40 · wind: 5, 8, 12, 15, 18, 22'), true),

  g(127, 22, 'Reading: TRUE / FALSE / NOT GIVEN và YES / NO / NOT GIVEN', ['Động từ tường thuật', 'Ngôn ngữ rào đón (hedging)'], 9, RD('2 passages, 40 phút: 1 bài có TRUE / FALSE / NOT GIVEN, 1 bài có YES / NO / NOT GIVEN')),
  g(128, 22, 'Task 2 dạng Advantages / Disadvantages (220 từ)', ['Câu bị động với động từ khuyết thiếu', 'Từ nối lập luận: Firstly, Moreover, For example'], 5, T2p(220, 'viết đủ bài: mở bài → ưu điểm → nhược điểm → kết bài (trả lời rõ cái nào nhiều hơn)', P_HOME, Q_ADV)),
  g(129, 22, 'Speaking Part 2: nói đủ 2 phút', ['Trạng từ cách thức', 'Tính từ đuôi -ed / -ing'], 7, RD('1 passage ~800 từ, 13 câu, 20 phút (Matching features + Short-answer questions)')),
  g(130, 22, 'Task 1 có tính giờ: quy trình', ['Câu bị động trong quy trình', 'Từ nối trình tự'], 4, T1('The diagram below shows the stages in the production of black tea.', 'các bước trong sơ đồ — 1 tea leaves are picked by hand · 2 the leaves are spread out to dry slightly (withering) · 3 they are rolled by machine · 4 they are left to react with the air and turn dark brown (oxidation) · 5 they are dried with hot air · 6 they are sorted by size · 7 the tea is packed and sent to shops')),
  g(131, 22, 'Speaking Part 3: nêu giải pháp', ['Câu điều kiện loại 1', 'Điều kiện với unless / as long as / provided that', 'Chỉ mục đích: so that / in order to'], 10, RD('Note completion + Multiple choice: 1 bài ~800 từ, 13 câu, 20 phút')),
  g(132, 22, 'Ôn tuần 22 + kiểm tra: Task 2 Problem / Solution', ['Câu bị động với động từ khuyết thiếu', 'Chỉ mục đích: so that / in order to', 'Động từ tường thuật'], 1, T2p(230, 'viết đủ bài trong 40 phút: mở bài → nguyên nhân → giải pháp → kết bài', 'In many large cities, it is becoming increasingly difficult for young people to buy their own home.', 'What are the causes of this problem, and what measures could be taken to solve it?'), true),

  g(133, 23, 'Reading full test: 3 bài, 40 câu, 60 phút', ['Từ quy chiếu: this / these / it / they', 'Ngôn ngữ rào đón (hedging)'], 1, RD('Full Reading test: 3 passages, 40 câu, 60 phút. Ghi đáp án ngay trong 60 phút (Reading không có thêm thời gian chép đáp án). Ghi lại điểm để so sánh với ngày 141')),
  g(134, 23, 'Task 2 đủ 250 từ: hai câu hỏi (direct questions)', ['Hiện tại hoàn thành', 'Ngôn ngữ rào đón (hedging)'], 4, T2('Nowadays, many people buy most of their food from large supermarkets instead of local markets.', `Why is this happening? ${Q_POSNEG}`)),
  g(135, 23, 'Ôn điểm yếu', WEAK, 8, RD('1 passage 20 phút với dạng câu hỏi có tỉ lệ đúng thấp nhất ở bài full test; ghi lý do sai'), false, 2),
  g(136, 23, 'Task 1 có tính giờ: bản đồ', ['Câu bị động ở thì hoàn thành và tiếp diễn', 'Giới từ chỉ vị trí và phương hướng'], 9, T1('The maps below show a public park in a town in 2005 and today.', 'năm 2005: a large lake in the centre, a children\'s playground in the north, open grass in the east, a car park in the south · hiện nay: the lake has been made smaller and a café has been built beside it, the playground has been moved to the west, the car park has been replaced by a sports centre, a cycle path has been added around the edge of the park, and there is a new entrance on the east side')),
  g(137, 23, 'Sửa lỗi cá nhân: mạo từ, chia động từ, nối câu', ['Không dùng mạo từ', 'Hòa hợp chủ ngữ – động từ nâng cao', 'Dấu câu: nối câu đúng'], 2, RD('2 passages, 40 phút (đủ các dạng đã học)')),
  g(138, 23, 'Thi thử 1 + ôn tuần 23', ['Câu bị động ở thì hoàn thành và tiếp diễn', 'Từ nối lập luận: Firstly, Moreover, For example', 'Ngôn ngữ rào đón (hedging)'], 8, T2('In many countries, people are continuing to work after the traditional age of retirement.', Q_POSNEG, 'Buổi thi thử: nếu có thời gian, làm thêm Listening + Reading + Task 1 ở trang Thi thử'), true),

  g(139, 24, 'Speaking full test lần 2', ['Câu điều kiện loại 2', 'should have / could have + V3', 'Câu ước với wish'], 6, RD('1 passage ~800 từ, 13 câu, 20 phút')),
  g(140, 24, 'Task 1 có tính giờ: biểu đồ kết hợp (cột + bảng)', ['So sánh số liệu & tỉ lệ', 'Từ nối so sánh – đối lập: whereas / while / in contrast'], 3, T1('The bar chart below shows the number of new petrol and electric cars sold in one country in 2015, 2020 and 2025, and the table shows their average prices.', 'cars sold, in thousands — petrol: 2015 500, 2020 450, 2025 300 · electric: 10, 60, 220 · average price (US dollars) — petrol: 22,000 / 24,000 / 26,000 · electric: 45,000 / 38,000 / 30,000')),
  g(141, 24, 'Ôn điểm yếu', WEAK, 5, RD('Full Reading test lần 2: 3 passages, 40 câu, 60 phút; so sánh điểm với ngày 133'), false, 2),
  g(142, 24, 'Task 2 đủ 250 từ: Discuss both views', ['although / however', 'Từ nối lập luận: Firstly, Moreover, For example'], 7, T2('Some people say that the main purpose of museums is to teach people about history and culture, while others believe that their main purpose is to entertain visitors.', Q_BOTH)),
  g(143, 24, 'Ôn điểm yếu cuối khóa', WEAK, 9, RD('Đọc lại sổ lỗi sai và sổ từ đồng nghĩa (paraphrase); làm lại 10 câu sai gần nhất'), false, 2),
  g(144, 24, 'Kiểm tra cuối khóa (thi thử 2)', ['Câu bị động trong quy trình', 'Từ nối lập luận: Firstly, Moreover, For example', 'Dấu câu: nối câu đúng'], 1, T2('Some people believe that private cars should be completely banned from city centres.', Q_AGREE, 'Buổi thi cuối khóa: làm đủ Listening + Reading + Writing Task 1 + Task 2 + Speaking ở trang Thi thử'), true),
];

/** 27 bài ngữ pháp MỚI dùng ở tháng 3–6 – cần thêm vào LESSONS (grammarLessons.ts). Kiểm tra: NEW_GRAM_KEYS.filter((k) => !LESSONS[k]) phải rỗng trước khi bật. */
export const NEW_GRAM_KEYS = [
  'Không dùng mạo từ',
  'Danh từ đếm được / không đếm được nâng cao',
  'Lượng từ: each / every / all / both / either / neither',
  'Hòa hợp chủ ngữ – động từ nâng cao',
  'Tương lai tiếp diễn',
  'Động từ + to V / V-ing đổi nghĩa',
  'be / get used to + V-ing',
  'Cụm động từ thông dụng (phrasal verbs)',
  'Động từ khuyết thiếu chỉ suy đoán',
  'should have / could have + V3',
  'Điều kiện với unless / as long as / provided that',
  'Chỉ mục đích: so that / in order to',
  'Giới từ đi kèm tính từ / động từ',
  'Câu hỏi đuôi',
  'Dấu câu: nối câu đúng',
  'Động từ tường thuật',
  'Câu nhờ vả: have / get something done',
  'Câu bị động ở thì hoàn thành và tiếp diễn',
  'Câu bị động trong quy trình',
  'Giới từ chỉ vị trí và phương hướng',
  'Từ quy chiếu: this / these / it / they',
  'Ngôn ngữ mô tả xu hướng',
  'So sánh số liệu & tỉ lệ',
  'Từ nối so sánh – đối lập: whereas / while / in contrast',
  'Ngôn ngữ dự báo: is expected / projected to',
  'Từ nối lập luận: Firstly, Moreover, For example',
  'Ngôn ngữ rào đón (hedging)',
];

export const PLAN: PlanDay[] = [...MONTH1, ...MONTH2, ...MONTH3, ...MONTH4, ...MONTH5, ...MONTH6];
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
