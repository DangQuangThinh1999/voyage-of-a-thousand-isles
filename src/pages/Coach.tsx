// 🎯 Lộ trình kèm 1-1 từ ~2.0 (PlanView, data/plan2.ts) + 🧱 10 buổi nền tảng tuỳ chọn (Lesson, data/zero.ts).
// Buổi nền tảng: mỗi buổi như có thầy ngồi cạnh, đi đúng 5 bước, không phải tự chọn học gì.
// ① Ôn bài cũ → ② Thầy giảng → ③ Học từ → ④ Nghe & nói theo → ⑤ Kiểm tra cuối buổi (≥ 80% mới qua buổi).
// Lưu điểm từng buổi (P.zero) → bảng "Tiến bộ từng ngày". Xong 10 buổi → chuyển sang Tuần 1 (trang Học).
import { useEffect, useMemo, useState } from 'react';
import { ZERO, ZERO_PASS, zeroPassed as passed, type ZDay } from '../data/zero';
import { BLOCKS, MONTH1, PHASES, planDone, tasksOf } from '../data/plan2';
import { Card } from '../components/Card';
import { AudioButton } from '../components/AudioButton';
import { SpeakCheck } from '../components/MicRecorder';
import { ChoiceList } from '../components/ChoiceList';
import { TileBuilder } from '../components/TileBuilder';
import { ProgressBar } from '../components/ProgressBar';
import { Bar } from '../components/ui';
import { loadLex, wordIpa } from '../lib/lex';
import { addXPTo, streakNow, type Progress } from '../lib/progress';
import { dayKey, sample, shuffle } from '../lib/util';
import { useRouteNum } from '../lib/route';
import { emit, openPath, save, toast, useApp } from '../state/store';

const STEPS = ['Ôn bài cũ', 'Thầy giảng', 'Học từ', 'Nghe & nói theo', 'Kiểm tra'];
type Q = { kind: 'mean' | 'en' | 'listen' | 'build'; ask: string; audio?: string; opts: string[]; ans: number; bank?: string[]; target?: string };


/** Tạo câu hỏi từ từ + câu của các buổi (chỉ dùng thứ đã học) */
function makeQuiz(days: ZDay[], n: number): Q[] {
  const words = days.flatMap((d) => d.words), sents = days.flatMap((d) => d.say);
  const W = sample(words, Math.min(words.length, Math.ceil(n / 2))), S = sample(sents, n - W.length);
  const qs: Q[] = W.map((w, i) => {
    const wrong = sample(words.filter((x) => x[0] !== w[0] && x[1] !== w[1]), 2);
    if (i % 3 === 1) { const o = shuffle([w, ...wrong]); return { kind: 'en', ask: `“${w[1]}” trong tiếng Anh là gì?`, opts: o.map((x) => x[0]), ans: o.indexOf(w) }; }
    const o = shuffle([w, ...wrong]);
    return i % 3 === 2 ? { kind: 'listen', ask: 'Nghe rồi chọn nghĩa đúng', audio: w[0], opts: o.map((x) => x[1]), ans: o.indexOf(w) }
      : { kind: 'mean', ask: `“${w[0]}” nghĩa là gì?`, audio: w[0], opts: o.map((x) => x[1]), ans: o.indexOf(w) };
  });
  S.forEach((s, i) => {
    const toks = s[0].split(/\s+/);
    if (i % 2 === 0 && toks.length >= 2 && toks.length <= 9) qs.push({ kind: 'build', ask: `Xếp thành câu: “${s[1]}”`, opts: [], ans: -1, bank: shuffle(toks), target: s[0] });
    else { const o = shuffle([s, ...sample(sents.filter((x) => x[0] !== s[0] && x[1] !== s[1]), 2)]); qs.push({ kind: 'listen', ask: 'Nghe câu rồi chọn nghĩa đúng', audio: s[0], opts: o.map((x) => x[1]), ans: o.indexOf(s) }); }
  });
  return shuffle(qs);
}

