// 📝 ĐỀ IELTS: luyện từng PHẦN của đề IELTS Academic đúng format thi thật (AI soạn qua /api/ielts):
// Listening Part 1–4 (câu 1–40, nghe 1 lần như thi thật hoặc chế độ luyện tập), Reading Passage 1–3, Writing Task 1–2 (biểu đồ thật, AI chấm),
// Speaking Part 1–3 (cue card, đồng hồ chuẩn bị/nói, ghi âm). Chấm điểm, quy đổi band, giải thích từng câu kèm căn cứ.
import { useEffect, useMemo, useState } from 'react';
import { CoachReport, Section } from '../components/ui';
import { LoadBar } from '../components/Progress';
import { RecordBack, SpeakCheck } from '../components/MicRecorder';
import { SpeechAnalysis } from '../components/SpeechAnalysis';
import { TapText } from '../components/TapText';
import { celebrate } from '../components/Celebrate';
import { aiFetch } from '../lib/ai';
import { coachWriting, type CoachResult } from '../lib/coach';
import { stopSpeaking } from '../lib/speech';
import { speakScriptAI } from '../lib/voiceAI';
import { addXP, tab, useApp } from '../state/store';

type PartKey = 'L1' | 'L2' | 'L3' | 'L4' | 'R1' | 'R2' | 'R3' | 'W1' | 'W2' | 'S';
interface Q { n: number; type: 'gap' | 'mcq' | 'tfng' | 'ynng' | 'match' | 'heading'; q: string; options?: string[]; answer: string; evidence?: string; why_vi: string }
interface Group { range: string; instructions: string; heading?: string; options?: string[] }
interface Test {
  title: string; context?: string; accent?: string; groups?: Group[]; questions?: Q[];
  script?: { who: string; g: 'f' | 'm'; text: string }[]; passage?: { label: string; text: string }[];
  task?: string; chart?: { kind: 'bar' | 'line'; title: string; unit?: string; labels: string[]; series: { name: string; values: number[] }[] }; model?: string;
  part1?: string[]; cue?: { topic: string; points: string[]; follow?: string }; part3?: string[];
}
const PARTS: { k: PartKey; sk: string; name: string; info: string; min: number }[] = [
  { k: 'L1', sk: '🎧 Listening', name: 'Part 1', info: 'Câu 1–10 · hội thoại đời sống · điền form', min: 10 },
  { k: 'L2', sk: '🎧 Listening', name: 'Part 2', info: 'Câu 11–20 · độc thoại · trắc nghiệm + nối', min: 10 },
  { k: 'L3', sk: '🎧 Listening', name: 'Part 3', info: 'Câu 21–30 · thảo luận học thuật', min: 10 },
  { k: 'L4', sk: '🎧 Listening', name: 'Part 4', info: 'Câu 31–40 · bài giảng · điền ghi chú', min: 10 },
  { k: 'R1', sk: '📖 Reading', name: 'Passage 1', info: 'Câu 1–13 · True/False/Not Given + ghi chú', min: 20 },
  { k: 'R2', sk: '📖 Reading', name: 'Passage 2', info: 'Câu 14–26 · nối tiêu đề + trắc nghiệm + tóm tắt', min: 20 },
  { k: 'R3', sk: '📖 Reading', name: 'Passage 3', info: 'Câu 27–40 · Yes/No/Not Given + nối câu', min: 20 },
  { k: 'W1', sk: '✍️ Writing', name: 'Task 1', info: 'Mô tả biểu đồ · ≥150 từ', min: 20 },
  { k: 'W2', sk: '✍️ Writing', name: 'Task 2', info: 'Bài luận · ≥250 từ', min: 40 },
  { k: 'S', sk: '🗣️ Speaking', name: 'Part 1–3', info: 'Hỏi đáp · cue card · thảo luận', min: 14 },
];
/** Bảng quy đổi điểm thô /40 → band (Listening / Academic Reading, gần đúng theo Cambridge) */
const BAND: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 0]];
const bandOf = (ok: number, n: number) => { const raw = Math.round((ok / Math.max(1, n)) * 40); return BAND.find(([r]) => raw >= r)![1]; };
const letter = (opt: string) => opt.trim().match(/^([A-Za-z]{1,4})[ .)]/)?.[1] || opt.trim();
const nz = (s: string) => s.toLowerCase().replace(/[^a-z0-9£$€% ]+/g, ' ').replace(/\b(a|an|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
const right = (q: Q, v?: string) => {
  if (!v) return false;
  if (q.type === 'gap') return q.answer.split('|').some((a) => nz(a) === nz(v));
  if (q.type === 'tfng' || q.type === 'ynng') return v === q.answer.trim().toLowerCase();
  return v.trim().toLowerCase() === letter(q.answer).toLowerCase();
};
const KEY0 = 'ht.ielts.test.v1';

function Chart({ c }: { c: NonNullable<Test['chart']> }) {
  const W = 340, H = 200, P = 34, max = Math.max(1, ...c.series.flatMap((s) => s.values)) * 1.1, COL = ['#22d3ee', '#a78bfa', '#fbbf24', '#f472b6'];
  const x = (i: number) => P + (i + 0.5) * ((W - P - 8) / c.labels.length), y = (v: number) => H - 22 - (v / max) * (H - 40);
  const bw = (W - P - 8) / c.labels.length / (c.series.length + 1);
  return (
    <figure className="ie-chart">
      <figcaption>{c.title}{c.unit ? ` (${c.unit})` : ''}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={P} x2={W - 8} y1={y(max * f / 1.1)} y2={y(max * f / 1.1)} className="ie-grid" /><text x={P - 4} y={y(max * f / 1.1) + 3} className="ie-ax" textAnchor="end">{Math.round(max * f / 1.1)}</text></g>)}
        {c.labels.map((l, i) => <text key={l} x={x(i)} y={H - 6} className="ie-ax" textAnchor="middle">{l}</text>)}
        {c.series.map((s, si) => c.kind === 'bar'
          ? s.values.map((v, i) => <rect key={si + '-' + i} x={x(i) - (bw * c.series.length) / 2 + si * bw} y={y(v)} width={bw - 2} height={H - 22 - y(v)} rx="2" fill={COL[si % 4]}><title>{`${s.name} · ${c.labels[i]}: ${v}`}</title></rect>)
          : <polyline key={si} fill="none" stroke={COL[si % 4]} strokeWidth="2" points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />)}
      </svg>
      <div className="ie-legend">{c.series.map((s, i) => <span key={s.name}><i style={{ background: COL[i % 4] }} />{s.name}</span>)}</div>
    </figure>
  );
}

