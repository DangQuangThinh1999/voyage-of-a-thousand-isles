import { gapOk } from '../lib/answer';
// Bộ khung câu hỏi IELTS dùng chung: 📝 Đề IELTS (luyện từng phần) và 🏁 Thi thử đầy đủ.
import { SpeechAnalysis } from './SpeechAnalysis';
import { aiFetch } from '../lib/ai';
import { onStopSpeaking, setLongMode, speak, track } from '../lib/speech';
import { preloadVoice, speakScriptAI, voiceErr } from '../lib/voiceAI';
import { useEffect, useState } from 'react';
import { LoadBar } from './Progress';

export type PartKey = 'L1' | 'L2' | 'L3' | 'L4' | 'R1' | 'R2' | 'R3' | 'W1' | 'W2' | 'S';
export interface Q { n: number; type: 'gap' | 'mcq' | 'tfng' | 'ynng' | 'match' | 'heading'; q: string; options?: string[]; answer: string; evidence?: string; why_vi: string }
export interface Group { range: string; instructions: string; heading?: string; options?: string[]; map?: { cells: { r: number; c: number; label: string }[] } }
export interface Test {
  title: string; context?: string; accent?: string; groups?: Group[]; questions?: Q[];
  script?: { who: string; g: 'f' | 'm'; text: string }[]; passage?: { label: string; text: string }[];
  task?: string; chart?: { kind: 'bar' | 'line' | 'pie' | 'table'; title: string; unit?: string; labels: string[]; series: { name: string; values: number[] }[] }; model?: string;
  part1?: string[]; cue?: { topic: string; points: string[]; follow?: string }; part3?: string[];
}
export const PARTS: { k: PartKey; sk: string; name: string; info: string; min: number }[] = [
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
export { bandOf, BAND_L, BAND_R } from '../lib/band';
export const letter = (opt: string) => opt.trim().match(/^([A-Za-z]{1,4})[ .)]/)?.[1] || opt.trim();
/** instr = hướng dẫn của nhóm câu (giới hạn số từ) */
export const right = (q: Q, v?: string, instr = '') => {
  if (!v) return false;
  if (q.type === 'gap') return gapOk(q.answer, v, instr);
  if (q.type === 'tfng' || q.type === 'ynng') return v === q.answer.trim().toLowerCase();
  return v.trim().toLowerCase() === letter(q.answer).toLowerCase();
};
export const KEY0 = 'ht.ielts.test.v1';
/** Hướng dẫn của nhóm chứa câu n (để biết giới hạn số từ) */
export const instrOf = (T: Pick<Test, 'groups'> | undefined, n: number) => (T?.groups || []).find((g) => { const [a, b] = g.range.split(/[–-]/).map((x) => +x.trim()); return n >= a && n <= (b || a); })?.instructions || '';

