import { useEffect, useRef, useState, useMemo } from 'react';
import { useRouteNum, useRouteParam } from '../lib/route';
import { Dropdown } from '../components/Dropdown';
import { AudioButton } from '../components/AudioButton';
import { TapText } from '../components/TapText';
import { Bar, Section } from '../components/ui';
import { GenBar } from '../components/GenBar';
import type { GenItem } from '../lib/gen';
import { LEVELS, UNITS, type Pair, type Question } from '../data';
import { tallySkill, type Progress } from '../lib/progress';
import { speak, stopSpeaking, scriptRoles, stripSpeaker } from '../lib/speech';
import { norm } from '../lib/text';
import { useGenPref } from '../state/prefs';
import { PracticeBar } from '../components/PracticeBar';
import { Cast } from '../components/Cast';
import { DailyReading } from '../components/DailyReading';
import { Library } from '../components/Library';
import { speakLineAI, speakScriptAI } from '../lib/voiceAI';
import { ListenLadder } from '../components/ListenLadder';
import { DdLibrary } from '../components/DdLessons';
import { SpeechAnalysis } from '../components/SpeechAnalysis';
import { lazy, Suspense } from 'react';
import { LoadBar } from '../components/Progress';
import { Pills } from '../components/ui';
const IeltsTest = lazy(() => import('./IeltsTest'));
import { addXP, app, go, save, tab as goTab, useApp } from '../state/store';

export const SKILLS: [key: string, icon: string, name: string, color: string][] = [
  ['listen', '🎧', 'Nghe', '#38bdf8'], ['read', '📖', 'Đọc', '#a78bfa'], ['write', '✍️', 'Viết', '#f472b6'], ['speak', '🗣️', 'Nói', '#34d399'], ['grammar', '📐', 'Ngữ pháp', '#fbbf24'],
];
/** Độ chính xác từng kỹ năng (0..1) và số lượt */
/** Gồm cả điểm các buổi 🎯 Lộ trình 1-1 đã xong: mỗi buổi = 10 lượt (Nghe l, Nói s, Ngữ pháp g; Viết = 1 − lỗi/10 từ) */
export function skillStats(P: Progress) {
  const plan: Record<string, [number, number, number]> = {};
  const add = (k: string, pct: number) => { const v = plan[k] || (plan[k] = [0, 0, 0]); v[0] += Math.max(0, Math.min(100, pct)) / 10; v[1] += 10; v[2]++; };
  for (const r of Object.values(P.planR || {})) {
    if (!r?.d) continue;
    if (typeof r.l === 'number') add('listen', r.l);
    if (typeof r.s === 'number') add('speak', r.s);
    if (typeof r.g === 'number') add('grammar', r.g);
    if (r.w && r.w.e >= 0 && r.w.n > 0) add('write', (1 - r.w.e / Math.max(1, r.w.n / 10)) * 100);
  }
  return SKILLS.map(([k, ic, name, color]) => {
    const [o0, n0] = (P.sk || {})[k] || [0, 0], [o1, n1, days] = plan[k] || [0, 0, 0], ok = o0 + o1, n = n0 + n1;
    return { k, ic, name, color, ok: Math.round(ok), n, days, acc: n ? ok / n : 0 };
  });
}

