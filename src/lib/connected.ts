// Phân tích câu nói tự nhiên (connected speech, giọng Anh-Anh): ① phiên âm từng từ ② chỉ ra phần "bị ngụy trang":
// âm yếu (weak forms), nối âm (linking: phụ âm→nguyên âm, chèn /j/ /w/ /r/), âm bị đổi/mất (elision, assimilation)
// ③ phiên âm lại cả câu khi nói nhanh tự nhiên. Dựa trên quy tắc phổ biến trong sách phát âm (Roach, Cauldwell).
import { wordIpa } from './lex';

export type MarkKind = 'weak' | 'link' | 'elide' | 'assim';
export interface Mark { kind: MarkKind; at: number; text: string; why: string }
export interface Analysis { words: { w: string; ipa: string }[]; marks: Mark[]; spoken: string; /** mọi vị trí (chưa gộp) để tô màu từng từ */ at: Mark[] }

/** Từ chức năng: dạng yếu khi không nhấn (đầu câu / cuối câu / nhấn mạnh thì giữ dạng mạnh) */
const WEAK: Record<string, [string, string]> = {
  a: ['ə', 'a → /ə/'], an: ['ən', 'an → /ən/'], the: ['ðə', 'the → /ðə/ (trước nguyên âm: /ði/)'], to: ['tə', 'to → /tə/'], of: ['əv', 'of → /əv/, nói nhanh còn /ə/'],
  and: ['ən', 'and → /ən/ hoặc /n/'], for: ['fə', 'for → /fə/'], from: ['frəm', 'from → /frəm/'], at: ['ət', 'at → /ət/'], as: ['əz', 'as → /əz/'],
  can: ['kən', 'can → /kən/ (can\'t thì không yếu)'], could: ['kəd', 'could → /kəd/'], would: ['wəd', 'would → /wəd/, sau đại từ còn /d/'], should: ['ʃəd', 'should → /ʃəd/'],
  have: ['əv', 'have (trợ động từ) → /əv/'], has: ['əz', 'has → /əz/'], had: ['əd', 'had → /əd/'], do: ['də', 'do → /də/'], does: ['dəz', 'does → /dəz/'],
  was: ['wəz', 'was → /wəz/'], were: ['wə', 'were → /wə/'], are: ['ə', 'are → /ə/'], am: ['əm', 'am → /əm/'], be: ['bi', 'be → /bi/'], been: ['bɪn', 'been → /bɪn/'],
  them: ['ðəm', 'them → /ðəm/, nói nhanh /əm/'], their: ['ðə', 'their → /ðə/'], him: ['ɪm', 'him → /ɪm/ (mất /h/)'], her: ['ə', 'her → /ə/ (mất /h/)'], his: ['ɪz', 'his → /ɪz/ (mất /h/)'],
  you: ['jə', 'you → /jə/'], your: ['jə', 'your → /jə/'], some: ['səm', 'some → /səm/'], than: ['ðən', 'than → /ðən/'], but: ['bət', 'but → /bət/'],
  that: ['ðət', 'that (liên từ) → /ðət/'], there: ['ðə', 'there → /ðə/'], just: ['dʒəst', 'just → /dʒəst/'], must: ['məst', 'must → /məst/'], us: ['əs', 'us → /əs/'], or: ['ə', 'or → /ə/'],
};
/** Phiên âm dự phòng cho từ chức năng có thể thiếu trong từ điển */
const BASE: Record<string, string> = { their: 'ðeə', there: 'ðeə', they: 'ðeɪ', the: 'ðə', a: 'ə', i: 'aɪ', an: 'æn', its: 'ɪts', our: 'aʊə', your: 'jɔː', yours: 'jɔːz', theirs: 'ðeəz', whose: 'huːz', whom: 'huːm' };
const VOWEL = /^[aeiouæɑɒɔəɜɪʊʌ]/;
const CONS_END = /[bcdfghjklmnpqrstvwxzŋʃʒθðʧʤ]$/;
const strip = (s: string) => s.replace(/[ˈˌ]/g, '');
/** âm đầu / cuối (bỏ dấu trọng âm) */
const first = (ipa: string) => strip(ipa)[0] || '';
const last = (ipa: string) => strip(ipa).slice(-1);