function Answer({ q, g, v, set, done }: { q: Q; g?: Group; v?: string; set: (x: string) => void; done: boolean }) {
  const tf = q.type === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : q.type === 'ynng' ? ['YES', 'NO', 'NOT GIVEN'] : null;
  const opts = q.type === 'mcq' ? q.options || [] : q.type === 'match' || q.type === 'heading' ? g?.options || q.options || [] : [];
  if (q.type === 'gap') return <input className="ans ie-gap" value={v || ''} disabled={done} onChange={(e) => set(e.target.value)} placeholder={`${q.n}`} spellCheck={false} autoCapitalize="off" />;
  if (tf) return <span className="ie-tf">{tf.map((o) => <button key={o} disabled={done} className={'chip2 ' + (v === o.toLowerCase() ? 'on' : '')} onClick={() => set(o.toLowerCase())}>{o}</button>)}</span>;
  if (q.type === 'mcq') return <div className="ie-mcq">{opts.map((o) => <label key={o}><input type="radio" disabled={done} checked={v === letter(o).toLowerCase()} onChange={() => set(letter(o).toLowerCase())} /> {o}</label>)}</div>;
  return <select className="ans ie-sel" disabled={done} value={v || ''} onChange={(e) => set(e.target.value)}><option value="">— chọn —</option>{opts.map((o) => <option key={o} value={letter(o).toLowerCase()}>{letter(o)}</option>)}</select>;
}

