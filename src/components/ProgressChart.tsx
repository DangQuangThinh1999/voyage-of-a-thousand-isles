// 📈 Biểu đồ tiến bộ Lộ trình 1-1: mỗi kỹ năng 1 biểu đồ đường nhỏ (small multiples, 1 màu → không cần chú giải),
// điểm mới nhất + ↑↓ so với buổi trước, chạm/rê vào điểm xem số; bảng điểm đầy đủ (bấm 1 ngày để mở lại buổi đó).
import { useState } from 'react';
import type { DayRes } from '../lib/progress';

const SK: { k: 'v' | 'g' | 'l' | 's' | 't'; name: string; ic: string }[] = [
  { k: 'v', name: 'Từ vựng', ic: '📗' }, { k: 'g', name: 'Ngữ pháp', ic: '📐' }, { k: 'l', name: 'Nghe', ic: '🎧' }, { k: 's', name: 'Nói', ic: '🗣️' }, { k: 't', name: 'Kiểm tra', ic: '✅' },
];
const W = 200, H = 70, PX = 8, PY = 10;

function Spark({ pts, name }: { pts: { n: number; v: number }[]; name: string }) {
  const [hov, setHov] = useState<number | null>(null);
  if (!pts.length) return <div className="pc-empty small muted">chưa có điểm</div>;
  const x = (i: number) => (pts.length === 1 ? W / 2 : PX + (i * (W - 2 * PX)) / (pts.length - 1)), y = (v: number) => PY + ((100 - v) * (H - 2 * PY)) / 100;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '), h = hov ?? pts.length - 1;
  return (
    <svg className="pc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name}: ${pts.map((p) => `ngày ${p.n} ${p.v}%`).join(', ')}`} onMouseLeave={() => setHov(null)}>
      <line x1={PX} x2={W - PX} y1={y(80)} y2={y(80)} className="pc-goal" />
      <path d={d} className="pc-line" />
      {pts.map((p, i) => <circle key={p.n} cx={x(i)} cy={y(p.v)} r={12} className="pc-hit" onPointerEnter={() => setHov(i)} onClick={() => setHov(i)}><title>Ngày {p.n}: {p.v}%</title></circle>)}
      <circle cx={x(h)} cy={y(pts[h].v)} r={4} className="pc-dot" />
      {hov !== null && <text x={Math.min(W - 30, Math.max(30, x(h)))} y={Math.max(11, y(pts[h].v) - 8)} className="pc-tip" textAnchor="middle">N{pts[h].n}: {pts[h].v}%</text>}
    </svg>
  );
}

export function ProgressChart({ days, open }: { days: { n: number; r: DayRes }[]; open: (n: number) => void }) {
  const last = days.slice(-14);
  return (
    <>
      <div className="pc-grid">
        {SK.map((s) => {
          const pts = last.filter((d) => typeof d.r[s.k] === 'number').map((d) => ({ n: d.n, v: d.r[s.k] as number }));
          const cur = pts[pts.length - 1]?.v, prev = pts[pts.length - 2]?.v, dlt = cur !== undefined && prev !== undefined ? cur - prev : null;
          return (
            <div key={s.k} className="pc-card">
              <div className="row between"><span className="small"><b>{s.ic} {s.name}</b></span>
                <span className="small">{cur !== undefined ? <b>{cur}%</b> : '–'}{dlt !== null && dlt !== 0 && <span className={dlt > 0 ? 'okc' : 'badc'}> {dlt > 0 ? '▲' : '▼'}{Math.abs(dlt)}</span>}</span></div>
              <Spark pts={pts} name={s.name} />
            </div>
          );
        })}
      </div>
      <p className="small muted">Đường gạch ngang = mốc 80% (tốt). ▲▼ = so với buổi trước. Chạm vào điểm để xem số.</p>
      <details>
        <summary className="small"><b>📋 Bảng điểm từng ngày</b></summary>
        <div className="pc-table-wrap"><table className="pc-table">
          <thead><tr><th>Ngày</th>{SK.map((s) => <th key={s.k} title={s.name}>{s.ic}</th>)}<th title="Lỗi bài viết">✍️ lỗi</th></tr></thead>
          <tbody>{[...days].reverse().map((d) => (
            <tr key={d.n} onClick={() => open(d.n)} title="Mở lại buổi này"><td>{d.n}</td>{SK.map((s) => <td key={s.k}>{d.r[s.k] ?? '–'}</td>)}<td>{d.r.w ? (d.r.w.e < 0 ? '–' : d.r.w.e) : '–'}</td></tr>
          ))}</tbody>
        </table></div>
      </details>
    </>
  );
}
