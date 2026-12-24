// Gọi AI tới khi được: lỗi / bận → đợi rồi tự gọi lại (5s, 10s, 15s… tối đa 30s), báo từng lần chờ để hiện loading.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function untilOk<T>(fn: () => Promise<T | null>, onWait: (n: number, sec: number) => void, alive: () => boolean): Promise<T | null> {
  for (let n = 1; alive(); n++) {
    const r = await fn();
    if (r || !alive()) return r;
    const sec = Math.min(30, 5 * n);
    for (let t = sec; t > 0 && alive(); t--) { onWait(n, t); await sleep(1000); }
  }
  return null;
}
