// 🌐 2 bài nghe chép chính tả trên DailyDictation cho 1 ngày Lộ trình 1-1 (trang ngoài, mở tab mới).
// Học xong tick ✅ (lưu vào DayRes.dd): bài chính (m) mở khoá bài kiểm tra cuối, bài nghe thêm (x) tuỳ chọn.
import { DD_BASE, type DdLesson } from '../data/dailyDictation';

export type DdTick = { m?: 1; x?: 1; s?: 1 };
export function DdLessons({ m, x, done, onTick }: { m: DdLesson; x: DdLesson; done: DdTick; onTick: (k: 'm' | 'x') => void }) {
  const row = (k: 'm' | 'x', L: DdLesson, tag: string) => (
    <div className={'dd-row' + (done[k] ? ' ok' : '')}>
      <span className="chip3">{tag}</span>
      <div className="dd-t"><b>{L.t}</b><div className="muted small">{k === 'm' ? 'Hội thoại' : 'Truyện ngắn'} · {L.lv} · {L.n} câu</div></div>
      <a className="btn ghost sm" href={DD_BASE + L.u} target="_blank" rel="noopener noreferrer">🌐 Mở bài</a>
      <button className={'btn sm ' + (done[k] ? '' : 'ghost')} onClick={() => onTick(k)}>{done[k] ? '✅ Đã học xong' : '☐ Học xong thì tick'}</button>
    </div>
  );
  return (
    <div className="dd-box">
      <b>🌐 Nghe nhiều mỗi ngày · DailyDictation</b>
      <p className="small muted m-0">Mở bài (tab mới) → nghe <b>từng câu</b> rồi gõ lại, trang đó chấm từng chữ, sai thì nghe lại tới khi đúng → học xong quay lại đây tick ✅.</p>
      {row('m', m, 'Bài chính')}
      {row('x', x, '➕ Nghe thêm')}
    </div>
  );
}
