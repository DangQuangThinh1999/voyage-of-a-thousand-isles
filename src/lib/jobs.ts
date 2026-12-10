// ⏳ Việc chạy nền (AI soạn đề lâu): người học cứ đi học phần khác, xong sẽ hiện thông báo 🔔.
// Bấm thông báo → nhảy tới đúng chỗ đề vừa tạo. Bấm ✕ (không thích đề đó) → đề chưa làm sẽ tự xoá vào ngày mai.
import { useSyncExternalStore } from 'react';
import { app, emit } from '../state/store';

export interface Job { id: string; label: string; path: string; key: string; status: 'run' | 'done' | 'err'; msg?: string; at: number; sig?: string; hidden?: boolean; delAt?: number }
const KEY = 'ht.jobs.v1';
let jobs: Job[] = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } })();
// Tải lại trang giữa chừng → việc đang chạy đã mất
jobs = jobs.map((j) => (j.status === 'run' ? { ...j, status: 'err', msg: 'Bị gián đoạn do tải lại trang — mở lại để tạo đề mới' } : j));
const subs = new Set<() => void>();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(jobs.slice(0, 20))); } catch { /* bỏ qua */ } subs.forEach((f) => f()); };
const upd = (id: string, x: Partial<Job>) => { jobs = jobs.map((j) => (j.id === id ? { ...j, ...x } : j)); save(); };

/** Dọn đề người học đã bỏ (✕) từ hôm trước mà chưa mở làm */
export function purgeJobs() {
  const now = Date.now();
  jobs = jobs.filter((j) => {
    if (!j.delAt || j.delAt > now) return true;
    try { const v = JSON.parse(localStorage.getItem(j.key) || 'null'); if (v && j.sig && JSON.stringify(v).includes(j.sig) && !Object.keys(v.ans || {}).length) localStorage.removeItem(j.key); } catch { /* bỏ qua */ }
    return false;
  });
  jobs = jobs.filter((j) => now - j.at < 3 * 86400_000 || j.delAt);
  save();
}

/** Chạy fn ở nền. fn tự ghi kết quả vào localStorage[key] và trả về chữ ký (vd tiêu đề đề) để nhận diện. */
export function runJob(o: { label: string; key: string; path?: string }, fn: () => Promise<string | void>): string {
  const j = startJob(o);
  fn().then((sig) => j.done(sig || undefined)).catch((e) => j.fail((e as Error).message));
  return j.id;
}
/** Bắt đầu 1 việc nền tự quản (khi code đã có vòng chạy riêng, vd đề kiểm tra tuần): trả về done / fail */
export function startJob(o: { label: string; key: string; path?: string }) {
  const id = Math.random().toString(36).slice(2, 9);
  jobs = [{ id, label: o.label, key: o.key, path: o.path || location.pathname + location.search, status: 'run' as const, at: Date.now() }, ...jobs.filter((j) => !(j.key === o.key && j.status !== 'done'))];
  save();
  const fire = () => dispatchEvent(new CustomEvent('job-update', { detail: o.key }));
  return {
    id,
    done: (sig?: string) => { upd(id, { status: 'done', sig }); fire(); },
    fail: (msg: string) => { upd(id, { status: 'err', msg }); fire(); },
  };
}
export const jobRunning = (key: string) => jobs.some((j) => j.key === key && j.status === 'run');
export const jobError = (key: string) => jobs.find((j) => j.key === key && j.status === 'err' && !j.hidden)?.msg || '';
/** Đã mở đề → ẩn thông báo, giữ dữ liệu */
export function openJob(id: string) {
  const j = jobs.find((x) => x.id === id); if (!j) return;
  if (j.status !== 'run') upd(id, { hidden: true, delAt: undefined });
  // Luôn mở lại trang (kể cả đang ở cùng trang nhưng khác tab con) → trang đọc đề mới từ localStorage
  if (location.pathname + location.search !== j.path) history.pushState(null, '', j.path);
  dispatchEvent(new PopStateEvent('popstate'));
  app.nav++; app.scrollReq = 'top'; emit();
}
/** Không thích → ẩn thông báo, mai xoá đề (nếu vẫn chưa làm) */
export function dismissJob(id: string) { const t = new Date(); t.setHours(24, 0, 0, 0); upd(id, { hidden: true, delAt: jobs.find((j) => j.id === id)?.status === 'done' ? t.getTime() : Date.now() }); }
/** Đang ở đúng trang của đề → coi như đã xem */
export function seenKey(key: string) { if (jobs.some((j) => j.key === key && j.status !== 'run' && !j.hidden)) { jobs = jobs.map((j) => (j.key === key && j.status !== 'run' ? { ...j, hidden: true } : j)); save(); } }
export function useJobs(): Job[] { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => jobs); }
