// 📝 ĐỀ IELTS: luyện từng PHẦN của đề IELTS Academic đúng format thi thật (AI soạn qua /api/ielts):
// Listening Part 1–4 (luyện tập: nghe lại không giới hạn; thi như thật ở tab 🏁 Thi IELTS), Reading Passage 1–3, Writing Task 1–2 (biểu đồ thật, AI chấm),
// Speaking Part 1–3 (cue card, đồng hồ chuẩn bị/nói, ghi âm). Chấm điểm, quy đổi band, giải thích từng câu kèm căn cứ.
import { PrepTimer } from '../components/PrepTimer';
import { useEffect, useMemo, useState } from 'react';
import { CoachReport, Section } from '../components/ui';
import { LoadBar } from '../components/Progress';
import { RecordBack, SpeakCheck } from '../components/MicRecorder';
import { TapText } from '../components/TapText';
import { celebrate } from '../components/Celebrate';
import { type CoachResult } from '../lib/coach';
import { gradeWriting } from '../lib/writeGrade';
import { AssessView, type Assess } from '../components/TopicTalk';
import { stopSpeaking } from '../lib/speech';
import { jobError, jobRunning, runJob, seenKey, useJobs } from '../lib/jobs';
import { addXP, tab, useApp } from '../state/store';

import { AudioLoading, useAudioReady, bandOf, Chart, fetchPart, instrOf, KEY0, PARTS, playPart, QGroups, right, Transcript, type PartKey, type Test } from '../components/IeltsParts';

