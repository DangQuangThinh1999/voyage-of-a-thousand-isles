// 📞 Gọi Mèo Mai: luyện nói như gọi điện (kiểu Praktika/Cambly). Mèo Mai (components/MeoMai) hỏi → người học bấm mic trả lời →
// giám khảo AI (api/talk qua lib/examiner) đáp lại / chấm ngầm. 2 chế độ: 💬 trò chuyện (~6 lượt, Mèo Mai đáp theo ý mình)
// và 🎓 thi thử Speaking đúng thứ tự đề thật (Part 1: 4 câu → Part 2: cue card, 1 phút chuẩn bị, nói tối đa 2 phút → Part 3: 3 câu).
// Cuộc gọi chỉ bắt đầu khi bấm "📞 Bắt đầu gọi" (không tự phát âm thanh khi mở trang). Trong cuộc gọi KHÔNG chen nhận xét dài:
// gom kết quả từng lượt, kết thúc mới hiện tổng kết (band = TB 3 tiêu chí, làm tròn 0.5 kiểu IELTS) và lưu vào P.coach.
import { useEffect, useRef, useState } from 'react';
import { MeoMai, type MaiMood } from '../components/MeoMai';
import { AudioButton } from '../components/AudioButton';
import { LoadBar } from '../components/Progress';
import { TEACHER_TOPICS, type TTopic } from '../data/teacherSpeaking';
import { aiLimit } from '../lib/ai';
import { Cloud } from '../lib/cloud';
import { half } from '../lib/coach';
import { askExaminer, isEcho, type Talk } from '../lib/examiner';
import { levelNow, tallySkill } from '../lib/progress';
import { CAN_RECORD, hear, micErr, onAudioBusy, speak, SR, stopListening, stopSpeaking } from '../lib/speech';
import { dayKey } from '../lib/util';
import { login } from '../state/actions';
import { addXP, app, getParam, go, useApp } from '../state/store';

type Mode = 'chat' | 'test';
type Part = '1' | '2' | '3';
type St = 'speak' | 'ready' | 'listen' | 'think' | 'prep' | 'err' | 'bye';
interface Line { en: string; vi?: string }
interface Turn { part: Part; q: string; heard: string; talk: Talk | null; wait: boolean }
type Step = { k: 'say'; l: Line; part?: Part } | { k: 'ask'; l: Line; part: Part; ctx?: string } | { k: 'prep' } | { k: 'end' };

const CHAT_TURNS = 6;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, sleep(ms).then(() => null)]);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const about = (t: TTopic) => t.cue.replace(/^Describe\s+/i, '').replace(/\.$/, ''); // "Describe your hometown." → "your hometown"
const CRIT: [string, string][] = [['Fluency', 'Fluency & Coherence'], ['Lexical', 'Lexical Resource'], ['Grammatical', 'Grammatical Range & Accuracy']];

