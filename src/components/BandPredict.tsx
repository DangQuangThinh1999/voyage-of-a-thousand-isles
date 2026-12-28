// 📈 Dự đoán band: thẻ ở Thành tựu (4 kỹ năng + Overall + biểu đồ theo tuần + cách lên band) và dòng tóm tắt ở trang chủ.
// Số liệu từ lib/bandPredict.ts (thuần logic). Biểu đồ = SVG tự vẽ (không thêm thư viện): 4 đường kỹ năng theo thứ tự màu cố định,
// Overall màu chữ, đường mục tiêu nét đứt; rê/chạm để xem tuần; có nút xem dạng bảng.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { delta, predictBands, SKILL_VI, SKILLS, wkLabel, type Conf, type Prediction, type SkillK } from '../lib/bandPredict';
import type { Progress } from '../lib/progress';
import { addDays } from '../lib/util';
import { go, setParam, tab } from '../state/store';
import { openAct } from './PracticeBar';

const IC: Record<SkillK, string> = { L: '🎧', R: '📖', W: '✍️', S: '🗣️' };
const CONF_VI: Record<Conf, string> = { low: 'tin cậy thấp', medium: 'tin cậy vừa', high: 'tin cậy cao' };
const CONF_N: Record<Conf, number> = { low: 1, medium: 2, high: 3 };
const fmt = (b: number | null | undefined) => (b == null ? '–' : b.toFixed(1));
export const usePrediction = (P: Progress) => useMemo(() => predictBands(P), [P, P.updated]); // eslint-disable-line react-hooks/exhaustive-deps

/** ▲0.5 / ▼0.5 so với tuần trước (màu + mũi tên + chữ, không chỉ dựa vào màu) */
function Trend({ d, long }: { d: number | null; long?: boolean }) {
  if (d === null) return null;
  const tail = long ? ' so với tuần trước' : '';
  if (d === 0) return <span className="bp-trend">= {long ? 'giữ nguyên so với tuần trước' : 'như tuần trước'}</span>;
  return <span className={'bp-trend ' + (d > 0 ? 'up' : 'down')}>{d > 0 ? '▲' : '▼'}{Math.abs(d).toFixed(1)}{tail}</span>;
}

/** Gợi ý bước tiếp theo theo kỹ năng (chỉ mở các trang đã có) */
type Act = [label: string, run: () => void];
const speakSub = (t: string) => () => { go('speak'); setParam('t', t); };
const ACTIONS: Record<SkillK, Act[]> = {
  L: [['🎧 Làm 1 Part Listening đề IELTS', () => go('ielts')], ['📅 Học bài Lộ trình hôm nay (có nghe chép)', () => tab('coach')]],
  R: [['📖 Làm 1 Passage Reading đề IELTS', () => go('ielts')], ['📰 Đọc hiểu có giải thích', () => openAct('read')]],
  W: [['📝 Viết Task 1/Task 2 đề thật (AI chấm)', () => openAct('wexam')], ['📘 Xem Cẩm nang Task 2', () => openAct('guide')]],
  S: [['🎤 Nói Speaking đề thật (AI chấm)', speakSub('exam')], ['🧑‍🏫 Hỏi đáp với giám khảo AI', speakSub('ielts')]],
};
const WHY: Record<SkillK, string> = {
  L: 'Làm đề Nghe đúng format IELTS là bằng chứng mạnh nhất; nghe chép chỉ tính tối đa ~4.5.',
  R: 'Mỗi Passage đúng format IELTS giúp ước tính chính xác hơn nhiều so với bài luyện ngắn.',
  W: 'Bài viết được AI chấm theo 4 tiêu chí IELTS cho band sát nhất.',
  S: 'Câu trả lời được giám khảo AI chấm band giúp ước tính Nói đáng tin hơn.',
};

