import { StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import App from './App';
import { initApp } from './state/store';

// Chạy sau khi đã mở khoá nội dung (main.tsx)
export function boot(root: Root) {
initApp();
try { sessionStorage.removeItem('ht.ckfail'); } catch { /* bỏ qua */ }


// Móc kiểm thử (chỉ có khi chạy dev hoặc build với VITE_TEST_HOOK=1), dùng cho Playwright
if (import.meta.env.DEV || import.meta.env.VITE_TEST_HOOK === '1') {
  import('./testHook').then((m) => m.install());
}

root.render(<StrictMode><App /></StrictMode>);

// App đã vẽ xong → đẩy thanh tải lên 100% và ẩn màn hình chờ (giữ tối thiểu ~0,8 giây cho mượt)
const W = window as unknown as { __splashDone?: () => void };
requestAnimationFrame(() => setTimeout(() => W.__splashDone?.(), Math.max(0, 800 - performance.now())));
}