/** Kịch bản thi thử: câu giám khảo dùng đúng lời giám khảo IELTS thật */
function testSteps(t: TTopic): Step[] {
  const pts = t.points.filter((p) => !/^and /i.test(p)), ex = t.points.find((p) => /^and /i.test(p)) || '';
  return [
    { k: 'say', part: '1', l: { en: 'Good afternoon. My name is Mai, and I’ll be your examiner today.', vi: 'Chào bạn. Tôi tên là Mai, hôm nay tôi là giám khảo của bạn.' } },
    { k: 'say', part: '1', l: { en: 'Now, in this first part, I’d like to ask you some questions about yourself.', vi: 'Bây giờ, ở phần đầu tiên này, tôi muốn hỏi bạn vài câu về bản thân bạn.' } },
    { k: 'say', part: '1', l: { en: `Let’s talk about ${t.title.toLowerCase().replace(' / ', ' or ')}.`, vi: `Chúng ta nói về chủ đề ${t.vi.toLowerCase()} nhé.` } },
    ...t.p1.slice(0, 4).map((q): Step => ({ k: 'ask', part: '1', l: { en: q } })),
    { k: 'say', part: '2', l: { en: 'Thank you. Now I’m going to give you a topic and I’d like you to talk about it for one to two minutes. Before you talk, you’ll have one minute to think about what you’re going to say. You can make some notes if you wish.', vi: 'Cảm ơn bạn. Bây giờ tôi sẽ đưa bạn một chủ đề và muốn bạn nói về nó trong 1–2 phút. Trước khi nói, bạn có 1 phút để nghĩ xem sẽ nói gì. Bạn có thể ghi chú nếu muốn.' } },
    { k: 'say', part: '2', l: { en: `Here’s your topic. I’d like you to ${t.cue.charAt(0).toLowerCase() + t.cue.slice(1)}`, vi: 'Đây là chủ đề của bạn.' } },
    { k: 'prep' },
    { k: 'ask', part: '2', ctx: [t.cue, ...pts, ex].join(' '), l: { en: 'All right? Remember you have one to two minutes for this, so don’t worry if I stop you. I’ll tell you when the time is up. Can you start speaking now, please?', vi: 'Được chưa? Nhớ là bạn có 1–2 phút, nên đừng lo nếu tôi ngắt lời. Tôi sẽ báo khi hết giờ. Bạn bắt đầu nói được rồi.' } },
    { k: 'say', part: '3', l: { en: `Thank you. We’ve been talking about ${about(t)}, and I’d like to discuss with you one or two more general questions related to this.`, vi: `Cảm ơn bạn. Chúng ta vừa nói về ${about(t)}, giờ tôi muốn bàn với bạn thêm vài câu hỏi chung hơn liên quan tới chủ đề này.` } },
    ...t.p3.slice(0, 3).map((q): Step => ({ k: 'ask', part: '3', l: { en: q } })),
    { k: 'say', part: '3', l: { en: 'Thank you. That is the end of the speaking test.', vi: 'Cảm ơn bạn. Bài thi nói kết thúc tại đây.' } },
    { k: 'end' },
  ];
}
function chatSteps(t: TTopic): Step[] {
  return [
    { k: 'say', l: { en: `Hi, it’s Mai! Thanks for calling. Let’s have a little chat about ${t.title.toLowerCase().replace(' / ', ' or ')}.`, vi: `Chào bạn, Mèo Mai đây! Cảm ơn bạn đã gọi. Mình trò chuyện một chút về chủ đề ${t.vi.toLowerCase()} nhé.` } },
    { k: 'ask', part: '1', l: { en: t.p1[0] } },
  ];
}
const cefrNow = () => { const b = parseFloat(levelNow(app.P)) || 2; return b < 4 ? 'A2' : b < 5.5 ? 'B1' : b < 6.5 ? 'B2' : 'C1'; };

