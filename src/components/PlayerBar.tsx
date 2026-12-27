// 🎧 Thanh tua chung cho MỌI bài nghe dài (> 8 giây), kiểu trình phát nhạc: thanh kéo + thời gian 2 đầu,
// ⏮ câu trước · ↺ 10s · ▶/⏸ · ↻ 10s · ⏭ câu sau · tốc độ → nghe lại đúng chỗ chưa nghe được, không phải nghe lại từ đầu.
// Tự hiện khi đang phát, tự ẩn khi hết bài. Gắn 1 lần ở App.
import { useEffect, useState } from 'react';
import { nextLineAI, onPlayer, prevLineAI, seekAI, setRateAI, skipAI, togglePlayAI, type PlayerState } from '../lib/voiceAI';

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const RATES = [1, 0.85, 0.7];
export function PlayerBar() {
  const [s, setS] = useState<PlayerState | null>(null);
  useEffect(() => onPlayer(setS), []);
  useEffect(() => { document.body.classList.toggle('has-plbar', !!s?.on); }, [s?.on]); // nút Hỏi thầy nhích lên trên thanh tua
  if (!s?.on) return null;
  const pct = s.dur ? (s.t / s.dur) * 100 : 0;
  return (
    <div className="plbar" role="region" aria-label="Tua bài nghe">
      <div className="pb-top">
        <span className="pb-time">{mmss(s.t)}</span>
        <div className="pb-track">
          {s.marks.slice(1).map((m) => <i key={m} className="pb-mark" style={{ left: `${(m / s.dur) * 100}%` }} />)}
          <input className="pb-range" type="range" min={0} max={s.dur} step={0.1} value={s.t} style={{ ['--p' as string]: `${pct}%` }} onChange={(e) => seekAI(+e.target.value)} aria-label="Vị trí trong bài" />
        </div>
        <span className="pb-time">{mmss(s.dur)}</span>
      </div>
      <div className="pb-ctl">
        <button className="pb-btn" onClick={prevLineAI} disabled={s.marks.length < 2} title="Về đầu câu / câu trước">⏮</button>
        <button className="pb-btn" onClick={() => skipAI(-10)} title="Lùi 10 giây"><span className="pb-ic">↺</span><small>10</small></button>
        <button className="pb-play" onClick={togglePlayAI} title={s.paused ? 'Nghe tiếp' : 'Tạm dừng'}>{s.paused ? '▶' : '⏸'}</button>
        <button className="pb-btn" onClick={() => skipAI(10)} title="Tới 10 giây"><span className="pb-ic">↻</span><small>10</small></button>
        <button className="pb-btn" onClick={nextLineAI} disabled={s.marks.length < 2} title="Câu sau">⏭</button>
        <button className="pb-rate" onClick={() => setRateAI(RATES[(RATES.indexOf(s.rate) + 1) % RATES.length] ?? 1)} title="Tốc độ">{s.rate === 1 ? '1×' : s.rate + '×'}</button>
      </div>
    </div>
  );
}
