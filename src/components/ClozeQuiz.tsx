import { teacherFx } from './TeacherFx';
// ✍️ Điền từ vào câu MỚI (nhớ chủ động): thầy AI soạn mỗi từ 1 đoạn 2 câu kiểu IELTS (khác câu ví dụ), người học tự gõ từ vào chỗ trống.
// Sai → cuối lượt thầy SOẠN CÂU KHÁC cho đúng các từ sai (có loading) rồi làm lại, tới khi đúng hết (tối đa 3 vòng soạn mới,
// sau đó dùng câu ví dụ trong kho). KHÔNG hiện danh sách từ (tự nhớ). Vòng 1 quên ≥ 2/10 từ → bắt học lại 10 từ rồi làm đề mới. AI bận / chưa đăng nhập → dùng câu ví dụ của từng từ. Điểm = % đúng ngay lần đầu.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { aiFetch } from '../lib/ai';
import { norm } from '../lib/text';
import { shuffle } from '../lib/util';
import type { ClozeItem, PlanWord } from '../lib/progress';
import { AudioButton } from './AudioButton';
import { Ipa } from './Ipa';
import { LoadBar } from './Progress';
import { ProgressBar } from './ProgressBar';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const findForm = (en: string, form: string) => en.search(new RegExp(`(^|[^A-Za-z'])${esc(form)}(?=$|[^A-Za-z'])`, 'i'));

/** Câu ví dụ trong kho → bài điền từ (tìm đúng dạng của từ trong câu: control/controls/controlled) */
function fromExample(w: PlanWord, avoid: string[]): ClozeItem | null {
  if (!w.ex || avoid.includes(w.ex)) return null;
  const stem = w.w.toLowerCase().replace(/e$/, '').slice(0, Math.max(3, w.w.length - 2));
  const tok = w.ex.split(/\s+/).map((t) => t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '')).find((t) => t.toLowerCase() === w.w.toLowerCase())
    || w.ex.split(/\s+/).map((t) => t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '')).find((t) => t.toLowerCase().startsWith(stem));
  return tok ? { w: w.w, form: tok, en: w.ex, vi: w.exvi } : null;
}

/** Nhờ thầy AI soạn câu mới cho các từ; câu nào lỗi / trùng → câu ví dụ trong kho */
async function compose(words: PlanWord[], grammar: string, avoid: Record<string, string[]>): Promise<ClozeItem[]> {
  let got: ClozeItem[] = [];
  try {
    const r = await aiFetch('/api/chunk', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ part: 'cloze', grammar, items: words.map((w) => ({ w: w.w, vi: w.vi, ex: [w.ex, ...(avoid[w.w] || [])].join('" / "') })) }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && Array.isArray(d.items)) got = d.items;
  } catch { /* AI bận → câu ví dụ */ }
  return shuffle(words).map((w) => {
    const it = got.find((x) => (x.w || '').toLowerCase() === w.w.toLowerCase());
    const en = (it?.en || '').trim(), n = en.split(/\s+/).length, sents = (en.match(/[.!?](\s|$)/g) || []).length;
    const once = !!it?.form && en.toLowerCase().split(it.form.trim().toLowerCase()).length === 2;
    const bad = !it || !it.form || !en || findForm(en, it.form) < 0 || !once || sents !== 2 || n < 12 || n > 40 || (avoid[w.w] || []).includes(en) || en === w.ex;
    return bad ? (fromExample(w, avoid[w.w] || []) || { w: w.w, form: w.w, en: w.w, vi: w.vi }) : { w: w.w, form: it!.form.trim(), en, vi: it!.vi, topic: it!.topic, ai: true };
  });
}

