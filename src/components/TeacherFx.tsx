// ✨ Mèo Mai (components/MeoMai.tsx): nhân vật nhỏ góc dưới bên trái, hiện 1,5–3 giây khi có sự kiện học (đúng / sai / combo / thuộc từ / xong buổi).
// KHÔNG phát âm thanh: chỉ bóng chữ + miệng mấp máy. Pháo giấy dùng chung celebrate(). Tắt được ở Cài đặt (settings.fx = false);
// máy bật "giảm chuyển động" → chỉ hiện bóng chữ, không nhún nhảy. Gọi teacherFx() ở bất kỳ đâu.
import { useEffect, useState, type CSSProperties } from 'react';
import { MeoMai, calmMotion as calm, type MaiMood } from './MeoMai';
import { celebrate } from './Celebrate';
import { app } from '../state/store';
import { streakNow } from '../lib/progress';

export type FxKind = 'ok' | 'bad' | 'combo' | 'word' | 'day';
interface Ev { id: number; kind: FxKind; text: string; badge?: string }

const SAY: Record<FxKind, string[]> = {
  ok: ['Giỏi quá! Chính xác luôn 🎉', 'Đúng rồi! Tuyệt vời 👏', 'Chuẩn luôn! Cứ thế phát huy nhé ✨', 'Hay lắm! 💯'],
  bad: ['Gần đúng rồi! Xem lời giải bên dưới nhé 💪', 'Không sao, sai mới nhớ lâu nha 🐾', 'Cố lên! Câu sau chắc chắn đúng 🌱', 'Đọc kỹ đáp án rồi làm tiếp nha 🤗'],
  combo: [],
  word: ['Thêm 1 từ vào sổ rồi! meo~ 🐾', 'Thuộc thêm 1 từ! ⭐', 'Từ này là của bạn rồi! 📗'],
  day: ['Xuất sắc! Xong buổi học rồi 🎉 Mai học tiếp nhé!'],
};
const SHOW: Record<FxKind, number> = { ok: 1800, bad: 2400, combo: 2300, word: 1900, day: 3000 };
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

let fire: (e: Ev) => void = () => {};
let seq = 0, run = 0; // run = số câu đúng liên tiếp (sai → về 0)
let lastPt: { x: number; y: number; t: number } | null = null; // chỗ vừa bấm → pháo giấy bung tại đó

/** Sai nhưng không hiện mèo (màn hình đã báo sai, tránh che ô sửa): chỉ đặt lại chuỗi combo */
export const resetCombo = () => { run = 0; };
/** Báo 1 sự kiện học. 'ok' đúng liền 3 / 5 / 10 (rồi mỗi 5) câu tự thành combo; 'bad' đặt lại chuỗi. */
export function teacherFx(kind: FxKind, text?: string) {
  if (kind === 'ok') { run++; if (run === 3 || run === 5 || run === 10 || (run > 10 && run % 5 === 0)) kind = 'combo'; }
  else if (kind === 'bad') run = 0;
  if (app.P?.settings?.fx === false) return;
  const ev: Ev = { id: ++seq, kind, text: text || (kind === 'combo' ? `Wow, ${run} câu liền! Đang “cháy” lắm 🔥` : pick(SAY[kind])) };
  if (kind === 'combo') ev.badge = `🔥 x${run} COMBO!`;
  if (kind === 'day') { const s = streakNow(app.P); if (s > 0) ev.badge = `🔥 ${s} ngày liên tiếp`; }
  fire(ev);
  const p = lastPt && Date.now() - lastPt.t < 4000 ? lastPt : { x: Math.min(innerWidth / 2, 220), y: innerHeight - 200 };
  if (kind === 'ok') celebrate('✅', p);
  else if (kind === 'combo') celebrate(`🔥 x${run}`, p);
  else if (kind === 'word') celebrate('⭐ +1 từ', p);
  else if (kind === 'day') celebrate('🏆 +40 XP', { big: true });
}

const MOOD: Record<FxKind, MaiMood> = { ok: 'happy', bad: 'huh', combo: 'sparkle', word: 'happy', day: 'sparkle' };
const MOVE: Record<FxKind, string> = { ok: 'bounce', bad: 'tilt', combo: 'bounce', word: 'bounce', day: 'clap' };
const STARS = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return { dx: Math.round(Math.cos(a) * 80), dy: Math.round(Math.sin(a) * 60) }; });

/** Gắn 1 lần cạnh <Celebrate /> */
export function TeacherFx() {
  const [ev, setEv] = useState<Ev | null>(null), [talk, setTalk] = useState(false);
  useEffect(() => {
    let hide = 0, quiet = 0;
    const onDown = (e: PointerEvent) => { lastPt = { x: e.clientX, y: e.clientY, t: Date.now() }; };
    addEventListener('pointerdown', onDown, { capture: true, passive: true });
    fire = (e) => {
      clearTimeout(hide); clearTimeout(quiet); setEv(e); setTalk(true);
      const dur = SHOW[e.kind];
      hide = window.setTimeout(() => setEv(null), dur);
      quiet = window.setTimeout(() => setTalk(false), Math.min(dur - 300, 400 + e.text.length * 45)); // miệng mấp máy theo độ dài câu
    };
    return () => { fire = () => {}; clearTimeout(hide); clearTimeout(quiet); removeEventListener('pointerdown', onDown, { capture: true }); };
  }, []);
  if (!ev) return null;
  return (
    <div key={ev.id} className={`tfx tfx-${ev.kind}${calm() ? ' calm' : ''}`} role="status" aria-live="polite">
      <div className={'tfx-fig tfx-' + MOVE[ev.kind]}>
        <MeoMai mood={MOOD[ev.kind]} talking={talk} />
        {ev.kind === 'word' && STARS.map((s, i) => <span key={i} className="tfx-star" style={{ '--dx': s.dx + 'px', '--dy': s.dy + 'px' } as CSSProperties}>⭐</span>)}
        {ev.kind === 'day' && <span className="tfx-trophy">🏆</span>}
        <b className="tfx-name">Mèo Mai</b>
      </div>
      <div className="tfx-say">{ev.badge && <span className="tfx-badge">{ev.badge}</span>}{ev.text}</div>
    </div>
  );
}
