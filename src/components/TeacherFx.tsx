// ✨ Cô Mai: nhân vật nhỏ góc dưới bên trái, hiện 1,5–3 giây khi có sự kiện học (đúng / sai / combo / thuộc từ / xong buổi).
// KHÔNG phát âm thanh: chỉ bóng chữ + miệng mấp máy. Pháo giấy dùng chung celebrate(). Tắt được ở Cài đặt (settings.fx = false);
// máy bật "giảm chuyển động" → chỉ hiện bóng chữ, không nhún nhảy. Gọi teacherFx() ở bất kỳ đâu.
import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { celebrate } from './Celebrate';
import { app } from '../state/store';
import { streakNow } from '../lib/progress';

export type FxKind = 'ok' | 'bad' | 'combo' | 'word' | 'day';
interface Ev { id: number; kind: FxKind; text: string; badge?: string }

const SAY: Record<FxKind, string[]> = {
  ok: ['Giỏi quá! Chính xác luôn 🎉', 'Đúng rồi! Tuyệt vời 👏', 'Chuẩn luôn! Cứ thế phát huy nhé ✨', 'Hay lắm! 💯'],
  bad: ['Gần đúng rồi! Xem lời giải bên dưới nhé 💪', 'Không sao, sai mới nhớ lâu 😊', 'Cố lên! Câu sau chắc chắn đúng 🌱', 'Đọc kỹ đáp án rồi làm tiếp nha 🤗'],
  combo: [],
  word: ['Thêm 1 từ vào sổ rồi! 📗', 'Thuộc thêm 1 từ! ⭐', 'Từ này là của bạn rồi! 📗'],
  day: ['Xuất sắc! Xong buổi học rồi 🎉 Mai học tiếp nhé!'],
};
const SHOW: Record<FxKind, number> = { ok: 1800, bad: 2400, combo: 2300, word: 1900, day: 3000 };
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let fire: (e: Ev) => void = () => {};
let seq = 0, run = 0; // run = số câu đúng liên tiếp (sai → về 0)
let lastPt: { x: number; y: number; t: number } | null = null; // chỗ vừa bấm → pháo giấy bung tại đó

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

/** Hình Cô Mai (SVG); happy = mắt cười; mouth = ref để mấp máy miệng */
function CoMai({ happy, mouth }: { happy: boolean; mouth: Ref<SVGEllipseElement> }) {
  return (
    <svg viewBox="0 0 200 200" className="tfx-svg" aria-hidden>
      <path d="M40 95 Q38 30 100 26 Q162 30 160 95 L165 150 Q150 120 140 100 L60 100 Q50 120 35 150 Z" fill="#2b1a12" />
      <ellipse cx="100" cy="102" rx="56" ry="60" fill="#ffd9bf" />
      <path d="M46 92 Q60 40 100 42 Q140 40 154 92 Q130 62 100 66 Q70 62 46 92Z" fill="#3a2418" />
      {happy ? <g><path d="M68 106 Q78 94 88 106" stroke="#2b1a12" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M112 106 Q122 94 132 106" stroke="#2b1a12" strokeWidth="5" fill="none" strokeLinecap="round" /></g>
        : <g className="tfx-eyes"><ellipse cx="78" cy="104" rx="9" ry="12" fill="#2b1a12" /><ellipse cx="122" cy="104" rx="9" ry="12" fill="#2b1a12" />
          <circle cx="81" cy="99" r="3.5" fill="#fff" /><circle cx="125" cy="99" r="3.5" fill="#fff" /></g>}
      <ellipse cx="64" cy="128" rx="10" ry="6" fill="#ff9fb0" opacity=".7" /><ellipse cx="136" cy="128" rx="10" ry="6" fill="#ff9fb0" opacity=".7" />
      <ellipse ref={mouth} cx="100" cy="136" rx="10" ry="4" fill="#c2414b" />
      <path d="M58 168 Q100 150 142 168 L150 200 L50 200Z" fill="#ec4899" /><path d="M86 160 L100 176 L114 160" fill="#fff" />
      <circle cx="150" cy="58" r="10" fill="#f472b6" /><circle cx="150" cy="58" r="4" fill="#fde68a" />
    </svg>
  );
}

const MOVE: Record<FxKind, string> = { ok: 'bounce', bad: 'tilt', combo: 'bounce', word: 'bounce', day: 'clap' };
const STARS = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return { dx: Math.round(Math.cos(a) * 80), dy: Math.round(Math.sin(a) * 60) }; });

/** Gắn 1 lần cạnh <Celebrate /> */
export function TeacherFx() {
  const [ev, setEv] = useState<Ev | null>(null);
  const mouth = useRef<SVGEllipseElement>(null);
  useEffect(() => {
    let hide = 0, talk = 0;
    const onDown = (e: PointerEvent) => { lastPt = { x: e.clientX, y: e.clientY, t: Date.now() }; };
    addEventListener('pointerdown', onDown, { capture: true, passive: true });
    fire = (e) => {
      clearTimeout(hide); clearInterval(talk); setEv(e);
      const dur = SHOW[e.kind];
      hide = window.setTimeout(() => setEv(null), dur);
      if (calm()) return;
      const end = Date.now() + Math.min(dur - 300, 400 + e.text.length * 45); // miệng mấp máy theo độ dài câu
      talk = window.setInterval(() => {
        const m = mouth.current; if (!m) return;
        if (Date.now() > end) { clearInterval(talk); m.setAttribute('rx', '10'); m.setAttribute('ry', '4'); return; }
        m.setAttribute('ry', String(3 + Math.random() * 9)); m.setAttribute('rx', String(8 + Math.random() * 4));
      }, 90);
    };
    return () => { fire = () => {}; clearTimeout(hide); clearInterval(talk); removeEventListener('pointerdown', onDown, { capture: true }); };
  }, []);
  if (!ev) return null;
  return (
    <div key={ev.id} className={`tfx tfx-${ev.kind}${calm() ? ' calm' : ''}`} role="status" aria-live="polite">
      <div className={'tfx-fig tfx-' + MOVE[ev.kind]}>
        <CoMai happy={ev.kind !== 'bad'} mouth={mouth} />
        {ev.kind === 'word' && STARS.map((s, i) => <span key={i} className="tfx-star" style={{ '--dx': s.dx + 'px', '--dy': s.dy + 'px' } as CSSProperties}>⭐</span>)}
        {ev.kind === 'day' && <span className="tfx-trophy">🏆</span>}
        <b className="tfx-name">Cô Mai</b>
      </div>
      <div className="tfx-say">{ev.badge && <span className="tfx-badge">{ev.badge}</span>}{ev.text}</div>
    </div>
  );
}