/** only = chỉ hiện các phần của 1 kỹ năng (dùng trong Luyện tập → Đọc / Nghe / Viết / Nói) */
export default function IeltsTest({ only }: { only?: 'L' | 'R' | 'W' | 'S' } = {}) {
  const KEY = KEY0 + (only || '');
  const { P } = useApp();
  const saved = useMemo(() => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'), c = v?.part?.[0];
      // bỏ đề lưu cũ bị rỗng (AI trả thiếu lời thoại/câu hỏi) để không kẹt ở màn trắng
      if (v?.T && (c === 'L' || c === 'R') && !(v.T.questions?.length && (v.T.script?.length || v.T.passage?.length))) return { part: v.part };
      return v; } catch { return null; } }, []);
  const [part, setPart] = useState<PartKey | null>(saved?.part || null), [T, setT] = useState<Test | null>(saved?.T || null), [ans, setAns] = useState<Record<number, string>>(saved?.ans || {});
  const [done, setDone] = useState(!!saved?.done), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [practice, setPractice] = useState(false), [played, setPlayed] = useState(!!saved?.played);
  const [start, setStart] = useState<number>(saved?.start || 0), [now, setNow] = useState(Date.now()), [essay, setEssay] = useState(saved?.essay || ''), [rep, setRep] = useState<CoachResult | null>(null), [grading, setGrading] = useState(false), [showModel, setShowModel] = useState(false);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ part, T, ans, done, start, essay, played })); } catch { /* bỏ qua */ } }, [part, T, ans, done, start, essay, played]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => { clearInterval(t); stopSpeaking(); }; }, []);
  const meta = PARTS.find((p) => p.k === part);
  const gen = async (k: PartKey) => {
    setPart(k); setT(null); setAns({}); setDone(false); setErr(''); setBusy(true); setRep(null); setEssay(''); setPlayed(false); setShowModel(false);
    try {
      const r = await aiFetch('/api/ielts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: k, band: P.settings.target }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.title) throw new Error(d.msg || 'AI đang bận, thử lại sau ít phút');
      const c = k[0], empty = (x?: unknown[]) => !x || !x.length;
      if ((c === 'L' && (empty(d.script) || empty(d.questions))) || (c === 'R' && (empty(d.passage) || empty(d.questions))) || (c === 'W' && !d.task) || (c === 'S' && empty(d.part1)))
        throw new Error('AI trả đề thiếu phần (không có lời thoại/câu hỏi) — bấm tạo lại nhé');
      setT(d); setStart(Date.now());
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const left = meta && start ? Math.max(0, meta.min * 60 - Math.floor((now - start) / 1000)) : 0;
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const qs = T?.questions || [];
  const ok = qs.filter((q) => right(q, ans[q.n])).length;
  const submit = () => { setDone(true); stopSpeaking(); addXP(ok * 2); if (qs.length && ok / qs.length >= 0.7) celebrate(`🏆 Band ~${bandOf(ok, qs.length)}`, { big: true }); };
  const groupOf = (n: number) => T?.groups?.find((g) => { const [a, b] = g.range.split(/[–-]/).map((x) => +x.trim()); return n >= a && n <= (b || a); });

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
  if (busy) return <Section><h3 className="m-0">📝 {meta?.sk} {meta?.name}</h3><LoadBar label="🤖 AI đang soạn đề đúng format IELTS" est={part.startsWith('R') ? 45 : 30} /></Section>;
  if (!T) return <Section><p className="note">⚠️ {err}</p><div className="row gap"><button className="btn" onClick={() => gen(part)}>🔁 Thử lại</button><button className="btn ghost" onClick={() => setPart(null)}>← Chọn phần khác</button></div></Section>;

  const header = (
    <section className="card ie-head">
      <div className="row between wrap"><b>{meta?.sk} · {meta?.name}</b><span className={'ie-clock' + (left < 60 && !done ? ' warn' : '')}>⏱ {done ? 'Đã nộp' : clock}</span></div>
      <h2 className="m-0">{T.title}</h2>{T.context && <p className="muted small m-0">{T.context}</p>}
      <div className="row gap wrap"><button className="btn ghost sm" onClick={() => setPart(null)}>← Chọn phần khác</button><button className="btn ghost sm" onClick={() => gen(part)}>🔁 Đề mới</button></div>
    </section>
  );
  const questions = (
    <div className="ie-qs">
      {(T.groups || [{ range: '', instructions: '' }]).map((g, gi) => {
        const [a, b] = g.range.split(/[–-]/).map((x) => +x.trim());
        const inG = g.range ? qs.filter((q) => q.n >= a && q.n <= (b || a)) : qs;
        return (
          <section key={gi} className="card ie-group">
            {g.range && <b className="ie-range">Questions {g.range}</b>}
            <p className="ie-instr">{g.instructions}</p>
            {g.heading && <h4 className="ie-h">{g.heading}</h4>}
            {g.options && g.options.length > 0 && <div className="ie-box">{g.options.map((o) => <div key={o}>{o}</div>)}</div>}
            {inG.map((q) => {
              const v = ans[q.n], ok1 = right(q, v);
              return (
                <div key={q.n} className={'ie-q' + (done ? (ok1 ? ' ok' : ' bad') : '')}>
                  <div className="ie-qt"><span className="ie-n">{q.n}</span><span>{q.q}</span></div>
                  <Answer q={q} g={groupOf(q.n)} v={v} set={(x) => setAns({ ...ans, [q.n]: x })} done={done} />
                  {done && <div className={'qa-exp ' + (ok1 ? 'ok' : 'bad')}><b>{ok1 ? '✅ Đúng' : <>❌ Đáp án: <u>{q.answer.split('|')[0]}</u></>}</b><div>💡 {q.why_vi}</div>{q.evidence && <div className="small">📍 <i>“{q.evidence}”</i></div>}</div>}
                </div>
              );
            })}
          </section>
        );
      })}
      {!done ? <button className="btn big glow" onClick={submit}>📤 Nộp bài ({Object.keys(ans).length}/{qs.length})</button>
        : <div className={'qa-result ' + (ok / Math.max(1, qs.length) >= 0.7 ? 'ok' : 'bad')}><div className="qa-score">{ok}/{qs.length}</div><div><b>Band ước tính ~{bandOf(ok, qs.length)}</b><div className="small">Quy đổi theo thang điểm 40 câu của IELTS. +{ok * 2} ⭐</div></div><button className="btn sm" onClick={() => gen(part)}>🔁 Đề mới</button></div>}
    </div>
  );

  // 🎧 Listening
  if (part.startsWith('L')) {
    const lines = (T.script || []).map((l) => ({ text: l.text, g: l.g }));
    const play = async () => { setPlayed(true); const ok2 = await speakScriptAI(lines, T.accent || 'British'); if (!ok2) for (const l of T.script || []) { const { speak } = await import('../lib/speech'); await speak(l.text, false, { g: l.g, lang: 'en-GB' }); } };
    return (
      <>
        {header}
        <section className="card">
          <p className="ie-instr">You will hear the recording ONCE only. First, you have some time to look at the questions.</p>
          <div className="row gap wrap">
            <button className="btn glow" disabled={played && !practice && !done} onClick={play}>{played && !practice && !done ? '🔒 Đã nghe (thi thật chỉ 1 lần)' : '▶ Nghe băng'}</button>
            <button className="btn ghost sm" onClick={() => stopSpeaking()}>⏹ Dừng</button>
            <label className="small row gap"><input type="checkbox" checked={practice} onChange={(e) => setPractice(e.target.checked)} /> Chế độ luyện tập (cho nghe lại)</label>
          </div>
        </section>
        {questions}
        {done && T.script && <section className="card"><h3 className="m-0">📜 Transcript · chạm 🔍 để phân tích câu nói</h3>{T.script.map((l, i) => <details key={i} className="ie-line"><summary><b>{l.who}:</b> {l.text}</summary><SpeechAnalysis text={l.text} role={{ g: l.g, lang: 'en-GB' }} compact /></details>)}</section>}
      </>
    );
  }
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
            <button className="btn glow" disabled={grading || wc < 30} onClick={async () => { setGrading(true); const r = await coachWriting(essay, min); setRep(r); addXP(5); setGrading(false); }}>{grading ? '⏳ Đang chấm…' : '🧑‍🏫 AI chấm theo 4 tiêu chí'}</button></div>
          {grading && <LoadBar label="AI đang chấm Task Achievement, Coherence, Lexical, Grammar" est={30} />}
        </section>
        {rep && <CoachReport r={rep} title={`Band ước tính: ${rep.band.toFixed(1)}`} />}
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
        <RecordBack label="⏺ Ghi âm bài nói Part 2" maxMs={130000} />
        {T.cue.follow && <p className="small"><b>Follow-up:</b> {T.cue.follow}</p>}
      </section>}
      <section className="card ie-group"><b className="ie-range">PART 3 · Discussion (4–5 phút)</b>
        {(T.part3 || []).map((q, i) => <div key={i} className="ie-q"><div className="ie-qt"><span className="ie-n">{i + 1}</span><span>{q}</span></div><RecordBack label="⏺ Ghi âm câu trả lời" maxMs={90000} /></div>)}
        <p className="muted small m-0">Muốn AI chấm band Speaking chi tiết: vào <button className="btn ghost sm" onClick={() => tab('speak')}>🧑‍🏫 Hỏi đáp với giám khảo</button></p>
      </section>
    </>
  );
}
