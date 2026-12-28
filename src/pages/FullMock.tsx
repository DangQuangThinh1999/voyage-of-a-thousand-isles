// 🏁 THI THỬ ĐẦY ĐỦ như thi thật: Listening (4 phần, 40 câu, mỗi phần NGHE 1 LẦN) → Reading (3 bài, 40 câu, 60 phút)
// → Writing (Task 1 + Task 2, 60 phút, AI chấm). Hết giờ tự nộp. Ra band từng kỹ năng + Overall (làm tròn như IELTS).
import { useEffect, useMemo, useRef, useState } from 'react';
import { CoachReport, Pills, Section } from '../components/ui';
import { LoadBar } from '../components/Progress';
import { TapText } from '../components/TapText';
import { celebrate } from '../components/Celebrate';
import { AudioLoading, useAudioReady, bandOf, Chart, fetchPart, instrOf, playPart, QGroups, right, Transcript, type PartKey, type Test } from '../components/IeltsParts';
import { asGrade, gradeMean, gradeWriting, type WriteGrade } from '../lib/writeGrade';
import { AssessView } from '../components/TopicTalk';
import { speak, stopSpeaking } from '../lib/speech';
import { usePreloadAll } from '../lib/useVoiceReady';
import { jobError, jobRunning, runJob, seenKey, useJobs } from '../lib/jobs';
import { addXP, app, askConfirm, save, useApp } from '../state/store';
import { logBand } from '../lib/progress';

type Sk = 'L' | 'R' | 'W';
type Stage = 'pick' | 'gen' | Sk | 'grading' | 'result';
const KEYS: Record<Sk, PartKey[]> = { L: ['L1', 'L2', 'L3', 'L4'], R: ['R1', 'R2', 'R3'], W: ['W1', 'W2'] };
const MIN: Record<Sk, number> = { L: 32, R: 60, W: 60 };
const PH_NAME = { intro: '🎙️ Hướng dẫn', read: '📖 Đọc câu hỏi', play: '🔊 Đang nghe', check: '✅ Kiểm tra đáp án', review: '🔎 Xem lại cả bài' } as const;
/** Giọng dẫn đề (narrator) như băng Cambridge: nam, giọng Anh */
const NARRATOR = { g: 'm' as const, lang: 'en-GB' };
const RANGE = (T: Test | undefined, i: number) => { const n = (T?.questions || []).map((q) => q.n); return n.length ? [Math.min(...n), Math.max(...n)] : [i * 10 + 1, i * 10 + 10]; };
/** Lời giọng dẫn (cùng chữ khi tải sẵn và khi phát → dùng chung 1 file giọng) */
const N_INTRO = (i: number, T?: Test) => { const [a, b] = RANGE(T, i); return `Part ${i + 1}. ${i === 0 ? 'You will hear each recording once only. ' : ''}First, you have some time to look at questions ${a} to ${b}.`; };
const N_END = (i: number) => `That is the end of Part ${i + 1}. You now have half a minute to check your answers.`;
const N_FINAL = 'That is the end of the listening test. You now have two minutes to check your answers.';
const NAME: Record<Sk, string> = { L: '🎧 Listening', R: '📖 Reading', W: '✍️ Writing' };
const KEY = 'ht.ielts.mock.v1', HIST = 'ht.ielts.mock.hist';
type Ans = Partial<Record<PartKey, Record<number, string>>>;
interface S { stage: Stage; sel: Sk[]; tests: Partial<Record<PartKey, Test>>; ans: Ans; essay: Partial<Record<PartKey, string>>; t0: number; played: boolean; heard?: number; wb?: Partial<Record<PartKey, WriteGrade>> }
const NEW: S = { stage: 'pick', sel: ['L', 'R', 'W'], tests: {}, ans: {}, essay: {}, t0: 0, played: false };
const round5 = (x: number) => Math.round(x * 2) / 2; // IELTS: .25 → .5, .75 → lên 1
const wc = (s = '') => (s.match(/\S+/g) || []).length;