/** Bộ đọc hiểu: đoạn văn chạm-tra-từ, câu hỏi có giải thích câu chứa đáp án */
export interface Extra { why?: string[]; ev?: string[]; vocab?: { w: string; ipa: string; vi: string }[]; title?: string }
function VocabBox({ vocab }: { vocab?: Extra['vocab'] }) {
  if (!vocab || !vocab.length) return null;
  return <Section><b>📗 Từ vựng đáng học trong bài</b><div className="vgrid">{vocab.map((v) => <div key={v.w} className="vchip"><b>{v.w}</b> <AudioButton text={v.w} className="icon xs" /><span className="muted small">{v.ipa}</span><span className="small">{v.vi}</span></div>)}</div></Section>;
}
function ReadingTutor({ text, questions, why, ev, vocab, title }: { text: Pair[]; questions: Question[] } & Extra) {
  const [vi, setVi] = useState(false);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const evidence = (q: Question) => {
    const keys = norm(q[0] + ' ' + q[2][q[3]]).split(' ').filter((w) => w.length > 3);
    let best = 0, bi = 0;
    text.forEach(([en], i) => { const s = norm(en); const c = keys.filter((k) => s.includes(k)).length; if (c > best) { best = c; bi = i; } });
    return text[bi];
  };
  return (
    <>
      <Section>
        {title && <h3 className="m-0 mb-1">{title}</h3>}
        <div className="flex items-center justify-between"><b>📖 Đoạn văn</b><label className="small"><input type="checkbox" checked={vi} onChange={(e) => setVi(e.target.checked)} /> Hiện dịch</label></div>
        <p className="muted small">Chạm vào từ bất kỳ để xem nghĩa, từ loại và phiên âm. Bấm 🔊 để nghe từng câu.</p>
        {text.map(([en, v], i) => (
          <div key={i} className="rline"><AudioButton text={en} className="icon xs" /><div><TapText text={en} />{vi && <div className="muted small">{v}</div>}</div></div>
        ))}
      </Section>
      <Section>
        <b>❓ Câu hỏi</b>
        {questions.map((q, qi) => {
          const p = picks[qi], ans = p !== undefined;
          return (
            <div key={qi} className="mt-3">
              <div className="font-bold">{qi + 1}. {q[0]}</div>{ans && <div className="muted small">🇻🇳 {q[1]}</div>}
              <div className="opts">{q[2].map((o, i) => (
                <button key={o} disabled={ans} className={`opt ${ans ? (i === q[3] ? 'right' : i === p ? 'wrong' : 'dim') : ''}`}
                  onClick={() => { setPicks({ ...picks, [qi]: i }); tallySkill(app.P, 'read', i === q[3]); if (i === q[3]) addXP(1); else save(); }}>{o}</button>
              ))}</div>
              {ans && <p className="fixbox small">🔎 <b>Câu chứa đáp án:</b> “{ev && ev[qi] ? ev[qi] : evidence(q)[0]}”{!ev && <><br /><span className="muted">{evidence(q)[1]}</span></>}{why && why[qi] && <><br />💬 {why[qi]}</>}</p>}
            </div>
          );
        })}
      </Section>
      <VocabBox vocab={vocab} />
    </>
  );
}

