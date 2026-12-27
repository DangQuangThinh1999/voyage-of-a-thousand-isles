// 🔁 Ôn lỗi sai buổi trước (3–5 phút, đầu buổi Lộ trình 1-1): làm lại đúng những chỗ đã sai hôm trước
// — từ điền sai (nhìn nghĩa, gõ từ), câu nghe sót (nghe, gõ lại cả câu), câu viết sai (sửa lại cho đúng). Không tính điểm, tối đa 6 câu.
import { useMemo, useState } from 'react';
import type { DayRes } from '../lib/progress';
import { norm } from '../lib/text';
import { AudioButton } from './AudioButton';
import { Ipa } from './Ipa';

export type MissItem = { k: 'w'; w: string; vi: string; ex?: string } | { k: 'l'; s: string } | { k: 'wr'; o: string; c: string; why: string; id?: number };
type Item = MissItem;
export const hasMiss = (r: DayRes) => !!(r.miss?.w?.length || r.miss?.l?.length || r.miss?.wr?.length);
const KIND = { w: '📗 Từ vựng', l: '🎧 Nghe', wr: '✍️ Viết' };

/** Câu ôn từ lỗi của 1 buổi: ≤3 từ, ≤2 câu nghe, ≤2 câu viết (tối đa 6) */
export function missItems(prev: DayRes): MissItem[] {
  const m = prev.miss || {};
  const w = (m.w || []).slice(0, 3).map((x) => { const pw = prev.words?.find((y) => y.w === x); return { k: 'w' as const, w: x, vi: pw?.vi || '', ex: pw?.ex }; });
  const l = (m.l || []).slice(-2).map((s) => ({ k: 'l' as const, s }));
  const wr = (m.wr || []).slice(0, 2).map((e) => ({ k: 'wr' as const, ...e }));
  return [...w, ...l, ...wr].slice(0, 6);
}

/** Làm lại các câu đã sai. Mặc định: ôn lỗi buổi trước (đầu buổi học). onResult: báo từng câu đúng/sai (trang Ôn tập dùng để gạch lỗi đã sửa). */
export function ReviewMistakes({ prev, items: given, title = 'Ôn lỗi buổi trước', doneText = 'Vào bài hôm nay →', skipText = 'Bỏ qua ôn lỗi', onResult, onDone }:
  { prev?: DayRes; items?: MissItem[]; title?: string; doneText?: string; skipText?: string; onResult?: (it: MissItem, good: boolean) => void; onDone: () => void }) {
  const items = useMemo<Item[]>(() => given || (prev ? missItems(prev) : []), [prev, given]);
  const [i, setI] = useState(0), [txt, setTxt] = useState(''), [res, setRes] = useState<boolean | null>(null), [ok, setOk] = useState(0);
  const it = items[i];
  if (!it) return (
    <div className="rv">
      <p className="dl-teacher">🧑‍🏫 Ôn xong: đúng <b>{ok}/{items.length}</b>. {ok === items.length ? 'Nhớ hết rồi, giỏi lắm!' : 'Câu còn sai vẫn nằm trong 🎯 Ôn tập tập trung, lần sau làm lại nhé.'}{!onResult && ' Giờ vào bài mới nhé.'}</p>
      <div className="dl-next"><button className="btn big" onClick={onDone} autoFocus>{doneText}</button></div>
    </div>
  );
  const answer = it.k === 'w' ? it.w : it.k === 'l' ? it.s : it.c;
  const check = () => {
    let good: boolean;
    if (it.k === 'l') { const have = norm(txt).split(' '), T = norm(it.s).split(' '); good = T.filter((x) => have.includes(x)).length / T.length >= 0.8; }
    else good = norm(txt) === norm(answer);
    setRes(good); if (good) setOk(ok + 1); onResult?.(it, good);
  };
  const next = () => { setI(i + 1); setTxt(''); setRes(null); };
  return (
    <div className="rv">
      <p className="dl-teacher">🧑‍🏫 <b>{title}</b> (3–5 phút): làm lại đúng những chỗ hôm trước bạn sai, để nhớ lâu. Không tính điểm.</p>
      <div className="row between small muted"><span>{KIND[it.k]} · {i + 1}/{items.length}</span><button className="btn ghost sm" onClick={onDone}>{skipText}</button></div>
      {it.k === 'w' && <div className="rv-q">Từ nào nghĩa là <b>“{it.vi}”</b>? <span className="muted small">(bắt đầu bằng “{it.w[0]}”, {it.w.length} chữ cái)</span></div>}
      {it.k === 'l' && <div className="rv-q">Nghe rồi gõ lại <b>cả câu</b>: <AudioButton text={it.s} className="btn sm" label="🔊 Nghe" /> <AudioButton text={it.s} slow className="btn ghost sm" label="🐢 Chậm" /></div>}
      {it.k === 'wr' && <div className="rv-q">Câu bạn viết trước đây có lỗi, viết lại cho đúng:<div><s className="badc">{it.o}</s></div></div>}
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (res === null && txt.trim()) check(); else if (res !== null) next(); }}>
        <input className="ans flex-1" value={txt} disabled={res !== null} onChange={(e) => setTxt(e.target.value)} placeholder={it.k === 'w' ? 'Gõ từ…' : 'Gõ cả câu…'} autoComplete="off" autoCapitalize="off" autoFocus />
        {res === null && <button className="btn" disabled={!txt.trim()}>Kiểm tra</button>}
      </form>
      {res !== null && (
        <div className="dl-check">
          <p className={res ? 'okc' : 'badc'}>{res ? '✅ Đúng rồi!' : '❌ Chưa đúng.'} Đáp án: <b>{answer}</b> <AudioButton text={answer} className="icon xs" /></p>
          {it.k !== 'w' && <Ipa text={answer} className="ipa small" />}
          {it.k === 'w' && it.ex && <p className="small muted">Ví dụ: {it.ex}</p>}
          {it.k === 'wr' && it.why && <p className="small muted">💬 {it.why}</p>}
          <div className="dl-next"><button className="btn big" onClick={next} autoFocus>{i + 1 < items.length ? 'Câu tiếp →' : 'Xong →'}</button></div>
        </div>
      )}
    </div>
  );
}
