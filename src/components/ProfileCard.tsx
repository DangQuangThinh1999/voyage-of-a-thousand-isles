// 🎴 THẺ PROFILE: thông tin quá trình học (band, chuỗi ngày, số từ, XP, điểm thi thử, % đúng 4 kỹ năng).
// Đổi ⭐ lấy hiệu ứng động cho thẻ (cơ bản rẻ → nâng cao đắt). Ai cũng xem được thẻ của nhau ở bảng xếp hạng.
// Hiệu ứng làm bằng CSS thuần (styles.css, mục "Thẻ profile"), chỉ thêm 1 bộ đọc vị trí chuột cho đèn rọi / nghiêng 3D.
import { useState, type CSSProperties, type PointerEvent } from 'react';
import type { Progress } from '../lib/progress';
import { bankLearned, levelNow } from '../lib/progress';

export type FxTier = 'basic' | 'mid' | 'pro';
/** [mã, tên, mô tả, giá ⭐, cấp] */
export const FX: [string, string, string, number, FxTier][] = [
  ['none', 'Mặc định', 'Thẻ tĩnh, không hiệu ứng', 0, 'basic'],
  ['lift', 'Nổi lên', 'Rê chuột: thẻ nhấc lên, bóng đổ nhiều lớp', 60, 'basic'],
  ['bounce', 'Nảy đàn hồi', 'Bật lên như lò xo, ánh cam toả dưới thẻ', 90, 'basic'],
  ['frost', 'Kính mờ', 'Nền màu sau lớp kính, rê chuột kính mờ dày hơn', 120, 'basic'],
  ['sweep', 'Vệt sáng', 'Một vệt sáng cầu vồng quét chéo qua thẻ', 150, 'basic'],
  ['spot', 'Đèn rọi', 'Vầng sáng đi theo con trỏ chuột', 250, 'mid'],
  ['ripple', 'Sóng lan', 'Hai vòng sóng toả ra từ chỗ chuột chạm vào', 300, 'mid'],
  ['aurora', 'Cực quang', 'Dải màu mờ trôi chậm, rê chuột trôi nhanh và rõ hơn', 350, 'mid'],
  ['flip', 'Lật thẻ', 'Rê chuột / chạm: lật ra mặt sau xem kỹ năng', 420, 'mid'],
  ['conic', 'Viền cầu vồng', 'Viền màu chạy vòng quanh thẻ', 600, 'pro'],
  ['aura', 'Hào quang', 'Vầng hào quang cầu vồng xoay quanh thẻ', 750, 'pro'],
  ['neon', 'Đèn neon', 'Viền và tên sáng như biển neon, có nhấp nháy', 850, 'pro'],
  ['holo', 'Hologram', 'Lớp ánh kim đổi màu như thẻ bài hiếm + nghiêng nhẹ', 1000, 'pro'],
  ['tilt', 'Nghiêng 3D', 'Thẻ nghiêng theo chuột, có vệt phản chiếu', 1100, 'pro'],
  ['glitch', 'Glitch RGB', 'Tên tách 3 màu giật như màn hình lỗi, có vạch quét', 1300, 'pro'],
];
export const TIER: Record<FxTier, string> = { basic: '🟢 Cơ bản', mid: '🔵 Trung cấp', pro: '🟣 Nâng cao' };

export interface CardData { name: string; photo?: string; band: string; streak: number; words: number; xp: number; best?: number; days?: number; sk?: Record<string, number>; card?: string }
const SK: [string, string][] = [['listen', '🎧 Nghe'], ['read', '📖 Đọc'], ['write', '✍️ Viết'], ['speak', '🗣️ Nói']];

/** % đúng từng kỹ năng từ P.sk = { listen: [đúng, tổng], … } */
export function skillPct(P: Progress): Record<string, number> {
  return Object.fromEntries(SK.map(([k]) => { const v = P.sk?.[k]; return [k, v && v[1] ? Math.round((v[0] / v[1]) * 100) : 0]; }));
}
export function myCard(P: Progress, name: string, photo = '', streak = 0): CardData {
  return { name, photo, band: levelNow(P), streak, words: bankLearned(P), xp: P.xp || 0, best: P.best, days: Object.keys(P.days || {}).length, sk: skillPct(P), card: P.card?.on || 'none' };
}

function Face({ d, back }: { d: CardData; back?: boolean }) {
  const head = (
    <div className="pc-top">
      {d.photo ? <img src={d.photo} alt="" referrerPolicy="no-referrer" /> : <span className="pc-av">⛵</span>}
      <div className="pc-who"><b className="pc-name" data-text={d.name}>{d.name}</b><small>IELTS ~{d.band} · 🔥 {d.streak} ngày</small></div>
      <span className="pc-brand">Hải Trình</span>
    </div>
  );
  const stats = (
    <div className="pc-stats">
      <div><b>{d.words.toLocaleString('vi-VN')}</b><small>từ đã học</small></div>
      <div><b>{d.xp.toLocaleString('vi-VN')}</b><small>⭐ XP</small></div>
      <div><b>{d.best ?? '–'}</b><small>🏁 thi thử</small></div>
      <div><b>{d.days ?? 0}</b><small>ngày học</small></div>
    </div>
  );
  const skills = (
    <div className="pc-sk">{SK.map(([k, l]) => { const v = d.sk?.[k] || 0; return <div key={k}><span>{l}</span><i><em style={{ width: v + '%' }} /></i><b>{v ? v + '%' : '–'}</b></div>; })}</div>
  );
  if (d.card === 'flip') return back ? <div className="pc-in">{head}<p className="pc-cap">Tỉ lệ đúng theo kỹ năng</p>{skills}</div> : <div className="pc-in">{head}{stats}<p className="pc-cap">↻ Rê chuột / chạm để lật xem kỹ năng</p></div>;
  return <div className="pc-in">{head}{stats}{skills}</div>;
}

/** Thẻ profile có hiệu ứng (fx = mã trong FX, mặc định lấy d.card). small = bản thu nhỏ trong cửa hàng */
export function ProfileCard({ d, fx, small }: { d: CardData; fx?: string; small?: boolean }) {
  const f = fx || d.card || 'none', [hov, setHov] = useState(false), [v, setV] = useState<CSSProperties>({});
  // Vị trí chuột → biến CSS cho đèn rọi, sóng lan, hologram, nghiêng 3D
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    setV({ '--mx': x + 'px', '--my': y + 'px', '--rx': ((x / r.width - 0.5) * 16).toFixed(1) + 'deg', '--ry': ((0.5 - y / r.height) * 12).toFixed(1) + 'deg', '--px': ((x / r.width) * 100).toFixed(0) + '%' } as CSSProperties);
  };
  const data = { ...d, card: f };
  return (
    <div className={`pc-wrap fx-${f}${hov ? ' hov' : ''}${small ? ' sm' : ''}`} style={v} onPointerMove={move} onPointerEnter={move}
      onPointerLeave={() => { setV({}); setHov(false); }} onClick={() => setHov(!hov)}>
      {f === 'flip'
        ? <div className="pc-rot"><div className="pc"><Face d={data} /></div><div className="pc pc-back"><Face d={data} back /></div></div>
        : <div className="pc"><span className="pc-fx" /><Face d={data} /></div>}
    </div>
  );
}
