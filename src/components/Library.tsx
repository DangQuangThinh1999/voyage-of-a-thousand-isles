// 📚 Học liệu theo cấp độ (ý tưởng "Học liệu" của ForumFlash): các gói từ vựng A2–C2 có sẵn trong src/data/levels,
// mỗi từ có nghĩa + câu ví dụ (chạm từ tra nghĩa, nghe). Đánh số gói, lọc theo cấp.
import { useState } from 'react';
import { LEVELS } from '../data';
import { SayBoth } from './AudioButton';
import { Pills, Section } from './ui';
import { TapText } from './TapText';

export function Library() {
  const [lv, setLv] = useState(LEVELS[0].id);
  const L = LEVELS.find((x) => x.id === lv) || LEVELS[0];
  let n = 0; for (const x of LEVELS) { if (x.id === L.id) break; n += x.packs.length; }
  return (
    <>
      <Section>
        <h3 className="m-0">📚 Học liệu theo cấp độ</h3>
        <p className="muted small m-0">Các gói từ vựng theo chủ đề, mỗi từ có câu ví dụ thật. Chạm vào từ trong câu để tra nghĩa, bấm 🔊 để nghe.</p>
        <div className="mt-2"><Pills id="lib-lv" value={lv} onChange={setLv} items={LEVELS.map((x) => [x.id, `${x.emoji} ${x.cefr} · IELTS ${x.band}`] as [string, string])} /></div>
      </Section>
      {L.packs.map((p, k) => (
        <details key={p.id} className="card t2-part">
          <summary><span className="lib-n">{String(n + k + 1).padStart(2, '0')}</span> {p.emoji} {p.title} <small className="muted">· {p.vi} · {p.words.length} từ</small></summary>
          <div className="t2-body">
            {p.words.map(([w, vi, ex, exvi]) => (
              <div key={w} className="lib-w">
                <div><b>{w}</b> <SayBoth text={w} size="xs" /> <span className="muted">— {vi}</span></div>
                <div className="small"><TapText text={ex} /> <SayBoth text={ex} size="xs" /></div>
                <div className="muted small">🇻🇳 {exvi}</div>
              </div>
            ))}
          </div>
        </details>
      ))}
    </>
  );
}
