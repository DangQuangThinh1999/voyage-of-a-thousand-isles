// 🎯 Một ngày học của Lộ trình, LIỀN MẠCH trên 1 màn hình (không nhảy trang), như có thầy kèm:
// ① Từ vựng 10 từ (thẻ → kiểm tra) ② Ngữ pháp (bài giảng + luyện 20 câu) ③ Nghe chép chính tả 5 câu
// ④ Nói: đọc theo + trả lời câu hỏi Part 1 ⑤ Viết (máy chấm lỗi) ⑥ Kiểm tra cuối buổi (có từ các ngày trước = ôn ngắt quãng)
// → Báo cáo hôm nay so với hôm qua. Kết quả lưu P.planR[ngày]; dừng giữa chừng thì lần sau học tiếp đúng bước.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { MONTH1, type PlanDay } from '../data/plan2';
import { TEACHER_TOPICS } from '../data/teacherSpeaking';
import { firstSense, nextBankWords, type BankWord } from '../data/bank';
import { LESSONS } from '../lib/grammarLessons';
import { LINK_REAL } from '../data/listenDaily';
import { SpeechAnalysis } from './SpeechAnalysis';
import { checkGrammar, type GrammarIssue } from '../lib/sentence';
import { norm } from '../lib/text';
import { addXPTo, bankLearned, today, type DayRes, type ListenItem, type PlanWord, type Progress } from '../lib/progress';
import { addDays, dayKey, sample, shuffle } from '../lib/util';
import { markKnown, seenWord } from '../lib/srs';
import { emit, save, toast, useApp } from '../state/store';
import { AudioButton } from './AudioButton';
import { LessonBody } from './GrammarNotes';
import { SpeakCheck } from './MicRecorder';
import { QuizRun, type Q } from './QuizRun';
import { Card } from './Card';
import { ClozeQuiz } from './ClozeQuiz';
import { AnswerCoach } from './AnswerCoach';
import { AssessView } from './TopicTalk';
import { gradeWriting, type WriteGrade } from '../lib/writeGrade';
import { aiFetch } from '../lib/ai';
import { Ipa } from './Ipa';
import { Bar, CoachReport } from './ui';
import { LoadBar } from './Progress';

export const STEPS = [
  { ic: '📗', name: 'Từ vựng', min: 20 }, { ic: '📐', name: 'Ngữ pháp', min: 25 }, { ic: '🎧', name: 'Nghe', min: 20 },
  { ic: '🗣️', name: 'Nói', min: 20 }, { ic: '✍️', name: 'Viết', min: 20 }, { ic: '✅', name: 'Kiểm tra', min: 10 },
] as const;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Kết quả của ngày n (tạo mới nếu chưa có) */
export const resOf = (P: Progress, n: number): DayRes => ((P.planR ||= {})[n] ||= { step: 0 });