export function Chart({ c }: { c: NonNullable<Test['chart']> }) {
  const W = 340, H = 200, P = 34, max = Math.max(1, ...c.series.flatMap((s) => s.values)) * 1.1, COL = ['#22d3ee', '#a78bfa', '#fbbf24', '#f472b6'];
  const x = (i: number) => P + (i + 0.5) * ((W - P - 8) / c.labels.length), y = (v: number) => H - 22 - (v / max) * (H - 40);
  const bw = (W - P - 8) / c.labels.length / (c.series.length + 1);
  const cap = <figcaption>{c.title}{c.unit ? ` (${c.unit})` : ''}</figcaption>;
  if (c.kind === 'table') return (
    <figure className="ie-chart">{cap}
      <table className="ie-table"><thead><tr><th />{c.labels.map((l) => <th key={l}>{l}</th>)}</tr></thead>
        <tbody>{c.series.map((s) => <tr key={s.name}><th>{s.name}</th>{s.values.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody></table>
    </figure>
  );
  if (c.kind === 'pie') {
    const PC = [...COL, '#34d399', '#fb923c', '#94a3b8', '#f87171'];
    const arc = (a0: number, a1: number, r = 60) => { const p = (a: number) => `${70 + r * Math.sin(a)},${70 - r * Math.cos(a)}`; return `M70,70 L${p(a0)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`; };
    return (
      <figure className="ie-chart">{cap}
        <div className="row wrap" style={{ justifyContent: 'center', gap: 12 }}>{c.series.map((s) => {
          const tot = s.values.reduce((a, v) => a + v, 0) || 1; let a0 = 0;
          return <div key={s.name} style={{ textAlign: 'center' }}><svg viewBox="0 0 140 140" style={{ width: 140 }}>{s.values.map((v, i) => { const a1 = a0 + (v / tot) * 2 * Math.PI, d = arc(a0, Math.min(a1, a0 + 2 * Math.PI - 1e-4)); a0 = a1; return <path key={i} d={d} fill={PC[i % PC.length]}><title>{`${c.labels[i]}: ${v}${c.unit === '%' ? '%' : ''}`}</title></path>; })}</svg><div className="small">{s.name}</div></div>;
        })}</div>
        <div className="ie-legend">{c.labels.map((l, i) => <span key={l}><i style={{ background: PC[i % PC.length] }} />{l}{c.series.length === 1 ? `: ${c.series[0].values[i]}${c.unit === '%' ? '%' : ''}` : ''}</span>)}</div>
      </figure>
    );
  }
  return (
    <figure className="ie-chart">{cap}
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

export function Answer({ q, g, v, set, done }: { q: Q; g?: Group; v?: string; set: (x: string) => void; done: boolean }) {
  const tf = q.type === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : q.type === 'ynng' ? ['YES', 'NO', 'NOT GIVEN'] : null;
  const opts = q.type === 'mcq' ? q.options || [] : q.type === 'match' || q.type === 'heading' ? g?.options || q.options || [] : [];
  if (q.type === 'gap') return <input className="ans ie-gap" value={v || ''} disabled={done} onChange={(e) => set(e.target.value)} placeholder={`${q.n}`} spellCheck={false} autoCapitalize="off" />;
  if (tf) return <span className="ie-tf">{tf.map((o) => <button key={o} disabled={done} className={'chip2 ' + (v === o.toLowerCase() ? 'on' : '')} onClick={() => set(o.toLowerCase())}>{o}</button>)}</span>;
  if (q.type === 'mcq') return <div className="ie-mcq">{opts.map((o) => <label key={o}><input type="radio" disabled={done} checked={v === letter(o).toLowerCase()} onChange={() => set(letter(o).toLowerCase())} /> {o}</label>)}</div>;
  return <select className="ans ie-sel" disabled={done} value={v || ''} onChange={(e) => set(e.target.value)}><option value="">— chọn —</option>{opts.map((o) => <option key={o} value={letter(o).toLowerCase()}>{letter(o)}</option>)}</select>;
}

/** Gọi AI soạn 1 phần đề; ném lỗi nếu đề thiếu lời thoại/bài đọc/câu hỏi */
export async function fetchPart(k: PartKey, band?: string): Promise<Test> {
  const r = await aiFetch('/api/ielts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: k, band }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.title) throw new Error(d.msg || (r.status === 504 ? 'Máy chủ soạn đề quá lâu (hết giờ) — bấm Thử lại' : r.status === 429 ? 'Hết lượt AI, thử lại sau ít phút' : r.status === 503 ? 'AI đang quá tải, thử lại sau 1–2 phút' : `AI lỗi (mã ${r.status}) — bấm Thử lại`));
  const c = k[0], empty = (x?: unknown[]) => !x || !x.length;
  if ((c === 'L' && (empty(d.script) || empty(d.questions))) || (c === 'R' && (empty(d.passage) || empty(d.questions))) || (c === 'W' && !d.task) || (c === 'S' && empty(d.part1)))
    throw new Error('AI trả đề thiếu phần (không có lời thoại/câu hỏi) — bấm tạo lại nhé');
  return d;
}

/** Map/plan labelling: lưới 3×4, lối đi ngang giữa các hàng + lối đi dọc giữa, cổng chính ở dưới (khớp mô tả trong api/ielts.ts MAP) */
export function MapPlan({ m, title }: { m: NonNullable<Group['map']>; title?: string }) {
  const W = 90, H = 56, GAP = 26, X = (c: number) => 16 + c * 95 + (c >= 2 ? 30 : 0), Y = (r: number) => 30 + r * (H + GAP);
  const vx = X(1) + W, vw = X(2) - vx, bottom = Y(2) + H + 14;
  return (
    <figure className="ie-chart ie-map">
      <svg viewBox={`0 0 ${X(3) + W + 16} ${bottom + 34}`} role="img" aria-label={title || 'Map'}>
        <rect x="6" y="20" width={X(3) + W + 4} height={bottom - 20} rx="8" fill="#f4f1e8" stroke="#999" />
        {[0, 1].map((r) => <rect key={r} x="6" y={Y(r) + H + 2} width={X(3) + W + 4} height={GAP - 4} fill="#ddd" />)}
        <rect x={vx + 2} y="20" width={vw - 4} height={bottom - 20} fill="#ddd" />
        <text x={vx + vw / 2} y={bottom + 24} textAnchor="middle" fontSize="12" fontWeight="700" fill="#333">▲ Main entrance</text>
        <text x={X(3) + W + 2} y="14" textAnchor="end" fontSize="12" fontWeight="700" fill="#333">N ↑</text>
        {m.cells.map((x) => {
          const L = /^[A-H]$/.test(x.label.trim()), cx = X(x.c) + W / 2, cy = Y(x.r) + H / 2, w = x.label.split(' ');
          const lines = L || x.label.length <= 12 ? [x.label] : [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')];
          return (
            <g key={x.r + '-' + x.c}>
              <rect x={X(x.c)} y={Y(x.r)} width={W} height={H} rx="4" fill={L ? '#fff' : '#e8f0e0'} stroke="#555" />
              {L ? <><circle cx={cx} cy={cy} r="14" fill="#fff" stroke="#222" strokeWidth="1.5" /><text x={cx} y={cy + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#111">{x.label}</text></>
                : lines.map((t, i) => <text key={i} x={cx} y={cy + 4 + (i - (lines.length - 1) / 2) * 14} textAnchor="middle" fontSize="11.5" fill="#222">{t}</text>)}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Các nhóm câu hỏi "Questions x–y" + lời dặn + đáp án/giải thích sau khi nộp */
export function QGroups({ T, ans, setAns, done }: { T: Test; ans: Record<number, string>; setAns: (a: Record<number, string>) => void; done: boolean }) {
  const qs = T.questions || [];
  const groupOf = (n: number) => T.groups?.find((g) => { const [a, b] = g.range.split(/[–-]/).map((x) => +x.trim()); return n >= a && n <= (b || a); });
  return (
    <>
      {(T.groups || [{ range: '', instructions: '' }]).map((g, gi) => {
        const [a, b] = g.range.split(/[–-]/).map((x) => +x.trim());
        const inG = g.range ? qs.filter((q) => q.n >= a && q.n <= (b || a)) : qs;
        return (
          <section key={gi} className="card ie-group">
            {g.range && <b className="ie-range">Questions {g.range}</b>}
            <p className="ie-instr">{g.instructions}</p>
            {g.heading && <h4 className="ie-h">{g.heading}</h4>}
            {g.map?.cells?.length ? <MapPlan m={g.map} title={g.heading} /> : null}
            {!g.map && g.options && g.options.length > 0 && <div className="ie-box">{g.options.map((o) => <div key={o}>{o}</div>)}</div>}
            {inG.map((q) => {
              const v = ans[q.n], ok1 = right(q, v, g.instructions);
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
    </>
  );
}

/** Transcript sau khi nộp bài, chạm 🔍 phân tích câu nói */
export function Transcript({ T, title = '📜 Transcript · chạm để phân tích câu nói' }: { T: Test; title?: string }) {
  if (!T.script) return null;
  return <section className="card"><h3 className="m-0">{title}</h3>{T.script.map((l, i) => <details key={i} className="ie-line"><summary><b>{l.who}:</b> {l.text}</summary><SpeechAnalysis text={l.text} role={{ g: l.g, lang: 'en-GB' }} compact /></details>)}</section>;
}

/** Phát băng 1 phần (giọng AI chuẩn IELTS, lỗi thì dùng giọng máy) */
/** Cả bài là 1 lần phát (khoá nút suốt bài); bấm Dừng thì dừng hẳn, không đọc tiếp câu sau. */
/** Người học tự đọc câu hỏi trên màn hình, sẵn sàng thì bấm play → phát hội thoại ngay */
export function playPart(T: Test): Promise<void> {
  const my = ++playSeq; setLongMode(true);
  return track((async () => {
    try {
      const ok = await speakScriptAI((T.script || []).map((l) => ({ text: l.text, g: l.g })), T.accent || 'British');
      if (!ok && my === playSeq) for (const l of T.script || []) { if (my !== playSeq) break; await speak(l.text, false, { g: l.g, lang: 'en-GB' }); }
    } finally { if (my === playSeq) setLongMode(false); }
  })());
}
let playSeq = 0;
onStopSpeaking(() => { playSeq++; setLongMode(false); });

/** Tải trước âm thanh của các phần nghe; chưa xong thì chưa cho làm bài. ai = false nếu giọng AI lỗi (dùng giọng máy) */
export function useAudioReady(tests: (Test | undefined)[]) {
  const [st, setSt] = useState({ ready: false, done: 0, total: 0, ai: true, err: '' });
  const key = tests.map((t) => t?.title || '').join('|');
  useEffect(() => {
    let live = true; const list = tests.filter((t): t is Test => !!t?.script?.length);
    if (!list.length) { setSt({ ready: true, done: 0, total: 0, ai: true, err: '' }); return; }
    setSt({ ready: false, done: 0, total: 0, ai: true, err: '' });
    (async () => {
      let base = 0, total = 0, ai = true;
      for (const t of list) {
        const ok = await preloadVoice(t.script!.map((l) => ({ text: l.text, g: l.g })), t.accent || 'British', (d, n) => { if (!live) return; if (d === 0) total += n; setSt({ ready: false, done: base + d, total, ai, err: '' }); });
        if (!ok) { ai = false; break; }
        base = total;
      }
      if (live) setSt({ ready: true, done: total, total, ai, err: ai ? '' : voiceErr() });
    })();
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
}

/** Thanh tiến trình tải âm thanh */
export function AudioLoading({ s }: { s: { done: number; total: number } }) {
  return <section className="card"><LoadBar label={`🎧 Đang tải âm thanh bài nghe${s.total ? ` (${s.done}/${s.total} đoạn)` : ''} — tải xong mới làm bài được`} est={Math.max(8, (s.total - s.done) * 15)} pct={s.total ? Math.max(3, (s.done / s.total) * 100) : undefined} /></section>;
}