/** Trình phát bài nghe: câu đang đọc sáng lên, phát lại từng câu, tốc độ, ẩn/hiện chữ, điền từ, câu hỏi */
function ListeningTutor({ script, questions, gaps, why, ev, vocab, title }: { script: Pair[]; questions: Question[]; gaps: [string, string, string][] } & Extra) {
  const [cur, setCur] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [hide, setHide] = useState(true);
  const [slow, setSlow] = useState(false), [loop, setLoop] = useState(false), loopR = useRef(false);
  loopR.current = loop;
  const [gapIn, setGapIn] = useState<Record<number, string>>({});
  const [gapOk, setGapOk] = useState<Record<number, boolean>>({});
  const [picks, setPicks] = useState<Record<number, number>>({});
  const stop = useRef(false), roles = useMemo(() => scriptRoles(script.map((s) => s[0])), [script]);
  const aiLines = useMemo(() => script.map((s, i) => ({ text: stripSpeaker(s[0]), g: roles[i].g })), [script, roles]);
  useEffect(() => () => { stop.current = true; stopSpeaking(); }, []);
  async function playAll(from = 0) {
    stop.current = false; setPlaying(true);
    // nghe cả bài từ đầu ở tốc độ thường: giọng AI chuẩn IELTS (2 giọng, trọng âm, nối âm); không được thì đọc từng câu như cũ
    // giọng chuẩn đọc cả bài 1 file; câu đang đọc sáng lên theo đúng thời điểm trong file; chậm = cùng file phát 0.7×
    {
      let ok = true, f = from;
      do { ok = await speakScriptAI(aiLines, '', undefined, slow ? 0.7 : 1, { from: f, onLine: (i) => { if (!stop.current) setCur(i); } }); f = 0; if (ok && loopR.current && !stop.current) await new Promise((r) => setTimeout(r, 1200)); } while (ok && loopR.current && !stop.current);
      if (ok) { setPlaying(false); if (!stop.current) setCur(-1); return; }
    }
    do {
      for (let i = from; i < script.length && !stop.current; i++) { setCur(i); await speak(stripSpeaker(script[i][0]), slow, roles[i]); }
      from = 0;
      if (loopR.current && !stop.current) await new Promise((r) => setTimeout(r, 1200)); // nghỉ 1 chút rồi nghe lại từ đầu
    } while (loopR.current && !stop.current);
    setPlaying(false); if (!stop.current) setCur(-1);
  }
  const pause = () => { stop.current = true; stopSpeaking(); setPlaying(false); };
  return (
    <>
      <Section className="player">
        {title && <h3 className="m-0 mb-2">🎧 {title}</h3>}
        <Cast lines={script.map((l) => l[0])} accent="" />
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn" onClick={() => (playing ? pause() : playAll(Math.max(0, cur)))}>{playing ? '⏸ Dừng' : '▶️ Nghe cả bài'}</button>
          <button className={loop ? 'btn sm' : 'btn ghost sm'} title="Nghe đi nghe lại liên tục" onClick={() => setLoop(!loop)}>{loop ? '🔁 Đang lặp' : '🔁 Lặp lại'}</button>
          <button className={slow ? 'btn sm' : 'btn ghost sm'} onClick={() => setSlow(!slow)}>{slow ? '🐢 Chậm' : '⚡ Bình thường'}</button>
          <button className="btn ghost sm" onClick={() => setHide(!hide)}>{hide ? '👁 Hiện chữ' : '🙈 Ẩn chữ'}</button>
          <span className="muted small">Nghe trước khi xem chữ. Bấm vào một câu để nghe lại câu đó.</span>
        </div>
        <div className="wave">{Array.from({ length: 72 }, (_, k) => { const li = Math.floor((k * script.length) / 72); return <i key={k} className={li < cur ? 'done' : li === cur ? 'on' : ''} style={{ height: 6 + ((k * 53) % 31) }} />; })}</div>
        <div className="lines">
          {script.map(([en, v], i) => (
            <button key={i} className={`line ${i === cur ? 'on' : ''}`} onClick={() => { pause(); setCur(i); speakLineAI(aiLines, '', i, slow ? 0.7 : 1).then((ok) => { if (!ok) speak(stripSpeaker(en), slow, roles[i]); }); }}>
              <span className="dot" />
              <span className="flex-1 text-left">{hide && i !== cur ? <span className="blur">{en}</span> : <>{en}{!hide && <span className="muted small block">{v}</span>}</>}</span>
            </button>
          ))}
        </div>
        {cur >= 0 && !playing && <div className="mt-2"><div className="small muted">🔍 Câu {cur + 1} khi nói tự nhiên:</div><SpeechAnalysis text={stripSpeaker(script[cur][0])} role={roles[cur]} compact /></div>}
      </Section>
      {gaps.length > 0 && (
        <Section>
          <b>✍️ Nghe và điền từ còn thiếu</b>
          {gaps.map(([s, a, v], i) => (
            <div key={i} className="mt-2">
              <div>{s.replace('____', '_____')} <AudioButton text={s.replace('____', a.split('|')[0])} className="icon xs" /></div>
              <div className="flex gap-2 mt-1">
                <input className="ans" placeholder="Từ còn thiếu…" value={gapIn[i] || ''} disabled={gapOk[i] !== undefined} onChange={(e) => setGapIn({ ...gapIn, [i]: e.target.value })} />
                {gapOk[i] === undefined && <button className="btn sm" onClick={() => { const ok = a.split('|').some((x) => norm(x) === norm(gapIn[i] || '')); setGapOk({ ...gapOk, [i]: ok }); tallySkill(app.P, 'listen', ok); if (ok) addXP(1); else save(); }}>Kiểm tra</button>}
              </div>
              {gapOk[i] !== undefined && <p className={gapOk[i] ? 'okc' : 'badc'}>{gapOk[i] ? '✅ Đúng' : `❌ Đáp án: ${a.split('|').join(' / ')}`}</p>}
              {gapOk[i] !== undefined && <div className="muted small">🇻🇳 {v}</div>}
            </div>
          ))}
        </Section>
      )}
      <Section>
        <b>❓ Câu hỏi bài nghe</b>
        {questions.map((q, qi) => {
          const p = picks[qi], ans = p !== undefined;
          return (
            <div key={qi} className="mt-3">
              <div className="font-bold">{qi + 1}. {q[0]}</div>
              <div className="opts">{q[2].map((o, i) => (
                <button key={o} disabled={ans} className={`opt ${ans ? (i === q[3] ? 'right' : i === p ? 'wrong' : 'dim') : ''}`}
                  onClick={() => { setPicks({ ...picks, [qi]: i }); tallySkill(app.P, 'listen', i === q[3]); if (i === q[3]) addXP(1); else save(); }}>{o}</button>
              ))}</div>
              {ans && <p className="fixbox small">{ev && ev[qi] && <>🔎 “{ev[qi]}”<br /></>}💬 {why && why[qi] ? why[qi] : q[1]}</p>}
            </div>
          );
        })}
      </Section>
      <VocabBox vocab={vocab} />
    </>
  );
}