export function Call() {
  useApp();
  const fast = getParam('fast') === '1'; // chỉ để kiểm thử: rút ngắn thời gian chờ
  const [phase, setPhase] = useState<'start' | 'call' | 'sum'>('start');
  const [mode, setMode] = useState<Mode>('chat'), [ti, setTi] = useState(0);
  const [st, setSt] = useState<St>('speak'), [line, setLine] = useState<Line>({ en: '' }), [showVi, setShowVi] = useState(false);
  const [live, setLive] = useState(''), [err, setErr] = useState(''), [errLogin, setErrLogin] = useState(false);
  const [voice, setVoice] = useState(() => { try { return localStorage.getItem('ht.call.mute') !== '1'; } catch { return true; } });
  const [slow, setSlow] = useState(false), [busy, setBusy] = useState(false), [, bump] = useState(0);
  const [t0, setT0] = useState(0), [now, setNow] = useState(0), [prepLeft, setPrepLeft] = useState(0), [notes, setNotes] = useState(''), [lis0, setLis0] = useState(0);
  const tok = useRef(0), steps = useRef<Step[]>([]), at = useRef(0), turns = useRef<Turn[]>([]), part = useRef<Part>('1');
  const voiceR = useRef(voice), slowR = useRef(slow), heardR = useRef(''), mic = useRef<HTMLButtonElement>(null), saved = useRef(false);
  voiceR.current = voice; slowR.current = slow;
  const topic = TEACHER_TOPICS[ti];

  useEffect(() => onAudioBusy(setBusy), []);
  useEffect(() => () => { tok.current++; stopSpeaking(); stopListening(); }, []);
  useEffect(() => { if (phase !== 'call') return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [phase]);
  // 1 phút chuẩn bị Part 2: hết giờ (hoặc bấm Sẵn sàng) → giám khảo mời nói
  useEffect(() => {
    if (st !== 'prep') return;
    if (prepLeft <= 0) { const my = tok.current; at.current++; void run(my); return; }
    const id = setTimeout(() => setPrepLeft((x) => x - 1), 1000); return () => clearTimeout(id);
  }, [st, prepLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Mèo Mai nói 1 câu (có phụ đề). Tắt tiếng → chỉ phụ đề, chờ đủ để đọc. false = cuộc gọi đã kết thúc */
  async function say(l: Line, my: number) {
    setLine(l); setShowVi(false); setSt('speak');
    if (voiceR.current) await within(speak(l.en, slowR.current).catch(() => {}), Math.max(15000, l.en.length * 160));
    else await sleep(fast ? 250 : Math.min(5000, 900 + l.en.length * 40));
    return my === tok.current;
  }
  /** Chạy kịch bản từ bước hiện tại tới khi cần người học (trả lời / chuẩn bị) */
  async function run(my: number) {
    while (my === tok.current) {
      const s = steps.current[at.current];
      if (!s || s.k === 'end') { finish(); return; }
      if (s.k === 'prep') { setPrepLeft(fast ? 3 : 60); setSt('prep'); return; }
      if (s.part) part.current = s.part;
      if (!(await say(s.l, my))) return;
      if (s.k === 'ask') { setErr(''); setSt('ready'); return; }
      at.current++;
    }
  }
  function start() {
    const my = ++tok.current;
    aiLimit.last = ''; turns.current = []; saved.current = false; at.current = 0; part.current = '1';
    steps.current = mode === 'test' ? testSteps(topic) : chatSteps(topic);
    setNotes(''); setErr(''); setErrLogin(false); setLive(''); setT0(Date.now()); setNow(Date.now()); setPhase('call');
    void run(my);
  }
  function finish() { tok.current++; stopSpeaking(); stopListening(); setSt('bye'); setPhase('sum'); }

  /** Bấm mic: đang nghe → dừng; Mèo Mai đang nói → ngắt lời để trả lời; đến lượt → nghe */
  async function onMic() {
    if (st === 'listen') { stopListening(); return; }
    if (st !== 'ready' && st !== 'speak') return;
    const s = steps.current[at.current]; if (!s || s.k !== 'ask') return;
    if (st === 'speak') { tok.current++; stopSpeaking(); }
    const my = tok.current, p2 = s.part === '2';
    setErr(''); setLive(''); setSt('listen'); setLis0(Date.now());
    let text = '';
    try {
      const h = await hear({ ctx: s.ctx || s.l.en, onText: setLive, onLevel: (v) => mic.current?.style.setProperty('--lv', String(v)), silenceMs: p2 ? 15000 : 3500, startMs: p2 ? 15000 : 8000, maxMs: p2 ? 120000 : 60000 });
      text = h.text.trim();
    } catch (e) { if (my === tok.current) { setErr(micErr(e)); setSt('ready'); } return; }
    finally { mic.current?.style.setProperty('--lv', '0'); }
    if (my !== tok.current) return;
    if (!text) { setErr(micErr('no-speech')); setSt('ready'); return; }
    setLive(text); heardR.current = text;
    if (isEcho(s.l.en, text) && s.part !== '2') { // chỉ đọc lại câu hỏi → nhắc nhẹ, hỏi lại
      steps.current.splice(at.current, 0, { k: 'say', l: { en: 'I think you repeated my question. Could you answer it in your own words?', vi: 'Hình như bạn đọc lại câu hỏi của mình. Bạn trả lời bằng lời của bạn nhé?' } });
      void run(my); return;
    }
    if (mode === 'test') { // thi thử: chấm ngầm, giám khảo hỏi tiếp ngay như thi thật
      const tr: Turn = { part: s.part, q: p2 ? topic.cue : s.l.en, heard: text, talk: null, wait: true };
      turns.current.push(tr); grade(tr);
      at.current++; void run(my); return;
    }
    await think(my);
  }
  /** Chế độ trò chuyện: chờ Mèo Mai đáp lại ý người học (lời đáp có câu hỏi tiếp) */
  async function think(my: number) {
    const s = steps.current[at.current] as Extract<Step, { k: 'ask' }>, text = heardR.current;
    setSt('think'); setErr(''); setErrLogin(false); aiLimit.last = '';
    const t = await within(askExaminer(s.l.en, text, cefrNow(), '1'), 30000);
    if (my !== tok.current) return;
    if (!t) {
      const needLogin = aiLimit.last === 'login_required' && !Cloud.user;
      setErrLogin(needLogin); setErr(needLogin ? '🔐 Cần đăng nhập để Mèo Mai nghe và trả lời bạn.' : aiLimit.last === 'daily_limit' ? '⏳ Hôm nay đã hết lượt AI. Mai gọi lại nhé!' : '😿 Mèo Mai chưa nghe rõ (mạng / AI đang bận).');
      setSt('err'); return;
    }
    turns.current.push({ part: '1', q: s.l.en, heard: text, talk: t, wait: false });
    const n = turns.current.length;
    at.current++;
    steps.current.splice(at.current, steps.current.length, ...(n >= CHAT_TURNS
      ? [{ k: 'say', l: { en: 'Thank you so much for chatting with me. You did a great job! Let’s look at how you did.', vi: 'Cảm ơn bạn đã trò chuyện với Mèo Mai. Bạn làm tốt lắm! Cùng xem kết quả nhé, meo~ 🐾' } } as Step, { k: 'end' } as Step]
      : [{ k: 'ask', part: '1', l: { en: t.reply } } as Step]));
    void run(my);
  }
  /** Bỏ qua câu đang hỏi (AI lỗi): hỏi câu khác cùng chủ đề */
  function skip() {
    const my = ++tok.current, used = new Set(turns.current.map((x) => x.q)), cur = steps.current[at.current];
    const q = topic.p1.find((x) => !used.has(x) && (cur?.k !== 'ask' || x !== cur.l.en)) || topic.p3.find((x) => !used.has(x)) || topic.p1[0];
    steps.current[at.current] = { k: 'ask', part: '1', l: { en: q } };
    void run(my);
  }
  /** Chấm 1 lượt (thi thử, chạy nền); lỗi thì thử lại 1 lần, vẫn lỗi → tổng kết có nút Chấm lại */
  async function grade(tr: Turn) {
    tr.wait = true; bump((x) => x + 1);
    let t = await within(askExaminer(tr.q, tr.heard, cefrNow(), tr.part), 40000);
    if (!t && aiLimit.last !== 'login_required' && aiLimit.last !== 'daily_limit') { await sleep(3000); t = await within(askExaminer(tr.q, tr.heard, cefrNow(), tr.part), 40000); }
    tr.talk = t; tr.wait = false; bump((x) => x + 1);
  }
  function toggleVoice() { const v = !voice; setVoice(v); try { localStorage.setItem('ht.call.mute', v ? '0' : '1'); } catch { /* bỏ qua */ } if (!v) stopSpeaking(); }
  function replay() { if (voiceR.current && line.en && st !== 'listen') void speak(line.en, slowR.current); }

  // ---------- tổng kết ----------
  const T = turns.current, waiting = T.some((x) => x.wait);
  const graded = T.filter((x) => x.talk && !x.talk.echo && x.talk.crit?.length);
  const crit = CRIT.map(([key, name]) => {
    const xs = graded.map((x) => x.talk!.crit!.find((c) => c.name.startsWith(key))).filter((c): c is NonNullable<typeof c> => !!c && c.band > 0);
    const mean = xs.length ? xs.reduce((a, c) => a + c.band, 0) / xs.length : 0;
    const low = xs.slice().sort((a, b) => a.band - b.band)[0];
    return { name, mean, tip: low?.tip_vi || '' };
  });
  const band = crit.every((c) => c.mean > 0) ? half(crit.reduce((a, c) => a + c.mean, 0) / crit.length) : 0;
  useEffect(() => {
    if (phase !== 'sum' || waiting || saved.current || !band) return;
    saved.current = true;
    const P = app.P, words = T.reduce((a, x) => a + x.heard.split(/\s+/).filter(Boolean).length, 0), errs = graded.reduce((a, x) => a + (x.talk!.errors?.length || 0), 0);
    (P.coach || (P.coach = [])).unshift({ d: dayKey(), k: 'speak', band, words, err: errs });
    tallySkill(P, 'speak', band >= parseFloat(P.settings.target || '5.5') - 1);
    addXP(2 + graded.length); // addXP = save() + emit()
  }, [phase, waiting, band]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'start') return <StartCard mode={mode} setMode={setMode} ti={ti} setTi={setTi} onStart={start} />;
  if (phase === 'sum') return (
    <div className="call-sum">
      <div className="card call-sum-head">
        <MeoMai mood={waiting ? 'think' : band ? 'sparkle' : 'happy'} size={96} className="call-cat-sm" />
        <div>
          <div className="muted small">{mode === 'test' ? '🎓 Thi thử Speaking' : '💬 Trò chuyện'} · {topic.icon} {topic.title} · ⏱ {mmss((now - t0) / 1000)}</div>
          {waiting ? <LoadBar label="Mèo Mai đang chấm bài…" est={10} />
            : band ? <><div className="call-band">Band ước tính <b>{band.toFixed(1)}</b></div><div className="muted small">Trung bình 3 tiêu chí IELTS (chưa chấm Pronunciation vì chỉ có chữ máy nghe).</div></>
              : <p className="m-0">{T.length ? 'Chưa đủ câu trả lời được chấm để ước tính band.' : 'Bạn chưa trả lời câu nào. Gọi lại và bấm 🎤 để trả lời nhé!'}</p>}
        </div>
      </div>
      {!waiting && band > 0 && <div className="call-crit">{crit.map((c) => <div key={c.name} className="card"><div className="row between"><b>{c.name}</b><span className="call-cb">{Math.round(c.mean)}</span></div>{c.tip && <p className="small m-0 mt-1">💡 {c.tip}</p>}</div>)}</div>}
      {!waiting && T.some((x) => !x.talk) && <button className="btn ghost sm" onClick={() => T.filter((x) => !x.talk).forEach((x) => void grade(x))}>🔁 Chấm lại {T.filter((x) => !x.talk).length} câu chưa chấm</button>}
      {T.length > 0 && <div className="call-turns">{T.map((x, i) => (
        <details key={i} className="card" open={i === 0}>
          <summary><span className="call-pt">{mode === 'test' ? 'Part ' + x.part : 'Lượt ' + (i + 1)}</span> {x.q}{x.talk?.band ? <span className="call-tb">{x.talk.band.toFixed(1)}</span> : x.wait ? <span className="muted small"> ⏳</span> : null}</summary>
          <p className="small"><span className="muted">🎤 Bạn nói:</span> {x.heard}</p>
          {x.talk?.echo && <p className="small bad">Bạn đang đọc lại câu hỏi, chưa trả lời.</p>}
          {x.talk?.better && <div className="fixbox small"><b>⭐ Câu tốt hơn:</b> {x.talk.better} <AudioButton text={x.talk.better} className="icon xs" /><div className="muted">{x.talk.better_vi}</div></div>}
          {!!x.talk?.errors?.length && <ul className="small call-errs">{x.talk.errors.map((e, k) => <li key={k}><s>{e.wrong}</s> → <b>{e.right}</b> <span className="muted">· {e.why}</span></li>)}</ul>}
          {x.talk?.feedback_vi && <p className="small muted m-0">🐾 {x.talk.feedback_vi}</p>}
          {!x.talk && !x.wait && <p className="small muted m-0">⚠️ Chưa chấm được (AI bận).</p>}
        </details>))}</div>}
      <div className="row gap wrap">
        <button className="btn big" onClick={() => setPhase('start')}>📞 Gọi lại</button>
        <button className="btn ghost big" onClick={() => go('home')}>🏠 Về trang chủ</button>
      </div>
    </div>
  );

  // ---------- màn hình cuộc gọi ----------
  const s = steps.current[at.current], p2Card = mode === 'test' && part.current === '2' && (st === 'prep' || (s?.k === 'ask' && s.part === '2') || (s?.k === 'say' && s.l.en.startsWith('Here')));
  const mood: MaiMood = st === 'listen' ? 'listen' : st === 'think' ? 'think' : st === 'err' ? 'huh' : st === 'ready' ? 'happy' : 'normal';
  const talking = st === 'speak' && (busy || !voice);
  const status = st === 'speak' ? 'đang nói…' : st === 'listen' ? 'đang nghe…' : st === 'think' ? 'đang nghĩ…' : st === 'prep' ? 'chờ bạn chuẩn bị' : st === 'err' ? 'mất tín hiệu' : 'đến lượt bạn';
  const asked = turns.current.length, nAsk = steps.current.filter((x) => x.k === 'ask' && x.part === part.current).length;
  const lisSec = st === 'listen' ? Math.max(0, (now - lis0) / 1000) : 0;
  const canMic = !!SR || CAN_RECORD;
  return (
    <div className={'call-card st-' + st + (p2Card ? ' p2' : '')}>
      <div className="call-top">
        <span className="call-dot" /> <b>Mèo Mai</b> <span className="muted small">{status}</span>
        <span className="call-time">{mmss((now - t0) / 1000)}</span>
      </div>
      <div className="call-meta small">{mode === 'test' ? <>🎓 Part {part.current}{part.current !== '2' && nAsk ? ` · câu ${Math.min(nAsk, turns.current.filter((x) => x.part === part.current).length + 1)}/${nAsk}` : ''}</> : <>💬 {topic.title} · lượt {Math.min(CHAT_TURNS, asked + 1)}/{CHAT_TURNS}</>}</div>
      <div className="call-stage">
        <div className="call-halo" aria-hidden />
        <MeoMai mood={mood} talking={talking} className="call-cat" />
      </div>
      {p2Card ? <CueCard t={topic} /> : null}
      {st === 'prep' && (
        <div className="call-prep">
          <div className="row between"><b>⏱ Chuẩn bị: {mmss(prepLeft)}</b><button className="btn ghost sm" onClick={() => setPrepLeft(0)}>Sẵn sàng rồi</button></div>
          <div className="bar"><i style={{ width: `${(prepLeft / (fast ? 3 : 60)) * 100}%` }} /></div>
          <textarea className="ans" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi vài TỪ KHOÁ (không viết cả câu)… Thi thật cũng được ghi nháp như vậy." />
        </div>
      )}
      {st !== 'prep' && line.en && (
        <div className="call-sub" aria-live="polite">
          <p className="en m-0">{line.en}</p>
          {showVi && line.vi && <p className="vi m-0">{line.vi}</p>}
          <div className="row gap call-sub-btn">
            {line.vi && <button className="btn ghost sm" onClick={() => setShowVi(!showVi)}>{showVi ? 'Ẩn dịch' : '🇻🇳 Dịch'}</button>}
            {voice && st === 'ready' && <button className="btn ghost sm" onClick={replay}>🔁 Nghe lại</button>}
          </div>
        </div>
      )}
      {(st === 'listen' || live) && <div className="call-me small"><span className="muted">🎤 Bạn:</span> {live || '…'}</div>}
      {st === 'think' && <div className="call-wait small" role="status"><span className="spin" /> Mèo Mai đang nghĩ…</div>}
      {err && <div className="call-err small" role="alert">{err}
        {st === 'err' && <div className="row gap wrap mt-2">
          {errLogin ? <button className="btn sm" onClick={() => login()}>🔑 Đăng nhập Google</button> : <button className="btn sm" onClick={() => void think(tok.current)}>🔁 Thử lại</button>}
          <button className="btn ghost sm" onClick={skip}>⏭ Câu khác</button>
        </div>}</div>}
      <nav className="call-ctl" aria-label="Điều khiển cuộc gọi">
        <button className={'call-tg' + (voice ? '' : ' off')} aria-pressed={!voice} onClick={toggleVoice} title={voice ? 'Tắt tiếng (chỉ phụ đề)' : 'Bật tiếng'}>{voice ? '🔊' : '🔇'}<small>{voice ? 'Tiếng' : 'Phụ đề'}</small></button>
        <button className={'call-tg' + (slow ? ' on' : '')} aria-pressed={slow} onClick={() => setSlow(!slow)} title="Mèo Mai nói chậm">🐢<small>Chậm</small></button>
        <button ref={mic} className={'call-mic' + (st === 'listen' ? ' rec' : st === 'ready' ? ' go' : '')} disabled={!canMic || !(st === 'ready' || st === 'listen' || (st === 'speak' && s?.k === 'ask'))} onClick={() => void onMic()} aria-label={st === 'listen' ? 'Dừng nói' : 'Trả lời'}>
          {st === 'listen' ? '⏹' : '🎤'}
        </button>
        <button className="call-end" onClick={finish} title="Kết thúc cuộc gọi"><span className="hang">📞</span><small>Kết thúc</small></button>
      </nav>
      <div className="call-hint small muted">
        {!canMic ? 'Trình duyệt này không dùng được micro. Hãy mở bằng Chrome / Edge.'
          : st === 'listen' ? (s?.k === 'ask' && s.part === '2' ? `⏺ ${mmss(lisSec)} / 2:00 · nói xong bấm ⏹` : 'Nói xong thì im lặng hoặc bấm ⏹')
            : st === 'ready' ? 'Chạm 🎤 để trả lời' : st === 'speak' && s?.k === 'ask' ? 'Chạm 🎤 để trả lời luôn' : '\u00a0'}
      </div>
    </div>
  );
}

/** Thẻ đề Part 2 trình bày y như đề thi thật */
function CueCard({ t }: { t: TTopic }) {
  const pts = t.points.filter((p) => !/^and /i.test(p)), ex = t.points.find((p) => /^and /i.test(p));
  return (
    <div className="call-cue">
      <b>{t.cue}</b>
      <div className="mt-1">You should say:</div>
      <ul>{pts.map((p) => <li key={p}>{p}</li>)}</ul>
      {ex && <div>{ex}</div>}
    </div>
  );
}

function StartCard({ mode, setMode, ti, setTi, onStart }: { mode: Mode; setMode: (m: Mode) => void; ti: number; setTi: (n: number) => void; onStart: () => void }) {
  const guest = Cloud.configured && Cloud.resolved && !Cloud.user;
  return (
    <div className="call-start">
      <div className="pagehead"><h2>📞 Gọi Mèo Mai</h2></div>
      <div className="card call-hello">
        <MeoMai mood="happy" size={110} className="call-cat-sm" />
        <div><b>Meo~ Mình là Mèo Mai 🐾</b><p className="small muted m-0">Gọi cho mình để luyện nói tiếng Anh như nói chuyện thật. Bấm 🎤 để trả lời, nói xong im lặng là mình nghe.</p></div>
      </div>
      <div className="call-modes">
        <button className={'call-mode' + (mode === 'chat' ? ' on' : '')} aria-pressed={mode === 'chat'} onClick={() => setMode('chat')}><span className="ic">💬</span><b>Trò chuyện</b><small>~{CHAT_TURNS} lượt hỏi đáp · Mèo Mai đáp lại theo ý bạn</small></button>
        <button className={'call-mode' + (mode === 'test' ? ' on' : '')} aria-pressed={mode === 'test'} onClick={() => setMode('test')}><span className="ic">🎓</span><b>Thi thử Speaking</b><small>Part 1 (4 câu) → Part 2 (1 phút chuẩn bị, nói 1–2 phút) → Part 3 (3 câu)</small></button>
      </div>
      <div className="card">
        <div className="row between"><b>Chủ đề</b><button className="btn ghost sm" onClick={() => setTi((ti + 1 + Math.floor(Math.random() * (TEACHER_TOPICS.length - 1))) % TEACHER_TOPICS.length)}>🎲 Ngẫu nhiên</button></div>
        <div className="call-topics">{TEACHER_TOPICS.map((t, i) => <button key={t.n} className={'call-topic' + (i === ti ? ' on' : '')} aria-pressed={i === ti} onClick={() => setTi(i)}>{t.icon} {t.vi}</button>)}</div>
      </div>
      {guest && <div className="call-err small">🔐 Mèo Mai cần bạn <b>đăng nhập</b> để nghe và chấm câu trả lời. <button className="btn sm ml-1" onClick={() => login()}>🔑 Đăng nhập</button></div>}
      <p className="small muted m-0">🎧 Nên đeo tai nghe để micro không thu lại giọng Mèo Mai.</p>
      <button className="btn big call-go" onClick={onStart}>📞 Bắt đầu gọi</button>
    </div>
  );
}
