// 🌱 Cây cả khoá học (ý tưởng từ ForumFlash): mọi bài hoàn thành cộng XP, cây lớn qua 6 giai đoạn theo tổng XP.
import { motion } from 'motion/react';
import type { Progress } from '../lib/progress';

const STAGES: [string, string, number][] = [['🌰', 'Hạt giống', 0], ['🌱', 'Nảy mầm', 1500], ['🌿', 'Phát triển thân', 4000], ['🪴', 'Phân cành', 8000], ['🌳', 'Ra lá', 13000], ['🍎', 'Kết trái', 20000]];

export function CourseSeed({ P }: { P: Progress }) {
  const xp = P.xp || 0, i = STAGES.reduce((k, s, j) => (xp >= s[2] ? j : k), 0), next = STAGES[i + 1];
  const pct = next ? Math.round(((xp - STAGES[i][2]) / (next[2] - STAGES[i][2])) * 100) : 100;
  return (
    <section className="card seed">
      <div className="seed-h"><span className="seed-em">{STAGES[i][0]}</span><div><h3 className="m-0">{STAGES[i][1]}</h3>
        <p className="muted small m-0">Mỗi bài hoàn thành cộng XP cho cây. Cây lớn dần theo tiến độ của cả khoá học.</p></div></div>
      <div className="seed-box">
        <div className="row between"><b>{next ? `Còn ${(next[2] - xp).toLocaleString('vi-VN')} XP để đạt ${next[1]}` : '🎉 Cây đã kết trái!'}</b><span className="seed-pct">{pct}%</span></div>
        <div className="seed-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><motion.i initial={{ width: 0 }} animate={{ width: `${Math.max(pct, 2)}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} /></div>
        <ol className="seed-steps">{STAGES.map(([em, n], k) => <li key={n} className={k < i ? 'done' : k === i ? 'on' : ''}><span>{k <= i ? em : String(k + 1).padStart(2, '0')}</span><small>{n}</small></li>)}</ol>
      </div>
    </section>
  );
}
