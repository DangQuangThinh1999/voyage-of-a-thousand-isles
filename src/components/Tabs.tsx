import { withLeave, tab, useApp, type Screen } from '../state/store';
import { openDrawer } from './Drawer';
import { visible } from '../lib/perm';
import { PRACTICE_SCREENS } from './PracticeBar';

// 4 mục đầu hiện trên thanh dưới của điện thoại (cùng nút ☰ Thêm)
// Ôn từ, Giao tiếp, Kỹ năng, Viết gộp thành 1 tab 🎯 Luyện tập (chọn hoạt động bằng thanh chọn trong trang)
export const TABS: [Screen, string, string][] = [['home', '🏠', 'Học'], ['coach', '🎯', 'Lộ trình 1-1'], ['words', '📗', 'Từ mới'], ['ielts', '📝', 'Đề IELTS'], ['mock', '🏁', 'Thi IELTS'], ['skills', '🏋️', 'Luyện tập'], ['fun', '🎮', 'Giải trí'], ['habits', '📅', 'Thói quen'], ['grammar', '📐', 'Ngữ pháp'], ['ipa', '🔊', 'Phát âm'], ['stats', '🏆', 'Thành tựu'], ['plan', '🗺️', 'Kế hoạch tuần']];
/** Mục menu đang mở (Học sáng khi đang ở bài; Luyện tập sáng khi ở các trang luyện) */
export const tabOn = (t: Screen, scr: Screen) => t === scr || (t === 'home' && (scr === 'unit' || scr === 'session')) || (t === 'skills' && PRACTICE_SCREENS.includes(scr));
/** Menu dọc trong cột trái (máy tính ≥ 1100px) — cùng danh sách TABS với thanh dưới */
export function SideNav() {
  const { scr } = useApp();
  return (
    <nav className="side-nav" aria-label="Menu">
      {TABS.filter(([t]) => visible(t)).map(([t, ic, name]) => (
        <button key={t} className={tabOn(t, scr) ? 'on' : ''} data-act="tab" data-tab={t} onClick={() => withLeave(() => tab(t))}><span>{ic}</span>{name}</button>
      ))}
    </nav>
  );
}
/** Thanh tab dưới cùng (ẩn khi đang làm bài) */
export function Tabs() {
  const { scr } = useApp();
  return (
    <nav className="tabs" style={scr === 'session' ? { display: 'none' } : undefined}>
      {TABS.filter(([t]) => visible(t)).map(([t, ic, name], i) => {
        const on = tabOn(t, scr);
        // điện thoại: chỉ 4 mục chính + nút "Thêm" mở menu
        return <button key={t} className={(on ? 'on ' : '') + (i >= 4 ? 'd-only' : '')} data-act="tab" data-tab={t} onClick={() => withLeave(() => tab(t))}><span>{ic}</span>{name}</button>;
      })}
      <button className={'m-only ' + (TABS.slice(4).some(([t]) => t === scr) ? 'on' : '')} onClick={openDrawer}><span>☰</span>Thêm</button>
    </nav>
  );
}