/** only = chỉ hiện các phần của 1 kỹ năng (dùng trong Luyện tập → Đọc / Nghe / Viết / Nói) */
export default function IeltsTest({ only }: { only?: 'L' | 'R' | 'W' | 'S' } = {}) {
  const KEY = KEY0 + (only || '');
  const { P } = useApp();
  const load = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'), c = v?.part?.[0];
      // bỏ đề lưu cũ bị rỗng (AI trả thiếu lời thoại/câu hỏi) để không kẹt ở màn trắng
      if (v?.T && (c === 'L' || c === 'R') && !(v.T.questions?.length && (v.T.script?.length || v.T.passage?.length))) return { part: v.part };
      return v; } catch { return null; } };
  const saved = useMemo(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  useJobs(); const busy = jobRunning(KEY);
  const [part, setPart] = useState<PartKey | null>(saved?.part || null), [T, setT] = useState<Test | null>(saved?.T || null), [ans, setAns] = useState<Record<number, string>>(saved?.ans || {});
  const [done, setDone] = useState(!!saved?.done), [err, setErr] = useState(saved?.T ? '' : jobError(KEY)), [played, setPlayed] = useState(!!saved?.played);
  const [start, setStart] = useState<number>(saved?.start || 0), [now, setNow] = useState(Date.now()), [essay, setEssay] = useState(saved?.essay || ''), [rep, setRep] = useState<CoachResult | null>(null), [ai, setAi] = useState<Assess | null>(null), [grading, setGrading] = useState(false), [showModel, setShowModel] = useState(false);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ part, T, ans, done, start, essay, played })); } catch { /* bỏ qua */ } }, [part, T, ans, done, start, essay, played]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => { clearInterval(t); stopSpeaking(); }; }, []);
  const meta = PARTS.find((p) => p.k === part);
  const au = useAudioReady(part?.startsWith('L') && T ? [T] : []);
  // Soạn đề chạy NỀN: rời trang vẫn chạy tiếp, xong có thông báo 🔔 (lib/jobs). Kết quả ghi thẳng vào localStorage.
  const gen = (k: PartKey) => {
    setPart(k); setT(null); setAns({}); setDone(false); setErr(''); setRep(null); setAi(null); setEssay(''); setPlayed(false); setShowModel(false); stopSpeaking();
    const m = PARTS.find((p) => p.k === k)!;
    runJob({ label: `Đề ${m.sk.replace(/^\S+\s/, '')} ${m.name}`, key: KEY }, async () => {
      const d = await fetchPart(k, P.settings.target);
      // Bài nghe: tải luôn âm thanh ở nền → thông báo "xong" là nghe được ngay
      if (d.script?.length) await (await import('../lib/voiceAI')).preloadVoice(d.script.map((l) => ({ text: l.text, g: l.g })), d.accent || 'British').catch(() => false);
      localStorage.setItem(KEY, JSON.stringify({ part: k, T: d, ans: {}, done: false, start: 0, essay: '', played: false }));
      return d.title;
    });
  };
  // Đề nền xong (hoặc lỗi) trong lúc đang mở trang này → hiện luôn, ẩn thông báo
  useEffect(() => {
    const f = (e: Event) => {
      if ((e as CustomEvent).detail !== KEY) return;
      const v = load(); setErr(jobError(KEY)); seenKey(KEY);
      if (v?.T) { setPart(v.part); setT(v.T); setAns(v.ans || {}); setDone(!!v.done); setStart(0); setEssay(v.essay || ''); setPlayed(false); }
    };
    addEventListener('job-update', f); return () => removeEventListener('job-update', f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { seenKey(KEY); }, [T]); // eslint-disable-line react-hooks/exhaustive-deps
  // Đồng hồ CHỈ chạy khi người học bấm: Nghe → bấm ▶ Nghe băng; Đọc/Viết/Nói → bấm ▶ Bắt đầu làm bài
  const left = !meta ? 0 : !start ? meta.min * 60 : Math.max(0, meta.min * 60 - Math.floor((now - start) / 1000));
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const qs = T?.questions || [];
  const ok = qs.filter((q) => right(q, ans[q.n], instrOf(T || undefined, q.n), T || undefined, ans)).length;
  const submit = () => { setDone(true); stopSpeaking(); addXP(ok * 2); if (qs.length && ok / qs.length >= 0.7) celebrate(`🏆 Band ~${bandOf(ok, qs.length, part || 'L')}`, { big: true }); };

  if (!part || (!T && !busy && !err)) return (
    <>
      <Section>
        <h2 className="m-0">📝 {only ? 'Luyện theo format đề IELTS thật' : 'Đề IELTS · luyện từng phần đúng format thi thật'}</h2>
        <p className="muted small m-0">Chọn 1 phần để làm. AI soạn đề mới theo đúng cấu trúc, cách đánh số câu và lời hướng dẫn của đề IELTS Academic (mỗi đề 1 lượt AI). Có đồng hồ, chấm điểm, quy đổi band, giải thích từng câu.</p>
      </Section>
      {['🎧 Listening', '📖 Reading', '✍️ Writing', '🗣️ Speaking'].filter((sk) => !only || PARTS.some((p) => p.sk === sk && p.k[0] === only)).map((sk) => (
        <section key={sk} className="card"><h3 className="m-0 mb-2">{sk}</h3>
          <div className="ie-parts">{PARTS.filter((p) => p.sk === sk).map((p) => <button key={p.k} className="ie-part" onClick={() => gen(p.k)}><b>{p.name}</b><small>{p.info}</small><small className="muted">⏱ {p.min} phút</small></button>)}</div>
        </section>
      ))}
    </>
  );
  if (busy) return <Section><h3 className="m-0">📝 {meta?.sk} {meta?.name}</h3><LoadBar label={part.startsWith('L') ? '🤖 AI đang soạn đề + tải âm thanh bài nghe' : '🤖 AI đang soạn đề đúng format IELTS'} est={part.startsWith('R') ? 70 : 60} />
    <p className="muted small m-0">⏳ Soạn đề mất khoảng 1 phút — đợi ở đây, đề sẽ tự hiện.</p></Section>;
  if (!T) return <Section><p className="note">⚠️ {err}</p><div className="row gap"><button className="btn" onClick={() => gen(part)}>🔁 Thử lại</button><button className="btn ghost" onClick={() => setPart(null)}>← Chọn phần khác</button></div></Section>;

  const header = (
    <section className="card ie-head">
      <div className="row between wrap"><b>{meta?.sk} · {meta?.name}</b><span className={'ie-clock' + (start && left < 60 && !done ? ' warn' : '')}>⏱ {done ? 'Đã nộp' : start ? clock : `${meta?.min} phút · chưa bắt đầu`}</span></div>
      <h2 className="m-0">{T.title}</h2>{T.context && <p className="muted small m-0">{T.context}</p>}
      <div className="row gap wrap"><button className="btn ghost sm" onClick={() => setPart(null)}>← Chọn phần khác</button><button className="btn ghost sm" onClick={() => gen(part)}>🔁 Đề mới</button></div>
    </section>
  );
  const questions = (
    <div className="ie-qs">
      <QGroups T={T} ans={ans} setAns={setAns} done={done} />
      {!done ? <button className="btn big glow" onClick={submit}>📤 Nộp bài ({Object.keys(ans).length}/{qs.length})</button>
        : <div className={'qa-result ' + (ok / Math.max(1, qs.length) >= 0.7 ? 'ok' : 'bad')}><div className="qa-score">{ok}/{qs.length}</div><div><b>Band ước tính ~{bandOf(ok, qs.length, part || 'L')}</b><div className="small">Quy đổi theo thang điểm 40 câu của IELTS. +{ok * 2} ⭐</div></div><button className="btn sm" onClick={() => gen(part)}>🔁 Đề mới</button></div>}
    </div>
  );

  // 🎧 Listening
  if (part.startsWith('L')) {
    return (
      <>
        {header}
        {!au.ready ? <AudioLoading s={au} /> : <section className="card">
          <p className="ie-instr">Practice mode: you can play the recording as many times as you like.</p>
          <p className="muted small m-0">🔁 Luyện tập: nghe lại không giới hạn. Muốn thi như thật (mỗi phần chỉ nghe 1 lần, tính band) → tab <b>🏁 Thi IELTS</b>.</p>
          <div className="row gap wrap">
            <button className="btn glow" onClick={() => { setPlayed(true); if (!start) setStart(Date.now()); playPart(T); }}>{played ? '🔁 Nghe lại' : '▶ Nghe băng'}</button>
            <button className="btn ghost sm" onClick={stopSpeaking}>⏹ Dừng</button>
          </div>
          
        </section>}
        <fieldset className="ie-lock" disabled={!au.ready && !done}>
        {questions}</fieldset>
        {done && <Transcript T={T} />}
      </>
    );
  }
  // Đọc / Viết / Nói: chưa bấm Bắt đầu thì chưa hiện đề, chưa tính giờ (như phòng thi)
  if (!start && !done) return (
    <>
      {header}
      <Section>
        <h3 className="m-0">⏱ Sẵn sàng làm {meta?.sk} {meta?.name}?</h3>
        <p className="muted small m-0">Thời gian làm bài: <b>{meta?.min} phút</b>. Đồng hồ chỉ bắt đầu chạy khi bạn bấm.</p>
        <button className="btn big glow" onClick={() => setStart(Date.now())}>▶ Bắt đầu làm bài</button>
      </Section>
    </>
  );
  // 📖 Reading
  if (part.startsWith('R')) return (
    <>
      {header}
      <div className="ie-read">
        <section className="card ie-passage"><h3 className="m-0">{T.title}</h3>{(T.passage || []).map((p) => <p key={p.label}><b className="ie-lab">{p.label}</b> <TapText text={p.text} /></p>)}</section>
        {questions}
      </div>
    </>
  );
  // ✍️ Writing
  if (part.startsWith('W')) {
    const min = part === 'W1' ? 150 : 250, wc = (essay.match(/\S+/g) || []).length;
    const gradeW = async () => {
      setGrading(true); setAi(null); setRep(null);
      const g = await gradeWriting(T.task || '', essay, min, T.chart);
      setAi(g.ai); setRep(g.rule); addXP(5 + (g.ai ? Math.min(10, Math.floor(wc / 30)) : 0));
      setGrading(false);
    };
    return (
      <>
        {header}
        <section className="card ie-group">
          <b className="ie-range">WRITING TASK {part === 'W1' ? 1 : 2}</b>
          <p className="ie-instr">You should spend about {meta?.min} minutes on this task.</p>
          <div className="ie-box">{T.task}</div>
          {T.chart && <Chart c={T.chart} />}
          <textarea className="ans" rows={14} value={essay} onChange={(e) => setEssay(e.target.value)} placeholder="Write your answer here…" spellCheck={false} />
          <div className="row between wrap"><span className={wc >= min ? 'okc' : 'muted'}>{wc} / {min} từ</span>
            <button className="btn glow" disabled={grading || wc < 30} onClick={gradeW}>{grading ? '⏳ Đang chấm…' : ai || rep ? '🔁 Chấm lại' : '🧑‍🏫 AI chấm theo 4 tiêu chí'}</button></div>
          {grading && <LoadBar label={`Đang chấm theo 4 tiêu chí IELTS (${min === 150 ? "Task Achievement" : "Task Response"}, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy)`} est={30} />}
        </section>
        {ai && <AssessView r={ai} writing />}
        {!ai && rep && <><p className="note">AI đang bận nên chấm tạm bằng máy chấm cơ bản. Bấm “Chấm lại” sau ít phút để có nhận xét chi tiết.</p><CoachReport r={rep} title={`Band ước tính: ${rep.band.toFixed(1)}`} /></>}
        {T.model && <section className="card"><button className="btn ghost sm" onClick={() => setShowModel(!showModel)}>📘 {showModel ? 'Ẩn' : 'Xem'} bài mẫu band 7</button>{showModel && <div className="ie-model"><TapText text={T.model} /></div>}</section>}
      </>
    );
  }
  // 🗣️ Speaking
  return (
    <>
      {header}
      <section className="card ie-group"><b className="ie-range">PART 1 · Introduction and interview (4–5 phút)</b>
        {(T.part1 || []).map((q, i) => <div key={i} className="ie-q"><div className="ie-qt"><span className="ie-n">{i + 1}</span><span>{q}</span></div><SpeakCheck text={q} label="🎤 Trả lời (máy nghe)" silenceMs={2500} maxMs={45000} /></div>)}
      </section>
      {T.cue && <section className="card ie-group"><b className="ie-range">PART 2 · Long turn (1 phút chuẩn bị + 1–2 phút nói)</b>
        <div className="ie-box ie-cue"><b>{T.cue.topic}</b><div>You should say:</div><ul>{T.cue.points.map((p) => <li key={p}>{p}</li>)}</ul></div>
        <p className="ie-instr">You will have to talk about the topic for one to two minutes. You have one minute to think about what you are going to say. You can make some notes to help you if you wish.</p>
        <PrepTimer />
        <RecordBack label="⏺ Ghi âm bài nói Part 2 (tối đa 2 phút)" maxMs={120000} />
        {T.cue.follow && <p className="small"><b>Follow-up:</b> {T.cue.follow}</p>}
      </section>}
      <section className="card ie-group"><b className="ie-range">PART 3 · Discussion (4–5 phút)</b>
        {(T.part3 || []).map((q, i) => <div key={i} className="ie-q"><div className="ie-qt"><span className="ie-n">{i + 1}</span><span>{q}</span></div><RecordBack label="⏺ Ghi âm câu trả lời" maxMs={90000} /></div>)}
        <p className="muted small m-0">Muốn AI chấm band Speaking chi tiết: vào <button className="btn ghost sm" onClick={() => tab('speak')}>🧑‍🏫 Hỏi đáp với giám khảo</button></p>
      </section>
    </>
  );
}
