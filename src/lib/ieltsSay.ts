// Chữ → lời đọc đúng quy ước băng IELTS (Cambridge), làm TỪNG TỪ để biết mỗi từ trên màn hình ứng với đoạn nào trong âm thanh.
// Giọng AI tự đọc số/mã hay sai (đã đo): "7.30" → "seven point three", "CB2 3QZ" mất chữ Z, "TR7492" → "tr7…", "e.g." → "e g".
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const DIG = ['oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const NUMW = new Set([...ONES, ...TENS.filter(Boolean)]);
/** 0–99 → chữ */
const n2w = (n: number) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
/** Đọc từng chữ số như băng IELTS: 0 = "oh", 2 số giống liền nhau = "double …", 3 số giống = đọc đủ 3 lần */
function digits(d: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < d.length;) {
    let j = i; while (j < d.length && d[j] === d[i]) j++;
    const w = DIG[+d[i]], run = j - i;
    if (run === 2) out.push('double', w); else if (run === 4) out.push('double', w, 'double', w); else for (let k = 0; k < run; k++) out.push(w);
    i = j;
  }
  return out;
}
/** Đánh vần: S-M-I-T-H → S, M, I, T, H (2 chữ giống liền nhau → "double T") */
function spell(letters: string[]): string[] {
  const L = letters.map((c) => c.toUpperCase()), out: string[] = [];
  for (let i = 0; i < L.length; i++) { if (L[i] === L[i + 1] && L[i] !== L[i + 2]) { out.push('double', L[i]); i++; } else out.push(L[i]); }
  return out.map((w, i) => (i < out.length - 1 && w !== 'double' ? w + ',' : w));
}
const isDigits = (s: string) => /^\d+$/.test(s);
const TIME_BEFORE = /^(at|from|until|till|to|by|before|after|around|about|between|and|past|starts?|leaves?|opens?|closes?|begins?|arrives?)$/i;
const TIME_AFTER = /^(a\.?m\.?|p\.?m\.?|o'clock|am|pm)[.,;:!?]*$/i;

/** Mỗi từ (tách theo khoảng trắng) → các từ sẽ đọc. Số từ đọc của mỗi từ cho biết vị trí của nó trong âm thanh. */
export function sayTokens(text: string): string[][] {
  const T = text.trim().split(/\s+/).filter(Boolean);
  const parts = T.map((t) => t.match(/^([("'“‘[]*)(.*?)([)"'”’\],.;:!?]*)$/)!.slice(1) as [string, string, string]);
  const core = parts.map((p) => p[1]);
  // số điện thoại: các nhóm số liền nhau, bắt đầu bằng 0, tổng ≥ 7 chữ số → đọc từng số theo nhóm, nghỉ giữa các nhóm
  const phone = new Set<number>();
  for (let i = 0; i < core.length;) {
    let j = i, n = 0; while (j < core.length && isDigits(core[j]) && (j === i || !parts[j - 1][2])) { n += core[j].length; j++; }
    if (j > i && core[i][0] === '0' && n >= 7) for (let k = i; k < j; k++) phone.add(k);
    i = Math.max(j, i + 1);
  }
  return parts.map(([lead, c, trail0], i) => {
    let trail = trail0;
    let w: string[] | null = null;
    const code = /^(?=.*\d)(?=.*[A-Z])[A-Z\d]{2,}$/.test(c);
    if (phone.has(i) || (isDigits(c) && c.length >= 2 && c[0] === '0')) {
      w = digits(c);
      if (phone.has(i + 1) && !trail) w[w.length - 1] += ',';
    } else if (/^[A-Za-z](?:[-–.][A-Za-z]){2,}\.?$/.test(c)) w = spell(c.replace(/\.$/, '').split(/[-–.]/));
    else if (/^(e\.g|i\.e)$/i.test(c)) { w = /^e/i.test(c) ? ['for', 'example'] : ['that', 'is']; trail = trail.replace(/^\./, ''); } // dấu chấm là của chữ viết tắt
    else if (/^etc\.?$/i.test(c)) w = ['et', 'cetera'];
    else if (code) {
      // mã chữ + số (TR7492, CB2 3QZ): đọc từng chữ cái; số ≤ 2 chữ số đọc như số, dài hơn đọc từng số
      w = (c.match(/[A-Z]|\d+/g) || []).flatMap((x) => (/\d/.test(x) ? (x.length <= 2 && x[0] !== '0' ? [n2w(+x)] : digits(x)) : [x]));
      if (!trail && /^(?=.*\d)(?=.*[A-Z])[A-Z\d]{2,}$/.test(core[i + 1] || '')) w[w.length - 1] += ',';
    } else if (/^[A-Za-z0-9]+(?:[-–][A-Za-z0-9]+)+$/.test(c) && c.split(/[-–]/).every((x) => /^[A-Za-z]$/.test(x) || NUMW.has(x.toLowerCase()) || /^\d$/.test(x)) && c.split(/[-–]/).some((x) => /^[A-Za-z]$/.test(x))) {
      // T-R-seven-four-nine-two → T R seven four nine two
      w = c.split(/[-–]/).map((x) => (/^\d$/.test(x) ? ONES[+x] : x.length === 1 ? x.toUpperCase() : x));
    } else if (/^\d+[-–]\d+$/.test(c)) w = c.split(/[-–]/).flatMap((x, k) => (k ? ['to', x] : [x])); // 10-15 → 10 to 15
    else {
      const m = c.match(/^(\d{1,2})([.:])(\d{2})$/);
      if (m && +m[1] <= 24 && +m[3] < 60 && (m[2] === ':' || TIME_BEFORE.test(core[i - 1] || '') || TIME_AFTER.test(T[i + 1] || ''))) {
        // giờ: 7.30 → seven thirty, 9.05 → nine oh five, 7.00 → seven o'clock
        const h = n2w(+m[1]), mm = +m[3];
        w = mm === 0 ? (TIME_AFTER.test(T[i + 1] || '') ? [h] : [h, "o'clock"]) : mm < 10 ? [h, 'oh', ONES[mm]] : [h, n2w(mm)];
      }
    }
    if (!w) return [lead + c + trail];
    w = w.filter(Boolean); if (!w.length) return [];
    w[0] = lead + w[0]; w[w.length - 1] += trail;
    return w;
  });
}
/** Câu → lời đọc chuẩn IELTS (đưa cho giọng AI / giọng máy) */
/** Từ ĐỨNG MỘT MÌNH có 2 cách đọc: giọng AI hay chọn sai (đã đo: Deepgram đọc "read" thành /red/ 2/2 lần)
 *  → viết lại cho giọng đọc đúng cách đọc đầu tiên trong từ điển (thẻ từ vựng hiện IPA này). Trong câu thì giữ nguyên. */
const SOLO: Record<string, string> = { read: 'reed' };
export const ieltsSay = (text: string): string => SOLO[text.trim().toLowerCase()] || sayTokens(text).flat().join(' ');