export function analyse(sentence: string): Analysis {
  const raw = sentence.replace(/[’]/g, "'").split(/\s+/).filter(Boolean);
  const words = raw.map((tok) => { const w = tok.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ''); return { w: tok, ipa: ((w && (wordIpa(w) || BASE[w.toLowerCase()])) || w.toLowerCase()).replace(/\./g, '') }; });
  const sp = words.map((x) => strip(x.ipa)), marks: Mark[] = [];
  const clean = (i: number) => raw[i].toLowerCase().replace(/[^a-z']/g, '');
  // ① âm yếu (không áp dụng cho từ cuối câu/cuối mệnh đề, vì ở đó thường đọc mạnh)
  words.forEach((_, i) => {
    const c = clean(i), wf = WEAK[c], endOfClause = i === raw.length - 1 || /[,.;:!?]$/.test(raw[i]);
    if (!wf || endOfClause) return;
    let weak = wf[0];
    if (c === 'the' && i + 1 < sp.length && VOWEL.test(sp[i + 1])) weak = 'ði';
    if (c === 'and' && i + 1 < sp.length) weak = 'ən';
    sp[i] = weak; marks.push({ kind: 'weak', at: i, text: raw[i], why: `Âm yếu: ${wf[1]} — đọc nhẹ, nhanh, gần như mất.` });
  });
  // ② âm bị mất / đổi + ③ nối âm, xét từng cặp từ liền nhau
  const joins: string[] = sp.map(() => ' ');
  for (let i = 0; i < sp.length - 1; i++) {
    if (/[,.;:!?]$/.test(raw[i])) continue; // có ngắt hơi thì không nối
    const a = sp[i], b = sp[i + 1], la = last(a), fb = first(b);
    // elision: t/d giữa 2 phụ âm (next day, last night, must be, old man)
    if (/[td]$/.test(a) && /[sknlfp]/.test(a.slice(-2, -1)) && fb && !VOWEL.test(fb) && !/[hj]/.test(fb)) {
      sp[i] = a.slice(0, -1); marks.push({ kind: 'elide', at: i, text: `${raw[i]} ${raw[i + 1]}`, why: `Mất âm /${la}/: ${clean(i)} ${clean(i + 1)} → nói như "${clean(i).replace(/[td]$/, '')} ${clean(i + 1)}". /t/, /d/ kẹp giữa 2 phụ âm thường bị nuốt.` });
      continue;
    }
    // assimilation (đồng hoá): t/d/s/z + /j/ (you, your, yesterday)
    if (fb === 'j' && /[tdsz]/.test(la)) {
      const map: Record<string, string> = { t: 'tʃ', d: 'dʒ', s: 'ʃ', z: 'ʒ' };
      sp[i] = a.slice(0, -1) + map[la]; sp[i + 1] = b.slice(1); joins[i] = '‿';
      marks.push({ kind: 'assim', at: i, text: `${raw[i]} ${raw[i + 1]}`, why: `Âm đổi: /${la}/ + /j/ → /${map[la]}/ (vd "don't you" → /dəʊntʃu/, "did you" → /dɪdʒu/).` });
      continue;
    }
    // n trước p/b/m → m; n trước k/g → ŋ (ten people → /tem/, in case → /ɪŋ/)
    if (la === 'n' && /[pbm]/.test(fb)) { sp[i] = a.slice(0, -1) + 'm'; marks.push({ kind: 'assim', at: i, text: `${raw[i]} ${raw[i + 1]}`, why: '/n/ đứng trước /p b m/ đổi thành /m/ (ten people → /tem ˈpiːpl/).' }); continue; }
    if (la === 'n' && /[kg]/.test(fb)) { sp[i] = a.slice(0, -1) + 'ŋ'; marks.push({ kind: 'assim', at: i, text: `${raw[i]} ${raw[i + 1]}`, why: '/n/ đứng trước /k g/ đổi thành /ŋ/ (in case → /ɪŋ keɪs/).' }); continue; }
    // linking: phụ âm cuối + nguyên âm đầu
    if (CONS_END.test(a) && VOWEL.test(b)) { joins[i] = '‿'; marks.push({ kind: 'link', at: i, text: `${raw[i]}‿${raw[i + 1]}`, why: `Nối âm: /${la}/ cuối từ trước kéo sang nguyên âm của từ sau, đọc liền như 1 từ.` }); continue; }
    // linking nguyên âm + nguyên âm: chèn /j/ hoặc /w/; chèn /r/ (giọng Anh) khi từ trước viết có r
    if (VOWEL.test(b) && /[iɪeaɔ]$|eɪ$|aɪ$|ɔɪ$/.test(a) && !/ə$/.test(a)) { joins[i] = '‿j‿'; marks.push({ kind: 'link', at: i, text: `${raw[i]}‿${raw[i + 1]}`, why: 'Nối âm nguyên âm + nguyên âm: chèn /j/ nhẹ (I am → /aɪ‿j‿æm/).' }); continue; }
    if (VOWEL.test(b) && /(uː|u|əʊ|aʊ)$/.test(a)) { joins[i] = '‿w‿'; marks.push({ kind: 'link', at: i, text: `${raw[i]}‿${raw[i + 1]}`, why: 'Nối âm nguyên âm + nguyên âm: chèn /w/ nhẹ (go away → /gəʊ‿w‿əˈweɪ/).' }); continue; }
    if (VOWEL.test(b) && /r$/i.test(clean(i)) && /[əɑɔɜ]ː?$|ɪə$|eə$/.test(a)) { joins[i] = '‿r‿'; marks.push({ kind: 'link', at: i, text: `${raw[i]}‿${raw[i + 1]}`, why: 'Nối âm /r/ (giọng Anh): chữ r cuối từ được đọc ra khi từ sau bắt đầu bằng nguyên âm (far away → /fɑːr‿əˈweɪ/).' }); continue; }
  }
  // gộp giải thích trùng (vd "the" ×3)
  const merged: Mark[] = [];
  for (const m of marks) { const o = merged.find((x) => x.kind === m.kind && x.why === m.why); if (o) o.text = o.text.replace(/ ×(\d+)$/, (_, n) => ` ×${+n + 1}`).replace(/^([^×]+)$/, '$1 ×2'); else merged.push({ ...m }); }
  const spoken = '/' + sp.map((x, i) => x + (i < sp.length - 1 ? joins[i] : '')).join('').replace(/ +/g, ' ').trim() + '/';
  return { words, marks: merged, spoken, at: marks } as Analysis;
}
