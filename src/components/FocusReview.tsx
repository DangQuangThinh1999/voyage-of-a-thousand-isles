// 🎯 Ôn tập tập trung (đầu trang 🔁 Ôn tập): gom mọi lỗi về 1 chỗ —
// từ vựng đến hạn (thẻ nhớ), lỗi trong Lộ trình 1-1 (từ quên, câu nghe sót, câu viết sai của mọi buổi), Sổ lỗi sai ngữ pháp.
// "Ôn lỗi" = 1 lượt ≤7 câu trộn các loại (dùng lại ReviewMistakes); câu làm đúng được gạch khỏi danh sách → danh sách nhỏ dần mỗi ngày.
import { useMemo, useState } from 'react';
import type { Progress } from '../lib/progress';
import { dueWords } from '../lib/srs';
import { shuffle } from '../lib/util';
import { startReview } from '../state/actions';
import { emit, save } from '../state/store';

const openPath = (p: string) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')); };
import { ReviewMistakes, type MissItem } from './ReviewMistakes';

/** Mọi lỗi còn lại: lộ trình (w/l/wr) + sổ lỗi sai (ok < 3) */
export function allMisses(P: Progress) {
  const R = P.planR || {}, words = new Map<string, { vi: string; ex?: string }>(), w = new Set<string>(), l = new Set<string>(), wr = new Map<string, MissItem>();
  for (const r of Object.values(R)) {
    for (const x of r?.words || []) words.set(x.w, { vi: x.vi, ex: x.ex });
    for (const x of r?.miss?.w || []) w.add(x);
    for (const x of r?.miss?.l || []) l.add(x);
    for (const e of r?.miss?.wr || []) wr.set(e.o, { k: 'wr', ...e });
  }
  const book = (P.mist || []).filter((m) => m.ok < 3).map((m): MissItem => ({ k: 'wr', o: m.wrong, c: m.right, why: m.why, id: m.id }));
  const W = [...w].filter((x) => words.get(x)?.vi).map((x): MissItem => ({ k: 'w', w: x, vi: words.get(x)!.vi, ex: words.get(x)!.ex }));
  return { W, L: [...l].map((s): MissItem => ({ k: 'l', s })), WR: [...wr.values()], book };
}

/** Câu đúng → gạch lỗi đó (lộ trình: xoá khỏi miss của mọi buổi; sổ lỗi: ok + 1) */
function fixed(P: Progress, it: MissItem) {
  if (it.k === 'wr' && it.id) { const m = (P.mist || []).find((x) => x.id === it.id); if (m) m.ok++; }
  else for (const r of Object.values(P.planR || {})) {
    const m = r?.miss; if (!m) continue;
    if (it.k === 'w' && m.w) m.w = m.w.filter((x) => x !== it.w);
    if (it.k === 'l' && m.l) m.l = m.l.filter((x) => x !== it.s);
    if (it.k === 'wr' && m.wr) m.wr = m.wr.filter((x) => x.o !== it.o);
  }
  save(); emit();
}

export function FocusReview({ P }: { P: Progress }) {
  const [run, setRun] = useState<MissItem[] | null>(null);
  const due = dueWords(P).length, A = useMemo(() => allMisses(P), [P, run]); // eslint-disable-line react-hooks/exhaustive-deps
  const plan = A.W.length + A.L.length + A.WR.length, total = plan + A.book.length;
  if (run) return (
    <div className="card">
      <ReviewMistakes items={run} title="Ôn tập tập trung" doneText="Xong, về trang Ôn tập" skipText="Dừng" onResult={(it, ok) => { if (ok) fixed(P, it); }} onDone={() => setRun(null)} />
    </div>
  );
  const start = () => setRun(shuffle([...shuffle(A.W).slice(0, 3), ...shuffle(A.L).slice(0, 2), ...shuffle(A.WR).slice(0, 1), ...shuffle(A.book).slice(0, 2)]).slice(0, 7));
  return (
    <div className="card fr">
      <div className="row between"><h3 className="m-0">🎯 Ôn tập tập trung</h3><span className="small muted">{due + total ? `${due + total} việc cần ôn` : 'Không còn lỗi nào 🎉'}</span></div>
      <div className="fr-rows">
        <div className="fr-row"><span>🔁 <b>Từ đến hạn ôn</b><small className="muted">thẻ nhớ lặp lại ngắt quãng</small></span><b>{due}</b>
          <button className="btn sm" disabled={!due} onClick={() => startReview(false)}>Ôn</button></div>
        <div className="fr-row"><span>🧩 <b>Lỗi trong Lộ trình 1-1</b><small className="muted">{A.W.length} từ quên · {A.L.length} câu nghe sót · {A.WR.length} câu viết sai</small></span><b>{plan}</b>
          <span /></div>
        <div className="fr-row"><span>📒 <b>Sổ lỗi sai ngữ pháp</b><small className="muted">sửa đúng 3 lần là xong</small></span><b>{A.book.length}</b>
          <button className="btn ghost sm" onClick={() => openPath('/ngu-phap/so-loi-sai')}>Mở sổ</button></div>
      </div>
      <button className="btn big" disabled={!total} onClick={start}>{total ? `▶ Ôn lỗi (${Math.min(7, Math.min(3, A.W.length) + Math.min(2, A.L.length) + Math.min(1, A.WR.length) + Math.min(2, A.book.length))} câu trộn)` : 'Chưa có lỗi nào để ôn'}</button>
      <p className="small muted m-0">Câu nào làm đúng sẽ được gạch khỏi danh sách. Ôn mỗi ngày vài phút, danh sách sẽ nhỏ dần.</p>
    </div>
  );
}
