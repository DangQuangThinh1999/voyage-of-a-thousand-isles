// Dữ liệu "🎧 Nghe mỗi ngày": 3 kiểu MẤT CHỮ khi người bản xứ nói nhanh.
// 1) Nói tắt (reduction): want to → wanna.  2) Nối âm: dùng LINK_SENTENCES (data/linking).  3) Âm yếu / nuốt âm: to, of, and, can… đọc lướt.

/** [câu viết theo cách NÓI (máy đọc đúng kiểu nói tắt), dạng nói tắt, dạng đầy đủ, 2 đáp án sai, nghĩa câu] */
export type Reduction = [said: string, short: string, full: string, wrong: [string, string], vi: string];
export const REDUCTIONS: Reduction[] = [
  ['I wanna go home now.', 'wanna', 'want to', ['want a', "won't"], 'Tôi muốn về nhà bây giờ.'],
  ["I'm gonna call you later.", 'gonna', 'going to', ['got to', 'gone to'], 'Lát nữa tôi sẽ gọi cho bạn.'],
  ['I gotta go, see you!', 'gotta', 'have got to', ['got a', 'go to'], 'Tôi phải đi rồi, gặp lại nhé!'],
  ['Lemme help you with that.', 'lemme', 'let me', ['lend me', 'leave me'], 'Để tôi giúp bạn việc đó.'],
  ['Gimme a minute, please.', 'gimme', 'give me', ['get me', 'give him'], 'Cho tôi một phút nhé.'],
  ["I dunno where he is.", 'dunno', "don't know", ["didn't know", 'do now'], 'Tôi không biết anh ấy ở đâu.'],
  ['Whaddya want for dinner?', 'whaddya', 'what do you', ['what did you', 'where do you'], 'Bạn muốn ăn gì tối nay?'],
  ["It's kinda cold today.", 'kinda', 'kind of', ['kind a', 'can the'], 'Hôm nay hơi lạnh.'],
  ["I'm sorta tired.", 'sorta', 'sort of', ['sorry', 'sort a'], 'Tôi hơi mệt.'],
  ['I hafta finish this today.', 'hafta', 'have to', ['half of', 'had to'], 'Tôi phải làm xong việc này hôm nay.'],
  ['She hasta work on Sunday.', 'hasta', 'has to', ['has a', 'had to'], 'Cô ấy phải làm vào Chủ nhật.'],
  ['We oughta leave early.', 'oughta', 'ought to', ['out of', 'or to'], 'Chúng ta nên đi sớm.'],
  ['I shoulda told you.', 'shoulda', 'should have', ['should of', 'shall a'], 'Lẽ ra tôi nên nói với bạn.'],
  ['You coulda asked me.', 'coulda', 'could have', ["couldn't", 'could a'], 'Bạn lẽ ra có thể hỏi tôi.'],
  ['It woulda been fun.', 'woulda', 'would have', ['will have', "wouldn't"], 'Lẽ ra sẽ vui lắm.'],
  ['Didja see that?', 'didja', 'did you', ['do you', 'did they'], 'Bạn có thấy cái đó không?'],
  ['Whatcha doing?', 'whatcha', 'what are you', ['what is he', 'what was'], 'Bạn đang làm gì đấy?'],
  ['Gotcha, thanks!', 'gotcha', 'got you (hiểu rồi)', ['go to', 'got a'], 'Hiểu rồi, cảm ơn!'],
  ['Wanna grab a coffee?', 'wanna', 'do you want to', ['would you', 'want a'], 'Đi uống cà phê không?'],
  ["Y'all ready?", "y'all", 'you all', ['your', 'yell'], 'Mọi người sẵn sàng chưa?'],
  ['A lotta people came.', 'a lotta', 'a lot of', ['a little', 'allow'], 'Rất nhiều người đã đến.'],
  ['Outta my way!', 'outta', 'out of', ['out to', 'other'], 'Tránh đường cho tôi!'],
  ["Ya know what I mean?", 'ya', 'you', ['yeah', 'your'], 'Bạn hiểu ý tôi chứ?'],
  ["C'mon, let's go!", "c'mon", 'come on', ['calm down', 'come in'], 'Nào, đi thôi!'],
];

