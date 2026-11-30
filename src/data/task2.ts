// 📘 Cẩm nang IELTS Writing Task 2 — soạn từ ghi chú học của người dùng (bài mẫu, cấu trúc, dạng đề, phát triển ý, đổi chủ ngữ, hedging, chống lặp, brainstorm 6 khía cạnh).

/** Bài mẫu: mỗi đoạn là mảng [câu, nhãn vai trò] — nhãn: bg (paraphrase đề), thesis, topic, cause, effect, example, alt (phương án khác), concl */
export type Tag = 'bg' | 'thesis' | 'topic' | 'cause' | 'effect' | 'example' | 'alt' | 'concl' | '';
export const SAMPLE = {
  topic: 'Some people think that teenagers should continue their studies, while others think that they should get a job right after graduation. Do you agree or disagree?',
  paras: [
    { name: 'Mở bài', s: [
      ['When they finish school, teenagers face the dilemma of whether to get a job or continue their education.', 'bg'],
      ['While there are some benefits to getting a job straight after school, I would argue that it is better to go to college or university.', 'thesis'],
    ] },
    { name: 'Thân bài 1', s: [
      ['The option to start work straight after school is attractive for several reasons.', 'topic'],
      ['One of them is that many young people want to start earning money as soon as possible.', 'cause'],
      ['In this way, they can become independent, and they will be able to afford their own house or start a family.', 'effect'],
      ['In addition, young people who decide to find work, rather than continue their studies, may progress more quickly.', 'effect'],
      ['They will have the chance to gain real experience and learn practical skills related to their chosen professions.', 'cause'],
      ['This may lead to promotions and a successful career.', 'effect'],
    ] },
    { name: 'Thân bài 2', s: [
      ['On the other hand, I believe that it is more beneficial for students to continue their studies.', 'topic'],
      ['Firstly, academic qualifications are required in many professions.', 'cause'],
      ['For example, it is impossible to become a doctor, teacher or lawyer without having the relevant degree.', 'example'],
      ['As a result, university graduates have access to more and better job opportunities, and they tend to earn higher salaries than those with fewer qualifications.', 'effect'],
      ['Secondly, the job market is becoming increasingly competitive, and sometimes there are hundreds of applicants for one position in a company.', 'cause'],
      ['Young people who do not have qualifications from a university or college will not be able to compete.', 'alt'],
    ] },
    { name: 'Kết bài', s: [
      ['For the reasons mentioned above, it seems to me that students are more likely to be successful in their careers if they continue their studies beyond school level.', 'concl'],
    ] },
  ] as { name: string; s: [string, Tag][] }[],
};
export const TAG_NAME: Record<Exclude<Tag, ''>, string> = { bg: 'Paraphrase đề', thesis: 'Lập trường', topic: 'Câu chủ đề', cause: 'Nguyên nhân', effect: 'Kết quả', example: 'Ví dụ', alt: 'Hệ quả nếu không', concl: 'Kết luận' };

export const STRUCTURE: [string, string[]][] = [
  ['Mở bài (2 câu)', ['Background sentence: paraphrase lại đề', 'Thesis statement: trả lời câu hỏi + nêu lập trường']],
  ['Thân bài 1', ['Topic sentence (câu chủ đề)', 'Supporting idea 1 → Detail 1', 'Supporting idea 2 → Detail 2']],
  ['Thân bài 2', ['Giống thân bài 1']],
  ['Kết bài', ['Tóm tắt + trả lời câu hỏi + nhắc lại lập trường']],
];

/** [dạng, ví dụ đề, body 1, body 2, kết luận] */
export const TYPES: [string, string, string, string, string][] = [
  ['Causes – Solutions', 'Why do many young people know more about pop stars than historical figures? What can be done?', 'Nguyên nhân', 'Giải pháp', 'Tóm tắt nguyên nhân + giải pháp'],
  ['Problems – Solutions', 'What problems does this cause? How can they be solved?', 'Vấn đề', 'Giải pháp', 'Tóm tắt vấn đề + giải pháp'],
  ['Advantages – Disadvantages / Outweigh', 'More and more children are exposed to the Internet. Do the advantages outweigh the disadvantages?', 'Bất lợi (bên yếu hơn)', 'Thuận lợi (bên mạnh hơn)', 'Thuận lợi > bất lợi'],
  ['Positive – Negative', 'More and more children are exposed to the Internet. Is it a positive or negative development?', 'Mặt tiêu cực', 'Mặt tích cực', 'Positive'],
  ['Discuss both views', 'Some think playing games is useful for children, others think it is bad. Discuss both views and give your opinion.', 'Quan điểm 1 (mình không theo)', 'Quan điểm 2 (mình theo)', 'Nêu ý kiến của mình'],
  ['Agree / Disagree', 'Playing games is bad because some children are addicted to it. Do you agree or disagree?', 'Ý của phía ngược lại', 'Lý do mình (không) đồng ý', 'Nhắc lại lập trường'],
  ['Two-part question', 'Should we do X? Who should do X? Who is most affected by X?', 'Trả lời câu hỏi 1', 'Trả lời câu hỏi 2', 'Tóm tắt 2 câu trả lời'],
];

