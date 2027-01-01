// 📚 5 câu ví dụ theo 5 tình huống cho mỗi từ mới (api/gen kind 'wordex'), soạn 1 lần cho cả buổi rồi lưu vào từ (PlanWord.xs).
// Chỉ giữ câu có chứa đúng từ đó (hoặc dạng chia) — AI lỡ viết câu không có từ thì bỏ.
import { isNegOf } from './text';
import { aiFetch } from './ai';
import { wordForms } from './sentence';
import { IRR } from './grammar';
import { isWord, loadLex, wordIpa } from './lex';
import type { PlanWord, WordEx, WordFam, WordMcq, WordRel } from './progress';

/** phiên âm dạng /.../: từ điển (đã soát chuẩn Anh-Anh) trước, không có thì dùng của AI */
// chuẩn Anh-Anh (IELTS): bỏ âm r cuối âm tiết cuối (waiter /ˈweɪ.tər/ → /ˈweɪ.tə/), như đã soát cho từ điển
const slash = (s?: string) => s ? '/' + s.trim().replace(/^\/+|\/+$/g, '').replace(/(?:\(r\)|r|ɹ)(?=\s|$)/g, '') + '/' : undefined;
const ipaOf = (w: string, ai?: string) => slash(wordIpa(w)) || slash(ai);
// dạng chia: thêm đuôi (wordForms) + bất quy tắc (make → made, choose → chose/chosen)
const formsOf = (w: string) => wordForms(w, (IRR[w.toLowerCase()] || []).flatMap((x) => x.split('/')));
const hasOne = (en: string, w: string) => (en.match(/[A-Za-z']+/g) || []).some((x) => formsOf(w).has(x.toLowerCase()));
// cụm từ (make up your mind → I made up my mind): mọi từ của cụm có mặt (động từ được chia, đại từ sở hữu được đổi)
const POSS = new Set(['your', "one's", 'my', 'his', 'her', 'our', 'their', 'someone', "someone's", 'something', 'sb', 'sth']);
const hasWord = (en: string, w: string) => w.includes(' ')
  ? en.toLowerCase().includes(w.toLowerCase()) || w.toLowerCase().split(/\s+/).filter((x) => !POSS.has(x)).every((x) => hasOne(en, x))
  : hasOne(en, w);

/** Bài cũ: họ từ chưa có phiên âm / nghĩa câu ví dụ → bổ sung (từ điển trước, thiếu thì hỏi AI). true = có thay đổi. */
export async function fillFamVi(words: PlanWord[]): Promise<boolean> {
  const F = words.flatMap((w) => w.fam || []).filter((f) => !f.exvi || !f.ipa || /r\/$/.test(f.ipa));
  const M = words.flatMap((w) => w.mq || []).filter((q) => !q.vi);
  if (!F.length && !M.length) return false;
  try {
    await loadLex();
    F.forEach((f) => { f.ipa = ipaOf(f.w, f.ipa); });
    const need = F.filter((f) => !f.exvi || !f.ipa);
    if (!need.length && !M.length) return true;
    // câu trắc nghiệm: dịch cả câu đã điền đáp án đúng (đi chung 1 lượt với họ từ)
    const full = (q: WordMcq) => q.q.replace(/_{2,}(\s*_+)*/, q.options[q.answer] || '');
    const items = [...need.map((f) => ({ w: f.w, ex: f.ex })), ...M.map((q) => ({ w: q.options[q.answer] || '-', ex: full(q) }))];
    const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'famvi', items }) });
    const d = await r.json(); if (!r.ok || !Array.isArray(d.items) || d.items.length !== items.length) return true;
    need.forEach((f, i) => { const x = d.items[i] as { ipa?: string; exvi?: string }; f.ipa ||= slash(x?.ipa); f.exvi ||= x?.exvi || undefined; });
    M.forEach((q, i) => { q.vi ||= (d.items[need.length + i] as { exvi?: string })?.exvi || undefined; });
    return true;
  } catch { return false; }
}