/** [câu, từ bị đọc yếu (đáp án), cách đọc yếu, 2 đáp án sai, nghĩa] */
export type Weak = [s: string, w: string, weak: string, wrong: [string, string], vi: string];
export const WEAK: Weak[] = [
  ['I want to go to the beach.', 'to', '/tə/', ['too', 'the'], 'Tôi muốn đi biển.'],
  ['A cup of tea, please.', 'of', '/əv/ → /ə/', ['and', 'a'], 'Cho một tách trà.'],
  ['Fish and chips is my favourite.', 'and', '/ən/ → /n/', ['in', 'an'], 'Cá và khoai tây chiên là món tôi thích nhất.'],
  ['I can swim very well.', 'can', '/kən/', ["can't", 'come'], 'Tôi bơi rất giỏi.'],
  ['Where have you been?', 'have', '/əv/', ['are', 'did'], 'Bạn đã ở đâu vậy?'],
  ['What do you think?', 'do', '/də/', ['did', 'are'], 'Bạn nghĩ sao?'],
  ['It was a great day.', 'was', '/wəz/', ['is', 'were'], 'Đó là một ngày tuyệt vời.'],
  ['This is for you.', 'for', '/fə/', ['from', 'to'], 'Cái này dành cho bạn.'],
  ['I saw them at the station.', 'them', '/ðəm/ → /əm/', ['him', 'then'], 'Tôi thấy họ ở nhà ga.'],
  ['Tell him I called.', 'him', '/ɪm/', ['them', 'her'], 'Nói với anh ấy là tôi đã gọi.'],
  ['She looked at her watch.', 'at', '/ət/', ['and', 'it'], 'Cô ấy nhìn đồng hồ.'],
  ['We are from Vietnam.', 'are', '/ə/', ['were', 'have'], 'Chúng tôi đến từ Việt Nam.'],
  ['He must be tired.', 'must', '/məs/', ['might', 'can'], 'Chắc anh ấy mệt.'],
  ['Give me some water.', 'some', '/səm/', ['the', 'any'], 'Cho tôi ít nước.'],
  ['I would like a sandwich.', 'would', '/wəd/ → /d/', ['will', 'could'], 'Tôi muốn một cái bánh mì kẹp.'],
  ['Next stop is the airport.', 'next', '/neks/ (mất t)', ['nice', 'last'], 'Điểm dừng tiếp theo là sân bay.'],
  ['I just wanted to say thanks.', 'just', '/dʒəs/ (mất t)', ['must', 'did'], 'Tôi chỉ muốn nói cảm ơn.'],
  ['Most people like it.', 'most', '/məʊs/ (mất t)', ['many', 'some'], 'Hầu hết mọi người đều thích.'],
  ['Did you lock the door?', 'the', '/ðə/', ['a', 'your'], 'Bạn đã khoá cửa chưa?'],
  ['There was nobody there.', 'there', '/ðə/', ['they', 'here'], 'Không có ai ở đó cả.'],
  ['I left my bag at home.', 'left', '/lef/ (mất t)', ['lost', 'let'], 'Tôi để quên túi ở nhà.'],
  ['Come and see us soon.', 'and', '/n/', ['to', 'or'], 'Sớm đến thăm chúng tôi nhé.'],
  ['How much is it?', 'is', '/z/', ['was', 'does'], 'Cái này bao nhiêu tiền?'],
  ['They have finished already.', 'have', '/v/', ['had', 'are'], 'Họ đã làm xong rồi.'],
];

/** Chọn n mục cố định theo ngày (mỗi ngày một bộ khác, trong ngày không đổi) */
export function daily<T>(list: T[], n: number, day: string, salt = 0): T[] {
  let h = salt; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
