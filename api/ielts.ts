// Vercel Function: POST /api/ielts { part, band? } — soạn 1 PHẦN đề IELTS Academic đúng chuẩn format thi thật (Gemini):
// L1–L4 (Listening Part 1–4), R1–R3 (Reading Passage 1–3), W1–W2 (Writing Task 1–2), S (Speaking Part 1–3).
import { sealed } from './_seal.js';
import { gemini, guard, json } from './_gemini.js';

const SYS = `Bạn là người ra đề IELTS (Cambridge IELTS Academic) nhiều năm kinh nghiệm. Bám theo format của CÁC ĐỀ GẦN ĐÂY NHẤT (Cambridge IELTS 17, 18, 19, 20 và đề thi thật 2022–2026, cả bản thi trên máy tính): chủ đề, độ khó, dạng câu, cách ra bẫy như đề mới nhất, không dùng kiểu đề cũ đã bỏ. Soạn đề GIỐNG HỆT format, độ dài, văn phong, cách đánh số câu,
lời hướng dẫn (instructions) của đề thi thật. Tiếng Anh-Anh tự nhiên, nội dung thực tế, hiện đại; tên người/địa điểm có thể hư cấu.
Mọi đáp án phải có căn cứ trong bài/băng; answer cho câu điền là đáp án chuẩn (có thể nhiều cách viết ngăn bằng |, vd "15|fifteen").
Quy ước băng IELTS: khi người nói ĐÁNH VẦN tên/địa chỉ thì viết trong script dạng chữ cái nối gạch, đúng từng chữ, vd "That's H-E-N-N-E-S-S-E-Y" (máy đọc sẽ đọc 2 chữ giống nhau liền nhau là "double N" như băng thật); số điện thoại viết bằng chữ số, vd "07946 382 115" (đọc "oh… double…"); đáp án điền phải viết đúng chính tả từ đầy đủ (vd "Hennessey"). Có thể có 1 lần người nói sửa lại chữ cái/số để làm bẫy như đề thật.
evidence = câu nguyên văn trong script/passage chứa đáp án. why_vi = giải thích ngắn bằng tiếng Việt (đủ dấu), nêu bẫy nếu có.`;

const Q = { type: 'OBJECT', properties: {
  n: { type: 'INTEGER' }, type: { type: 'STRING', enum: ['gap', 'mcq', 'tfng', 'ynng', 'match', 'heading'] }, q: { type: 'STRING' },
  options: { type: 'ARRAY', items: { type: 'STRING' } }, answer: { type: 'STRING' }, evidence: { type: 'STRING' }, why_vi: { type: 'STRING' },
}, required: ['n', 'type', 'q', 'answer', 'why_vi'] };
const SCHEMA = { type: 'OBJECT', properties: {
  title: { type: 'STRING' }, context: { type: 'STRING' }, accent: { type: 'STRING' },
  groups: { type: 'ARRAY', items: { type: 'OBJECT', properties: { range: { type: 'STRING' }, instructions: { type: 'STRING' }, heading: { type: 'STRING' }, options: { type: 'ARRAY', items: { type: 'STRING' } },
    map: { type: 'OBJECT', properties: { cells: { type: 'ARRAY', items: { type: 'OBJECT', properties: { r: { type: 'INTEGER' }, c: { type: 'INTEGER' }, label: { type: 'STRING' } }, required: ['r', 'c', 'label'] } } }, required: ['cells'] } }, required: ['range', 'instructions'] } },
  script: { type: 'ARRAY', items: { type: 'OBJECT', properties: { who: { type: 'STRING' }, g: { type: 'STRING', enum: ['f', 'm'] }, text: { type: 'STRING' } }, required: ['who', 'g', 'text'] } },
  passage: { type: 'ARRAY', items: { type: 'OBJECT', properties: { label: { type: 'STRING' }, text: { type: 'STRING' } }, required: ['label', 'text'] } },
  questions: { type: 'ARRAY', items: Q },
  task: { type: 'STRING' },
  chart: { type: 'OBJECT', properties: { kind: { type: 'STRING', enum: ['bar', 'line', 'pie', 'table'] }, title: { type: 'STRING' }, unit: { type: 'STRING' }, labels: { type: 'ARRAY', items: { type: 'STRING' } }, series: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, values: { type: 'ARRAY', items: { type: 'NUMBER' } } }, required: ['name', 'values'] } } }, required: ['kind', 'title', 'labels', 'series'] },
  model: { type: 'STRING' },
  part1: { type: 'ARRAY', items: { type: 'STRING' } }, cue: { type: 'OBJECT', properties: { topic: { type: 'STRING' }, points: { type: 'ARRAY', items: { type: 'STRING' } }, follow: { type: 'STRING' } }, required: ['topic', 'points'] },
  part3: { type: 'ARRAY', items: { type: 'STRING' } },
}, required: ['title'] };

