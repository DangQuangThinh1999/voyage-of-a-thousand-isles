// Chấm đáp án điền từ như IELTS: không phân biệt hoa thường; số viết bằng chữ hay số đều đúng (15 = fifteen);
// chính tả Anh–Mỹ đều đúng (colour = color); bỏ a/an/the ở ĐẦU; số ít/số nhiều sai = sai; vượt giới hạn số từ = sai.
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** "twenty-five" / "a hundred and five" → "25" / "105" (số chữ thường gặp trong đề) */
function wordsToNum(s: string): string {
  return s.replace(/\b((?:(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and|a)[\s-]?)+)\b/g, (m) => {
    const w = m.trim().split(/[\s-]+/).filter((x) => x !== 'and');
    if (!w.some((x) => ONES.includes(x) || TENS.includes(x)) || (w.length === 1 && w[0] === 'a')) return m;
    let total = 0, cur = 0;
    for (const x of w) {
      if (x === 'a') cur = Math.max(cur, 1);
      else if (ONES.includes(x)) cur += ONES.indexOf(x);
      else if (TENS.includes(x)) cur += (TENS.indexOf(x) + 2) * 10;
      else if (x === 'hundred') cur = (cur || 1) * 100;
      else if (x === 'thousand') { total += (cur || 1) * 1000; cur = 0; }
    }
    return String(total + cur) + (/\s$/.test(m) ? ' ' : '');
  });
}
/** Chính tả Anh → Mỹ (2 phía cùng đổi nên chỉ để so sánh) */
const usSpell = (w: string) => (w.length < 5 ? w : w.replace(/our$/, 'or').replace(/ours$/, 'ors').replace(/tre$/, 'ter').replace(/tres$/, 'ters').replace(/is(e|ed|es|ing|ation)$/, 'iz$1').replace(/ys(e|ed|es|ing)$/, 'yz$1').replace(/ogue$/, 'og').replace(/elled$/, 'eled').replace(/elling$/, 'eling'));
export const normAnswer = (s: string) => wordsToNum(s.toLowerCase().replace(/(\d),(\d{3})\b/g, '$1$2').replace(/[’']/g, "'").replace(/[^a-z0-9£$€%.' -]+/g, ' ').replace(/\s+/g, ' ').trim())
  .replace(/^(a|an|the) /, '').replace(/\.$/, '').split(' ').map(usSpell).join(' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
/** Giới hạn từ trong hướng dẫn: "NO MORE THAN TWO WORDS AND/OR A NUMBER" → { words: 2, num: true } */
export function limitOf(instr = ''): { words: number; num: boolean } | null {
  const t = instr.toUpperCase(), W: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4 };
  const m = t.match(/(?:NO MORE THAN\s+)?(ONE|TWO|THREE|FOUR)\s+WORDS?/);
  if (m) return { words: W[m[1]], num: /AND\/OR A NUMBER/.test(t) };
  if (/WRITE A NUMBER|A NUMBER ONLY/.test(t)) return { words: 0, num: true };
  return null;
}
/** Số từ của câu trả lời theo cách IELTS đếm (từ có gạch nối = 1 từ; 1 con số tính riêng nếu được phép) */
function overLimit(v: string, lim: { words: number; num: boolean }) {
  const toks = v.trim().split(/\s+/).filter(Boolean);
  const nums = toks.filter((x) => /^[£$€]?\d[\d.,:/]*%?$/.test(x)).length, words = toks.length - nums;
  return lim.num ? words > lim.words || nums > 1 : toks.length > lim.words;
}
export function gapOk(keys: string, v: string, instr = ''): boolean {
  if (!v.trim()) return false;
  const lim = limitOf(instr); if (lim && overLimit(v, lim)) return false;
  const a = normAnswer(v); return keys.split('|').some((k) => normAnswer(k) === a);
}