function Blank({ it, done, gap }: { it: ClozeItem; done: boolean; gap: ReactNode }) {
  const i = findForm(it.en, it.form), at = i < 0 ? -1 : i + (/^[A-Za-z']/.test(it.en[i]) ? 0 : 1);
  if (at < 0) return <b>{it.en}</b>;
  return <b className="cz-sent">{it.en.slice(0, at)}<span className={'cz-gap' + (done ? ' on' : '')}>{done ? it.form : gap}</span>{it.en.slice(at + it.form.length)}</b>;
}

export function ClozeQuiz({ words, grammar, cache, onCache, onEnd, onRelearn }: { words: PlanWord[]; grammar: string; cache?: ClozeItem[]; onCache: (it: ClozeItem[]) => void; onEnd: (firstPct: number, missed: string[]) => void; onRelearn: () => void }) {
  const [items, setItems] = useState<ClozeItem[] | null>(cache?.length ? cache : null);
  const [i, setI] = useState(0), [txt, setTxt] = useState(''), [res, setRes] = useState<'ok' | 'base' | 'bad' | null>(null), [hint, setHint] = useState(false);
  const [round, setRound] = useState(1), [wrong, setWrong] = useState<string[]>([]), [first, setFirst] = useState<Record<string, boolean>>({}), [busy, setBusy] = useState(false), [gate, setGate] = useState(0);
  const used = useRef<Record<string, string[]>>({}), input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!items) compose(words, grammar, {}).then((x) => { setItems(x); onCache(x); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { input.current?.focus(); }, [i, items]);
  if (!items || busy) return <LoadBar label={busy ? `🧑‍🏫 Thầy đang soạn câu MỚI cho ${wrong.length} từ bạn làm sai…` : '🧑‍🏫 Thầy đang soạn 10 đoạn văn kiểu IELTS với các từ bạn vừa học…'} est={busy ? 8 : 12} />;
  if (gate) return (
    <div className="cz">
      <p className="dl-teacher">🧑‍🏫 Bạn chưa nhớ <b>{gate}/{words.length}</b> từ. Không sao — học lại 10 từ một lượt nữa (nghe, đọc câu ví dụ), rồi thầy soạn <b>đề mới</b> cho bạn làm lại.</p>
      <div className="dl-next"><button className="btn big" onClick={onRelearn} autoFocus>📖 Học lại 10 từ →</button></div>
    </div>
  );
  const it = items[i];
  const check = (forgot = false) => {
    const a = forgot ? '' : norm(txt), ok = a === norm(it.form), base = !ok && a === norm(it.w);
    setRes(ok ? 'ok' : base ? 'base' : 'bad');
    teacherFx(ok ? 'ok' : 'bad');
    if (round === 1 && first[it.w] === undefined) setFirst((f) => ({ ...f, [it.w]: ok }));
    if (!ok) setWrong((x) => (x.includes(it.w) ? x : [...x, it.w]));
    (used.current[it.w] ||= []).push(it.en);
  };
  const next = async () => {
    setTxt(''); setRes(null); setHint(false);
    if (i + 1 < items.length) { setI(i + 1); return; }
    const firstOk = Object.values({ ...first }).filter(Boolean).length;
    if (round === 1 && words.length - firstOk >= 2) { setGate(words.length - firstOk); return; }
    if (!wrong.length) { onEnd(Math.round((firstOk / words.length) * 100), Object.keys(first).filter((w) => !first[w])); return; }
    // còn từ sai → soạn câu KHÁC cho đúng các từ đó rồi làm lại
    const ws = words.filter((w) => wrong.includes(w.w));
    setBusy(true);
    const nx = round < 4 ? await compose(ws, grammar, used.current) : shuffle(ws).map((w) => fromExample(w, []) || { w: w.w, form: w.w, en: w.w, vi: w.vi });
    setItems(nx); setI(0); setWrong([]); setRound(round + 1); setBusy(false);
  };
  const letters = it.form.split('').map((c, k) => (k === 0 || !/[a-z]/i.test(c) ? c : '_')).join(' ');
  return (
    <div className="cz">
      <p className="dl-teacher">🧑‍🏫 {round === 1 ? <>Tự nhớ lại từ vừa học và <b>gõ thẳng vào chỗ trống</b> trong câu. Mỗi đoạn 2 câu kiểu IELTS, đọc cả đoạn để hiểu ngữ cảnh rồi điền; đoạn mới hoàn toàn nên phải <b>nhớ thật</b> mới làm được. Từ có thể phải chia (thêm -s, -ed…).</> : <>Vòng {round}: câu <b>mới</b> cho các từ bạn làm sai. Cố lên!</>}</p>
      <div className="row between small muted"><span>Câu {i + 1}/{items.length}{round > 1 ? ` · làm lại vòng ${round}` : ''}</span><span>{it.ai ? `✨ đoạn IELTS${it.topic ? ' · ' + it.topic : ''}` : '📘 câu ví dụ'}</span></div>
      <ProgressBar pct={Math.round((i / items.length) * 100)} thin />
      <form className="cz-q" onSubmit={(e) => { e.preventDefault(); if (!res && txt.trim()) check(); }}>
        <Blank it={it} done={!!res} gap={<input ref={input} className="cz-in" value={txt} onChange={(e) => setTxt(e.target.value)} size={Math.max(6, txt.length + 1)} placeholder="?" autoCapitalize="off" autoComplete="off" spellCheck={false} aria-label="Điền từ" />} />
      </form>
      {(hint || res) && <div className="muted">🇻🇳 {it.vi}</div>}
      {!res && <div className="row gap"><button className="btn" disabled={!txt.trim()} onClick={() => check()}>Kiểm tra</button><button className="btn ghost sm" onClick={() => setHint(true)}>💡 Gợi ý</button><button className="btn ghost sm" onClick={() => check(true)}>🤔 Mình không nhớ</button><button className="btn ghost sm" onClick={onRelearn}>📖 Học lại 10 từ</button></div>}
      {hint && !res && <span className="small muted"> {letters} ({it.form.length} chữ cái)</span>}
      {res && (
        <div className="cz-res">
          {res === 'ok' ? <p className="okc">✅ Đúng rồi!</p> : res === 'base' ? <p className="badc">Đúng từ rồi, nhưng câu này cần dạng <b>{it.form}</b> (từ gốc: {it.w}).</p>
            : <p className="badc">❌ Đáp án: <b>{it.form}</b>. Nhớ kỹ nhé — từ này sẽ được hỏi lại bằng câu khác.</p>}
          <div className="row gap"><AudioButton text={it.en} className="icon" /><span>{it.en}</span></div>
          <Ipa text={it.en} className="ipa small" />
          <div className="dl-next"><button className="btn big" onClick={next} autoFocus>{i + 1 < items.length ? 'Câu tiếp →' : wrong.length ? `Làm lại ${wrong.length} từ sai với câu mới →` : 'Xong →'}</button></div>
        </div>
      )}
    </div>
  );
}
