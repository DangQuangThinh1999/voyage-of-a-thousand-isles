// Tải SẴN giọng chuẩn của 1 từ/câu/bài (không tự phát) và báo tiến độ cho nút Phát — dùng chung cho mọi nút nghe:
// 'load' (kèm %: số đoạn đã tải, hoặc % tải giọng chạy trên máy; nếu không có % thì số giây đã chờ)
// → 'ready' (bấm là phát ngay từ bộ nhớ) → 'fail' (lỗi / quá lâu: nút vẫn phát được bằng giọng máy, có thể Tải lại).
import { useEffect, useState } from 'react';
import { onKokoroProgress } from './kokoro';
import { preloadSpeak, type Role, type Within } from './speech';

export type VoiceState = { st: 'idle' | 'load' | 'ready' | 'fail'; pct: number; sec: number };
const GIVE_UP = 25; // giây chưa xong → cho phát bằng giọng máy (vẫn tải tiếp ở nền, xong thì tự chuyển sang giọng chuẩn)

/** enabled = false → chưa tải (vd nút chưa hiện trên màn hình) */
export function useVoiceReady(text: string, o: { role?: Role; within?: Within; enabled?: boolean } = {}): [VoiceState, () => void] {
  const { role, within, enabled = true } = o;
  const [s, set] = useState<VoiceState>({ st: enabled ? 'load' : 'idle', pct: -1, sec: 0 }), [n, setN] = useState(0);
  const key = JSON.stringify([text, role, within]);
  useEffect(() => {
    if (!enabled) { set({ st: 'idle', pct: -1, sec: 0 }); return; }
    let live = true; const t0 = Date.now();
    set({ st: 'load', pct: -1, sec: 0 });
    const off = onKokoroProgress((p) => { if (live) set((x) => (x.st === 'load' ? { ...x, pct: p } : x)); });
    const tick = setInterval(() => { if (!live) return; const sec = Math.floor((Date.now() - t0) / 1000); set((x) => (x.st !== 'load' ? x : sec >= GIVE_UP ? { ...x, st: 'fail', sec } : { ...x, sec })); }, 1000);
    preloadSpeak(text, role, within, (d, t) => { if (live && t > 1) set((x) => (x.st === 'load' ? { ...x, pct: Math.round((d / t) * 100) } : x)); })
      .then((ok) => { if (live) set((x) => ({ ...x, st: ok ? 'ready' : 'fail', pct: ok ? 100 : x.pct })); })
      .finally(() => clearInterval(tick));
    return () => { live = false; off(); clearInterval(tick); };
  }, [key, enabled, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return [s, () => setN((x) => x + 1)];
}

/** Chữ hiện trên nút khi đang tải: "⏳ 40%" / "⏳ 3s" / "⏳" */
export const loadingLabel = (v: VoiceState) => '⏳' + (v.pct >= 0 && v.pct < 100 ? ` ${v.pct}%` : v.sec >= 2 ? ` ${v.sec}s` : '');

/** Tải TRƯỚC giọng cho cả danh sách (vd 10 từ + câu ví dụ của buổi học) ở nền, LẦN LƯỢT từng cái (chỉ chiếm 1 lượt tải,
 *  nút đang hiện vẫn còn 1 lượt riêng) → học tới từ nào là bấm nghe ngay, chỉ phải chờ từ đầu. Rời trang thì dừng. */
export function usePreloadAll(texts: (string | undefined)[], role?: Role) {
  const key = JSON.stringify([texts, role]);
  useEffect(() => {
    let live = true;
    (async () => { for (const t of texts) { if (!live) return; if (t) await preloadSpeak(t, role).catch(() => false); } })();
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
