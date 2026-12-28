// 🐱 Mèo Mai (SVG tự vẽ) dùng chung: TeacherFx (hiện góc màn hình khi có sự kiện học) và 📞 Gọi Mèo Mai (màn hình cuộc gọi).
// mood: happy = mắt cười ^ ^ + má hồng · normal = mắt tròn long lanh, chớp chậm · huh = nghiêng đầu mắt tròn xoe + "?" (sai, vẫn hiền)
//       sparkle = mắt lấp lánh + giơ 2 chân (combo / xong buổi) · listen = tai dựng, nghiêng người lắng nghe · think = mắt nhìn lên.
// talking = miệng há/khép (tắt khi máy bật "giảm chuyển động").
import { useEffect, useRef } from 'react';

export type MaiMood = 'happy' | 'normal' | 'huh' | 'sparkle' | 'listen' | 'think';
export const calmMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const FUR = '#f4a85c', DARK = '#d97f2e', CREAM = '#fff3e0', INK = '#3b2314', PINK = '#ff9fb2';
const star = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`;

export function MeoMai({ mood = 'normal', talking = false, size, className = 'tfx-svg' }: { mood?: MaiMood; talking?: boolean; size?: number; className?: string }) {
  const mouth = useRef<SVGEllipseElement>(null);
  useEffect(() => {
    const m = mouth.current; if (!m) return;
    const rest = () => { m.setAttribute('ry', mood === 'huh' || mood === 'think' ? '4' : '0'); };
    rest();
    if (!talking || calmMotion()) return;
    const t = window.setInterval(() => { m.setAttribute('ry', String(2 + Math.random() * 7)); }, 110);
    return () => { clearInterval(t); rest(); };
  }, [talking, mood]);
  const perk = mood === 'listen' ? 10 : 0; // tai dựng cao hơn khi lắng nghe
  const tilt = mood === 'huh' ? -9 : mood === 'listen' ? 7 : 0;
  const [dx, dy] = mood === 'think' ? [3, -6] : mood === 'listen' ? [4, 0] : [0, 0];
  const eye = (cx: number) => mood === 'happy'
    ? <path d={`M${cx - 13} 104 Q${cx} 88 ${cx + 13} 104`} stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" />
    : mood === 'huh'
      ? <g><circle cx={cx} cy="100" r="15" fill="#fff" stroke={INK} strokeWidth="3" /><circle cx={cx + 2} cy="101" r="5.5" fill={INK} /></g>
      : <g><ellipse cx={cx} cy="100" rx="13" ry="16" fill={INK} />
        {mood === 'sparkle' ? <><path d={star(cx + 3, 95, 8)} fill="#fff" /><circle cx={cx - 5} cy="107" r="2.5" fill="#fff" /></>
          : <><circle cx={cx + 4 + dx} cy={94 + dy} r="5" fill="#fff" /><circle cx={cx - 4 + dx / 2} cy={107 + dy / 2} r="2.2" fill="#fff" /></>}</g>;
  return (
    <svg viewBox="0 0 200 200" className={className} style={size ? { width: size, height: size } : undefined} aria-hidden>
      <g transform={tilt ? `rotate(${tilt} 100 150)` : undefined}>
        {/* thân + đuôi */}
        <path d="M150 186 Q186 176 178 140 Q175 128 168 136 Q172 168 142 176Z" fill={FUR} />
        <ellipse cx="100" cy="188" rx="52" ry="26" fill={FUR} /><ellipse cx="100" cy="192" rx="28" ry="16" fill={CREAM} />
        {/* tai */}
        <path d={`M40 86 L48 ${20 - perk} L94 56Z`} fill={FUR} /><path d={`M52 76 L55 ${36 - perk} L82 58Z`} fill={PINK} />
        <path d={`M160 86 L152 ${20 - perk} L106 56Z`} fill={FUR} /><path d={`M148 76 L145 ${36 - perk} L118 58Z`} fill={PINK} />
        {/* đầu tròn mũm mĩm + vằn */}
        <ellipse cx="100" cy="110" rx="72" ry="60" fill={FUR} />
        <path d="M100 52 V68 M86 55 L89 69 M114 55 L111 69" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
        <path d="M30 104 H44 M31 116 H43 M170 104 H156 M169 116 H157" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="87" cy="132" rx="19" ry="14" fill={CREAM} /><ellipse cx="113" cy="132" rx="19" ry="14" fill={CREAM} />
        {/* mắt */}
        <g className={mood === 'normal' || mood === 'listen' ? 'tfx-eyes' : undefined}>{eye(70)}{eye(130)}</g>
        {/* má hồng */}
        <ellipse cx="54" cy="130" rx="11" ry="7" fill={PINK} opacity={mood === 'happy' || mood === 'sparkle' ? 0.9 : 0.5} />
        <ellipse cx="146" cy="130" rx="11" ry="7" fill={PINK} opacity={mood === 'happy' || mood === 'sparkle' ? 0.9 : 0.5} />
        {/* mũi + miệng "w" + miệng há khi nói */}
        <path d="M93 119 H107 L100 127Z" fill="#ff7f98" />
        <ellipse ref={mouth} cx="100" cy="138" rx="7" ry="0" fill="#c2414b" />
        <path d="M86 130 Q93 139 100 130 Q107 139 114 130" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* ria */}
        <path d="M68 128 L26 120 M68 134 L26 138 M132 128 L174 120 M132 134 L174 138" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity=".55" />
        {/* kẹp hoa (dấu hiệu của Mèo Mai) */}
        <g transform="translate(142 60)">{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos(a * Math.PI / 180) * 7} cy={Math.sin(a * Math.PI / 180) * 7} r="6" fill="#f472b6" />)}<circle r="4.5" fill="#fde68a" /></g>
        {/* chân: giơ lên khi vui hết cỡ, để trước bụng khi bình thường */}
        {mood === 'sparkle'
          ? <g><ellipse cx="24" cy="116" rx="14" ry="18" fill={FUR} transform="rotate(-18 24 116)" /><ellipse cx="24" cy="112" rx="6" ry="5" fill={PINK} /><ellipse cx="176" cy="116" rx="14" ry="18" fill={FUR} transform="rotate(18 176 116)" /><ellipse cx="176" cy="112" rx="6" ry="5" fill={PINK} /></g>
          : <g><ellipse cx="80" cy="176" rx="15" ry="10" fill={CREAM} /><ellipse cx="120" cy="176" rx="15" ry="10" fill={CREAM} /></g>}
        {mood === 'huh' && <text x="166" y="52" fontSize="44" fontWeight="900" fill="#fbbf24">?</text>}
        {mood === 'listen' && <path d="M178 92 Q190 108 178 124 M186 86 Q202 108 186 130" stroke="#22d3ee" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" />}
        {mood === 'think' && <g fill="#94a3b8"><circle cx="160" cy="40" r="4" /><circle cx="172" cy="28" r="5" /><circle cx="186" cy="14" r="6" /></g>}
      </g>
    </svg>
  );
}
