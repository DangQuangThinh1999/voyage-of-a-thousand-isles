// 🔒 Màn hình khoá: nội dung bài học chỉ mở cho người đã đăng nhập Google (chìa khoá giải mã do server cấp).
import { useState } from 'react';
import { Cloud } from '../lib/cloud';
import { fetchKey } from '../lib/vault';

export function LockGate({ onOpen }: { onOpen: () => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const login = async () => {
    setBusy(true); setErr('');
    try {
      if (!Cloud.user) await Cloud.signIn();
      if (await fetchKey(await Cloud.token())) return onOpen();
      setErr('Máy chủ chưa cấp quyền mở bài học. Thử lại sau ít phút nhé.');
    } catch (e) { setErr(e instanceof Error && /popup-closed|cancelled/.test(e.message) ? 'Bạn đã đóng cửa sổ đăng nhập.' : 'Không đăng nhập được, kiểm tra mạng rồi thử lại.'); }
    setBusy(false);
  };
  return (
    <div className="lock-gate">
      <div className="card lock-card">
        <img src="/logo-256.webp" alt="" width={96} height={96} className="lock-logo" />
        <h1 className="m-0" style={{ fontSize: '1.6rem' }}>Hải Trình 9.0</h1>
        <p className="m-0">Học IELTS từ mất gốc: lộ trình 1-1 mỗi ngày, AI chấm Nói và Viết theo chuẩn IELTS. <a href="/gioi-thieu">Xem giới thiệu</a></p>
        <p>🔒 Bài học chỉ dành cho học viên đã đăng nhập.</p>
        <p className="small muted">Đăng nhập Google để mở toàn bộ lộ trình, từ vựng, ngữ pháp và lưu tiến độ trên mọi thiết bị.</p>
        <button className="btn big" disabled={busy} onClick={login}>{busy ? '⏳ Đang mở khoá…' : '🔑 Đăng nhập bằng Google'}</button>
        {err && <p className="small badc">{err}</p>}
        <p className="small muted">© Hải Trình. Nội dung có bản quyền, vui lòng không sao chép.</p>
      </div>
    </div>
  );
}