const SPEC: Record<string, string> = {
  L1: `LISTENING PART 1 (câu 1–10): hội thoại 2 người trong tình huống đời sống (đặt chỗ, đăng ký, hỏi thông tin), 1 nam 1 nữ, script khoảng 550–700 từ, có đánh vần tên, số điện thoại/ngày/giá, có 2–3 chỗ người nói tự sửa hoặc thông tin gây nhiễu.
1 nhóm: range "1–10", instructions "Complete the form below. Write ONE WORD AND/OR A NUMBER for each answer.", heading = tiêu đề form (vd "Holiday Rental Enquiry Form"). 10 câu type "gap", q là dòng của form có ____ (vd "Name of customer: Jane ____").`,
  L2: `LISTENING PART 2 (câu 11–20): ĐỘC THOẠI 1 người (hướng dẫn viên/nhân viên giới thiệu cơ sở, sự kiện, chương trình), script 600–750 từ.
2 nhóm: "11–15" instructions "Choose the correct letter, A, B or C." (5 câu mcq, 3 lựa chọn "A ...","B ...","C ...", answer là "A"/"B"/"C");
"16–20" instructions "What does the speaker say about each of the following? Choose FIVE answers from the box and write the correct letter, A–G, next to Questions 16–20." (options của nhóm là 7 lựa chọn "A ...".."G ...", 5 câu type "match", answer là chữ cái).`,
  L3: `LISTENING PART 3 (câu 21–30): thảo luận học thuật giữa 2–3 người (sinh viên và giảng viên) về bài tập/nghiên cứu, script 650–800 từ, ý kiến thay đổi, đồng ý/không đồng ý.
2 nhóm: "21–25" "Choose the correct letter, A, B or C." (mcq); "26–30" "What opinion do the speakers express about each of the following? Choose FIVE answers from the box..." (match, options A–F/G).`,
  L4: `LISTENING PART 4 (câu 31–40): BÀI GIẢNG học thuật 1 người (khoa học, lịch sử, môi trường, xã hội), script 700–850 từ, không có ngắt nghỉ.
1 nhóm: "31–40" instructions "Complete the notes below. Write ONE WORD ONLY for each answer.", heading = tiêu đề ghi chú. 10 câu "gap" là các dòng ghi chú có ____, theo thứ tự trong bài giảng.`,
  R1: `READING PASSAGE 1 (câu 1–13): bài đọc 750–900 từ, chủ đề phổ thông/khoa học dễ, chia đoạn có nhãn A, B, C… (passage: [{label:"A",text}]).
Nhóm "1–6" "Do the following statements agree with the information given in Reading Passage 1? Write TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, NOT GIVEN if there is no information on this" (tfng, answer TRUE/FALSE/NOT GIVEN);
nhóm "7–13" "Complete the notes below. Choose ONE WORD ONLY from the passage for each answer." (gap).`,
  R2: `READING PASSAGE 2 (câu 14–26): bài đọc 850–950 từ, chia ĐÚNG 6 đoạn A–F (mỗi đoạn 1 câu hỏi tiêu đề 14–19, như đề thật).
Nhóm "14–19" "Reading Passage 2 has [n] paragraphs, A–[x]. Choose the correct heading for each paragraph from the list of headings below." (heading; options của nhóm là danh sách tiêu đề La Mã "i ...", "ii ..." nhiều hơn số đoạn 2–3 cái; q = "Paragraph B" ...; answer là số La Mã);
nhóm "20–22" "Choose the correct letter, A, B, C or D." (mcq 4 lựa chọn); nhóm "23–26" "Complete the summary below. Choose NO MORE THAN TWO WORDS from the passage for each answer." (gap).`,
  R3: `READING PASSAGE 3 (câu 27–40): bài đọc học thuật khó nhất 850–950 từ, có quan điểm tác giả, chia đoạn A–G.
Nhóm "27–31" "Choose the correct letter, A, B, C or D." (mcq); nhóm "32–36" "Do the following statements agree with the claims of the writer in Reading Passage 3? Write YES if the statement agrees with the claims of the writer, NO if the statement contradicts the claims of the writer, NOT GIVEN if it is impossible to say what the writer thinks about this" (ynng, answer YES/NO/NOT GIVEN); nhóm "37–40" "Complete each sentence with the correct ending, A–F, below." (match; options của nhóm A–F).`,
  W1: `WRITING TASK 1 (Academic): 1 hình (chart.kind = bar | line | pie | table, chọn ngẫu nhiên như đề thật; bar/line: 3–4 series, 4–6 nhãn; pie: labels = các phần, mỗi series = 1 hình tròn (1–2 hình, vd 2 năm), giá trị % cộng đủ 100, unit "%"; table: series = hàng, labels = cột; số liệu hợp lý, unit). task = đề chính xác kiểu "The chart/graph/pie charts/table below shows ... Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words." model = bài mẫu band 7, khoảng 170 từ.`,
  W2: `WRITING TASK 2: task = 1 đề nghị luận đúng chuẩn (opinion / discussion / advantages-disadvantages / problem-solution / two-part), kết bằng "Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words." model = bài mẫu band 7, 270 từ, 4 đoạn.`,
  S: `SPEAKING (cả 3 phần): part1 = 2 chủ đề quen thuộc, mỗi chủ đề 4 câu hỏi (vd "Let's talk about your hometown. ...") → mảng 8 câu; cue = Part 2 cue card: topic "Describe a ..." + points ["You should say:", "what ...", "when ...", "who ...", "and explain ..."] (4 points, không gồm "You should say") + follow (1 câu hỏi tiếp theo ngắn); part3 = 5 câu thảo luận sâu liên quan chủ đề Part 2.`,
};

