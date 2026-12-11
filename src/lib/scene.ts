// 🖼️ Tranh minh hoạ nội dung câu (vẽ bằng emoji, miễn phí, hiện ngay): tìm sự vật / nơi chốn / con số trong câu
// → trả về các hình + nhãn Anh/Việt + bối cảnh (biển, phố, trường, thiên nhiên…) để tô nền.

export type Setting = 'sea' | 'city' | 'school' | 'nature' | 'home' | 'travel' | 'work' | 'plain';
export interface Pic { e: string; en: string; vi: string }
export interface Scene { pics: Pic[]; facts: Pic[]; setting: Setting }

// [mẫu từ (đầu từ), emoji, nghĩa, bối cảnh]
const D: [RegExp, string, string, Setting?][] = [
  // đi lại
  [/\bbus(es)?\b/, '🚌', 'xe buýt', 'city'], [/\btrains?\b|railway/, '🚆', 'tàu hoả', 'travel'], [/\bstation\b/, '🚉', 'nhà ga', 'travel'], [/\bflights?\b|plane|airport/, '✈️', 'máy bay / sân bay', 'travel'],
  [/\bterminal\b/, '🛫', 'nhà ga sân bay', 'travel'], [/\bferry|boat|sailing|ships?\b/, '⛴️', 'tàu / thuyền', 'sea'], [/\bharbour|pier|port\b/, '⚓', 'bến cảng', 'sea'], [/\bbeach\b/, '🏖️', 'bãi biển', 'sea'],
  [/\bisland\b/, '🏝️', 'hòn đảo', 'sea'], [/\blighthouse\b/, '🗼', 'hải đăng', 'sea'], [/\brocks?\b/, '🪨', 'đá', 'sea'], [/\bbicycle|cycl(e|ing)|bike\b/, '🚲', 'xe đạp', 'city'],
  [/\bcars?\b|driving/, '🚗', 'ô tô', 'city'], [/\bparking|car park\b/, '🅿️', 'bãi đỗ xe', 'city'], [/\btaxi\b/, '🚕', 'taxi', 'city'], [/\bshuttle\b/, '🚐', 'xe đưa đón', 'travel'],
  [/\bstop\b/, '🚏', 'trạm dừng', 'city'], [/\broad|street|avenue|lane\b/, '🛣️', 'con đường', 'city'], [/\bbridge\b/, '🌉', 'cây cầu', 'city'], [/\bcanal\b/, '🛶', 'kênh đào', 'nature'],
  [/\bpassport\b/, '🛂', 'hộ chiếu', 'travel'], [/\btickets?\b/, '🎫', 'vé', 'travel'], [/\bmaps?\b/, '🗺️', 'bản đồ', 'travel'], [/\btour(s|ist)?\b|guided/, '🧭', 'chuyến tham quan', 'travel'],
  [/\bluggage|suitcase|bag\b/, '🧳', 'hành lý'], [/\btent|camp(ing)?\b/, '⛺', 'lều / cắm trại', 'nature'], [/\bholidays?\b/, '🏖️', 'kỳ nghỉ', 'travel'],
  [/\bbook(ing|ed)?\b(?= (a|an|the|my|your|our|tickets?|rooms?|tables?|places?|seats?)\b)|booking|reservation|reserved?/, '📅', 'đặt chỗ'],
  // nơi chốn trong phố
  [/\btown hall|council\b/, '🏛️', 'toà thị chính', 'city'], [/\bmuseum|gallery\b/, '🖼️', 'bảo tàng / phòng tranh', 'city'], [/\btheatre\b/, '🎭', 'nhà hát', 'city'], [/\bcinema|films?\b/, '🎬', 'rạp / phim', 'city'],
  [/\blibrary\b/, '📚', 'thư viện', 'school'], [/\bhospital\b/, '🏥', 'bệnh viện', 'city'], [/\bnurse|doctor\b/, '🧑‍⚕️', 'y tá / bác sĩ', 'city'], [/\bchurch\b/, '⛪', 'nhà thờ', 'city'],
  [/\bcastle\b/, '🏰', 'lâu đài', 'city'], [/\btower\b/, '🏯', 'tháp', 'city'], [/\bhotel\b/, '🏨', 'khách sạn', 'travel'], [/\bshops?\b|shopping|supermarket/, '🛍️', 'cửa hàng', 'city'],
  [/\b(river ?bank|banks? of the)\b/, '🏞️', 'bờ sông', 'nature'], [/(?<!river )\bbank\b(?! of)/, '🏦', 'ngân hàng', 'city'], [/\bpost office|post\b|mailbox|letter/, '📮', 'bưu điện / thư', 'city'], [/\bcaf[eé]|coffee\b/, '☕', 'cà phê', 'city'], [/\brestaurant|dinner|lunch|meals?\b/, '🍽️', 'bữa ăn / nhà hàng', 'city'],
  [/\bbreakfast\b/, '🥐', 'bữa sáng', 'home'], [/\bcake\b/, '🍰', 'bánh ngọt', 'home'], [/\blemon\b/, '🍋', 'chanh'], [/\bchef|cook(ery|ing)?\b/, '🧑‍🍳', 'đầu bếp / nấu ăn', 'home'],
  [/\bdrinks?\b/, '🥤', 'đồ uống'], [/\bswimming|pool\b/, '🏊', 'bơi / hồ bơi', 'city'], [/\bgym|sports?\b|climbing/, '🧗', 'thể thao / leo', 'city'], [/\bplayground\b/, '🛝', 'sân chơi', 'city'],
  [/\bfountain\b/, '⛲', 'đài phun nước', 'city'], [/\bentrance|exit|door|gate\b/, '🚪', 'cửa ra vào', 'city'], [/\bfloor|upstairs|lift\b/, '🛗', 'tầng / thang máy', 'city'], [/\breception|desk\b/, '🛎️', 'quầy lễ tân', 'work'],
  [/\bcentre|city\b|town\b/, '🏙️', 'thành phố / trung tâm', 'city'], [/\bfestival|fireworks?|display\b/, '🎆', 'lễ hội / pháo hoa', 'city'], [/\bconcert|music|choir|sing/, '🎶', 'âm nhạc / hợp xướng', 'city'], [/\bart(s)?\b|paint|sculpture/, '🎨', 'nghệ thuật', 'city'],
  [/\bcharity|volunteers?\b/, '🤝', 'từ thiện / tình nguyện', 'work'], [/\bclub|society|community\b/, '👥', 'câu lạc bộ / cộng đồng', 'city'], [/\bfire|alarm\b/, '🚨', 'báo cháy', 'work'], [/\bsafety|safe\b/, '🦺', 'an toàn'],
  // nhà ở
  [/\bflat|apartment\b/, '🏢', 'căn hộ', 'home'], [/\bhouse|home|housing\b/, '🏠', 'nhà', 'home'], [/\b(bed)?rooms?\b|suite/, '🛏️', 'phòng', 'home'], [/\bbalcony|view\b/, '🌅', 'ban công / cảnh nhìn', 'home'],
  [/\brent|deposit|bills?\b/, '🧾', 'tiền thuê / hoá đơn', 'home'], [/\bkitchen\b/, '🍳', 'bếp', 'home'], [/\btowel|shampoo|soap\b/, '🧴', 'khăn / dầu gội / xà phòng', 'home'], [/\bkeys?\b/, '🔑', 'chìa khoá', 'home'],
  [/\bwallet\b/, '👛', 'ví tiền'], [/\bjacket|uniform|shoes|wear\b/, '🧥', 'quần áo / giày'], [/\bphone|mobile|telephone|calling\b/, '📱', 'điện thoại'], [/\bemail|online|internet|website\b/, '💻', 'email / mạng'],
  [/\bcameras?|photograph/, '📷', 'máy ảnh / chụp ảnh'], [/\bcomputers?\b/, '🖥️', 'máy tính', 'work'], [/\bvideo|clip\b/, '📹', 'video'], [/\bnewspaper|article|advert\b/, '📰', 'báo / bài báo'],
  // trường học
  [/\buniversity|campus\b/, '🎓', 'đại học', 'school'], [/\bschool|class(es)?\b|lessons?\b/, '🏫', 'trường / lớp học', 'school'], [/\bstudents?|study|studying\b/, '🧑‍🎓', 'sinh viên / học', 'school'], [/\btutor|teacher|professor|supervisor|lecturer\b/, '🧑‍🏫', 'giảng viên', 'school'],
  [/\blecture|seminar|presentation|slides\b/, '📽️', 'bài giảng / thuyết trình', 'school'], [/\bessay|assignment|report|draft|write\b/, '📝', 'bài viết / bài tập', 'school'], [/\bexam|test\b/, '✍️', 'bài thi', 'school'], [/\bbooks?\b|workbook|bibliography|literature/, '📖', 'sách / tài liệu', 'school'],
  [/\bresearch|experiment|scientists?\b/, '🔬', 'nghiên cứu / thí nghiệm', 'school'], [/\bdata|statistics|graph|results\b/, '📊', 'số liệu / biểu đồ', 'school'], [/\bsurvey|questionnaire|interviews?\b/, '📋', 'khảo sát / phỏng vấn', 'school'], [/\bdeadline\b/, '⏰', 'hạn chót', 'school'],
  [/\bcourse|module|degree|certificate\b/, '📜', 'khoá học / bằng cấp', 'school'], [/\bconference|meeting\b/, '🗣️', 'hội nghị / cuộc họp', 'work'], [/\bwork(s|ing)?\b|job|company|office|businesses\b/, '💼', 'công việc / công ty', 'work'], [/\bfactor(y|ies)|industrial|mill\b/, '🏭', 'nhà máy', 'work'],
  // thiên nhiên
  [/\bpark\b/, '🌳', 'công viên', 'nature'], [/\bgardens?\b|plants?|planting\b/, '🌷', 'vườn / cây', 'nature'], [/\btrees?\b|wood\b|forest/, '🌲', 'cây / rừng', 'nature'], [/\brivers?\b|lake|pond\b/, '🏞️', 'sông / hồ', 'nature'],
  [/\bhills?\b|mountain/, '⛰️', 'đồi / núi', 'nature'], [/\bfarm\b/, '🚜', 'nông trại', 'nature'], [/\banimals?\b|breed/, '🐄', 'động vật', 'nature'], [/\bbirds?\b/, '🐦', 'chim', 'nature'],
  [/\bbees?\b/, '🐝', 'ong', 'nature'], [/\bcoral|reefs?\b/, '🪸', 'san hô', 'sea'], [/\bmarine|ocean|sea\b|fish/, '🐠', 'biển / sinh vật biển', 'sea'], [/\bweather|rains?|waterproof\b/, '🌧️', 'thời tiết / mưa', 'nature'],
  [/\bsun(light|ny)?\b/, '☀️', 'mặt trời', 'nature'], [/\bwind\b/, '💨', 'gió', 'nature'], [/\btemperatures?|warm|climate\b/, '🌡️', 'nhiệt độ', 'nature'], [/\brecycl|waste\b/, '♻️', 'tái chế / rác', 'nature'],
  [/\benergy|electric/, '⚡', 'năng lượng'], [/\bwater\b/, '💧', 'nước', 'nature'], [/\bfootpath|walk(ing)?\b/, '🥾', 'đường mòn / đi bộ', 'nature'], [/\bsleep\b|night\b/, '🌙', 'ngủ / ban đêm'],
  // người
  [/\bchildren|kids|teenagers\b/, '🧒', 'trẻ em'], [/\bfamily|parents\b/, '👨‍👩‍👧', 'gia đình', 'home'], [/\bfriends?\b/, '🧑‍🤝‍🧑', 'bạn bè'], [/\bvisitors?|guests?|people|participants|audience\b/, '👥', 'mọi người / khách'],
  [/\bspell|surname|name\b/, '🔤', 'tên / đánh vần'], [/\baddress|postcode\b/, '📍', 'địa chỉ / mã bưu điện', 'city'], [/\bbirth|birthday\b/, '🎂', 'ngày sinh'], [/\bmembership|member|card\b/, '🪪', 'thẻ / hội viên'],
 [/\bbook(ing|ed)?\b(?= (a|an|the|my|your|our|tickets?|rooms?|tables?|places?|seats?)\b)|booking|reservation|reserved?|cancel/, '📅', 'đặt chỗ / huỷ'], [/\bcash|money|cost|price|fee|charge|discount|pay\b/, '💰', 'tiền / giá'], [/\bfree\b/, '🆓', 'miễn phí'], [/\bclosed|repair/, '🚧', 'đóng cửa / sửa chữa'],
];