/** Nút tiếp tục to, đặt cuối mỗi bước */
function Next({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <div className="dl-next"><button className="btn big" disabled={disabled} onClick={onClick}>{children}</button></div>;
}
function Teacher({ children }: { children: ReactNode }) { return <p className="dl-teacher">🧑‍🏫 {children}</p>; }

// ① TỪ VỰNG ─────────────────────────────────────────────────────────────
/** Người học ~2.0 đã biết 300 từ thông dụng nhất (the, he, and, of…) → lộ trình bắt đầu sau đó; từ nào biết rồi thì bấm "Đã biết" */
const BASIC = 300;
const toPW = (b: BankWord): PlanWord => ({ w: b.w, vi: firstSense(b.vi), ipa: b.ipa, ex: b.ex, exvi: b.exvi, f: b.f, pos: b.pos });
function VocabStep({ R, P, grammar, onDone }: { R: DayRes; P: Progress; grammar: string; onDone: (v: number) => void }) {
  const [words, setWords] = useState<PlanWord[] | null>(R.words || null), [i, setI] = useState(0), [quiz, setQuiz] = useState(false);
  useEffect(() => {
    if (words) return;
    nextBankWords((w, e) => seenWord(P, w) || e.r <= BASIC, 10).then((g) => { const ws = g.map(toPW); R.words = ws; save(); setWords(ws); }).catch(() => setWords([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!words) return <LoadBar label="Đang chọn 10 từ mới cho bạn" est={2} />;
  if (!words.length) return <><Teacher>Bạn đã học hết kho từ hiện có. Sang bước tiếp nhé.</Teacher><Next onClick={() => onDone(100)}>Tiếp →</Next></>;
  const finish = (right: number) => { // right = % đúng ngay lần đầu
    const due = addDays(dayKey(), 1);
    words.forEach((w) => { if (!P.srs[w.w]) P.srs[w.w] = { b: 0, due, f: w.f }; });
    const d = today(P); d.nw = (d.nw || 0) + words.length;
    onDone(right);
  };
  if (quiz) return <ClozeQuiz words={words} grammar={grammar} cache={R.cloze} onCache={(c) => { R.cloze = c; save(); }} onEnd={finish} onRelearn={() => { R.cloze = undefined; save(); setQuiz(false); setI(0); }} />;
  const w = words[i];
  /** "Đã biết": lưu là đã thuộc (không lặp lại ở Từ mới / Ôn từ / Lộ trình), thay bằng 1 từ mới chưa học để hôm nay vẫn đủ 10 từ thật sự mới */
  const known = async () => {
    markKnown(P, w.w, w.f); toast(`Đã lưu “${w.w}” là từ bạn biết: sẽ không hỏi lại`);
    const [nw] = await nextBankWords((x, e) => seenWord(P, x) || e.r <= BASIC || words.some((y) => y.w === x), 1).catch(() => []);
    const ws = nw ? words.map((x) => (x === w ? toPW(nw) : x)) : words.filter((x) => x !== w);
    R.words = ws; save(); setWords(ws); if (!nw && i >= ws.length) setI(Math.max(0, ws.length - 1));
  };
  return (
    <>
      <Teacher>Mỗi từ: bấm 🔊 nghe 2 lần, đọc to theo, đọc câu ví dụ. Từ {i + 1}/{words.length}.</Teacher>
      <div className="dl-word">
        <div className="dl-w">{w.w} <AudioButton text={w.w} className="icon" /><AudioButton text={w.w} slow className="icon" label="🐢" title="Đọc chậm" /></div>
        <div className="muted">/{w.ipa.replace(/^\/+|\/+$/g, '')}/ · {w.pos}</div>
        <div className="dl-vi">{w.vi}</div>
        {w.ex && <div className="dl-ex"><AudioButton text={w.ex} className="icon xs" /> <b>{w.ex}</b><Ipa text={w.ex} className="ipa small" /><div className="muted small">{w.exvi}</div></div>}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}><button className="btn ghost sm" onClick={known}>✓ Từ này mình biết rồi, đổi từ khác</button></div>
      <div className="dots">{words.map((x, k) => <span key={x.w} className={k === i ? 'on' : k < i ? 'ok' : ''} />)}</div>
      <div className="row between"><button className="btn ghost" disabled={!i} onClick={() => setI(i - 1)}>← Trước</button>
        {i + 1 < words.length ? <button className="btn" onClick={() => setI(i + 1)}>Từ tiếp →</button> : <button className="btn" onClick={() => setQuiz(true)}>Điền từ vào câu →</button>}</div>
    </>
  );
}

// ② NGỮ PHÁP ────────────────────────────────────────────────────────────
function GrammarStep({ day, P, onDone }: { day: PlanDay; P: Progress; onDone: (g: number) => void }) {
  const [k, setK] = useState(0), [got, setGot] = useState<Record<string, number>>({});
  const name = day.gram[k], sure = (x: string) => (P.drill?.[x] || 0) >= 18;
  const ready = day.gram.every((x) => got[x] !== undefined || sure(x));
  const avg = () => Math.round(day.gram.reduce((a, x) => a + (got[x] ?? pct(P.drill?.[x] || 0, 20)), 0) / day.gram.length);
  return (
    <>
      <Teacher>{day.n === 1 ? 'Hôm nay kiểm tra lại 3 thì bạn đã biết. ' : ''}Đọc công thức và câu đúng/sai, rồi bấm <b>🏋️ Luyện 20 câu</b>. Cần đúng 16/20 trở lên.</Teacher>
      {day.gram.length > 1 && <div className="row gap wrap">{day.gram.map((x, j) => <button key={x} className={'chip3' + (j === k ? ' now' : '')} onClick={() => setK(j)}>{got[x] !== undefined || sure(x) ? '✓ ' : ''}{x}</button>)}</div>}
      <h3>📐 {name}</h3>
      <LessonBody key={name} name={name} onDrill={(s, t) => { setGot({ ...got, [name]: pct(s, t) }); if (k + 1 < day.gram.length) setTimeout(() => setK(k + 1), 1500); }} />
      {sure(name) && got[name] === undefined && <p className="small muted">Bạn đã từng đạt {P.drill![name]}/20 bài này, có thể bỏ qua phần luyện.</p>}
      <Next disabled={!ready} onClick={() => onDone(avg())}>{ready ? 'Sang Nghe →' : `Làm xong phần luyện ${day.gram.length > 1 ? 'của các bài' : ''} để đi tiếp`}</Next>
    </>
  );
}

// ③ NGHE CHÉP CHÍNH TẢ ──────────────────────────────────────────────────
/** Thầy AI soạn 5 đoạn nghe kiểu IELTS (3 câu, giấu câu đầu/cuối); thiếu / AI bận → câu lẻ như cũ */
async function composeListen(day: PlanDay, R: DayRes): Promise<ListenItem[]> {
  let got: ListenItem[] = [];
  try {
    const r = await aiFetch('/api/chunk', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ part: 'listen', n: 5, grammar: day.gram.join(', '), words: (R.words || []).map((w) => w.w) }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && Array.isArray(d.items)) got = d.items;
  } catch { /* AI bận → câu lẻ */ }
  const good = got.filter((it) => Array.isArray(it.lines) && it.lines.length === 3 && it.lines.every((l) => typeof l === 'string' && /[.!?]["']?$/.test(l.trim()))
    && (it.gap === 0 || it.gap === 2) && !/\d/.test(it.lines[it.gap]) && ((n) => n >= 5 && n <= 16)(it.lines[it.gap].trim().split(/\s+/).length))
    .map((it) => ({ ctx: String(it.ctx || '').slice(0, 60), lines: it.lines.map((l) => l.trim()), gap: it.gap, vi: String(it.vi || ''), ai: true }));
  const g = day.gram.flatMap((x) => LESSONS[x]?.ok || []), ex = (R.words || []).map((w) => w.ex).filter((x) => x && x.split(' ').length <= 12);
  const solo = [...sample(g, 3), ...sample(ex, 1), ...sample(LINK_REAL, 1).map((x) => x.s)].map((x) => ({ ctx: '', lines: [x], gap: 0, vi: '' }));
  return [...good, ...solo].slice(0, 5);
}

function DictStep({ day, R, onDone }: { day: PlanDay; R: DayRes; onDone: (l: number) => void }) {
  const [items, setItems] = useState<ListenItem[] | null>(R.listen?.length ? R.listen : null);
  useEffect(() => { if (!items) composeListen(day, R).then((x) => { R.listen = x; save(); setItems(x); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0), [txt, setTxt] = useState(''), [res, setRes] = useState<boolean[] | null>(null), [scores, setScores] = useState<number[]>([]);
  if (!items) return <LoadBar label="🎧 Thầy đang soạn 5 đoạn nghe kiểu IELTS cho bạn…" est={12} />;
  const it = items[i];
  if (!it) return <Next onClick={() => onDone(0)}>Tiếp →</Next>;
  const target = it.lines[it.gap], all = it.lines.join(' ');
  const check = () => {
    const have = norm(txt).split(' '), T = target.split(/\s+/), hit = T.map((t) => { const n = norm(t); return !n || n.split(' ').every((x) => have.includes(x)); }); // I'm = i am
    setRes(hit); setScores([...scores, pct(hit.filter(Boolean).length, T.length)]);
  };
  const next = () => { if (i + 1 < items.length) { setI(i + 1); setTxt(''); setRes(null); } else onDone(Math.round(scores.reduce((a, x) => a + x, 0) / scores.length)); };
  const multi = it.lines.length > 1;
  return (
    <>
      <Teacher>{multi ? <>Như băng <b>IELTS Listening</b>: giọng Anh-Anh, tốc độ thật, có nối âm. Đọc câu gợi ý để <b>đoán ngữ cảnh</b>, bấm 🔊 nghe cả đoạn rồi <b>gõ lại câu bị giấu</b> ✍️. Nghe tối đa 3 lần; khó quá mới bấm 🐢.</>
        : <>Giọng Anh-Anh, <b>tốc độ thật như băng IELTS</b>, có nối âm. Nghe rồi <b>gõ lại đúng những gì nghe được</b>. Nghe tối đa 3 lần; nghe mãi không ra mới bấm 🐢.</>} Đoạn {i + 1}/{items.length}.</Teacher>
      {it.ctx && <div className="small muted">🎧 {it.ctx}</div>}
      {multi && (
        <div className="dl-pass">
          {it.lines.map((l, j) => j === it.gap
            ? <span key={j} className="dl-gapline">{res ? target.split(/\s+/).map((t, k) => <span key={k} className={res[k] ? 'okc' : 'badc'} style={{ marginRight: 5, textDecoration: res[k] ? undefined : 'underline' }}>{t}</span>) : '✍️ ______________ (câu cần chép)'}{' '}</span>
            : <span key={j} className="dl-ctxline">{l} </span>)}
        </div>
      )}
      <div className="row gap" style={{ justifyContent: 'center' }}>
        <AudioButton text={all} className="btn" label={multi ? '🔊 Nghe cả đoạn' : '🔊 Nghe'} />
        {multi && <AudioButton text={target} className="btn ghost" label="🔁 Câu cần chép" />}
        <AudioButton text={target} slow className="btn ghost" label="🐢 Chậm" />
      </div>
      <textarea className="dl-input" rows={2} value={txt} disabled={!!res} placeholder={multi ? 'Gõ câu bị giấu ✍️…' : 'Gõ câu bạn nghe được…'} onChange={(e) => setTxt(e.target.value)} />
      {res ? (
        <div className="dl-check">
          {!multi && <div>{target.split(/\s+/).map((t, j) => <span key={j} className={res[j] ? 'okc' : 'badc'} style={{ marginRight: 6, textDecoration: res[j] ? undefined : 'underline' }}>{t}</span>)}</div>}
          <Ipa text={target} className="ipa small" />
          {it.vi && <div className="small muted">🇻🇳 {it.vi}</div>}
          <div className="small muted">Đúng {scores[scores.length - 1]}% · chữ gạch chân là chữ bạn nghe sót: bấm 🔁 nghe lại đúng chỗ đó.</div>
          <div className="dl-why"><b>Vì sao khó nghe?</b> Người bản xứ nói các từ dính vào nhau (‿), từ nhỏ đọc rất nhẹ, có âm bị nuốt. Xem phân tích dưới rồi nghe lại:</div>
          <SpeechAnalysis key={target} text={target} compact />
          <Next onClick={next}>{i + 1 < items.length ? 'Đoạn tiếp →' : 'Sang Nói →'}</Next>
        </div>
      ) : <Next disabled={!txt.trim()} onClick={check}>Kiểm tra</Next>}
    </>
  );
}

// ④ NÓI ─────────────────────────────────────────────────────────────────
function SpeakStep({ day, onDone }: { day: PlanDay; onDone: (s?: number) => void }) {
  const shadow = useMemo(() => sample(day.gram.flatMap((x) => LESSONS[x]?.ok || []), 3), [day.n]);
  const topic = TEACHER_TOPICS[day.speak - 1], qs = useMemo(() => sample(topic?.p1 || [], 2), [day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sc, setSc] = useState<Record<string, number>>({});
  const vals = Object.values(sc);
  return (
    <>
      <Teacher><b>Phần 1 · Đọc theo:</b> nghe câu mẫu rồi bấm 🎤 đọc to. Máy chấm từng chữ (xanh = rõ). Đạt 80 điểm là tốt.</Teacher>
      {shadow.map((s) => (
        <div key={s} className="dl-say"><div><AudioButton text={s} className="icon" /> <b>{s}</b><Ipa text={s} className="ipa small" /></div><SpeakCheck text={s} onScore={(x) => setSc((o) => ({ ...o, [s]: Math.max(o[s] || 0, x) }))} /></div>
      ))}
      <Teacher><b>Phần 2 · Trả lời như thi IELTS</b> ({topic?.title}): mỗi câu nói 2–3 câu, dùng ngữ pháp hôm nay. Bấm 🎤 trả lời, thầy sẽ <b>sửa lỗi và đưa câu trả lời tốt hơn</b> để bạn đọc theo. Bí ý thì bấm 💡 xem câu mẫu.</Teacher>
      {qs.map((q) => (
        <div key={q} className="dl-say"><div><AudioButton text={q} className="icon" /> <b>{q}</b><Ipa text={q} className="ipa small" /></div><AnswerCoach q={q} /></div>
      ))}
      <Next onClick={() => onDone(vals.length ? Math.round((vals.reduce((a, x) => a + x, 0) / vals.length) * 100) : undefined)}>Sang Viết →</Next>
    </>
  );
}

// ⑤ VIẾT ────────────────────────────────────────────────────────────────
function WriteStep({ day, onDone }: { day: PlanDay; onDone: (w: { n: number; e: number }) => void }) {
  const task = day.rw.kind === 'write' ? day.rw.task : `Viết 5 câu về chính bạn, dùng: ${day.gram.join(', ')}`;
  const need = day.rw.kind === 'write' ? +(task.match(/(\d+) từ/)?.[1] || 60) : 30;
  const [txt, setTxt] = useState(''), [iss, setIss] = useState<GrammarIssue[] | null>(null), [busy, setBusy] = useState(false), [off, setOff] = useState(false), [ai, setAi] = useState<WriteGrade | null>(null);
  const n = txt.trim() ? txt.trim().split(/\s+/).length : 0;
  const grade = async () => {
    setBusy(true); setOff(false); setAi(null);
    // máy soát lỗi (LanguageTool) + thầy AI chấm & viết bài đã sửa / bài mẫu (api/assess); AI bận → máy chấm cơ bản
    const [lt, g] = await Promise.all([checkGrammar(txt).catch(() => null), gradeWriting(task, txt, need)]);
    if (lt) setIss(lt); else if (g.ai) setIss([]); else setOff(true);
    setAi(g); setBusy(false);
  };
  const errs = ai?.ai ? ai.ai.errors.length : iss?.length ?? 0;
  return (
    <>
      <Teacher>Đề: <b>{task}</b>. Viết câu ngắn, đúng ngữ pháp là được; không cần từ khó. Khoảng {need} từ.</Teacher>
      <textarea className="dl-input" rows={7} value={txt} onChange={(e) => { setTxt(e.target.value); setIss(null); setAi(null); }} placeholder="Viết ở đây…" />
      <div className="row between small"><span className={n >= need ? 'okc' : 'muted'}>{n}/{need} từ</span>{iss && <b className={errs ? 'badc' : 'okc'}>{errs ? `${errs} lỗi cần sửa` : '✅ Không thấy lỗi'}</b>}</div>
      {iss && iss.length > 0 && !ai?.ai && <ul className="dl-iss">{iss.map((x, j) => <li key={j}><s className="badc">{x.bad}</s> → <b className="okc">{x.fix[0] || '?'}</b> <span className="muted small">{x.msg}</span></li>)}</ul>}
      {ai?.ai && <><p className="small muted">🧑‍🏫 Thầy đã chấm: xem từng lỗi, rồi đọc <b>✅ Bài đã sửa</b> và <b>⭐ Bài mẫu nâng cấp</b> bên dưới (bấm 🔊 nghe). Chép lại bài mẫu vào vở.</p><AssessView r={ai.ai} writing /></>}
      {ai && !ai.ai && ai.rule && <><p className="note small">Thầy AI đang bận nên máy chấm cơ bản. Bấm chấm lại sau ít phút để có bài đã sửa và bài mẫu.</p><CoachReport r={ai.rule} title="Nhận xét" /></>}
      {iss && errs > 0 && <p className="small muted">Sửa trực tiếp trong ô rồi bấm chấm lại. Chép lại bản đúng vào vở sẽ nhớ lâu hơn.</p>}
      {off && <p className="note small">⚠️ Chưa chấm được (mạng chậm hoặc máy chấm bận). Bấm chấm lại, hoặc tự đọc lại từng câu: có chủ ngữ chưa? động từ đúng thì chưa? he/she thêm -s chưa?</p>}
      {off && <button className="btn ghost sm" onClick={() => onDone({ n, e: -1 })}>Bỏ qua chấm, sang bước sau</button>}
      {!iss ? <Next disabled={n < Math.min(need, 15) || busy} onClick={grade}>{busy ? 'Đang chấm…' : '📝 Chấm bài'}</Next>
        : <Next onClick={() => onDone({ n, e: errs })}>Sang Kiểm tra →</Next>}
    </>
  );
}

// ⑥ KIỂM TRA CUỐI BUỔI ──────────────────────────────────────────────────
function TestStep({ day, R, P, onDone }: { day: PlanDay; R: DayRes; P: Progress; onDone: (t: number) => void }) {
  const qs = useMemo<Q[]>(() => {
    const old = MONTH1.filter((d) => d.n < day.n).flatMap((d) => P.planR?.[d.n]?.words || []);
    const pool = [...sample(R.words || [], 4), ...sample(old, 2)], all = [...(R.words || []), ...old];
    const wq: Q[] = pool.map((w, k) => { const o = shuffle([w, ...sample(all.filter((x) => x.w !== w.w), 2)]);
      return k % 2 ? { kind: 'en', ask: `“${w.vi}” trong tiếng Anh là gì?`, opts: o.map((x) => x.w), ans: o.indexOf(w) }
        : { kind: 'listen', ask: 'Nghe rồi chọn nghĩa đúng', audio: w.w, opts: o.map((x) => x.vi), ans: o.indexOf(w) }; });
    const gq: Q[] = day.gram.map((x) => LESSONS[x]?.quiz).filter(Boolean).map((z) => ({ kind: 'mean', ask: z!.q, opts: z!.opts, ans: z!.a }));
    return shuffle([...wq, ...gq]);
  }, [day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <><Teacher>Kiểm tra {qs.length} câu: từ hôm nay, từ các ngày trước (để không quên) và ngữ pháp hôm nay. Không xem lại bài nhé!</Teacher>
    <QuizRun qs={qs} onEnd={(r) => onDone(pct(r, qs.length))} /></>;
}

// BÁO CÁO ───────────────────────────────────────────────────────────────
function Report({ day, R, P, onExit }: { day: PlanDay; R: DayRes; P: Progress; onExit: () => void }) {
  const prev = MONTH1.filter((d) => d.n < day.n).map((d) => P.planR?.[d.n]).filter((x): x is DayRes => !!x && x.step >= 6).pop();
  const nextDay = MONTH1.find((d) => d.n === day.n + 1);
  const row = (ic: string, name: string, v: number | undefined, pv: number | undefined, unit = '%') => (
    <div className="dl-rrow"><span>{ic} {name}</span>{v === undefined ? <span className="muted small">chưa có</span> : <Bar pct={v} color={v >= 80 ? 'var(--good)' : v >= 60 ? '#f59e0b' : 'var(--bad)'} />}
      <span className="small"><b>{v ?? '–'}{v !== undefined ? unit : ''}</b>{pv !== undefined && v !== undefined && v !== pv ? <span className={v > pv ? 'okc' : 'badc'}> {v > pv ? '↑' : '↓'}{Math.abs(v - pv)}</span> : null}</span></div>
  );
  return (
    <div className="center">
      <div style={{ fontSize: '2.6rem' }}>{(R.t || 0) >= 80 ? '🎉' : '💪'}</div>
      <h2 className="m-0">Xong ngày {day.n}!</h2>
      <p className="muted">{prev ? 'So với buổi trước (↑ tăng, ↓ giảm):' : 'Buổi đầu tiên, đây là mốc để so sánh các ngày sau.'}</p>
      <div className="dl-report">
        {row('📗', 'Từ vựng', R.v, prev?.v)}{row('📐', 'Ngữ pháp', R.g, prev?.g)}{row('🎧', 'Nghe chép', R.l, prev?.l)}
        {row('🗣️', 'Nói', R.s, prev?.s, ' điểm')}{row('✅', 'Kiểm tra', R.t, prev?.t)}
        <div className="dl-rrow"><span>✍️ Viết</span><span className="small">{R.w ? `${R.w.n} từ · ${R.w.e < 0 ? 'chưa chấm' : R.w.e + ' lỗi'}` : '–'}</span><span /></div>
      </div>
      <p>📚 Tổng từ đã học: <b>{bankLearned(P)}</b></p>
      {nextDay && <p className="small muted">Ngày mai (ngày {nextDay.n}): <b>{nextDay.title}</b></p>}
      <button className="btn big" onClick={onExit}>Về trang Lộ trình</button>
    </div>
  );
}

/** Cả buổi học của 1 ngày */
export function DayLesson({ day, onExit }: { day: PlanDay; onExit: () => void }) {
  const { P } = useApp();
  const R = resOf(P, day.n);
  const [step, setStep] = useState(Math.min(R.step, 6));
  const done = (patch: Partial<DayRes>) => {
    Object.assign(R, patch); const nx = step + 1; R.step = Math.max(R.step, nx);
    if (nx === 6 && !R.d) { R.d = dayKey(); (P.plan ||= {})[day.n] = [0, 1, 2, 3, 4, 5]; addXPTo(P, 40); }
    else addXPTo(P, 5);
    save(); emit(); setStep(nx); window.scrollTo({ top: 0 });
  };
  return (
    <div className="dl">
      <div className="row between"><button className="btn ghost sm" onClick={onExit}>← Lộ trình</button><span className="muted small">Ngày {day.n}/{MONTH1.length} · Tuần {day.week}</span></div>
      <h2 className="m-0">{day.title}</h2>
      <div className="dl-steps">{STEPS.map((s, i) => (
        <button key={s.name} className={(i === step ? 'on ' : '') + (i < R.step ? 'ok' : '')} disabled={i > R.step} onClick={() => setStep(i)} title={s.name}>
          <span>{i < R.step && i !== step ? '✓' : s.ic}</span><small>{s.name}</small></button>
      ))}</div>
      <Card>
        {step === 0 && <VocabStep R={R} P={P} grammar={day.gram.join(', ')} onDone={(v) => done({ v })} />}
        {step === 1 && <GrammarStep day={day} P={P} onDone={(g) => done({ g })} />}
        {step === 2 && <DictStep day={day} R={R} onDone={(l) => done({ l })} />}
        {step === 3 && <SpeakStep day={day} onDone={(s) => done({ s })} />}
        {step === 4 && <WriteStep day={day} onDone={(w) => done({ w })} />}
        {step === 5 && <TestStep day={day} R={R} P={P} onDone={(t) => done({ t })} />}
        {step >= 6 && <Report day={day} R={R} P={P} onExit={onExit} />}
      </Card>
    </div>
  );
}