/** Điền xs cho các từ chưa có. true = có thay đổi (cần lưu). Lỗi / AI bận → false (giao diện dùng câu ví dụ gốc). */
export async function fillWordEx(words: PlanWord[], cefr = 'A2'): Promise<boolean> {
  const need = words.filter((w) => !w.xs?.length || !w.mq);
  if (!need.length) return false;
  try {
    await loadLex();
    const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'wordex', cefr, words: need.map((w) => ({ w: w.w, pos: w.pos, vi: w.vi })) }) });
    const d = await r.json(); if (!r.ok || !Array.isArray(d.items)) return false;
    let changed = false;
    for (const w of need) {
      const it = (d.items as { w: string; ex: WordEx[]; fam?: WordFam[]; mcq?: WordMcq[] }[]).find((x) => x.w?.toLowerCase() === w.w.toLowerCase());
      const xs = (it?.ex || []).filter((e) => e?.en && hasWord(e.en, w.w)).slice(0, 5);
      if (xs.length >= 3) { w.xs = xs; changed = true; }
      // họ từ: bỏ mục rỗng / trùng; trắc nghiệm: đúng 4 lựa chọn khác nhau, đáp án hợp lệ, không trùng câu ví dụ
      w.fam = (it?.fam || []).filter((f, k, a) => f?.w && f.pos && (f.w.toLowerCase() === w.w.toLowerCase() || isWord(f.w)) && a.findIndex((y) => y.w === f.w && y.pos === f.pos) === k).slice(0, 4); // chỉ giữ dạng CÓ THẬT trong từ điển
      w.fam.forEach((f) => { f.ipa = ipaOf(f.w, f.ipa); });
      w.mq = (it?.mcq || []).filter((q) => q?.q && Array.isArray(q.options) && q.options.length === 4 && new Set(q.options).size === 4 && q.answer >= 0 && q.answer < 4 && !xs.some((x) => x.en === q.q)).slice(0, 3);
      if (xs.length >= 3 || w.mq.length) changed = true;
    }
    return changed;
  } catch { return false; }
}

/** 🔁 Đồng nghĩa / ↔️ trái nghĩa (nếu có) + 1 câu ví dụ mỗi từ, cho từ chưa soạn (cả bài cũ). true = có thay đổi. */
/** đổi câu lệnh soạn đồng nghĩa → tăng số này để soạn lại bài cũ (2: đủ từ đồng nghĩa thông dụng tối đa 3, như từ điển đồng nghĩa) */
export const SA_VER = 4; // 3: thêm cụm từ thường gặp (col) · 4: nhận trái nghĩa có tiền tố phủ định (appear ↔ disappear)
export async function fillSynAnt(words: PlanWord[]): Promise<boolean> {
  const need = words.filter((w) => (w.sa || 0) < SA_VER);
  if (!need.length) return false;
  try {
    await loadLex();
    const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'synant', words: need.map((w) => ({ w: w.w, pos: w.pos, vi: w.vi })) }) });
    const d = await r.json(); if (!r.ok || !Array.isArray(d.items)) return false;
    const fam = (w: PlanWord) => new Set([w.w.toLowerCase(), ...(w.fam || []).map((f) => f.w.toLowerCase())]);
    // chỉ giữ từ CÓ THẬT, khác chính từ đó / họ từ, câu ví dụ có chứa đúng từ đó
    const keep = (xs: WordRel[] | undefined, w: PlanWord, neg = false) => (Array.isArray(xs) ? xs : []).filter((x, k, a) => x?.w && x.ex && (!fam(w).has(x.w.toLowerCase()) || (neg && isNegOf(x.w, w.w))) && (x.w.includes(' ') || isWord(x.w)) && hasWord(x.ex, x.w) && a.findIndex((y) => y.w === x.w) === k)
      .slice(0, 3).map((x) => ({ w: x.w.trim(), vi: x.vi || '', ex: x.ex.trim(), exvi: x.exvi || '', ipa: ipaOf(x.w, x.ipa) }));
    // cụm từ: phải chứa đúng từ (hoặc dạng chia / họ từ), câu ví dụ chứa từ đó
    const keepCol = (xs: WordRel[] | undefined, w: PlanWord) => (Array.isArray(xs) ? xs : []).filter((x, k, a) => x?.w && x.ex && x.w.includes(' ') && [...fam(w)].some((f) => hasWord(x.w, f)) && [...fam(w)].some((f) => hasWord(x.ex, f)) && a.findIndex((y) => y.w === x.w) === k)
      .slice(0, 4).map((x) => ({ w: x.w.trim(), vi: x.vi || '', ex: x.ex.trim(), exvi: x.exvi || '', eq: (x.eq || '').trim() }));
    let changed = false;
    for (const w of need) {
      const it = (d.items as { w?: string; syn?: WordRel[]; ant?: WordRel[]; col?: WordRel[] }[]).find((x) => x?.w?.toLowerCase() === w.w.toLowerCase());
      if (!it) continue;
      w.syn = keep(it.syn, w); w.ant = keep(it.ant, w, true).filter((x) => !w.syn!.some((y) => y.w === x.w)).slice(0, 2);
      // họ từ có dạng phủ định cùng từ loại (appear → disappear) mà AI quên → tự thêm làm trái nghĩa
      for (const f of w.fam || []) if (isNegOf(f.w, w.w) && f.ex && !w.ant.some((x) => x.w.toLowerCase() === f.w.toLowerCase())) w.ant.unshift({ w: f.w, vi: f.vi, ex: f.ex, exvi: f.exvi || '', ipa: f.ipa });
      w.ant = w.ant.slice(0, 2); w.col = keepCol(it.col, w); w.sa = SA_VER; changed = true;
    }
    return changed;
  } catch { return false; }
}
