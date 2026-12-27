// 📚 5 câu ví dụ theo 5 tình huống cho mỗi từ mới (api/gen kind 'wordex'), soạn 1 lần cho cả buổi rồi lưu vào từ (PlanWord.xs).
// Chỉ giữ câu có chứa đúng từ đó (hoặc dạng chia) — AI lỡ viết câu không có từ thì bỏ.
import { aiFetch } from './ai';
import { wordForms } from './sentence';
import { isWord, loadLex } from './lex';
import type { PlanWord, WordEx, WordFam, WordMcq } from './progress';

const hasWord = (en: string, w: string) => w.includes(' ') ? en.toLowerCase().includes(w.toLowerCase()) : (en.match(/[A-Za-z']+/g) || []).some((x) => wordForms(w).has(x.toLowerCase()));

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
      w.mq = (it?.mcq || []).filter((q) => q?.q && Array.isArray(q.options) && q.options.length === 4 && new Set(q.options).size === 4 && q.answer >= 0 && q.answer < 4 && !xs.some((x) => x.en === q.q)).slice(0, 3);
      if (xs.length >= 3 || w.mq.length) changed = true;
    }
    return changed;
  } catch { return false; }
}
