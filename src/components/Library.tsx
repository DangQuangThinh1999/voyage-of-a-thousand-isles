// 📚 Học liệu theo cấp độ (ý tưởng "Học liệu" của ForumFlash):
// ① Bài từ vựng A1–C2 lấy từ kho 10.000 từ (mỗi bài 20 từ, đánh số; C1–C2 là từ học thuật/ít gặp) — có phiên âm, từ loại, nghĩa, ví dụ.
//    Mỗi bài: tiến độ x/20 đã học, ＋ Ôn từng từ / cả bài (vào lịch ôn ngắt quãng), 🧪 kiểm tra nhanh 10 câu chọn nghĩa.
// ② Gói từ theo chủ đề A2–C2 (src/data/levels).
import { useEffect, useMemo, useState } from 'react';
import { LEVELS } from '../data';
import { bankRange, CEFR_RANGE, firstSense, type BankWord } from '../data/bank';
import { addDays, dayKey, shuffle } from '../lib/util';
import { addXP, emit, save, useApp } from '../state/store';
import { useGenPref } from '../state/prefs';
import { SayBoth } from './AudioButton';
import { celebrate } from './Celebrate';
import { ChoiceList } from './ChoiceList';
import { LoadBar } from './Progress';
import { TapText, posVi } from './TapText';
import { Pills, Section } from './ui';

const PER = 20, CEFRS = Object.keys(CEFR_RANGE);
const vi = (w: BankWord) => firstSense(w.vi).replace(/^\(.*?\)\s*/, '');

