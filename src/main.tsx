// Điểm vào: nội dung bài học đã mã hoá (tools/vaultPlugin.ts) → chưa có chìa khoá thì hiện màn hình đăng nhập,
// đăng nhập Google xong server cấp chìa khoá → mới tải app (và các bài học) rồi giải mã.
import { createRoot } from 'react-dom/client';
import './tw.css';
import './styles.css';
import { Cloud } from './lib/cloud';
import { fetchKey, hasKey } from './lib/vault';
import { LockGate } from './components/LockGate';

// (đặt ở đây, trước khi nạp app: file app cũ có thể đã bị đổi tên ngay ở bước nạp boot)
// Sau khi deploy bản mới, trình duyệt còn giữ trang cũ sẽ không tải được các file đã đổi tên (trang Thành tựu, đề, bài luyện…)
// → tự tải lại trang MỘT lần để lấy bản mới, thay vì màn hình đen.
addEventListener('vite:preloadError', (e) => {
  e.preventDefault();
  try { if (sessionStorage.getItem('ht.reloaded') === '1') return; sessionStorage.setItem('ht.reloaded', '1'); } catch { /* bỏ qua */ }
  location.reload();
});
setTimeout(() => { try { sessionStorage.removeItem('ht.reloaded'); } catch { /* bỏ qua */ } }, 15000);

const root = createRoot(document.getElementById('root')!);
const W = window as unknown as { __splashDone?: () => void };
const go = () => import('./boot').then((m) => m.boot(root)).catch(() => {
  // không nạp được app (mất mạng / bản mới vừa lên) → tải lại 1 lần
  try { if (sessionStorage.getItem('ht.reloaded') === '1') return; sessionStorage.setItem('ht.reloaded', '1'); } catch { /* bỏ qua */ }
  location.reload();
});

(async () => {
  if (hasKey()) return go();
  Cloud.start();
  await Cloud.ready();
  if (Cloud.user && await fetchKey(await Cloud.token())) return go();
  root.render(<LockGate onOpen={go} />);
  W.__splashDone?.();
})();
