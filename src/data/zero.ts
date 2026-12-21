// 🎓 Học kèm 1-1 TỪ SỐ 0 — 10 buổi nền tảng (trước Tuần 1) cho người chưa biết gì tiếng Anh.
// Mỗi buổi ~25 phút, đi đúng 5 bước như có thầy kèm: ôn bài cũ → thầy giảng → học từ → nghe & nói theo → kiểm tra.
// Câu rất ngắn, chỉ dùng từ đã học; giải thích bằng tiếng Việt, so sánh với tiếng Việt để dễ nhớ.
import type { Progress } from '../lib/progress';
// Nội dung riêng của app (không chép giáo trình); nhân vật: Quang Thịnh (người học), Vũng Tàu, Huế, Đà Nẵng, Quảng Bình.

export type ZPair = [en: string, vi: string];
export interface ZTeach { h: string; vi: string; ex: ZPair[] }
export interface ZDay {
  n: number; id: string; emoji: string; title: string;
  /** sau buổi này nói được gì (hiện ở đầu buổi + lúc xong) */
  can: string;
  teach: ZTeach[];
  words: [en: string, vi: string, emoji: string][];
  say: ZPair[];
  /** việc nhỏ làm thêm ngoài app (5 phút) để nhớ lâu */
  home: string;
}