function Help({ pr }: { pr: Prediction }) {
  const k = pr.missing[0] || pr.weakest;
  if (!k) return null;
  const miss = pr.missing.length > 0, low = !miss && pr.cur.sk[k].conf === 'low';
  return (
    <div className="bp-help">
      <b>🚀 Làm sao để lên band?</b>
      <p className="small m-0">{miss
        ? <>Chưa có dữ liệu <b>{pr.missing.map((x) => SKILL_VI[x]).join(', ')}</b> nên chưa tính được Overall. Làm 1 bài {SKILL_VI[k]} trước nhé: {WHY[k]}</>
        : <>Kỹ năng thấp nhất lúc này là <b>{IC[k]} {SKILL_VI[k]} ~{fmt(pr.cur.sk[k].band)}</b>. {WHY[k]}</>}</p>
      <div className="bp-acts">
        {ACTIONS[k].map(([l, run]) => <button key={l} className="btn sm" onClick={run}>{l}</button>)}
        {low && <button className="btn sm ghost" onClick={() => go('mock')}>🏁 Thi thử IELTS để tăng độ tin cậy</button>}
      </div>
    </div>
  );
}

// ───────────── Biểu đồ đường theo tuần (SVG) ─────────────
type SerK = SkillK | 'O';
const SER: SerK[] = [...SKILLS, 'O'];
const SER_VI: Record<SerK, string> = { ...SKILL_VI, O: 'Overall' };
const valOf = (pr: Prediction, i: number, k: SerK) => (k === 'O' ? pr.weeks[i].overall : pr.weeks[i].sk[k].band);

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null), [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth))); ro.observe(el); setW(Math.round(el.clientWidth));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function Chart({ pr }: { pr: Prediction }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const [hi, setHi] = useState<number | null>(null);
  const n = pr.weeks.length, H = 230, padL = 30, padR = 88, padT = 12, padB = 26;
  const vals = pr.weeks.flatMap((_, i) => SER.map((k) => valOf(pr, i, k))).filter((v): v is number => v != null);
  const lo = Math.max(0, Math.floor(Math.min(...vals, pr.target) - 1)), top = Math.min(9, Math.ceil(Math.max(...vals, pr.target) + 0.5));
  const pw = Math.max(40, W - padL - padR), ph = H - padT - padB;
  const x = (i: number) => padL + (n === 1 ? pw / 2 : (i / (n - 1)) * pw), y = (v: number) => padT + (1 - (v - lo) / (top - lo)) * ph;
  const ticks = Array.from({ length: top - lo + 1 }, (_, i) => lo + i);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 46)))); // nhãn tuần không chồng nhau
  // đường: ngắt ở tuần không có số
  const path = (k: SerK) => { let d = '', pen = false; pr.weeks.forEach((_, i) => { const v = valOf(pr, i, k); if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; }); return d; };
  // nhãn cuối đường: giá trị ở điểm cuối có số, đẩy ra cho khỏi chồng (cách ≥ 13px)
  const ends = SER.map((k) => { let i = n - 1; while (i >= 0 && valOf(pr, i, k) == null) i--; return i < 0 ? null : { k, i, v: valOf(pr, i, k)!, ly: y(valOf(pr, i, k)!) }; }).filter(Boolean) as { k: SerK; i: number; v: number; ly: number }[];
  ends.sort((a, b) => a.ly - b.ly);
  for (let j = 1; j < ends.length; j++) if (ends[j].ly - ends[j - 1].ly < 13) ends[j].ly = ends[j - 1].ly + 13;
  const over = ends.length ? ends[ends.length - 1].ly - (padT + ph + 4) : 0;
  if (over > 0) ends.forEach((e) => { e.ly -= over; });
  const pick = (e: PointerEvent<SVGRectElement>) => { const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left; setHi(n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((px / r.width) * (n - 1))))); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setHi((h) => Math.max(0, Math.min(n - 1, (h ?? n - 1) + (e.key === 'ArrowRight' ? 1 : -1)))); }
    if (e.key === 'Escape') setHi(null);
  };
  // khung chú thích nằm cạnh đường dọc (phải, hết chỗ thì sang trái) để không che điểm đang xem
  const tipLeft = hi === null ? 0 : x(hi) + 12 + 160 <= W ? x(hi) + 12 : Math.max(0, x(hi) - 172);
  return (
    <div className="bp-chart" ref={box}>
      {W > 0 && (
        <svg width={W} height={H} role="img" tabIndex={0} aria-label={`Biểu đồ band ước tính ${n} tuần gần nhất. Dùng phím mũi tên để xem từng tuần.`}
          onKeyDown={key} onBlur={() => setHi(null)} onFocus={() => setHi((h) => h ?? n - 1)}>
          {ticks.map((t) => <g key={t}><line x1={padL} x2={padL + pw} y1={y(t)} y2={y(t)} className="bp-grid" /><text x={padL - 8} y={y(t) + 4} textAnchor="end" className="bp-tick">{t}</text></g>)}
          {pr.weeks.map((w, i) => (i % every === 0 || i === n - 1) && (n - 1 - i >= every || i === n - 1) && <text key={w.wk} x={x(i)} y={H - 8} textAnchor="middle" className="bp-tick">{wkLabel(w.wk)}</text>)}
          <line x1={padL} x2={padL + pw} y1={y(pr.target)} y2={y(pr.target)} className="bp-target" />
          <text x={padL + pw + 6} y={y(pr.target) - 4} className="bp-tick">🎯 {pr.target.toFixed(1)}</text>
          {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={padT} y2={padT + ph} className="bp-cross" />}
          {SER.map((k) => <path key={k} d={path(k)} className={'bp-line s-' + k} />)}
          {SER.map((k) => pr.weeks.map((_, i) => { const v = valOf(pr, i, k); return v == null ? null : <circle key={k + i} cx={x(i)} cy={y(v)} r={hi === i ? 5.5 : 4} className={'bp-dot s-' + k} />; }))}
          {ends.map((e) => <g key={e.k}><line x1={x(e.i) + 6} x2={padL + pw + 16} y1={y(e.v)} y2={e.ly} className={'bp-leader s-' + e.k} /><text x={padL + pw + 19} y={e.ly + 4} className="bp-end">{SER_VI[e.k]} {e.v.toFixed(1)}</text></g>)}
          <rect x={padL - 10} y={0} width={pw + 20} height={H} fill="transparent" style={{ touchAction: 'pan-y' }}
            onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHi(null); }} />
        </svg>
      )}
      {hi !== null && (
        <div className="bp-tip" style={{ left: tipLeft }} role="status">
          <div className="bp-tip-h">Tuần {wkLabel(pr.weeks[hi].wk)}–{wkLabel(addDays(pr.weeks[hi].wk, 6))}</div>
          {SER.map((k) => <div key={k} className="bp-tip-r"><i className={'bp-key s-' + k} /><b>{fmt(valOf(pr, hi, k))}</b><span>{SER_VI[k]}</span></div>)}
          {SKILLS.every((k) => !pr.weeks[hi].sk[k].fresh) && <div className="bp-tip-n">Không có bài mới tuần này (giữ từ các tuần trước)</div>}
        </div>
      )}
    </div>
  );
}