/** Cách phát triển ý: [tên, cách dùng, các cấu trúc [en, vi], câu ví dụ] */
export const METHODS: { n: string; how: string; forms: [string, string][]; ex: string[] }[] = [
  { n: '1. Nguyên nhân → Kết quả', how: 'Nêu nguyên nhân rồi kéo ra kết quả (có thể nối nhiều tầng: kết quả 1 → kết quả 2).', forms: [
    ['because / since / as + S V', 'bởi vì'], ['because of + N / V-ing', 'bởi vì'], ['stem from / result from + N', 'bắt nguồn từ'],
    [', which could lead to / result in + N / V-ing', 'điều này có thể dẫn đến'], ['So / Therefore, S V', 'vì vậy, do đó'], [', thus + clause', 'nhờ đó'],
    ['Consequently, S V', 'hệ quả là (thường tiêu cực)'], ['As a result, S V', 'kết quả là'], ['FANBOYS: for, and, nor, but, or, yet, so', '7 liên từ nối 2 mệnh đề'],
  ], ex: ['Huy won a ticket to the concert, which made his mother happy.', 'Young people can gain practical experience, which could lead to better career opportunities.', 'Unemployment may stem from a lack of qualifications.'] },
  { n: '2. Ví dụ', how: 'Minh hoạ ý bằng một trường hợp cụ thể, dễ hình dung.', forms: [['For example, / For instance, S V', 'ví dụ'], ['Take A as an example, S V', 'lấy A làm ví dụ'], ['A case in point is X', 'một ví dụ điển hình là X']],
    ex: ['Many professions require academic qualifications. For example, people need a medical degree to become doctors.'] },
  { n: '3. Giả định', how: 'Dùng câu điều kiện để nói chuyện gì sẽ xảy ra.', forms: [['If S V(s/es), S will V', 'loại 1 — có thể xảy ra'], ['If S V2/ed, S would/could V', 'loại 2 — giả định hiện tại'], ['If S had V3, S would/could have V3', 'loại 3 — giả định quá khứ'], ['Without + N, S would/could V', 'nếu không có…']],
    ex: ['If students spend too much time playing games, they may achieve poor academic results.'] },
  { n: '4. Trích nghiên cứu', how: 'Không bịa số liệu, dùng hiểu biết chung (common sense) và hạ mức độ chắc chắn (on average, often).', forms: [['Studies have repeatedly shown that S V', 'nhiều nghiên cứu cho thấy'], ['Research suggests that S V', 'nghiên cứu cho thấy'], ['According to research, S V', 'theo nghiên cứu']],
    ex: ['Studies have repeatedly shown that students who sleep well often achieve better results.'] },
];

/** Đổi chủ ngữ (cùng một ý: người trẻ ăn nhiều chất béo và đường) */
export const SUBJECTS: [string, string][] = [
  ['Danh từ / đại từ', 'Many young people are consuming a lot of fat and sugar these days.'],
  ['Bị động', 'A lot of fat and sugar is being consumed by many young people these days.'],
  ['V-ing làm chủ ngữ', 'Consuming a lot of fat and sugar is common among young people these days.'],
  ['To V làm chủ ngữ', 'To consume large amounts of fat and sugar can be harmful to health.'],
  ['Chủ ngữ giả It', 'It is common for young people to consume a lot of fat and sugar.'],
  ['It is a … trend that', 'It is a common trend that young people consume lots of fat and sugar.'],
  ['Mệnh đề trạng ngữ', 'Because young people consume too much fat and sugar, they may face health problems.'],
  ['Đại từ thay thế', 'This trend may increase their risk of obesity.'],
];