/** Chuyển bài AI sang dạng hiển thị của bộ đọc / nghe */
type Q = { q: string; q_vi: string; options: string[]; answer: number; evidence: string; why_vi: string };
const qs = (list: Q[]): Question[] => list.map((q) => [q.q, q.q_vi, q.options, Math.max(0, Math.min(q.options.length - 1, q.answer))]);
function fromAI(it: GenItem) {
  const d = it.data, L: Q[] = d.questions || [];
  return { title: d.title, text: (d.passage || []).map((s: { en: string; vi: string }) => [s.en, s.vi] as Pair), questions: qs(L), why: L.map((q) => q.why_vi), ev: L.map((q) => q.evidence), vocab: d.vocab };
}
function fromAIListen(it: GenItem) {
  const d = it.data, L: Q[] = d.questions || [];
  return { title: d.title, script: (d.script || []).map((s: { en: string; vi: string }) => [s.en, s.vi] as Pair), questions: qs(L), why: L.map((q) => q.why_vi), ev: L.map((q) => q.evidence), vocab: d.vocab,
    gaps: (d.gaps || []).map((g: { sentence: string; answer: string; vi: string }) => [g.sentence.replace(/_{2,}/, '____'), g.answer, g.vi] as [string, string, string]) };
}

/** Bài đọc / nghe theo cấp: A1 (bài học tuần 1–4) + A2 → C2 */
const SETS = () => [
  ...UNITS.map((u) => ({ id: u.id, label: `A1 · ${u.emoji} ${u.title}`, read: { text: u.reading, questions: u.questions }, listen: { script: u.reading, questions: u.questions, gaps: [] as [string, string, string][] } })),
  ...LEVELS.map((L) => ({ id: L.id, label: `${L.cefr} · IELTS ${L.band} · ${L.reading.title}`, read: { text: L.reading.text, questions: L.reading.questions }, listen: { script: L.listening.script, questions: L.listening.questions, gaps: L.listening.gaps } })),
];

