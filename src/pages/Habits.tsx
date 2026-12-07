// 📅 THÓI QUEN (habit tracker kiểu "biến việc rèn luyện thành trò chơi"): lưới tích từng ngày trong tháng,
// biểu đồ tiến độ theo ngày / tuần, Mục tiêu · Đã xong · Còn lại, vòng % tổng, bảng phân tích từng thói quen.
// Thói quen HỌC được app tự tích theo thời gian học thật (P.days); thói quen riêng (dậy sớm, gym…) bạn tự bấm.
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { celebrate } from '../components/Celebrate';
import { Ring } from '../components/ui';
import type { Day, Progress } from '../lib/progress';
import { dayKey } from '../lib/util';
import { HistoryLog } from '../components/HistoryLog';
import { addXP, askConfirm, emit, save, useApp } from '../state/store';

interface Habit { id: string; ic: string; n: string; auto?: (d: Day | undefined, P: Progress) => boolean }
const sec = (d: Day | undefined, k: string) => (d?.sec[k] || 0);
const AUTO: Habit[] = [
  { id: 'a-words', ic: '📗', n: 'Học 10 từ mới', auto: (d) => (d?.nw || 0) >= 10 },
  { id: 'a-review', ic: '🔁', n: 'Ôn từ 10 phút', auto: (d) => sec(d, 'review') >= 600 },
  { id: 'a-listen', ic: '🎧', n: 'Nghe 15 phút', auto: (d) => sec(d, 'listen') >= 900 },
  { id: 'a-speak', ic: '🗣️', n: 'Nói 10 phút', auto: (d) => sec(d, 'speak') >= 600 },
  { id: 'a-read', ic: '📖', n: 'Đọc 15 phút', auto: (d) => sec(d, 'read') >= 900 },
  { id: 'a-write', ic: '✍️', n: 'Viết 10 phút', auto: (d) => sec(d, 'write') >= 600 },
  { id: 'a-goal', ic: '⏰', n: 'Đủ giờ học mục tiêu', auto: (d, P) => Object.values(d?.sec || {}).reduce((a, b) => a + b, 0) >= P.settings.goalMin * 60 },
];
const VN_DAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const store = (P: Progress) => P.habits || (P.habits = { list: [], done: {} });