function Table({ pr }: { pr: Prediction }) {
  return (
    <div className="bp-tablewrap">
      <table className="bp-table">
        <thead><tr><th>Tuần</th>{SER.map((k) => <th key={k}>{SER_VI[k]}</th>)}</tr></thead>
        <tbody>{[...pr.weeks].reverse().map((w) => <tr key={w.wk}><td>{wkLabel(w.wk)}</td>{SKILLS.map((k) => <td key={k}>{fmt(w.sk[k].band)}</td>)}<td><b>{fmt(w.overall)}</b></td></tr>)}</tbody>
      </table>
    </div>
  );
}

/** Thẻ đầy đủ (trang Thành tựu) */
export function BandPredictCard({ P }: { P: Progress }) {
  const pr = usePrediction(P), [tbl, setTbl] = useState(false);
  const { cur, prev } = pr, gap = cur.overall == null ? null : pr.target - cur.overall;
  return (
    <section className="card bp" id="du-doan-band">
      <div className="bp-head">
        <h3 className="m-0">📈 Dự đoán band IELTS</h3>
        <p className="muted small m-0">Ước tính từ bài làm trong app (đề IELTS, bài được chấm band, bài luyện), <b>không phải điểm thi chính thức</b>.</p>
      </div>
      {!pr.any ? (
        <div className="bp-empty">
          <p className="m-0">Chưa đủ dữ liệu để ước tính. Làm 1 phần đề IELTS hoặc 1 bài Viết/Nói có chấm để thấy band của bạn.</p>
          <div className="bp-acts"><button className="btn sm" onClick={() => go('ielts')}>📝 Làm 1 phần đề IELTS</button><button className="btn sm ghost" onClick={() => tab('coach')}>📅 Học bài Lộ trình</button></div>
        </div>
      ) : <>
        <div className="bp-overall">
          <div><small className="muted">Overall ước tính</small><b className="bp-big">{cur.overall == null ? '–' : `~${fmt(cur.overall)}`}</b>
            <Trend d={delta(cur.overall, prev?.overall)} long /></div>
          <div className="bp-goal"><small className="muted">Mục tiêu</small><b>{pr.target.toFixed(1)}</b>
            <small>{gap == null ? `Cần thêm dữ liệu ${pr.missing.map((k) => SKILL_VI[k]).join(', ')}` : gap > 0 ? `còn ${gap.toFixed(1)} band` : '🎉 đã chạm mục tiêu'}</small></div>
        </div>
        <div className="bp-chips">
          {SKILLS.map((k) => { const s = cur.sk[k]; return (
            <div key={k} className={'bp-chip' + (s.band == null ? ' none' : '')}>
              <div className="bp-chip-t"><i className={'bp-key s-' + k} />{IC[k]} {SKILL_VI[k]}</div>
              <b className="bp-chip-b">{fmt(s.band)}</b>
              {s.conf ? <small className="bp-conf" title={s.tally ? 'Chỉ dựa trên tỉ lệ đúng tổng, chưa có bài theo ngày' : undefined}><span aria-hidden>{'●'.repeat(CONF_N[s.conf])}{'○'.repeat(3 - CONF_N[s.conf])}</span> {CONF_VI[s.conf]}</small>
                : <small className="bp-conf">cần thêm dữ liệu</small>}
              <Trend d={delta(s.band, prev?.sk[k].band)} />
            </div>); })}
        </div>
        <div className="bp-legend">
          {SER.map((k) => <span key={k}><i className={'bp-key s-' + k} />{SER_VI[k]}</span>)}<span><i className="bp-key tgt" />Mục tiêu {pr.target.toFixed(1)}</span>
          <button className="btn ghost sm bp-tbtn" onClick={() => setTbl((v) => !v)} aria-pressed={tbl}>{tbl ? '📈 Xem biểu đồ' : '📋 Xem dạng bảng'}</button>
        </div>
        {tbl ? <Table pr={pr} /> : <Chart pr={pr} />}
        <Help pr={pr} />
      </>}
    </section>
  );
}