/** Hạ mức độ chắc chắn */
export const HEDGE: { strong: string; soft: string; words: string[] } = {
  strong: 'If people smoke a lot, they will die.',
  soft: 'People who smoke heavily may be more likely to develop serious diseases.',
  words: ['may / might / could / can (≈ 90%)', 'would', 'be likely to V', 'be possible to V', 'be able to V', 'tend to V', 'often / sometimes / on average'],
};

/** Chống lặp: [cụm, nghĩa] */
export const ANTI_REPEAT: [string, string][] = [
  ['do this / do so', 'làm điều này / làm như vậy'], ['this activity', 'hoạt động này'], ['this trend', 'xu hướng này'], ['this practice', 'việc làm này'],
  ['this tendency', 'khuynh hướng này'], ['such activities', 'những hoạt động như vậy'], ['this issue', 'vấn đề này'], ['this phenomenon', 'hiện tượng này'],
];

export const ASPECTS = ['Individual', 'Family', 'Company', 'Society', 'Government', 'Environment'] as const;
export const ASPECT_VI: Record<(typeof ASPECTS)[number], string> = { Individual: 'Cá nhân', Family: 'Gia đình', Company: 'Doanh nghiệp', Society: 'Xã hội', Government: 'Chính phủ', Environment: 'Môi trường' };
/** Ví dụ brainstorm: Playing games — [khía cạnh, thuận lợi, bất lợi] */
export const GAMES_IDEAS: [string, string, string][] = [
  ['Individual', 'Play games in moderation → reduce stress; improve problem-solving, critical thinking, communication; broaden social circles from home', 'Get addicted; skip meals and sleep → health problems; little time to study → poor academic results'],
  ['Family', 'Strengthen family bonds', 'Pester parents for money → undermine the family budget'],
  ['Company', 'The gaming industry gains profits → expands → creates jobs', 'Addicted employees → lower productivity'],
  ['Government', 'Gaming companies pay taxes → bigger state budget → invest in healthcare, education, infrastructure', '—'],
];

/** Mẫu câu mở bài / thân bài */
export const TEMPLATES: [string, string[]][] = [
  ['Mở bài — hiện trạng', ['It is common for sb to do sth.', 'It is true that S V.']],
  ['Mở bài — 2 luồng ý kiến', ['Opinions are divided on whether S V.']],
  ['Thesis — Causes / Solutions', ['There are several factors that bring about this phenomenon, which calls for timely actions to be taken to solve it.']],
  ['Thesis — Problems / Solutions', ['There are several problems that can arise from this phenomenon, which calls for timely actions to be taken to solve them.']],
  ['Body — nguyên nhân', ['The negative impacts of X stem from a host of different reasons. One of them is that… In addition, another reason is that…']],
  ['Body — giải pháp', ['Despite the alarming issues, there are several measures that the authorities could take to tackle them.']],
  ['Body — thuận lợi', ['Admittedly, there are some advantages to students studying in another country. One of them is that…']],
  ['Body — bất lợi', ['However, despite the aforementioned benefits, living abroad may bring about significant drawbacks to students and their families.']],
];

/** Bài tập brainstorm */
export const EXERCISES: { id: string; title: string; topic: string; hint?: string }[] = [
  { id: 'ads', title: 'Advertising', topic: 'Advertising is all around us; it is an unavoidable part of everyone\'s life. Some people say that advertising is a positive part of our lives. To what extent do you agree or disagree?' },
  { id: 'tour', title: 'International tourism', topic: 'Many people believe that international tourism is a bad thing for their country. To what extent do you agree or disagree?', hint: 'Mở bài gợi ý: Opinions are divided on whether international tourism has negative effects on a country.' },
];

export const CHECKLIST = [
  'Nhớ cấu trúc 4 đoạn của Task 2', 'Phân biệt các dạng đề chính', 'Phát triển ý bằng Nguyên nhân → Kết quả', 'Đưa ví dụ phù hợp', 'Dùng câu điều kiện',
  'Đổi chủ ngữ: V-ing, To V, bị động', 'Dùng chủ ngữ giả It', 'Hạ mức độ chắc chắn (hedging)', 'Chống lặp bằng đại từ / từ thay thế', 'Brainstorm theo 6 khía cạnh',
];