export default function FullMock() {
  const { P } = useApp();
  const [s, setS0] = useState<S>(() => { try { return { ...NEW, ...JSON.parse(localStorage.getItem(KEY) || 'null') }; } catch { return NEW; } });
  const set = (x: Partial<S>) => setS0((o) => ({ ...o, ...x }));
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* bỏ qua */ } }, [s]);
  const [now, setNow] = useState(Date.now()), [cur, setCur] = useState(-1), [pi, setPi] = useState(0), [err, setErr] = useState(''), [view, setView] = useState<Sk>('L');
  const alive = useRef(true);
  /** Băng Listening chạy như thi thật: đọc câu hỏi (30s) → nghe → kiểm tra (30s) → … → 2 phút xem lại (bản thi máy tính) → tự nộp */
  const [ph, setPh] = useState<{ k: 'intro' | 'read' | 'play' | 'check' | 'review'; part: number; until: number } | null>(null), skip = useRef(false), runTok = useRef(0);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => { clearInterval(t); alive.current = false; stopSpeaking(); }; }, []);
  const need = useMemo(() => s.sel.flatMap((k) => KEYS[k]), [s.sel]);
  const have = need.filter((k) => s.tests[k]).length;

  // Soạn đề chạy NỀN (lib/jobs): rời trang vẫn chạy, xong có thông báo 🔔. Mỗi phần xong ghi ngay vào localStorage.
  const gen = (sel = s.sel) => {
    const base: S = { ...s, stage: 'gen', sel }; setS0(base); setErr('');
    localStorage.setItem(KEY, JSON.stringify(base));
    const band = P.settings.target;
    runJob({ label: 'Đề thi thử IELTS đầy đủ', key: KEY }, async () => {
      const read = (): S => ({ ...NEW, ...JSON.parse(localStorage.getItem(KEY) || 'null') });
      let fail = '';
      await Promise.all(sel.flatMap((k) => KEYS[k]).filter((k) => !base.tests[k]).map(async (k) => {
        try { const t = await fetchPart(k, band); const o = read(); localStorage.setItem(KEY, JSON.stringify({ ...o, tests: { ...o.tests, [k]: t } })); dispatchEvent(new CustomEvent('mock-part')); }
        catch (e) { fail = (e as Error).message; }
      }));
      const o = read();
      if (!sel.flatMap((k) => KEYS[k]).every((k) => o.tests[k])) throw new Error(`Có phần soạn lỗi (${fail}) — mở lại để soạn tiếp phần còn thiếu`);
      // Tải trước âm thanh 4 phần nghe → vào thi là nghe liền mạch, không phải chờ
      const { preloadVoice } = await import('../lib/voiceAI');
      for (const k of KEYS.L) { const t = o.tests[k]; if (sel.includes('L') && t?.script) await preloadVoice(t.script.map((l) => ({ text: l.text, g: l.g })), t.accent || 'British').catch(() => false); }
      localStorage.setItem(KEY, JSON.stringify({ ...o, stage: sel[0], t0: 0, played: false, heard: 0 })); // t0 = 0: chờ người học bấm Bắt đầu
      return 'mock';
    });
  };
  useJobs(); const running = jobRunning(KEY);
  const au = useAudioReady(s.stage === 'L' ? KEYS.L.map((k) => s.tests[k]) : []);
  usePreloadAll(s.stage === 'L' ? [...KEYS.L.flatMap((k, i) => [N_INTRO(i, s.tests[k]), N_END(i)]), N_FINAL] : [], NARRATOR); // giọng dẫn tải sẵn → chuyển Part không phải chờ
  useEffect(() => {
    const f = (e: Event) => { if (e.type === 'mock-part' || (e as CustomEvent).detail === KEY) { try { setS0({ ...NEW, ...JSON.parse(localStorage.getItem(KEY) || 'null') }); } catch { /* bỏ qua */ } setErr(jobError(KEY)); seenKey(KEY); } };
    addEventListener('job-update', f); addEventListener('mock-part', f);
    return () => { removeEventListener('job-update', f); removeEventListener('mock-part', f); };
  }, []);
  useEffect(() => { if (s.stage !== 'gen') seenKey(KEY); if (s.stage === 'gen' && !running) setErr(jobError(KEY) || 'Việc soạn đề bị gián đoạn'); }, [s.stage, running]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = (from: Sk) => {
    stopSpeaking(); alive.current = true; runTok.current++; setPh(null);
    const i = s.sel.indexOf(from), nx = s.sel[i + 1];
    if (nx) { set({ stage: nx, t0: 0 }); setPi(0); window.scrollTo({ top: 0 }); } else finish();
  };
  const finish = async () => {
    set({ stage: 'grading' });
    const wb: S['wb'] = {};
    if (s.sel.includes('W')) await Promise.all(KEYS.W.filter((k) => wc(s.essay[k]) > 20).map(async (k) => { wb[k] = await gradeWriting(s.tests[k]?.task || '', s.essay[k]!, k === 'W1' ? 150 : 250, s.tests[k]?.chart); }));
    setS0((o) => ({ ...o, wb, stage: 'result' }));
  };
  // Đồng hồ chỉ chạy khi bấm: Listening → bấm ▶ Bắt đầu băng; Reading/Writing → bấm Bắt đầu
  const left = s.stage === 'L' || s.stage === 'R' || s.stage === 'W' ? (!s.t0 ? MIN[s.stage] * 60 : Math.max(0, MIN[s.stage] * 60 - Math.floor(Math.max(0, now - s.t0) / 1000))) : 0;
  // Hết giờ → tự nộp phần đó (như thi thật)
  useEffect(() => { if ((s.stage === 'R' || s.stage === 'W') && s.t0 && left === 0) next(s.stage); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  // ---- điểm ----
  const score = (k: Sk) => { const qs = KEYS[k].flatMap((p) => (s.tests[p]?.questions || []).map((q) => right(q, s.ans[p]?.[q.n], instrOf(s.tests[p], q.n), s.tests[p], s.ans[p]))); return [qs.filter(Boolean).length, qs.length] as const; };
  const band = (k: Sk): number | null => {
    if (!s.sel.includes(k)) return null;
    if (k === 'W') { const tb = (t: 'W1' | 'W2') => gradeMean(s.wb?.[t]) ?? (wc(s.essay[t]) > 0 ? 1 : 0), a = tb('W1'), b = tb('W2'); /* ≤ 20 từ = band 1, để trống = 0 (chuẩn IELTS) */ return round5((a + 2 * b) / 3); } // Task 2 tính gấp đôi Task 1
    const [ok, n] = score(k); return bandOf(ok, n, k);
  };

  const head = (k: Sk, extra?: React.ReactNode) => (
    <section className="card ie-head">
      <div className="row between wrap"><b>🏁 Thi thử · {NAME[k]}</b><span className={'ie-clock' + (k !== 'L' && s.t0 && left < 300 ? ' warn' : '')}>⏱ {k === 'L' ? (ph ? PH_NAME[ph.k] + (ph.until ? ` ${Math.max(0, Math.ceil((ph.until - now) / 1000))}s` : '') : 'khoảng 30 phút · chưa bắt đầu') : s.t0 ? clock : `${MIN[k]} phút · chưa bắt đầu`}</span></div>
      {extra}
      <div className="row gap wrap"><button className="btn sm" disabled={k === 'L' && !au.ready} onClick={() => askConfirm({ icon: '📤', title: `Nộp phần ${NAME[k]}?`, msg: 'Sau khi nộp không quay lại sửa được (như thi thật).', ok: 'Nộp' }).then((y) => y && next(k))}>📤 Nộp {NAME[k]} → {s.sel[s.sel.indexOf(k) + 1] ? NAME[s.sel[s.sel.indexOf(k) + 1]] : 'xem điểm'}</button>
        <button className="btn ghost sm" onClick={() => askConfirm({ icon: '✖', title: 'Bỏ bài thi thử này?', msg: 'Đề và đáp án đang làm sẽ bị xoá.', ok: 'Bỏ bài', danger: true }).then((y) => { if (y) { runTok.current++; setPh(null); stopSpeaking(); setS0(NEW); } })}>✖ Bỏ bài</button></div>
    </section>
  );

  // ---- chọn kỹ năng ----
  if (s.stage === 'pick') {
    const hist: { d: string; L?: number; R?: number; W?: number; o: number }[] = JSON.parse(localStorage.getItem(HIST) || '[]');
    return (
      <>
        <Section>
          <h2 className="m-0">🏁 Thi thử IELTS đầy đủ · như phòng thi thật</h2>
          <p className="muted small m-0">Làm liền mạch theo đúng thứ tự thi: <b>Listening → Reading → Writing</b>. Listening: 4 phần, 40 câu, <b>mỗi phần chỉ nghe 1 lần</b>, tự đọc câu hỏi rồi bấm nghe từng phần. Reading: 3 bài, 40 câu, 60 phút. Writing: Task 1 + Task 2 trong 60 phút. Hết giờ tự nộp. Ra band từng kỹ năng + Overall.</p>
          <p className="muted small m-0">💡 Muốn nghe lại nhiều lần, làm từng phần → tab <b>📝 Đề IELTS</b>.</p>
        </Section>
        <section className="card">
          <h3 className="m-0">Chọn kỹ năng thi</h3>
          <div className="row gap wrap mt-1">{(['L', 'R', 'W'] as Sk[]).map((k) => <label key={k} className="chip2"><input type="checkbox" checked={s.sel.includes(k)} onChange={(e) => set({ sel: (['L', 'R', 'W'] as Sk[]).filter((x) => (x === k ? e.target.checked : s.sel.includes(x))) })} /> {NAME[k]} · {MIN[k]} phút</label>)}</div>
          <p className="muted small">Cần AI soạn {need.length} phần đề (mỗi phần 1 lượt AI, chỉ soạn 1 lần). Speaking thi riêng ở <b>Giao tiếp → 📝 Speaking đề thật</b>.</p>
          <button className="btn big glow" disabled={!s.sel.length} onClick={() => gen()}>🏁 Bắt đầu thi ({s.sel.reduce((a, k) => a + MIN[k], 0)} phút)</button>
        </section>
        {hist.length > 0 && <section className="card"><h3 className="m-0">📈 Các lần thi thử</h3><table className="small"><tbody>{hist.slice(0, 10).map((h, i) => <tr key={i}><td>{h.d}</td><td>L {h.L ?? '–'}</td><td>R {h.R ?? '–'}</td><td>W {h.W ?? '–'}</td><td><b>Overall {h.o}</b></td></tr>)}</tbody></table></section>}
      </>
    );
  }
  if (s.stage === 'gen') return (
    <Section>
      <h3 className="m-0">🤖 AI đang soạn đề thi đầy đủ ({have}/{need.length} phần)</h3>
      {running && <><LoadBar label={`Đang soạn ${need.filter((k) => !s.tests[k]).join(', ')}`} est={90} />
        <p className="muted small m-0">⏳ Mất khoảng 1–2 phút — đợi ở đây, đề sẽ tự hiện.</p></>}
      {!running && err && <><p className="note">⚠️ Có phần soạn lỗi: {err}</p><div className="row gap"><button className="btn" onClick={() => gen()}>🔁 Soạn lại phần lỗi</button><button className="btn ghost" onClick={() => setS0(NEW)}>← Quay lại</button></div></>}
    </Section>
  );
  if (s.stage === 'grading') return <Section><h3 className="m-0">🧑‍🏫 Đang chấm bài…</h3><LoadBar label="Đang chấm Writing Task 1 & 2 theo 4 tiêu chí IELTS" est={40} /></Section>;

  // Đề đã soạn xong nhưng chưa bắt đầu tính giờ
  if ((s.stage === 'R' || s.stage === 'W') && !s.t0) return (
    <Section>
      <h2 className="m-0">✅ Đề thi thử đã sẵn sàng</h2>
      <p className="muted small m-0">Gồm: {s.sel.map((k) => `${NAME[k]} (${MIN[k]} phút)`).join(' → ')}. Khi bấm Bắt đầu, đồng hồ chạy như phòng thi thật.</p>
      <div className="row gap wrap"><button className="btn big glow" onClick={() => set({ t0: Date.now() })}>🏁 Bắt đầu {NAME[s.stage]}</button><button className="btn ghost" onClick={() => setS0(NEW)}>✖ Bỏ đề này</button></div>
    </Section>
  );
  // ---- 🎧 Listening: 4 phần nối tiếp, mỗi phần nghe 1 lần ----
  if (s.stage === 'L') {
    // Mỗi phần: đọc câu hỏi xong thì tự bấm nghe; mỗi phần chỉ nghe 1 lần, không dừng được
    const heard = s.heard || 0;
    /** Chờ sec giây (hiện đếm ngược); bấm "Bỏ qua" thì sang luôn; rời trang / bỏ bài thì dừng */
    const run = async () => {
      if (cur >= 0 || ph) return;
      const my = ++runTok.current, ok = () => alive.current && my === runTok.current; // bấm Nộp / Bỏ bài / rời trang → dừng hẳn băng
      const wait = async (k: 'read' | 'check' | 'review', part: number, sec: number) => {
        skip.current = false; const until = Date.now() + sec * 1000; setPh({ k, part, until });
        while (ok() && !skip.current && Date.now() < until) await new Promise((r) => setTimeout(r, 250));
        return ok();
      };
      const say = async (part: number, text: string) => { setPh({ k: 'intro', part, until: 0 }); await speak(text, false, NARRATOR); return ok(); };
      alive.current = true; set({ played: true, t0: s.t0 || Date.now() });
      for (let i = heard; i < 4; i++) {
        if (!(await say(i, N_INTRO(i, s.tests[KEYS.L[i]])))) return;
        if (!(await wait('read', i, 30))) return;
        set({ heard: i + 1 }); setCur(i); setPh({ k: 'play', part: i, until: 0 });
        await playPart(s.tests[KEYS.L[i]]!); setCur(-1);
        if (!ok()) return;
        if (!(await say(i, N_END(i)))) return;
        if (!(await wait('check', i, 30))) return;
      }
      if (!(await say(3, N_FINAL))) return;
      if (!(await wait('review', 3, 120))) return;
      setPh(null); next('L');
    };
    const playing = cur >= 0;
    return (
      <>
        {head('L', <>
          <p className="ie-instr m-0">You will hear four recordings. You will hear each recording ONCE only. Before each part you have time to read the questions; after each part you have time to check your answers.</p>
          {!au.ready ? <AudioLoading s={au} /> : <div className="row gap wrap">
            {!ph ? <button className="btn glow" data-nostop onClick={run}>{heard ? `▶ Tiếp tục từ Part ${Math.min(4, heard + 1)}` : '▶ Bắt đầu Listening (băng chạy liền 4 phần như thi thật)'}</button>
              : <span className="chip2">{ph.k === 'play' ? `🔊 Đang phát Part ${ph.part + 1} (chỉ 1 lần)` : `${PH_NAME[ph.k]} · Part ${ph.part + 1}${ph.until ? ` · còn ${Math.max(0, Math.ceil((ph.until - now) / 1000))}s` : ''}`}</span>}
            {ph && ph.k !== 'play' && ph.k !== 'intro' && <button className="btn ghost sm" data-nostop onClick={() => { skip.current = true; }}>⏭ Sẵn sàng, bỏ qua chờ</button>}
            {!ph && <span className="muted small">Bấm 1 lần: giọng dẫn đọc hướng dẫn → 30 giây đọc câu hỏi → nghe → 30 giây kiểm tra → Part sau… Hết 4 phần có 2 phút xem lại rồi tự nộp.</span>}
          </div>}
        </>)}
        <fieldset className="ie-lock" disabled={!au.ready}>
        {KEYS.L.map((k, i) => (
          <div key={k} className={playing && cur === i ? 'ie-now' : ''}>
            <h3 className="m-0 mt-2">PART {i + 1}{playing && cur === i ? ' · 🔊 đang phát' : ''}</h3>
            <QGroups T={s.tests[k]!} ans={s.ans[k] || {}} setAns={(a) => setS0((o) => ({ ...o, ans: { ...o.ans, [k]: a } }))} done={false} />
          </div>
        ))}
        </fieldset>
      </>
    );
  }
  // ---- 📖 Reading: 3 bài, chuyển qua lại tự do trong 60 phút ----
  if (s.stage === 'R') {
    const k = KEYS.R[pi], T = s.tests[k]!;
    return (
      <>
        {head('R', <><p className="ie-instr m-0">You should spend about 20 minutes on each passage. There are 40 questions.</p>
          <Pills id="mock-r" value={String(pi)} onChange={(v) => setPi(+v)} items={KEYS.R.map((p, i) => [String(i), `Passage ${i + 1} (${Object.keys(s.ans[p] || {}).length}/${s.tests[p]?.questions?.length || 0})`] as [string, string])} /></>)}
        <div className="ie-read">
          <section className="card ie-passage"><h3 className="m-0">READING PASSAGE {pi + 1} · {T.title}</h3>{(T.passage || []).map((p) => <p key={p.label}><b className="ie-lab">{p.label}</b> <TapText text={p.text} /></p>)}</section>
          <div className="ie-qs"><QGroups T={T} ans={s.ans[k] || {}} setAns={(a) => setS0((o) => ({ ...o, ans: { ...o.ans, [k]: a } }))} done={false} /></div>
        </div>
      </>
    );
  }
  // ---- ✍️ Writing: Task 1 + Task 2 trong 60 phút ----
  if (s.stage === 'W') return (
    <>
      {head('W', <p className="ie-instr m-0">You should spend about 20 minutes on Task 1 and 40 minutes on Task 2.</p>)}
      {KEYS.W.map((k, i) => { const T = s.tests[k]!, min = i ? 250 : 150, n = wc(s.essay[k]); return (
        <section key={k} className="card ie-group">
          <b className="ie-range">WRITING TASK {i + 1}</b>
          <p className="ie-instr">You should spend about {i ? 40 : 20} minutes on this task.</p>
          <div className="ie-box">{T.task}</div>
          {T.chart && <Chart c={T.chart} />}
          <textarea className="ans" rows={i ? 16 : 11} value={s.essay[k] || ''} onChange={(e) => setS0((o) => ({ ...o, essay: { ...o.essay, [k]: e.target.value } }))} placeholder="Write your answer here…" spellCheck={false} />
          <span className={n >= min ? 'okc small' : 'muted small'}>{n} / {min} từ</span>
        </section>
      ); })}
    </>
  );

  // ---- 🏆 Kết quả ----
  const bs = s.sel.map((k) => band(k)!), overall = round5(bs.reduce((a, b) => a + b, 0) / Math.max(1, bs.length));
  const saveHist = () => {
    const h = JSON.parse(localStorage.getItem(HIST) || '[]');
    h.unshift({ d: new Date().toLocaleDateString('vi-VN'), L: band('L') ?? undefined, R: band('R') ?? undefined, W: band('W') ?? undefined, o: overall });
    localStorage.setItem(HIST, JSON.stringify(h.slice(0, 30)));
    // 📈 Dự đoán band: Nghe/Đọc đủ 40 câu → quy đổi chính thức; Viết = band AI (máy chấm cơ bản nếu AI lỗi)
    (['L', 'R'] as const).forEach((k) => { if (s.sel.includes(k)) { const [ok, n] = score(k); if (n) logBand(app.P, { k, b: band(k)!, s: n >= 36 ? 'mock' : 'part', ok, n }); } });
    if (s.sel.includes('W') && (s.wb?.W1 || s.wb?.W2)) logBand(app.P, { k: 'W', b: band('W')!, s: asGrade(s.wb?.W2 || s.wb?.W1)?.ai ? 'ai' : 'rule', p: 'mock' });
    if (overall > (app.P.best || 0)) app.P.best = overall;
    save();
    addXP(20 + Math.round(overall * 5)); if (overall >= 5) celebrate(`🏆 Overall ${overall}`, { big: true });
    setS0(NEW);
  };
  return (
    <>
      <section className="card ie-head">
        <h2 className="m-0">🏆 Kết quả thi thử</h2>
        <div className="row gap wrap">{s.sel.map((k) => <div key={k} className="qa-result ok"><div className="qa-score">{band(k)}</div><div><b>{NAME[k]}</b>{k !== 'W' && <div className="small">{score(k)[0]}/{score(k)[1]} câu đúng</div>}</div></div>)}
          <div className="qa-result ok"><div className="qa-score">{overall}</div><div><b>Overall{s.sel.length < 4 ? ' (chưa gồm Speaking)' : ''}</b><div className="small">Trung bình, làm tròn 0.5 như IELTS</div></div></div></div>
        <div className="row gap wrap"><button className="btn glow" onClick={saveHist}>💾 Lưu kết quả & thi đề mới</button></div>
        <Pills id="mock-v" value={view} onChange={setView} items={s.sel.map((k) => [k, `Xem lại ${NAME[k]}`] as [Sk, string])} />
      </section>
      {view === 'L' && s.sel.includes('L') && KEYS.L.map((k, i) => <div key={k}><h3 className="mt-2">PART {i + 1}</h3><QGroups T={s.tests[k]!} ans={s.ans[k] || {}} setAns={() => {}} done /><Transcript T={s.tests[k]!} title={`📜 Transcript Part ${i + 1}`} /></div>)}
      {view === 'R' && s.sel.includes('R') && KEYS.R.map((k, i) => <div key={k}><h3 className="mt-2">PASSAGE {i + 1} · {s.tests[k]!.title}</h3><details className="card"><summary>📖 Xem lại bài đọc</summary>{(s.tests[k]!.passage || []).map((p) => <p key={p.label}><b className="ie-lab">{p.label}</b> <TapText text={p.text} /></p>)}</details><QGroups T={s.tests[k]!} ans={s.ans[k] || {}} setAns={() => {}} done /></div>)}
      {view === 'W' && s.sel.includes('W') && KEYS.W.map((k, i) => <div key={k}>
        <h3 className="mt-2">TASK {i + 1}</h3>
        {((g) => g?.ai ? <><h3 className="m-0">Task {i + 1} · Band {g.ai.overall.toFixed(1)}</h3><AssessView r={g.ai} writing /></> : g?.rule ? <CoachReport r={g.rule} title={`Task ${i + 1} · Band ${g.rule.band.toFixed(1)} (máy chấm cơ bản)`} /> : null)(asGrade(s.wb?.[k]))}{!asGrade(s.wb?.[k]) && <p className="note">Bài ≤ 20 từ → band 1 (để trống → 0), đúng quy định IELTS.</p>}
        {s.tests[k]!.model && <details className="card"><summary>📘 Bài mẫu band 7</summary><div className="ie-model"><TapText text={s.tests[k]!.model!} /></div></details>}
      </div>)}
    </>
  );
}