// mỗi mẫu phải khớp từ ĐẦU một từ (tránh "membership" → ship, "report" → port)
const RX = D.map(([r, ...x]) => [new RegExp(`\\b(?:${r.source})`), ...x] as const);

const NUM: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, a: 1, an: 1, half: 0.5 };
const ORD: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS: Record<string, string> = { monday: 'Thứ Hai', tuesday: 'Thứ Ba', wednesday: 'Thứ Tư', thursday: 'Thứ Năm', friday: 'Thứ Sáu', saturday: 'Thứ Bảy', sunday: 'Chủ nhật' };
const W = '(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a|an|\\d+)';
const val = (s: string) => s.trim().split(/[\s-]+/).reduce((n, w) => (w === 'hundred' ? n * 100 : w === 'thousand' ? n * 1000 : n + (/^\d+$/.test(w) ? +w : NUM[w] ?? 0)), 0);
/** số viết bằng chữ: "twenty-five", "four hundred and eighty" */
const N = `${W}(?:[- ]${W})?(?: (?:hundred|thousand)(?: and ${W}(?:[- ]${W})?)?)?`;

/** Con số trong câu: giờ, tiền, thời lượng, ngày, thứ, phần trăm, khoảng cách */
function facts(t: string): Pic[] {
  const out: Pic[] = [], add = (e: string, en: string, vi: string) => { if (!out.some((f) => f.en.includes(en) || en.includes(f.en))) out.push({ e, en, vi }); };
  let m: RegExpMatchArray | null;
  const rx = (r: string) => new RegExp(r, 'g');
  const UV: Record<string, string> = { minute: 'phút', hour: 'giờ', day: 'ngày', week: 'tuần', month: 'tháng', year: 'năm', morning: 'buổi sáng', evening: 'buổi tối' };
  for (m of t.matchAll(rx(`\\b(every|each) (?:(${W}(?:[- ]${W})?) )?(minutes?|hours?|days?|weeks?|months?|years?|morning|evening)\\b`))) { const n = m[2] ? val(m[2]) : 0; add('🔁', m[0], `cứ ${n ? n + ' ' : ''}${UV[m[3].replace(/s$/, '')]} một lần`); }
  for (m of t.matchAll(rx(`\\b(half|quarter) (past|to) (${W})\\b`))) { const h = val(m[3]), mm = m[1] === 'half' ? 30 : 15, H = m[2] === 'to' ? h - 1 : h, M = m[2] === 'to' ? 60 - mm : mm; add('🕘', m[0], `${H}:${String(M).padStart(2, '0')}`); }
  for (m of t.matchAll(/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/g)) add('🕘', m[0], m[0]);
  for (m of t.matchAll(rx(`\\b(${W}(?:[- ]${W})?) o'clock\\b`))) add('🕘', m[0], `${val(m[1])}:00`);
  for (m of t.matchAll(rx(`(£\\d+(?:\\.\\d+)?|\\b(${N}) pounds?(?: (${W}(?:[- ]${W})?)\\b(?! (?:minutes?|hours?|days?|weeks?|years?|per)))?)\\b`))) {
    const p = m[3] ? val(m[3]) : 0, n = m[0].startsWith('£') ? m[0] : '£' + val(m[2]) + (p ? '.' + String(p).padStart(2, '0') : '');
    add('💷', m[0], n);
  }
  for (m of t.matchAll(rx(`\\b(${N}) (minutes?|hours?|days?|nights?|weeks?|months?|years?|kilometres?|metres?|per ?cent)\\b`))) {
    const n = val(m[1]); if (!n) continue;
    const u: Record<string, [string, string]> = { minute: ['⏱️', 'phút'], hour: ['⏳', 'giờ'], day: ['📆', 'ngày'], night: ['🌙', 'đêm'], week: ['🗓️', 'tuần'], month: ['🗓️', 'tháng'], year: ['🗓️', 'năm'], kilometre: ['📏', 'km'], metre: ['📏', 'm'], percent: ['📈', '%'], 'per cent': ['📈', '%'] };
    const k = m[2].replace(/s$/, '').replace(/^per ?cent$/, 'percent'); const [e, vi] = u[k] || ['🔢', k]; add(e, m[0], vi === '%' ? `${n}%` : `${n} ${vi}`);
  }
  for (m of t.matchAll(rx(`\\b(?:the )?(${Object.keys(ORD).join('|')}) of (${MON.join('|')})\\b`))) add('📅', m[0], `${ORD[m[1]]}/${MON.indexOf(m[2]) + 1}`);
  for (const d in DAYS) if (new RegExp(`\\b${d}s?\\b`).test(t)) add('📆', d[0].toUpperCase() + d.slice(1), DAYS[d]);
  return out.slice(0, 4);
}

