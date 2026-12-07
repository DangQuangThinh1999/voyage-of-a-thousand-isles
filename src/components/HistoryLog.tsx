// 🕘 Lịch sử học (ý tưởng từ menu "Lịch sử" của ForumFlash): dòng thời gian 14 ngày gần nhất —
// phút học từng kỹ năng, từ mới, XP, bài kiểm tra đã làm, bài viết/nói được chấm. Dữ liệu sẵn có trong tiến độ (P).
import type { Progress } from '../lib/progress';
import { dayKey } from '../lib/util';

const SK: [string, string][] = [['listen', '🎧 Nghe'], ['speak', '🗣️ Nói'], ['read', '📖 Đọc'], ['write', '✍️ Viết'], ['review', '🔁 Ôn từ']];
const VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function HistoryLog({ P, days = 14 }: { P: Progress; days?: number }) {
  const rows = Array.from({ length: days }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return d; }).map((d) => {
    const k = dayKey(d), day = P.days[k], min = (s: string) => Math.round((day?.sec[s] || 0) / 60);
    const tests = Object.entries(P.tests || {}).filter(([, t]) => t.date === k).map(([id, t]) => `${id.startsWith('w') ? 'Tuần ' + id.slice(1) : id.slice(1)} ${t.best}%`);
    const coach = (P.coach || []).filter((c) => c.d === k), writes = (P.journal || []).filter((j) => j.d === k).length;
    const total = SK.reduce((a, [s]) => a + min(s), 0);
    return { d, k, day, min, tests, coach, writes, total };
  });
  const active = rows.filter((r) => r.total || r.day?.nw || r.tests.length || r.coach.length);
  return (
    <section className="card">
      <h3 className="hb-title">🕘 Lịch sử học · {days} ngày gần nhất</h3>
      {!active.length ? <p className="muted m-0">Chưa có hoạt động nào. Học một bài là lịch sử sẽ hiện ở đây.</p> : (
        <ol className="hist">
          {rows.map((r) => {
            const on = r.total || r.day?.nw || r.tests.length || r.coach.length;
            return (
              <li key={r.k} className={on ? '' : 'off'}>
                <div className="hist-d"><b>{r.d.getDate()}/{r.d.getMonth() + 1}</b><small>{VN[r.d.getDay()]}</small></div>
                {!on ? <span className="muted small">Nghỉ</span> : (
                  <div className="hist-b">
                    <div className="hist-chips">
                      <span className="chip2">⏱️ {r.total} phút</span>
                      {(r.day?.xp || 0) > 0 && <span className="chip2">⭐ {r.day!.xp} XP</span>}
                      {(r.day?.nw || 0) > 0 && <span className="chip2">📗 +{r.day!.nw} từ</span>}
                      {SK.filter(([s]) => r.min(s) > 0).map(([s, n]) => <span key={s} className="chip2 muted">{n} {r.min(s)}′</span>)}
                    </div>
                    {(r.tests.length > 0 || r.coach.length > 0 || r.writes > 0) && <div className="small muted">
                      {r.tests.map((t) => <span key={t}>📝 Kiểm tra {t} · </span>)}
                      {r.coach.map((c, i) => <span key={i}>{c.k === 'write' ? '✍️ Bài viết' : '🗣️ Bài nói'} band {c.band} · </span>)}
                      {r.writes > 0 && <span>📓 {r.writes} bài nhật ký</span>}
                    </div>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