/** 🧪 Kiểm tra nhanh 1 bài: 10 câu chọn nghĩa đúng, giải thích ngay dưới đáp án, khung kết quả cố định */
function LessonQuiz({ words, onClose }: { words: BankWord[]; onClose: () => void }) {
  const qs = useMemo(() => shuffle(words).slice(0, 10).map((w) => { const opts = shuffle([w, ...shuffle(words.filter((x) => x !== w)).slice(0, 3)]); return { w, opts, ans: opts.indexOf(w) }; }), [words]);
  const [pick, setPick] = useState<Record<number, number>>({});
  const score = qs.filter((q, i) => pick[i] === q.ans).length, done = Object.keys(pick).length === qs.length;
  useEffect(() => { if (!done) return; if (score) addXP(score); if (score >= qs.length * 0.7) celebrate(score === qs.length ? '🏆 Đúng hết!' : `👏 ${score}/${qs.length}`, { big: score === qs.length }); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="t2-box quiz">
      <div className="row between"><b>🧪 Kiểm tra nhanh</b><span className="muted small">{Object.keys(pick).length}/{qs.length} · đúng {score}</span></div>
      {qs.map((q, i) => (
        <div key={q.w.w} className="ld-q">
          <b>{i + 1}. {q.w.w} <span className="ipa inline">{q.w.ipa}</span> <SayBoth text={q.w.w} size="xs" /></b>
          <ChoiceList items={q.opts.map(vi)} answered={pick[i] !== undefined} correctIdx={q.ans} pickedIdx={pick[i]} onPick={(k) => { if (pick[i] === undefined) setPick({ ...pick, [i]: k }); }} />
          {pick[i] !== undefined && <div className={'qa-exp ' + (pick[i] === q.ans ? 'ok' : 'bad')}><b>{pick[i] === q.ans ? '✅ Chính xác!' : <>❌ Đáp án đúng: <u>{vi(q.w)}</u></>}</b>{q.w.ex && <div className="small"><i>{q.w.ex}</i>{q.w.exvi && <div className="muted">🇻🇳 {q.w.exvi}</div>}</div>}</div>}
        </div>
      ))}
      {done && <div className={'qa-result ' + (score >= qs.length * 0.7 ? 'ok' : 'bad')} role="status"><div className="qa-score">{score}/{qs.length}</div>
        <div><b>{score >= qs.length * 0.7 ? '👏 Nhớ bài tốt!' : '💪 Ôn lại các từ ❌ nhé'}</b><div className="small">{score ? `+${score} ⭐` : ''}</div></div>
        <button className="btn sm" onClick={onClose}>Đóng</button></div>}
    </div>
  );
}

/** 1 bài 20 từ: tải khi mở, tiến độ, thêm vào ôn tập, kiểm tra nhanh */
function Lesson({ no, from }: { no: number; from: number }) {
  const { P } = useApp();
  const [open, setOpen] = useState(false), [ws, setWs] = useState<BankWord[] | null>(null), [quiz, setQuiz] = useState(false);
  useEffect(() => { if (open && !ws) bankRange(from, from + PER).then(setWs).catch(() => setWs([])); }, [open, ws, from]);
  const learned = ws ? ws.filter((w) => P.srs[w.w]).length : 0;
  const add = (list: BankWord[]) => { let n = 0; for (const w of list) if (!P.srs[w.w]) { P.srs[w.w] = { b: 1, due: addDays(dayKey(), 1), f: w.f }; n++; } if (n) { save(); emit(); } return n; };
  return (
    <details className="card t2-part" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary><span className="lib-n">{String(no).padStart(3, '0')}</span> Bài từ vựng {no} <small className="muted">· {PER} từ{ws ? ` · đã học ${learned}/${ws.length}` : ''}</small></summary>
      <div className="t2-body">
        {!ws ? <LoadBar label="Đang tải 20 từ" est={1} /> : <>
          <div className="row gap wrap">
            <button className="btn sm" disabled={learned === ws.length} onClick={(e) => { const n = add(ws); if (n) { const r = (e.currentTarget as Element).getBoundingClientRect(); celebrate(`＋${n} từ vào ôn tập`, { x: r.left + 60, y: r.top }); } }}>{learned === ws.length ? '✅ Cả bài đã trong ôn tập' : '＋ Thêm cả bài vào ôn tập'}</button>
            <button className="btn sm ghost" onClick={() => setQuiz(!quiz)}>🧪 {quiz ? 'Ẩn kiểm tra' : 'Kiểm tra nhanh 10 câu'}</button>
          </div>
          {quiz && <LessonQuiz words={ws} onClose={() => setQuiz(false)} />}
          {ws.map((w) => (
            <div key={w.w} className="lib-w">
              <div className="row between wrap"><span><b>{w.w}</b> <span className="ipa inline">{w.ipa}</span> <SayBoth text={w.w} size="xs" /> <i className="muted small">{posVi(w.pos)}</i></span>
                <button className={'btn sm ' + (P.srs[w.w] ? '' : 'ghost')} disabled={!!P.srs[w.w]} onClick={() => add([w])}>{P.srs[w.w] ? '✓ Đang ôn' : '＋ Ôn'}</button></div>
              <div>{vi(w)}</div>
              {w.ex && <div className="small"><TapText text={w.ex} /> <SayBoth text={w.ex} size="xs" />{w.exvi && <div className="muted">🇻🇳 {w.exvi}</div>}</div>}
            </div>
          ))}
        </>}
      </div>
    </details>
  );
}

export function Library() {
  const [{ cefr }] = useGenPref();
  const [mode, setMode] = useState<'bank' | 'topic'>('bank'), [lv, setLv] = useState(CEFRS.includes(cefr) ? cefr : 'A1'), [tl, setTl] = useState(LEVELS[0].id), [page, setPage] = useState(0);
  const [a, b] = CEFR_RANGE[lv], first = Math.floor(a / PER), count = Math.ceil((b - a) / PER), SHOW = 10;
  const L = LEVELS.find((x) => x.id === tl) || LEVELS[0];
  return (
    <>
      <Section>
        <h3 className="m-0">📚 Học liệu theo cấp độ</h3>
        <p className="muted small m-0">Học theo từng bài, mỗi bài 20 từ có phiên âm, nghĩa và câu ví dụ thật. Thêm từ vào ôn tập để app nhắc ôn đúng lúc, làm kiểm tra nhanh để biết mình nhớ tới đâu.</p>
        <div className="mt-2"><Pills id="lib-mode" value={mode} onChange={setMode} items={[['bank', '🔢 Bài từ vựng A1–C2'], ['topic', '🗂️ Gói theo chủ đề']]} /></div>
        {mode === 'bank' ? <div className="mt-2"><Pills id="lib-cefr" value={lv} onChange={(v) => { setLv(v); setPage(0); }} items={CEFRS.map((c) => [c, `${c} · ${Math.ceil((CEFR_RANGE[c][1] - CEFR_RANGE[c][0]) / PER)} bài`] as [string, string])} /></div>
          : <div className="mt-2"><Pills id="lib-lv" value={tl} onChange={setTl} items={LEVELS.map((x) => [x.id, `${x.emoji} ${x.cefr} · IELTS ${x.band}`] as [string, string])} /></div>}
      </Section>
      {mode === 'bank' ? <>
        {Array.from({ length: Math.min(SHOW, count - page * SHOW) }, (_, k) => { const i = page * SHOW + k; return <Lesson key={lv + i} no={first + i + 1} from={a + i * PER} />; })}
        <div className="row gap center"><button className="btn ghost sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← 10 bài trước</button><span className="muted small">Bài {first + page * SHOW + 1}–{first + Math.min((page + 1) * SHOW, count)} / {count} bài {lv}</span><button className="btn ghost sm" disabled={(page + 1) * SHOW >= count} onClick={() => setPage(page + 1)}>10 bài sau →</button></div>
      </> : L.packs.map((p, k) => (
        <details key={p.id} className="card t2-part">
          <summary><span className="lib-n">{String(k + 1).padStart(2, '0')}</span> {p.emoji} {p.title} <small className="muted">· {p.vi} · {p.words.length} từ</small></summary>
          <div className="t2-body">{p.words.map(([w, v, ex, exvi]) => (
            <div key={w} className="lib-w"><div><b>{w}</b> <SayBoth text={w} size="xs" /> <span className="muted">— {v}</span></div>
              <div className="small"><TapText text={ex} /> <SayBoth text={ex} size="xs" /></div><div className="muted small">🇻🇳 {exvi}</div></div>))}</div>
        </details>
      ))}
    </>
  );
}
