// 🛒 CỬA HÀNG THẺ PROFILE: đổi ⭐ lấy hiệu ứng động cho thẻ. Hiệu ứng cơ bản rẻ, nâng cao đắt.
// Mua rồi thì đổi qua lại miễn phí. Thẻ đang dùng hiện cho mọi người ở bảng xếp hạng (Thành tựu).
import { ProfileCard, FX, TIER, myCard, type FxTier } from './ProfileCard';
import { Section } from './ui';
import { celebrate, CountUp } from './Celebrate';
import { Cloud } from '../lib/cloud';
import { balance } from '../lib/nick';
import { perm } from '../lib/perm';
import { streakNow } from '../lib/progress';
import { askConfirm, emit, save, toast, useApp } from '../state/store';

export function CardShop() {
  const { P } = useApp(), u = Cloud.user, bal = perm.admin ? 999999 : balance(P);
  const C = P.card || { own: ['none'], on: 'none' }, me = myCard(P, (P.nick || u?.displayName || 'Bạn học').slice(0, 24), u?.photoURL || '', streakNow(P));
  const use = (k: string) => { P.card = { ...C, on: k }; save(); emit(); toast('🎴 Đã đổi hiệu ứng thẻ'); };
  const buy = async (k: string, name: string, cost: number) => {
    if (bal < cost) { toast(`Cần ${cost} ⭐, bạn còn ${bal} ⭐ — học thêm để tích điểm nhé`); return; }
    if (!(await askConfirm({ icon: '🎴', title: `Đổi ${cost} ⭐ lấy “${name}”?`, msg: 'Mua 1 lần dùng mãi, đổi qua lại hiệu ứng đã mua miễn phí.', ok: `Đổi ${cost} ⭐` }))) return;
    if (!perm.admin) P.spent = (P.spent || 0) + cost;
    P.card = { own: [...new Set([...C.own, k])], on: k }; save(); emit(); celebrate(`✨ ${name}`);
  };
  return (
    <>
      <Section>
        <div className="row between wrap"><h3 className="m-0">🎴 Thẻ profile của bạn</h3><b className="pts">⭐ <CountUp value={bal} /> điểm</b></div>
        <p className="muted small m-0">Mọi người xem được thẻ này khi bấm vào tên bạn ở 🏅 Bảng xếp hạng{u ? '' : ' (cần đăng nhập Google)'}. Rê chuột hoặc chạm vào thẻ để xem hiệu ứng.</p>
        <div className="pc-sheet"><ProfileCard d={me} /></div>
      </Section>
      {(['basic', 'mid', 'pro'] as FxTier[]).map((t) => (
        <Section key={t}>
          <h3 className="m-0 mb-2">{TIER[t]}</h3>
          <div className="fx-shop">{FX.filter((f) => f[4] === t).map(([k, name, desc, cost]) => {
            const own = C.own.includes(k) || cost === 0, on = (C.on || 'none') === k;
            return (
              <div key={k} className={'fx-item' + (on ? ' on' : '')}>
                <ProfileCard d={me} fx={k} small />
                <h4>{name}<span className="chip2">{cost ? `${cost} ⭐` : 'Miễn phí'}</span></h4>
                <p>{desc}</p>
                {on ? <button className="btn sm" disabled>✓ Đang dùng</button>
                  : own ? <button className="btn sm ghost" onClick={() => use(k)}>Dùng hiệu ứng này</button>
                    : <button className={'btn sm' + (bal < cost ? ' ghost' : ' glow')} onClick={() => buy(k, name, cost)}>{bal < cost ? `🔒 Cần ${cost} ⭐` : `Đổi ${cost} ⭐`}</button>}
              </div>
            );
          })}</div>
        </Section>
      ))}
    </>
  );
}