export default function Habits() {
  const { P } = useApp();
  const now = new Date(), [ym, setYm] = useState<[number, number]>([now.getFullYear(), now.getMonth()]);
  const H = store(P), habits: Habit[] = [...AUTO, ...H.list.map((h) => ({ id: h.id, ic: h.ic, n: h.n }))];
  const today = dayKey();
  // các ngày trong tháng, chia tuần (tuần bắt đầu thứ Hai)
  const days = useMemo(() => {
    const n = new Date(ym[0], ym[1] + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => { const d = new Date(ym[0], ym[1], i + 1); return { k: dayKey(d), n: i + 1, wd: d.getDay(), future: dayKey(d) > today }; });
  }, [ym, today]);
  const weeks = useMemo(() => { const out: (typeof days)[] = []; days.forEach((d, i) => { if (i === 0 || d.wd === 1) out.push([]); out[out.length - 1].push(d); }); return out; }, [days]);
  const isDone = (h: Habit, k: string) => (h.auto ? h.auto(P.days[k], P) : (H.done[k] || []).includes(h.id));
  const toggle = (h: Habit, k: string, e: React.MouseEvent) => {
    if (h.auto) return;
    const list = H.done[k] || (H.done[k] = []), i = list.indexOf(h.id);
    if (i >= 0) list.splice(i, 1); else { list.push(h.id); addXP(1); const r = (e.currentTarget as Element).getBoundingClientRect(); celebrate('+1 ⭐', { x: r.left + r.width / 2, y: r.top }); }
    H.at = Date.now(); save(); emit();
  };
  // số liệu: chỉ tính các ngày đã qua (kể cả hôm nay)
  const past = days.filter((d) => !d.future);
  const perDay = days.map((d) => (d.future ? null : habits.filter((h) => isDone(h, d.k)).length / Math.max(1, habits.length)));
  const perWeek = weeks.map((w) => { const p = w.filter((d) => !d.future); return p.length ? p.reduce((a, d) => a + habits.filter((h) => isDone(h, d.k)).length, 0) / (p.length * habits.length) : null; });
  const goal = habits.length * days.length, completed = past.reduce((a, d) => a + habits.filter((h) => isDone(h, d.k)).length, 0);
  const soFar = habits.length * past.length, pct = soFar ? completed / soFar : 0;
  const [name, setName] = useState(''), [ic, setIc] = useState('⭐');
  const add = () => { const n = name.trim(); if (!n) return; H.list.push({ id: 'c' + Date.now(), ic: ic || '⭐', n: n.slice(0, 40) }); H.at = Date.now(); setName(''); save(); emit(); };
  const monthName = `Tháng ${ym[1] + 1}/${ym[0]}`;
  const shift = (d: number) => setYm(([y, m]) => { const t = new Date(y, m + d, 1); return [t.getFullYear(), t.getMonth()]; });

  return (
    <div className="hb">
      <section className="card hb-head">
        <div><h2 className="m-0">📅 Thói quen</h2><p className="muted small m-0">Biến việc học thành trò chơi: tích đủ ô mỗi ngày. Ô có <b>⚡</b> app tự tích theo thời gian học thật; thói quen riêng của bạn thì tự bấm (+1 ⭐).</p></div>
        <div className="hb-month"><button className="btn ghost sm" onClick={() => shift(-1)}>‹</button><b>{monthName}</b><button className="btn ghost sm" onClick={() => shift(1)}>›</button></div>
      </section>

      <div className="hb-top">
        <section className="card hb-chart">
          <h3 className="hb-title">Tiến độ từng ngày</h3>
          <div className="hb-bars" role="img" aria-label="Tỉ lệ thói quen hoàn thành mỗi ngày">
            {days.map((d, i) => <div key={d.k} className={'hb-bar' + (d.k === today ? ' today' : '')} title={perDay[i] === null ? `${d.n}: chưa tới` : `${d.n}/${ym[1] + 1}: ${Math.round((perDay[i] || 0) * 100)}%`}>
              <motion.i initial={{ height: 0 }} animate={{ height: `${(perDay[i] || 0) * 100}%` }} transition={{ delay: i * 0.012 }} />{(d.n === 1 || d.n % 5 === 0) && <small>{d.n}</small>}</div>)}
          </div>
        </section>
        <section className="card hb-chart sm">
          <h3 className="hb-title">Theo tuần</h3>
          <div className="hb-bars wk">{perWeek.map((v, i) => <div key={i} className="hb-bar" title={v === null ? 'chưa tới' : `Tuần ${i + 1}: ${Math.round(v * 100)}%`}><motion.i initial={{ height: 0 }} animate={{ height: `${(v || 0) * 100}%` }} /><small>T{i + 1}</small></div>)}</div>
        </section>
        <section className="card hb-stats">
          <div className="hb-stat"><small>Mục tiêu</small><b>{goal}</b></div>
          <div className="hb-stat"><small>Đã xong</small><b className="okc">{completed}</b></div>
          <div className="hb-stat"><small>Còn lại</small><b>{goal - completed}</b></div>
        </section>
        <section className="card hb-ring"><h3 className="hb-title">Tổng tháng</h3><Ring pct={pct} size={120} stroke={14}><b className="text-2xl">{Math.round(pct * 100)}%</b></Ring><small className="muted">tính tới hôm nay</small></section>
      </div>

      <section className="card hb-grid-card">
        <div className="hb-scroll">
          <table className="hb-grid">
            <thead>
              <tr><th className="hb-name" rowSpan={2}>Thói quen của tôi</th>{weeks.map((w, i) => <th key={i} colSpan={w.length} className="hb-wk">{w.length < 3 ? `T${i + 1}` : `Tuần ${i + 1}`}</th>)}</tr>
              <tr>{days.map((d) => <th key={d.k} className={'hb-d' + (d.k === today ? ' today' : '')}><small>{VN_DAY[d.wd]}</small><br />{d.n}</th>)}</tr>
            </thead>
            <tbody>
              {habits.map((h) => (
                <tr key={h.id}>
                  <th className="hb-name"><span>{h.ic} {h.n}</span>{h.auto ? <em title="App tự tích theo thời gian học">⚡</em>
                    : <button className="hb-del" title="Xoá thói quen" onClick={() => askConfirm({ icon: '🗑️', title: `Xoá "${h.n}"?`, ok: 'Xoá', danger: true }).then((ok) => { if (ok) { H.list = H.list.filter((x) => x.id !== h.id); H.at = Date.now(); save(); emit(); } })}>×</button>}</th>
                  {days.map((d) => { const on = isDone(h, d.k); return (
                    <td key={d.k} className={d.k === today ? 'today' : ''}>
                      <button className={'hb-box' + (on ? ' on' : '') + (h.auto ? ' auto' : '')} disabled={d.future || !!h.auto} aria-pressed={on} aria-label={`${h.n} ngày ${d.n}`} onClick={(e) => toggle(h, d.k, e)}>{on ? '✓' : ''}</button>
                    </td>); })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="hb-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="ans hb-ic" value={ic} onChange={(e) => setIc(e.target.value.slice(0, 4))} aria-label="Biểu tượng" />
          <input className="ans" value={name} onChange={(e) => setName(e.target.value)} placeholder="Thêm thói quen riêng: Dậy lúc 5:00, Tập gym, Đọc sách…" />
          <button className="btn" disabled={!name.trim()}>＋ Thêm</button>
        </form>
      </section>

      <section className="card">
        <h3 className="hb-title">Phân tích từng thói quen · {monthName}</h3>
        <div className="hb-ana">
          <div className="hb-ana-h"><span>Thói quen</span><span>Mục tiêu</span><span>Đã làm</span><span>Còn</span><span>Tiến độ</span></div>
          {habits.map((h) => { const a = past.filter((d) => isDone(h, d.k)).length, p = past.length ? a / past.length : 0; return (
            <div key={h.id} className="hb-ana-r"><span>{h.ic} {h.n}</span><span>{days.length}</span><b>{a}</b><span>{days.length - a}</span>
              <span className="hb-prog"><i style={{ width: `${p * 100}%` }} /><b>{Math.round(p * 100)}%</b></span></div>); })}
        </div>
      </section>
      <HistoryLog P={P} />
    </div>
  );
}