/** Một câu hỏi: trắc nghiệm hoặc xếp câu. onDone(đúng?) */
function QuizItem({ q, onDone }: { q: Q; onDone: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<number[]>([]), [pick, setPick] = useState(-1), [done, setDone] = useState(false);
  const built = q.bank ? picked.map((i) => q.bank![i]).join(' ') : '';
  const finish = (ok: boolean) => { setDone(true); setTimeout(() => onDone(ok), ok ? 700 : 1800); };
  return (
    <div>
      <p><b>{q.ask}</b> {q.audio && <AudioButton text={q.audio} className="icon" />}</p>
      {q.kind === 'build' ? (
        <>
          <TileBuilder bank={q.bank!} picked={picked} answered={done} onTile={(b) => setPicked([...picked, b])} onUnpick={(n) => setPicked(picked.filter((_, k) => k !== n))} />
          {!done && <button className="btn" disabled={picked.length !== q.bank!.length} onClick={() => finish(built === q.target)}>Kiểm tra</button>}
          {done && (built === q.target ? <p className="okc">✅ Đúng rồi!</p> : <p className="bad">❌ Câu đúng: <b>{q.target}</b> <AudioButton text={q.target!} className="icon" /></p>)}
        </>
      ) : (
        <ChoiceList items={q.opts} answered={done} correctIdx={q.ans} pickedIdx={pick} onPick={(i) => { if (done) return; setPick(i); finish(i === q.ans); }} />
      )}
    </div>
  );
}

/** Chạy một loạt câu hỏi, trả số câu đúng */
function QuizRun({ qs, onEnd }: { qs: Q[]; onEnd: (right: number) => void }) {
  const [i, setI] = useState(0), [right, setRight] = useState(0);
  return (
    <div>
      <div className="row between small muted"><span>Câu {i + 1}/{qs.length}</span><span>Đúng {right}</span></div>
      <ProgressBar pct={Math.round((i / qs.length) * 100)} thin />
      <QuizItem key={i} q={qs[i]} onDone={(ok) => { const r = right + (ok ? 1 : 0); setRight(r); if (i + 1 < qs.length) setI(i + 1); else onEnd(r); }} />
    </div>
  );
}

function Lesson({ day, P, onExit }: { day: ZDay; P: Progress; onExit: () => void }) {
  const prev = ZERO.filter((d) => d.n < day.n);
  const [step, setStep] = useState(prev.length ? 0 : 1), [k, setK] = useState(0), [, setLex] = useState(0);
  const [score, setScore] = useState<number | null>(null), [before, setBefore] = useState<number | null>(null);
  useEffect(() => { loadLex().then(() => setLex(1)).catch(() => {}); }, []);
  const review = useMemo(() => (prev.length ? makeQuiz(prev.slice(-2), 4) : []), [day.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const test = useMemo(() => makeQuiz([day, ...prev.slice(-1)], 8), [day.id, score === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = (s: number) => { setStep(s); setK(0); window.scrollTo({ top: 0 }); };
  const endTest = (right: number) => {
    const pct = Math.round((right / test.length) * 100), z = (P.zero ||= {}), o = z[day.id];
    setBefore(o ? o.best : null);
    z[day.id] = { best: Math.max(pct, o?.best || 0), first: o?.first ?? pct, d: o?.d || (pct >= ZERO_PASS ? dayKey() : ''), tries: (o?.tries || 0) + 1 };
    addXPTo(P, pct >= ZERO_PASS ? 30 : 10); save(); emit(); setScore(pct);
  };
  const t = day.teach[k], w = day.words[k], s = day.say[k];
  return (
    <>
      <div className="row between"><button className="btn ghost sm" onClick={onExit}>← Danh sách buổi</button><span className="muted small">Buổi {day.n}/{ZERO.length}</span></div>
      <h2>{day.emoji} Buổi {day.n}: {day.title}</h2>
      <div className="row gap wrap small">{STEPS.map((x, i) => <span key={x} className={'chip3' + (i === step ? ' now' : '')} style={i < step ? { opacity: 0.55 } : undefined}>{i < step ? '✓' : `${i + 1}.`} {x}</span>)}</div>

      {step === 0 && (
        <Card>
          <p>🧑‍🏫 <b>Thầy:</b> Trước khi học bài mới, mình ôn nhanh 4 câu của buổi trước nhé. Sai cũng không sao, sai là nhớ lâu hơn.</p>
          <QuizRun qs={review} onEnd={(r) => { toast(`Ôn bài cũ: đúng ${r}/${review.length}`); next(1); }} />
        </Card>
      )}

      {step === 1 && t && (
        <Card>
          <p>🧑‍🏫 <b>Thầy:</b> {k === 0 ? <>Hôm nay học xong bạn sẽ: <b>{day.can}</b></> : 'Tiếp nhé.'}</p>
          <h3>{k + 1}/{day.teach.length}. {t.h}</h3>
          <p>{t.vi}</p>
          <div className="zex">{t.ex.map(([en, vi]) => <div key={en} className="row gap"><AudioButton text={en} className="icon" /><AudioButton text={en} slow className="icon" label="🐢" title="Đọc chậm" /><div><b>{en}</b><div className="muted small">{vi}</div></div></div>)}</div>
          <div className="row between"><button className="btn ghost" disabled={!k} onClick={() => setK(k - 1)}>← Trước</button>
            <button className="btn" onClick={() => (k + 1 < day.teach.length ? setK(k + 1) : next(2))}>{k + 1 < day.teach.length ? 'Hiểu rồi →' : 'Sang học từ →'}</button></div>
        </Card>
      )}

      {step === 2 && w && (
        <Card className="center">
          <p className="muted small">🧑‍🏫 Bấm 🔊 nghe 2 lần, đọc to theo, rồi mới bấm tiếp. Từ {k + 1}/{day.words.length}</p>
          <div style={{ fontSize: '3rem' }}>{w[2]}</div>
          <h2 style={{ margin: 0 }}>{w[0]}</h2>
          {wordIpa(w[0]) && <div className="muted">/{wordIpa(w[0])}/</div>}
          <p><b>{w[1]}</b></p>
          <div className="row gap" style={{ justifyContent: 'center' }}><AudioButton text={w[0]} className="btn ghost" label="🔊 Nghe" /><AudioButton text={w[0]} slow className="btn ghost" label="🐢 Chậm" /></div>
          <div className="row between" style={{ marginTop: 12 }}><button className="btn ghost" disabled={!k} onClick={() => setK(k - 1)}>← Trước</button>
            <button className="btn" onClick={() => (k + 1 < day.words.length ? setK(k + 1) : next(3))}>{k + 1 < day.words.length ? 'Từ tiếp →' : 'Sang nói theo →'}</button></div>
        </Card>
      )}

      {step === 3 && s && (
        <Card>
          <p>🧑‍🏫 <b>Thầy:</b> Nghe câu mẫu, sau đó bấm 🎤 và đọc to. Máy sẽ chấm từng chữ. Chưa có micro thì đọc to theo rồi bấm tiếp.</p>
          <p className="muted small">Câu {k + 1}/{day.say.length}</p>
          <h3 className="row gap"><AudioButton text={s[0]} className="icon" /><AudioButton text={s[0]} slow className="icon" label="🐢" title="Đọc chậm" />{s[0]}</h3>
          <p className="muted">{s[1]}</p>
          <SpeakCheck key={s[0]} text={s[0]} />
          <div className="row between" style={{ marginTop: 12 }}><button className="btn ghost" disabled={!k} onClick={() => setK(k - 1)}>← Trước</button>
            <button className="btn" onClick={() => (k + 1 < day.say.length ? setK(k + 1) : next(4))}>{k + 1 < day.say.length ? 'Câu tiếp →' : 'Làm bài kiểm tra →'}</button></div>
        </Card>
      )}

      {step === 4 && (
        <Card>
          {score === null ? (
            <>
              <p>🧑‍🏫 <b>Thầy:</b> Kiểm tra {test.length} câu, cần đúng <b>{ZERO_PASS}%</b> để qua buổi. Không xem lại bài nhé!</p>
              <QuizRun qs={test} onEnd={endTest} />
            </>
          ) : (
            <div className="center">
              <div style={{ fontSize: '3rem' }}>{score >= ZERO_PASS ? '🎉' : '💪'}</div>
              <h2>{score}%</h2>
              {before !== null && <p className="muted">Lần trước tốt nhất: {before}%{score > before ? ` → tăng ${score - before}% 📈` : ''}</p>}
              {score >= ZERO_PASS ? <p>🧑‍🏫 Giỏi lắm! Giờ bạn đã <b>{day.can.replace(/\.$/, '').toLowerCase()}</b>.</p>
                : <p>🧑‍🏫 Chưa đủ {ZERO_PASS}%. Xem lại phần Thầy giảng và Học từ rồi làm lại nhé, lần 2 bao giờ cũng dễ hơn.</p>}
              <Card className="zhome"><b>📌 Bài về nhà (5 phút):</b> {day.home}</Card>
              <div className="row gap" style={{ justifyContent: 'center' }}>
                {score < ZERO_PASS && <button className="btn ghost" onClick={() => { setScore(null); next(1); }}>📖 Học lại</button>}
                {score < ZERO_PASS && <button className="btn" onClick={() => setScore(null)}>🔁 Làm lại bài kiểm tra</button>}
                {score >= ZERO_PASS && <button className="btn" onClick={onExit}>Xong buổi {day.n} →</button>}
              </div>
            </div>
          )}
        </Card>
      )}
    </>
  );
}

/** Bảng tiến bộ: điểm từng buổi (lần đầu → tốt nhất), số từ, số câu đã học */
function ProgressBoard({ P }: { P: Progress }) {
  const done = ZERO.filter((d) => P.zero?.[d.id]);
  if (!done.length) return null;
  const ok = ZERO.filter((d) => (P.zero?.[d.id]?.best || 0) >= ZERO_PASS);
  const words = new Set(ok.flatMap((d) => d.words.map((w) => w[0]))).size, sents = ok.reduce((a, d) => a + d.say.length, 0);
  return (
    <Card>
      <h3>📈 Tiến bộ của bạn</h3>
      <div className="row gap wrap"><span className="chip3">✅ {ok.length}/{ZERO.length} buổi</span><span className="chip3">📗 {words} từ</span><span className="chip3">🗣️ {sents} câu nói được</span></div>
      {done.map((d) => { const z = P.zero![d.id]; return (
        <div key={d.id} className="zrow"><span className="small">B{d.n} {d.title}</span><Bar pct={z.best} color={z.best >= ZERO_PASS ? 'var(--good)' : '#fb923c'} />
          <span className="small muted">{z.first !== z.best ? `${z.first}% → ` : ''}<b>{z.best}%</b></span></div>
      ); })}
    </Card>
  );
}

/** 🎯 Lộ trình 2 giờ/ngày từ ~2.0: giai đoạn, lịch cố định, việc cụ thể từng ngày (tick từng khối) */
function PlanView({ P }: { P: Progress }) {
  const done = P.plan || {}, target = parseFloat(P.settings.target) || 7;
  const cur = MONTH1.find((d) => !planDone(done, d.n)) || null;
  const [sel, setSel] = useRouteNum('ngay', 0);
  const day = MONTH1.find((d) => d.n === sel) || cur || MONTH1[MONTH1.length - 1];
  const T = tasksOf(day), have = done[day.n] || [], nDone = MONTH1.filter((d) => planDone(done, d.n)).length;
  const drillOk = day.gram.every((x) => (P.drill?.[x] || 0) >= 16);
  const toggle = (i: number) => {
    const was = planDone(done, day.n), list = have.includes(i) ? have.filter((x) => x !== i) : [...have, i];
    (P.plan ||= {})[day.n] = list;
    if (!was && planDone(P.plan, day.n)) { addXPTo(P, 40); toast(`🎉 Xong ngày ${day.n}! +40 XP`); }
    save(); emit();
  };
  // khối ngữ pháp tự tick khi mọi bài luyện 20 câu của ngày đều ≥ 16
  useEffect(() => { if (drillOk && !have.includes(1)) toggle(1); }, [drillOk, day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const phases = PHASES.filter((ph) => parseFloat(ph.from) < target);
  return (
    <>
      <h2>🎯 Lộ trình kèm 1-1: 2.0 → IELTS {P.settings.target}</h2>
      <Card>
        <p>🧑‍🏫 <b>Thầy:</b> Bạn đã biết hiện tại đơn, quá khứ đơn, tiếp diễn, nên mình đi tiếp từ đó. Mỗi ngày <b>2 giờ</b>, <b>6 ngày/tuần</b>, nghỉ 1 ngày. Ngày nào cũng đủ 6 khối dưới đây, theo đúng thứ tự.</p>
        <div className="ptime">{BLOCKS.map((b) => <span key={b.k} className="chip3">{b.ic} {b.name} · {b.min}′</span>)}</div>
        <div className="row between small" style={{ marginTop: 8 }}><span>Tháng 1: <b>{nDone}/{MONTH1.length}</b> ngày học</span><span className="muted">🔥 chuỗi {streakNow(P)} ngày</span></div>
        <ProgressBar pct={Math.round((nDone / MONTH1.length) * 100)} />
      </Card>

      <Card className="pday">
        <div className="row between wrap gap"><h3 style={{ margin: 0 }}>📅 Ngày {day.n} · Tuần {day.week}: {day.title}</h3>{day.test && <span className="chip3 now">📝 Ngày kiểm tra</span>}</div>
        {day !== cur && cur && <p className="small muted">Ngày đang học là ngày {cur.n}. <button className="btn ghost sm" onClick={() => setSel(cur.n)}>Về ngày {cur.n}</button></p>}
        {BLOCKS.map((b, i) => { const t = T[b.k], ok = have.includes(i); return (
          <div key={b.k} className={'pblock' + (ok ? ' ok' : '')}>
            <div className="row between gap"><b>{b.ic} {b.name} <span className="muted small">· {b.min} phút</span></b>
              <button className={ok ? 'btn sm' : 'btn ghost sm'} onClick={() => toggle(i)}>{ok ? '✓ Đã xong' : 'Đánh dấu xong'}</button></div>
            <div className="small">{t.task}</div>
            {b.k === 'gram' && <div className="small muted">{day.gram.map((x) => `${x}: ${P.drill?.[x] != null ? P.drill[x] + '/20' : 'chưa làm'}`).join(' · ')}</div>}
            <div className="row gap wrap" style={{ marginTop: 6 }}>{t.links.map(([path, label]) => <button key={path} className="btn ghost sm" onClick={() => openPath(path)}>{label} →</button>)}</div>
          </div>
        ); })}
        {planDone(done, day.n) && day.n < MONTH1.length && <button className="btn" onClick={() => setSel(day.n + 1)}>Sang ngày {day.n + 1} →</button>}
        {planDone(done, day.n) && day.n === MONTH1.length && <p>🎉 Xong tháng 1! Làm 🏁 Thi IELTS (phần Listening + Reading) để xem band, rồi mình xếp tháng 2 theo kết quả.</p>}
      </Card>

      <Card>
        <h3>🗓️ Tháng 1: 24 ngày học</h3>
        {[1, 2, 3, 4].map((w) => (
          <div key={w} className="pweek"><span className="small muted">Tuần {w}</span>
            <div className="pdays">{MONTH1.filter((d) => d.week === w).map((d) => (
              <button key={d.n} className={'pd' + (planDone(done, d.n) ? ' ok' : '') + (d === day ? ' on' : '')} title={d.title} onClick={() => setSel(d.n)}>
                <b>{planDone(done, d.n) ? '✓' : d.test ? '📝' : d.n}</b><small>{d.title}</small></button>
            ))}</div>
          </div>
        ))}
      </Card>

      <Card>
        <h3>🧭 Cả lộ trình</h3>
        {phases.map((ph, i) => (
          <div key={ph.name} className={'pphase' + (i === 0 ? ' now' : '')}>
            <div className="row between wrap"><b>{i + 1}. {ph.name}: {ph.from} → {ph.to}</b><span className="small muted">{ph.months} · {ph.cefr}</span></div>
            <ul className="small">{ph.focus.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        ))}
        <p className="small muted">Nói thật: thời gian là ước tính, khoảng 200 giờ học cho mỗi bậc (A2 → B1 → B2 → C1). Học đều 2 giờ × 6 ngày thì khoảng 9 tháng lên 5.5, 15 tháng lên 6.5, khoảng 2 năm lên 7.5–8.0. Học dồn hay bỏ ngày sẽ lâu hơn. Cuối mỗi tháng có bài kiểm tra để chỉnh lộ trình.</p>
      </Card>
    </>
  );
}

export function Coach() {
  const { P } = useApp();
  const [n, setN] = useRouteNum('buoi', 0);
  const day = ZERO.find((d) => d.n === n), np = passed(P);
  if (day) return <Lesson key={day.id} day={day} P={P} onExit={() => setN(0)} />;
  return (
    <>
      <PlanView P={P} />
      <details className="card">
        <summary><b>🧱 Ôn nền tảng (tuỳ chọn): 10 buổi ngắn</b> <span className="muted small">· đã qua {np}/{ZERO.length} · chào hỏi, to be, a/an, tính từ…</span></summary>
        <p className="small muted">Bạn đã ở mức 2.0 nên không bắt buộc. Thấy chỗ nào hổng (vd a/an, to be) thì vào buổi đó làm bài kiểm tra 8 câu.</p>
        <ProgressBoard P={P} />
        <div className="zlist">
          {ZERO.map((d) => { const z = P.zero?.[d.id], ok = (z?.best || 0) >= ZERO_PASS;
            return (
              <button key={d.id} className={'zday' + (ok ? ' ok' : '')} onClick={() => setN(d.n)}>
                <span className="zem">{ok ? '✅' : d.emoji}</span>
                <span><b>Buổi {d.n}: {d.title}</b><small className="muted">{d.can}</small></span>
                {z && <small className="muted">{z.best}%</small>}
              </button>
            ); })}
        </div>
      </details>
    </>
  );
}
export default Coach;