async function POST_(req: Request): Promise<Response> {
  const bad = await guard(req, 30, 1); if (bad) return bad;
  let b: { part?: string; band?: string; avoid?: string[] };
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const spec = SPEC[String(b.part)]; if (!spec) return json({ error: 'bad_part' }, 400);
  const avoid = (b.avoid || []).slice(0, 8).map((x) => String(x).slice(0, 80));
  const vs = VAR[String(b.part)] || [''], v = vs[Math.floor(Math.random() * vs.length)];
  const user = `${spec}${v ? `\nBIẾN THỂ DẠNG CÂU (đề thật hay đổi dạng): ${v}` : ''}\nĐộ khó: IELTS band mục tiêu ${String(b.band || '6.0').slice(0, 4)} (đề thật luôn có câu dễ → khó).${avoid.length ? `\nTránh chủ đề đã làm: ${avoid.join('; ')}` : ''}\n(Mã chống trùng nội bộ, TUYỆT ĐỐI không đưa vào title hay nội dung: ${Math.random().toString(36).slice(2, 8)}.)`;
  // Bắt buộc đủ phần theo từng kỹ năng (trước đây chỉ bắt buộc title → có lúc AI trả đề rỗng: không lời thoại, không câu hỏi)
  const k = String(b.part)[0], need = NEED[k === 'W' ? String(b.part) : k] || [];
  const want = k === 'L' ? 10 : k === 'R' ? (String(b.part) === 'R3' ? 14 : 13) : 0; // đề thật: mỗi phần Nghe 10 câu; Đọc 13/13/14
  const schema = { ...SCHEMA, properties: { ...SCHEMA.properties, questions: { type: 'ARRAY', items: Q, minItems: want, ...(want ? { maxItems: want } : {}) } }, required: ['title', ...need] };
  const t0 = Date.now(); let last: Response | null = null, fix = '';
  for (let i = 0; i < 2 && Date.now() - t0 < 150_000; i++) {
    const r = await gemini(SYS, user + fix, schema, 0.8, false, 110_000, 270_000 - (Date.now() - t0));
    if (!r.ok) return r;
    const d = await r.clone().json().catch(() => null) as Record<string, unknown[] | string> | null;
    const bad = !d || need.some((f) => !d[f] || (Array.isArray(d[f]) && !(d[f] as unknown[]).length)) || (k === 'L' || k === 'R') && (d.questions as unknown[]).length < 5;
    if (bad) continue;
    // Đáp án câu điền PHẢI có thật trong băng / bài đọc (đúng như người nói đọc) và đúng giới hạn số từ → không lệch giữa nghe và đáp án
    const miss = k === 'L' || k === 'R' ? [...mismatch(d as unknown as Doc), ...mapBad(d as unknown as Doc)] : [];
    if (want && (d.questions as unknown[]).length !== want) miss.push(`phải đúng ${want} câu hỏi, đang có ${(d.questions as unknown[]).length}`);
    if (!miss.length) return r;
    last = r; fix = `\nLẦN TRƯỚC SAI (phải sửa): ${miss.join('; ')}. Mỗi đáp án câu điền phải xuất hiện NGUYÊN VĂN trong ${k === 'L' ? 'script (đúng từ người nói đọc ra)' : 'passage'} và đúng giới hạn số từ của hướng dẫn.`;
  }
  if (last) return last; // vẫn lệch sau khi soạn lại: trả bản gần nhất (hiếm)
  return json({ error: 'incomplete', msg: 'AI trả đề thiếu phần, bấm tạo lại nhé' }, 502);
}

