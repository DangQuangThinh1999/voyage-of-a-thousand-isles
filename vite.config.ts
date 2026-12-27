import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { execSync } from 'node:child_process';
import { vault } from './tools/vaultPlugin';

// Phiên bản = mã commit ngắn (Vercel có sẵn VERCEL_GIT_COMMIT_SHA) + giờ build → xem ở Cài đặt / cuối cột trái để biết bản mới đã lên chưa
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || (() => { try { return execSync('git rev-parse HEAD').toString(); } catch { return 'dev'; } })()).trim().slice(0, 7);

// base '/': đường dẫn phân tầng (/tuan-1/hello) cần tài nguyên ở gốc trang
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), vault()],
  // es2022: cần top-level await cho module nội dung đã mã hoá
  build: { target: 'es2022' },
  define: { __APP_SEMVER__: JSON.stringify(process.env.npm_package_version || '1.0.0'), __APP_VER__: JSON.stringify(sha), __APP_BUILT__: JSON.stringify(new Date().toISOString()) },
});