/** Tạo tranh cho 1 câu: tối đa 5 hình (theo thứ tự xuất hiện trong câu) + tối đa 4 con số */
export function sceneOf(text: string): Scene {
  const t = text.toLowerCase(), hits: (Pic & { at: number; s?: Setting })[] = [];
  for (const [r, e, vi, s] of RX) {
    const m = t.match(r); if (!m || hits.some((h) => h.e === e || h.en.includes(m[0]) || m[0].includes(h.en))) continue;
    const at = m.index ?? 0, en = m[0] + (t.slice(at + m[0].length).match(/^[a-z]*/)?.[0] || ''); // nhãn = trọn từ
    hits.push({ e, en, vi, at, s });
  }
  hits.sort((a, b) => a.at - b.at);
  const pics = hits.slice(0, 5);
  // bối cảnh = loại xuất hiện nhiều nhất (ưu tiên biển/thiên nhiên vì nền đẹp và dễ nhận ra)
  const cnt: Partial<Record<Setting, number>> = {};
  for (const h of pics) if (h.s) cnt[h.s] = (cnt[h.s] || 0) + (h.s === 'sea' || h.s === 'nature' ? 1.5 : 1);
  const setting = (Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] as Setting) || 'plain';
  return { pics: pics.map(({ e, en, vi }) => ({ e, en, vi })), facts: facts(t), setting };
}