export const ZERO: ZDay[] = [
  {
    n: 1, id: 'z1', emoji: '👋', title: 'Chào hỏi', can: 'Chào, cảm ơn, xin lỗi và tạm biệt bằng tiếng Anh.',
    teach: [
      { h: 'Tiếng Anh viết một đằng, đọc một nẻo', vi: 'Khác tiếng Việt, chữ tiếng Anh KHÔNG đọc theo mặt chữ. Vì vậy luôn bấm 🔊 nghe trước rồi mới đọc theo, đừng tự đánh vần. Ví dụ "hello" đọc gần như "hơ-LÂU", trọng âm (đọc to hơn) ở phần sau.', ex: [['hello', 'xin chào'], ['thank you', 'cảm ơn']] },
      { h: 'Chào theo buổi', vi: '"Good" = tốt. Ghép với buổi trong ngày để chào: sáng (morning), chiều (afternoon), tối (evening). "Good night" chỉ dùng khi chúc ngủ ngon / chào để về, KHÔNG dùng để chào khi gặp.', ex: [['Good morning.', 'Chào buổi sáng.'], ['Good afternoon.', 'Chào buổi chiều.'], ['Good evening.', 'Chào buổi tối.']] },
      { h: 'Lịch sự trong 3 câu', vi: 'Người nói tiếng Anh rất hay nói "please" (làm ơn), "thank you" (cảm ơn) và "sorry" (xin lỗi). Muốn hỏi người lạ thì mở đầu bằng "Excuse me" (xin lỗi cho hỏi).', ex: [['Thank you very much.', 'Cảm ơn bạn rất nhiều.'], ['Sorry!', 'Xin lỗi!'], ['Excuse me.', 'Xin lỗi, cho tôi hỏi.']] },
    ],
    words: [['hello', 'xin chào', '👋'], ['hi', 'chào (thân mật)', '🙋'], ['goodbye', 'tạm biệt', '🚶'], ['thank you', 'cảm ơn', '🙏'], ['sorry', 'xin lỗi', '😔'], ['please', 'làm ơn', '🤲'], ['yes', 'vâng, có', '✅'], ['no', 'không', '❌']],
    say: [['Hello!', 'Xin chào!'], ['Good morning.', 'Chào buổi sáng.'], ['Thank you very much.', 'Cảm ơn bạn rất nhiều.'], ['Sorry!', 'Xin lỗi!'], ['Goodbye!', 'Tạm biệt!']],
    home: 'Hôm nay mỗi lần gặp ai, nói thầm trong đầu câu chào tiếng Anh đúng buổi (Good morning / Good afternoon / Good evening).',
  },
  {
    n: 2, id: 'z2', emoji: '🙂', title: 'Tôi tên là…', can: 'Giới thiệu tên mình và hỏi tên người khác.',
    teach: [
      { h: '"I" = tôi, luôn viết HOA', vi: 'Trong tiếng Anh, "I" (tôi) lúc nào cũng viết hoa, kể cả ở giữa câu. "my" = của tôi, "your" = của bạn.', ex: [['I am Thinh.', 'Tôi là Thịnh.'], ['my name', 'tên của tôi'], ['your name', 'tên của bạn']] },
      { h: 'Giới thiệu tên: 2 cách', vi: 'Cách 1: "My name is …" (Tên tôi là …). Cách 2 ngắn hơn: "I\'m …" (Tôi là …). "I\'m" là cách nói gọn của "I am", người bản xứ hay dùng cách gọn này.', ex: [['My name is Quang Thinh.', 'Tên tôi là Quang Thịnh.'], ["I'm Thinh.", 'Tôi là Thịnh.']] },
      { h: 'Hỏi tên người khác', vi: 'Hỏi: "What\'s your name?" (Bạn tên là gì?). "What\'s" = "What is". Khi được giới thiệu, đáp: "Nice to meet you." (Rất vui được gặp bạn).', ex: [["What's your name?", 'Bạn tên là gì?'], ['Nice to meet you.', 'Rất vui được gặp bạn.'], ['Nice to meet you, too.', 'Tôi cũng rất vui được gặp bạn.']] },
    ],
    words: [['I', 'tôi', '🙋'], ['you', 'bạn', '👉'], ['my', 'của tôi', '🫵'], ['your', 'của bạn', '👐'], ['name', 'tên', '🏷️'], ['what', 'cái gì', '❓'], ['nice', 'vui, tốt', '😊'], ['meet', 'gặp', '🤝']],
    say: [['My name is Quang Thinh.', 'Tên tôi là Quang Thịnh.'], ["What's your name?", 'Bạn tên là gì?'], ["I'm Lan.", 'Tôi là Lan.'], ['Nice to meet you.', 'Rất vui được gặp bạn.'], ['Nice to meet you, too.', 'Tôi cũng rất vui được gặp bạn.']],
    home: 'Đứng trước gương, nói 3 lần: "Hello! My name is … Nice to meet you." (điền tên bạn).',
  },
  {
    n: 3, id: 'z3', emoji: '🔢', title: 'Số 0 – 10', can: 'Đếm từ 0 đến 10 và nói tuổi, số đơn giản.',
    teach: [
      { h: 'Đếm 0 → 10', vi: 'zero (0), one (1), two (2), three (3), four (4), five (5), six (6), seven (7), eight (8), nine (9), ten (10). Chú ý "three" đặt lưỡi giữa 2 hàm răng (âm /θ/), khác "tree" (cái cây).', ex: [['one, two, three', 'một, hai, ba'], ['four, five, six', 'bốn, năm, sáu'], ['seven, eight, nine, ten', 'bảy, tám, chín, mười']] },
      { h: 'Hỏi "bao nhiêu"', vi: '"How many …?" = có bao nhiêu … (đếm được). Sau số lớn hơn 1, danh từ thêm -s: one book, two books.', ex: [['How many books?', 'Bao nhiêu quyển sách?'], ['Two books.', 'Hai quyển sách.']] },
      { h: 'Số điện thoại: đọc từng số', vi: 'Số điện thoại đọc từng chữ số một. Số 0 trong số điện thoại người Anh hay đọc là "oh".', ex: [['oh nine oh five', '0905'], ['My number is oh nine oh five.', 'Số của tôi là 0905.']] },
    ],
    words: [['zero', 'số 0', '0️⃣'], ['one', 'một', '1️⃣'], ['two', 'hai', '2️⃣'], ['three', 'ba', '3️⃣'], ['four', 'bốn', '4️⃣'], ['five', 'năm', '5️⃣'], ['eight', 'tám', '8️⃣'], ['ten', 'mười', '🔟']],
    say: [['One, two, three.', 'Một, hai, ba.'], ['How many books?', 'Bao nhiêu quyển sách?'], ['Two books.', 'Hai quyển sách.'], ['I have one brother.', 'Tôi có một anh/em trai.'], ['My number is oh nine oh five.', 'Số của tôi là 0905.']],
    home: 'Đếm to từ 1 đến 10 bằng tiếng Anh khi đi cầu thang hoặc rửa tay.',
  },
  {
    n: 4, id: 'z4', emoji: '🧍', title: 'I am / You are / He is', can: 'Nói ai là ai, ai đang thế nào (động từ "to be").',
    teach: [
      { h: '"to be" = là / thì / ở', vi: 'Tiếng Việt nói "Tôi mệt", tiếng Anh PHẢI có động từ "to be": "I AM tired". Đây là lỗi người Việt hay mắc nhất: quên am/is/are.', ex: [['I am tired.', 'Tôi mệt.'], ['I am a teacher.', 'Tôi là giáo viên.']] },
      { h: 'Ai đi với am / is / are', vi: 'I → am. He (anh ấy) / She (cô ấy) / It (nó) → is. You (bạn) / We (chúng tôi) / They (họ) → are. Nói gọn: I\'m, he\'s, she\'s, you\'re, we\'re, they\'re.', ex: [['She is happy.', 'Cô ấy vui.'], ['He is a student.', 'Anh ấy là sinh viên.'], ['They are my friends.', 'Họ là bạn của tôi.']] },
      { h: 'Câu phủ định: thêm "not"', vi: 'Muốn nói "không": thêm "not" ngay sau am/is/are. Nói gọn: isn\'t, aren\'t (riêng "am not" thì nói "I\'m not").', ex: [["I'm not tired.", 'Tôi không mệt.'], ["He isn't a teacher.", 'Anh ấy không phải là giáo viên.']] },
    ],
    words: [['he', 'anh ấy', '👨'], ['she', 'cô ấy', '👩'], ['we', 'chúng tôi', '👥'], ['they', 'họ', '👨‍👩‍👧'], ['happy', 'vui', '😄'], ['tired', 'mệt', '😩'], ['student', 'học sinh, sinh viên', '🎒'], ['teacher', 'giáo viên', '🧑‍🏫']],
    say: [['I am a teacher.', 'Tôi là giáo viên.'], ['She is happy.', 'Cô ấy vui.'], ['We are students.', 'Chúng tôi là sinh viên.'], ["I'm not tired.", 'Tôi không mệt.'], ['They are my friends.', 'Họ là bạn của tôi.']],
    home: 'Viết 3 câu về người trong nhà bằng is/are, ví dụ: "My mother is happy."',
  },
  {
    n: 5, id: 'z5', emoji: '👨‍👩‍👧', title: 'Gia đình', can: 'Giới thiệu các thành viên trong gia đình.',
    teach: [
      { h: '"This is …" để giới thiệu', vi: '"This is …" = Đây là … (người / vật ở gần). Dùng khi giới thiệu ai đó hoặc chỉ ảnh.', ex: [['This is my mother.', 'Đây là mẹ tôi.'], ['This is my father.', 'Đây là bố tôi.']] },
      { h: 'Anh, chị, em: không phân biệt lớn nhỏ', vi: 'Tiếng Anh không có "anh/em" theo tuổi. "brother" = anh trai HOẶC em trai, "sister" = chị gái HOẶC em gái. Muốn nói rõ thì thêm older (lớn hơn) / younger (nhỏ hơn).', ex: [['my older sister', 'chị gái tôi'], ['my younger brother', 'em trai tôi']] },
      { h: 'Hỏi có hay không: "Do you have …?"', vi: '"have" = có. Hỏi: "Do you have …?" Trả lời: "Yes, I do." / "No, I don\'t."', ex: [['Do you have a sister?', 'Bạn có chị/em gái không?'], ['Yes, I do.', 'Có.'], ["No, I don't.", 'Không.']] },
    ],
    words: [['mother', 'mẹ', '👩'], ['father', 'bố', '👨'], ['brother', 'anh/em trai', '👦'], ['sister', 'chị/em gái', '👧'], ['family', 'gia đình', '👨‍👩‍👧'], ['son', 'con trai', '👶'], ['daughter', 'con gái', '👧'], ['have', 'có', '🤲']],
    say: [['This is my family.', 'Đây là gia đình tôi.'], ['This is my mother.', 'Đây là mẹ tôi.'], ['I have one sister.', 'Tôi có một chị/em gái.'], ['Do you have a brother?', 'Bạn có anh/em trai không?'], ['Yes, I do.', 'Có.']],
    home: 'Mở 1 tấm ảnh gia đình, chỉ từng người và nói "This is my …".',
  },
  {
    n: 6, id: 'z6', emoji: '🍎', title: 'Đồ vật · a / an', can: 'Gọi tên đồ vật quanh mình với a / an.',
    teach: [
      { h: '"a" và "an" = một', vi: 'Trước danh từ số ít (1 cái) phải có "a" hoặc "an". Dùng "an" khi từ sau bắt đầu bằng ÂM nguyên âm (a, e, i, o, u khi đọc): an apple, an egg. Còn lại dùng "a": a book, a phone.', ex: [['a book', 'một quyển sách'], ['an apple', 'một quả táo'], ['an egg', 'một quả trứng']] },
      { h: '"It is …" = Nó là …', vi: 'Nói vật gì: "It\'s a …" (Nó là một …). Hỏi: "What is this?" (Đây là cái gì?)', ex: [['What is this?', 'Đây là cái gì?'], ["It's a phone.", 'Nó là cái điện thoại.']] },
      { h: 'Nhiều cái: thêm -s', vi: 'Hai cái trở lên: bỏ a/an, thêm -s vào cuối: a book → two books. Chữ -s đọc nhẹ nhưng PHẢI có, người chấm IELTS rất để ý.', ex: [['two phones', 'hai cái điện thoại'], ['three bags', 'ba cái túi']] },
    ],
    words: [['book', 'sách', '📘'], ['phone', 'điện thoại', '📱'], ['bag', 'cái túi', '👜'], ['pen', 'cây bút', '🖊️'], ['apple', 'quả táo', '🍎'], ['egg', 'quả trứng', '🥚'], ['water', 'nước', '💧'], ['this', 'cái này', '👇']],
    say: [['What is this?', 'Đây là cái gì?'], ["It's a pen.", 'Nó là cây bút.'], ["It's an apple.", 'Nó là quả táo.'], ['I have two phones.', 'Tôi có hai cái điện thoại.'], ['Water, please.', 'Cho tôi nước, làm ơn.']],
    home: 'Chỉ 5 đồ vật trong phòng, nói to "It\'s a …" / "It\'s an …".',
  },
  {
    n: 7, id: 'z7', emoji: '🎨', title: 'Màu sắc · tính từ', can: 'Tả đồ vật bằng màu và tính từ đơn giản.',
    teach: [
      { h: 'Tính từ đứng TRƯỚC danh từ', vi: 'Ngược với tiếng Việt! Tiếng Việt: "xe đỏ". Tiếng Anh: "red car" (đỏ xe). Tính từ (màu, to, nhỏ…) đứng trước danh từ.', ex: [['a red car', 'một chiếc xe màu đỏ'], ['a big house', 'một ngôi nhà to']] },
      { h: 'Hoặc sau "is / are"', vi: 'Cách thứ hai: "The car is red." (Chiếc xe màu đỏ). Tính từ KHÔNG thêm -s: "red cars", không nói "reds cars".', ex: [['The car is red.', 'Chiếc xe màu đỏ.'], ['The houses are big.', 'Những ngôi nhà to.']] },
      { h: '"the" = cái đã biết', vi: '"a" = một cái bất kỳ (lần đầu nhắc). "the" = cái mà cả hai đã biết, đang nói tới.', ex: [['I have a bag. The bag is black.', 'Tôi có một cái túi. Cái túi màu đen.']] },
    ],
    words: [['red', 'đỏ', '🔴'], ['blue', 'xanh dương', '🔵'], ['green', 'xanh lá', '🟢'], ['black', 'đen', '⚫'], ['white', 'trắng', '⚪'], ['big', 'to', '🐘'], ['small', 'nhỏ', '🐭'], ['car', 'xe hơi', '🚗']],
    say: [['I have a red car.', 'Tôi có một chiếc xe màu đỏ.'], ['The bag is black.', 'Cái túi màu đen.'], ['The sea is blue.', 'Biển màu xanh.'], ['It is a small house.', 'Đó là một ngôi nhà nhỏ.'], ['My phone is white.', 'Điện thoại của tôi màu trắng.']],
    home: 'Nhìn ra đường, gọi tên màu xe bằng tiếng Anh: "a red car", "a white car"…',
  },
  {
    n: 8, id: 'z8', emoji: '🏠', title: 'Tôi đến từ đâu', can: 'Nói mình đến từ đâu, sống ở đâu, làm nghề gì.',
    teach: [
      { h: '"from" = từ; "live in" = sống ở', vi: '"I\'m from Vietnam." (Tôi đến từ Việt Nam). "I live in Da Nang." (Tôi sống ở Đà Nẵng). Tên thành phố, nước luôn viết HOA chữ đầu.', ex: [["I'm from Vietnam.", 'Tôi đến từ Việt Nam.'], ['I live in Da Nang.', 'Tôi sống ở Đà Nẵng.']] },
      { h: 'Hỏi "ở đâu": Where', vi: '"Where are you from?" (Bạn từ đâu đến?). "Where do you live?" (Bạn sống ở đâu?)', ex: [['Where are you from?', 'Bạn từ đâu đến?'], ['Where do you live?', 'Bạn sống ở đâu?']] },
      { h: 'Nói nghề: nhớ "a / an"', vi: 'Tiếng Việt: "Tôi là giáo viên". Tiếng Anh phải có "a": "I\'m A teacher." Hỏi nghề: "What do you do?"', ex: [['What do you do?', 'Bạn làm nghề gì?'], ["I'm a teacher.", 'Tôi là giáo viên.'], ['I work in marketing.', 'Tôi làm marketing.']] },
    ],
    words: [['from', 'từ', '📍'], ['live', 'sống', '🏠'], ['where', 'ở đâu', '🗺️'], ['work', 'làm việc', '💼'], ['city', 'thành phố', '🏙️'], ['country', 'đất nước', '🇻🇳'], ['beach', 'bãi biển', '🏖️'], ['job', 'công việc', '🧰']],
    say: [["I'm from Vietnam.", 'Tôi đến từ Việt Nam.'], ['I live in Da Nang.', 'Tôi sống ở Đà Nẵng.'], ['Where are you from?', 'Bạn từ đâu đến?'], ["I'm a teacher.", 'Tôi là giáo viên.'], ['Vung Tau has a nice beach.', 'Vũng Tàu có bãi biển đẹp.']],
    home: 'Nói 4 câu giới thiệu: tên, quê, nơi sống, nghề. Ghi âm bằng điện thoại và nghe lại.',
  },
  {
    n: 9, id: 'z9', emoji: '⏰', title: 'Một ngày của tôi', can: 'Kể việc mình làm hằng ngày (thì hiện tại đơn).',
    teach: [
      { h: 'Việc làm hằng ngày: động từ giữ nguyên', vi: 'Với I / You / We / They: dùng động từ nguyên dạng. "I get up at six." (Tôi dậy lúc 6 giờ). KHÔNG thêm am/is/are trước động từ thường: không nói "I am get up".', ex: [['I get up at six.', 'Tôi dậy lúc 6 giờ.'], ['I drink coffee.', 'Tôi uống cà phê.']] },
      { h: 'He / She: động từ thêm -s', vi: 'Với He / She / It (1 người khác): thêm -s (hoặc -es): she works, he goes, she watches. Đây là lỗi bị trừ điểm nhiều nhất trong IELTS.', ex: [['She works in Hue.', 'Cô ấy làm việc ở Huế.'], ['He goes to school.', 'Cậu ấy đi học.']] },
      { h: 'Giờ: "at" + số', vi: '"at six" = lúc 6 giờ. "at seven o\'clock" = lúc 7 giờ đúng. Buổi: in the morning (buổi sáng), in the evening (buổi tối).', ex: [["at seven o'clock", 'lúc 7 giờ đúng'], ['I read in the evening.', 'Tôi đọc sách vào buổi tối.']] },
    ],
    words: [['get up', 'thức dậy', '⏰'], ['eat', 'ăn', '🍜'], ['drink', 'uống', '☕'], ['go', 'đi', '🚶'], ['read', 'đọc', '📖'], ['sleep', 'ngủ', '😴'], ['morning', 'buổi sáng', '🌅'], ['every day', 'mỗi ngày', '📅']],
    say: [['I get up at six.', 'Tôi dậy lúc 6 giờ.'], ['I drink coffee every morning.', 'Sáng nào tôi cũng uống cà phê.'], ['I go to work at seven.', 'Tôi đi làm lúc 7 giờ.'], ['She works in Hue.', 'Cô ấy làm việc ở Huế.'], ['I study English every day.', 'Tôi học tiếng Anh mỗi ngày.']],
    home: 'Tối nay kể lại 3 việc bạn làm hôm nay bằng "I … at …" (chưa cần đúng thì quá khứ).',
  },
  {
    n: 10, id: 'z10', emoji: '🏁', title: 'Ôn tập · nói 1 phút', can: 'Tự giới thiệu liền mạch khoảng 1 phút, sẵn sàng vào Tuần 1.',
    teach: [
      { h: 'Ghép tất cả lại', vi: 'Bạn đã có đủ "viên gạch": chào → tên → quê → nơi sống → nghề → gia đình → một ngày. Nói lần lượt từng câu ngắn là đủ, chưa cần câu dài.', ex: [['Hello! My name is Quang Thinh.', 'Xin chào! Tên tôi là Quang Thịnh.'], ["I'm from Vietnam. I live in Da Nang.", 'Tôi đến từ Việt Nam. Tôi sống ở Đà Nẵng.']] },
      { h: '3 lỗi phải tránh', vi: '① Quên am/is/are: nói "I am happy", không nói "I happy". ② Quên -s với he/she: "She works". ③ Quên a/an trước nghề: "I\'m a teacher".', ex: [['I am happy.', 'Tôi vui.'], ['She works in Hue.', 'Cô ấy làm việc ở Huế.'], ["I'm a teacher.", 'Tôi là giáo viên.']] },
      { h: 'Nói chậm, rõ, không sợ sai', vi: 'Giám khảo IELTS chấm bạn nói ĐƯỢC và RÕ, không chấm giọng giống người Mỹ. Nói chậm, rõ từng chữ cuối (s, t, d) là được điểm hơn nói nhanh mà nuốt chữ.', ex: [['Thank you. Goodbye!', 'Cảm ơn. Tạm biệt!']] },
    ],
    words: [['hello', 'xin chào', '👋'], ['name', 'tên', '🏷️'], ['live', 'sống', '🏠'], ['teacher', 'giáo viên', '🧑‍🏫'], ['family', 'gia đình', '👨‍👩‍👧'], ['happy', 'vui', '😄'], ['work', 'làm việc', '💼'], ['every day', 'mỗi ngày', '📅']],
    say: [['Hello! My name is Quang Thinh.', 'Xin chào! Tên tôi là Quang Thịnh.'], ["I'm from Vietnam. I live in Da Nang.", 'Tôi đến từ Việt Nam. Tôi sống ở Đà Nẵng.'], ['I work in marketing.', 'Tôi làm marketing.'], ['I have one sister. She is a teacher.', 'Tôi có một chị/em gái. Cô ấy là giáo viên.'], ['I study English every day.', 'Tôi học tiếng Anh mỗi ngày.']],
    home: 'Ghi âm bài tự giới thiệu 1 phút. Giữ file này: 1 tháng sau ghi lại và so sánh, bạn sẽ nghe thấy mình tiến bộ.',
  },
];

/** Điểm qua buổi (%), giống bài kiểm tra tuần */
export const ZERO_PASS = 80;
/** Buổi đang học = buổi đầu tiên chưa qua (null = xong nền tảng) */
export const zeroNow = (P: Progress) => ZERO.find((d) => (P.zero?.[d.id]?.best || 0) < ZERO_PASS) || null;
export const zeroPassed = (P: Progress) => ZERO.filter((d) => (P.zero?.[d.id]?.best || 0) >= ZERO_PASS).length;