/** Tab Kỹ năng: kỹ năng yếu + luyện Đọc + luyện Nghe */
export function Skills() {
  const { P } = useApp();
  const [tab, setTab] = useRouteParam<'ladder' | 'lib' | 'news' | 'weak' | 'read' | 'listen' | 'dd'>('t', 'weak');
  const sets = SETS();
  const [ai, setAi] = useState<GenItem | null>(null), [{ src }] = useGenPref(), [fmt, setFmt0] = useState<'exam' | 'drill'>(() => (localStorage.getItem('ht.skills.fmt') as 'exam' | 'drill') || 'exam');
  const setFmt = (v: 'exam' | 'drill') => { setFmt0(v); localStorage.setItem('ht.skills.fmt', v); }; // nhớ chế độ → bấm thông báo 🔔 quay lại đúng chỗ
  const [si, setSi] = useRouteNum('s', 0);
  const st = skillStats(P), tried = st.filter((s) => s.n >= 5).sort((a, b) => a.acc - b.acc), weak = tried[0];
  const ACTION: Record<string, [string, () => void]> = {
    listen: ['Luyện nghe ngay', () => setTab('listen')], read: ['Luyện đọc ngay', () => setTab('read')],
    write: ['Viết bài có chấm', () => goTab('journal')], speak: ['Luyện nói IELTS', () => goTab('speak')], grammar: ['Học ngữ pháp', () => goTab('grammar')],
  };
  return (
    <>
      <PracticeBar />
      {tab === 'weak' && (
        <>
          <Section>
            <h3 className="m-0">Độ chính xác từng kỹ năng</h3>
            <p className="muted small">Tính từ các buổi 🎯 Lộ trình 1-1, bài luyện, bài kiểm tra. Kỹ năng thấp nhất là chỗ cần luyện thêm để đạt IELTS {P.settings.target}.</p>
            <div className="grid gap-3 mt-2">
              {st.map((s) => (
                <div key={s.k}>
                  <div className="flex justify-between text-sm font-bold"><span>{s.ic} {s.name}</span><span>{s.n ? `${Math.round(s.acc * 100)}%${s.days ? ` · ${s.days} buổi Lộ trình` : ''}${s.n - s.days * 10 > 0 ? ` · ${s.n - s.days * 10} câu luyện` : ''}` : <span className="muted">chưa có, {s.k === 'read' ? 'làm 1 bài Đọc' : 'học 1 buổi Lộ trình'} là có</span>}</span></div>
                  <Bar pct={s.acc * 100} color={s.color} />
                </div>
              ))}
            </div>
          </Section>
          {weak ? (
            <Section className="weakc">
              <h3 className="m-0">🔧 Cần cải thiện: {weak.ic} {weak.name} ({Math.round(weak.acc * 100)}%)</h3>
              <ul>
                {weak.k === 'listen' && <><li>Nghe cả bài với chữ ẩn, rồi mới bật chữ để so.</li><li>Nghe từng câu, chép lại (điền từ) rồi kiểm tra.</li><li>Học phiên âm của từ hay nghe nhầm.</li></>}
                {weak.k === 'read' && <><li>Đọc lướt câu hỏi trước, tìm từ khóa trong đoạn.</li><li>Chạm vào từ lạ để tra, ghi nhớ từ vào thẻ ôn.</li><li>Xem “câu chứa đáp án” sau mỗi câu để hiểu vì sao.</li></>}
                {weak.k === 'write' && <><li>Viết mỗi ngày 5–10 câu ở Nhật ký, bấm Chấm bài.</li><li>Học lại lỗi hay sai: chia động từ, a/an/the, số nhiều.</li><li>Dùng thêm từ nối: because, however, for example.</li></>}
                {weak.k === 'speak' && <><li>Nói theo mẫu câu giao tiếp mỗi ngày (shadowing).</li><li>Trả lời IELTS Part 1 dài 2–3 câu, có lý do và ví dụ.</li><li>Ghi âm, nghe lại giọng mình và sửa từ đỏ.</li></>}
                {weak.k === 'grammar' && <><li>Học 1 bài trong Thư viện ngữ pháp mỗi ngày.</li><li>Dùng Phân tích câu để kiểm tra câu bạn viết.</li><li>Luyện Từ loại: đoán loại từ và chọn dạng đúng.</li></>}
              </ul>
              <button className="btn" onClick={ACTION[weak.k][1]}>{ACTION[weak.k][0]} →</button>
            </Section>
          ) : <Section><p className="muted">Học 1 buổi 🎯 Lộ trình 1-1 (hoặc làm vài bài luyện) để app biết kỹ năng nào yếu nhất.</p><button className="btn" onClick={() => go('coach')}>▶ Học buổi hôm nay</button></Section>}
        </>
      )}
      {tab === 'news' && <DailyReading />}
      {tab === 'lib' && <Library />}
      {tab === 'ladder' && <ListenLadder />}
      {tab === 'dd' && <DdLibrary />}
      {(tab === 'read' || tab === 'listen') && <Pills id="sk-fmt" value={fmt} onChange={setFmt} items={[['exam', '📝 Theo format đề IELTS thật'], ['drill', '🎧 Luyện từng câu (chậm, lặp lại)']]} />}
      {(tab === 'read' || tab === 'listen') && fmt === 'exam' && <Suspense fallback={<LoadBar label="Đang mở" est={1} />}><IeltsTest only={tab === 'read' ? 'R' : 'L'} /></Suspense>}
      {(tab === 'read' || tab === 'listen') && fmt === 'drill' && (
        <>
          {src === 'ai' && <GenBar kind={tab === 'read' ? 'reading' : 'listening'} onItem={setAi} />}
          {src === 'lib' && <Section>
            <label className="small">Chọn bài theo trình độ:</label>
            <Dropdown className="w-full" label="Bài" value={si} onChange={setSi} options={sets.map((s, i) => ({ value: i, label: s.label.split(' · ').slice(1).join(' · ') || s.label, sub: s.label.split(' · ')[0] }))} />
          </Section>}
          {src === 'ai' && !(ai && ai.kind === (tab === 'read' ? 'reading' : 'listening')) ? <Section><p className="muted m-0">Bấm <b>✨ Tạo bài mới</b> để AI soạn bài theo mức độ và chủ đề bạn chọn.</p></Section>
          : src === 'ai' && ai && ai.kind === (tab === 'read' ? 'reading' : 'listening')
            ? (tab === 'read' ? <ReadingTutor key={ai.id} {...fromAI(ai)} /> : <ListeningTutor key={ai.id} {...fromAIListen(ai)} />)
            : (tab === 'read' ? <ReadingTutor key={'r' + si} {...sets[si].read} /> : <ListeningTutor key={'l' + si} {...sets[si].listen} />)}
        </>
      )}
    </>
  );
}