/** Dòng tóm tắt dưới hero ở trang chủ (chỉ hiện khi có ít nhất 1 ước tính) */
export function BandSummary({ P }: { P: Progress }) {
  const pr = usePrediction(P);
  if (!pr.any) return null;
  const { cur, prev } = pr, have = SKILLS.filter((k) => cur.sk[k].band != null);
  const open = () => { tab('stats'); setTimeout(() => document.getElementById('du-doan-band')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350); };
  return (
    <button className="card bp-sum" onClick={open}>
      <span className="bp-sum-ic" aria-hidden>📈</span>
      <span className="bp-sum-tx">
        {cur.overall != null
          ? <><b>Band dự đoán: ~{fmt(cur.overall)}</b> <Trend d={delta(cur.overall, prev?.overall)} long /></>
          : <><b>Band dự đoán:</b> {have.map((k) => `${SKILL_VI[k]} ${fmt(cur.sk[k].band)}`).join(' · ') || 'chưa đủ dữ liệu tuần này'}</>}
        <small className="muted">{cur.overall != null ? `Mục tiêu ${pr.target.toFixed(1)} · ước tính, không phải điểm thi thật` : `Cần thêm ${pr.missing.map((k) => SKILL_VI[k]).join(', ')} để tính Overall`}</small>
      </span>
      <span className="bp-sum-go" aria-hidden>›</span>
    </button>
  );
}