type Doc = { script?: { text?: string }[]; passage?: { text?: string }[]; questions?: { n?: number; type?: string; answer?: string }[]; groups?: { range?: string; instructions?: string; map?: { cells: { r: number; c: number; label: string }[] } }[] };
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** 55 → "fifty five", 480 → "four hundred and eighty" (để so số viết bằng số với số đọc bằng chữ trong băng) */
function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : '');
  if (n < 1e6) return words(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? (n % 1000 < 100 ? ' and ' : ' ') + words(n % 1000) : '');
  return String(n);
}
/** chuẩn hoá để so: chữ thường, nối chữ cái đánh vần "H-E-N" → "hen", bỏ dấu câu, £/$ */
const norm = (t: string) => ' ' + t.toLowerCase().replace(/\b([a-z])(?:[-–.]([a-z]))+\b/g, (m) => m.replace(/[-–.]/g, '')).replace(/(\d)[ ,](?=\d{3}\b)/g, '$1').replace(/[£$€%]/g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
/** Danh sách câu điền lệch (đáp án không có trong băng / bài, hoặc quá số từ cho phép) */
function mismatch(d: Doc): string[] {
  const src = norm([...(d.script || []), ...(d.passage || [])].map((x) => x.text || '').join(' ')), digits = src.replace(/ (?=\d)/g, '');
  const limit = (n?: number) => { const g = (d.groups || []).find((x) => { const [a, b] = String(x.range || '').split(/[–-]/).map(Number); return n != null && n >= a && n <= (b || a); }); const t = (g?.instructions || '').toUpperCase(); const m = t.match(/(ONE|TWO|THREE|FOUR) WORDS?/); return { w: m ? ['ONE', 'TWO', 'THREE', 'FOUR'].indexOf(m[1]) + 1 : 9, num: /AND\/OR A NUMBER/.test(t) }; };
  const out: string[] = [];
  for (const q of d.questions || []) {
    if (q.type !== 'gap' || !q.answer) continue;
    const alts = q.answer.split('|').map((a) => a.trim()).filter(Boolean);
    const found = alts.some((a) => {
      const x = norm(a).trim(); if (!x) return false;
      if (src.includes(' ' + x + ' ')) return true;
      const num = x.replace(/ /g, ''); if (/^\d+$/.test(num) && (digits.includes(num) || (+num < 1e6 && src.includes(' ' + words(+num) + ' ')))) return true;
      return false;
    });
    if (!found) out.push(`câu ${q.n}: đáp án "${q.answer}" không có trong ${d.script ? 'script' : 'passage'}`);
    else if (((l, t) => t.filter((x) => !(l.num && /\d/.test(x))).length > l.w || t.filter((x) => /\d/.test(x)).length > (l.num ? 1 : 9))(limit(q.n), alts[0].split(/\s+/))) out.push(`câu ${q.n}: đáp án "${alts[0]}" quá số từ cho phép`);
  }
  return out;
}

const NEED: Record<string, string[]> = { L: ['groups', 'script', 'questions'], R: ['groups', 'passage', 'questions'], W1: ['task', 'chart', 'model'], W2: ['task', 'model'], S: ['part1', 'cue', 'part3'] };

/** Map/plan labelling (Listening Part 2 đề thật): bản đồ lưới 3×4, app tự vẽ SVG từ group.map */
const MAP = 'Thay nhóm "16–20" bằng nhóm "Label the map below. Write the correct letter, A–H, next to Questions 16–20." (type match; heading = tên bản đồ/sơ đồ, vd "Riverside Park" hoặc "Ground floor of the museum"; options của nhóm = ["A","B","C","D","E","F","G","H"]; q = tên địa điểm cần tìm; answer = 1 chữ cái, 5 câu 5 chữ khác nhau). BẮT BUỘC group.map.cells = ĐÚNG 12 ô lưới 3 hàng × 4 cột: r 0 = hàng trên cùng (phía Bắc), r 2 = hàng dưới cùng; c 0 = cột trái (Tây) … c 3 = cột phải (Đông); 8 ô có label là chữ A–H (mỗi chữ 1 lần, xếp lẫn lộn), 4 ô còn lại là tên địa điểm ngắn làm mốc (vd "Café", "Toilets", "Car park", "Gift shop"). Bố cục cố định: lối đi ngang giữa hàng 0–1 và giữa hàng 1–2; lối đi dọc chính giữa (giữa cột 1 và cột 2) chạy từ Main entrance ở cạnh dưới lên tới cạnh trên. Người nói đứng ở Main entrance chỉ đường bằng cụm chuẩn: "as you come in through the main entrance", "on your left / right" (trái = cột 0–1, phải = cột 2–3), "go straight ahead", "at the far end / at the top" (hàng 0), "opposite" (cùng hàng, đối diện qua lối đi dọc), "next to", "in the north-east corner", "between". Mỗi đáp án phải khớp ĐÚNG ô (hàng, cột) đã khai báo, có thể nhắc mốc. Script thường nhắc các địa điểm theo đúng thứ tự câu hỏi.';

/** Bản đồ lệch: thiếu ô, trùng ô, chữ A–H không đủ hoặc đáp án không có trên bản đồ */
function mapBad(d: Doc): string[] {
  const out: string[] = [];
  for (const g of d.groups || []) {
    const cells = g.map?.cells; if (!cells) continue;
    const [a, b] = String(g.range || '').split(/[–-]/).map(Number);
    const pos = new Set(cells.map((x) => `${x.r},${x.c}`));
    if (cells.length !== 12 || pos.size !== 12 || cells.some((x) => !(x.r >= 0 && x.r <= 2 && x.c >= 0 && x.c <= 3))) out.push('map.cells phải đúng 12 ô khác nhau, r 0–2, c 0–3');
    const L = cells.map((x) => x.label.trim()).filter((x) => /^[A-H]$/.test(x));
    if (L.length !== 8 || new Set(L).size !== 8) out.push('map phải có đủ 8 ô chữ A–H, mỗi chữ 1 lần');
    const ans = (d.questions || []).filter((q) => q.n != null && q.n >= a && q.n <= (b || a)).map((q) => String(q.answer || '').trim());
    if (ans.some((x) => !L.includes(x)) || new Set(ans).size !== ans.length) out.push('đáp án map phải là chữ có trên bản đồ, không trùng nhau');
  }
  return out;
}

/** Các dạng câu hỏi chính thức khác — chọn ngẫu nhiên để luyện đủ dạng như đề Cambridge. */
const VAR: Record<string, string[]> = {
  L1: ['', 'Thay "Complete the form" bằng "Complete the notes below. Write ONE WORD AND/OR A NUMBER for each answer." (heading là tiêu đề ghi chú).',
    'Thay bằng "Complete the table below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer." (q dạng "Cột – hàng: ____").'],
  L2: ['', MAP, 'Thay nhóm "16–20" bằng 2 nhóm: "16–18" "Answer the questions below. Write ONE WORD AND/OR A NUMBER for each answer." (gap; q là câu hỏi Wh- kết thúc bằng ____) và "19–20" "Choose TWO letters, A–E." viết thành 2 câu mcq riêng, mỗi câu 5 lựa chọn A–E giống nhau, mỗi câu 1 đáp án khác nhau.'],
  L3: ['', 'Thay nhóm "26–30" bằng "Complete the sentences below. Write ONE WORD ONLY for each answer." (gap; q là câu có ____).',
    'Thay nhóm "26–30" bằng "Complete the flow-chart below. Choose FIVE answers from the box and write the correct letter, A–G, next to Questions 26–30." (type match; heading = tên quy trình; q là các bước theo thứ tự, mỗi bước có ____; options nhóm A–G).'],
  L4: ['', 'Thay bằng 2 nhóm: "31–35" "Choose the correct letter, A, B or C." (mcq) và "36–40" "Complete the notes below. Write ONE WORD ONLY for each answer." (gap).'],
  R1: ['', 'Thay nhóm True/False/Not Given bằng nhóm "Which paragraph contains the following information? Write the correct letter, A–[x]. NB You may use any letter more than once." (type match; options của nhóm chỉ là chữ cái các đoạn ["A","B",...]; q = thông tin cần tìm, diễn đạt lại).',
    'Thay nhóm gap bằng "Complete the table below. Choose ONE WORD ONLY from the passage for each answer." (gap).',
    'Thay nhóm gap bằng "Answer the questions below. Choose NO MORE THAN TWO WORDS AND/OR A NUMBER from the passage for each answer." (gap; q là câu hỏi Wh- kết thúc bằng ____).',
    'Thay nhóm gap bằng "Complete the flow-chart below. Choose ONE WORD ONLY from the passage for each answer." (gap; heading = tên quy trình; q là các bước theo thứ tự, mỗi bước có ____).'],
  R2: ['', 'Thay nhóm heading bằng "Which paragraph contains the following information? Write the correct letter, A–[x]. NB You may use any letter more than once." (type match; options nhóm = chữ cái đoạn).',
    'Thay nhóm mcq bằng "Look at the following statements and the list of researchers below. Match each statement with the correct researcher, A–E. NB You may use any letter more than once." (type match; options nhóm "A Dr ...", tên nhà nghiên cứu xuất hiện trong bài).',
    'Thay nhóm mcq bằng "Choose TWO letters, A–E." viết thành 2 câu mcq riêng, mỗi câu 5 lựa chọn A–E giống nhau, mỗi câu 1 đáp án khác nhau.'],
  R3: ['', 'Thay nhóm 37–40 bằng "Complete the summary using the list of words/phrases, A–I, below." (type match; options nhóm A–I; q là câu tóm tắt có ____).',
    'Thay nhóm YES/NO/NOT GIVEN bằng "Look at the following statements and the list of people below. Match each statement with the correct person, A–D. NB You may use any letter more than once." (type match; có 5 câu nhưng 4 người nên PHẢI có NB này).'],
};

// 🔒 che nội dung gửi/nhận (api/_seal.ts)
export const POST = sealed(POST_);
