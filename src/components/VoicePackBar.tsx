// Thanh nhỏ góc dưới: đang tải bộ giọng IELTS trên máy lần đầu (~90 MB, chỉ 1 lần)
import { useEffect, useState } from 'react';
import { kokoroPct, onKokoroProgress } from '../lib/kokoro';

export function VoicePackBar() {
  const [p, setP] = useState(kokoroPct());
  useEffect(() => onKokoroProgress(setP), []);
  if (p < 0 || p >= 100) return null;
  return (
    <div className="vpack" role="status">
      <span>🎙️ Đang tải bộ giọng chuẩn IELTS (lần đầu, ~90 MB): <b>{p}%</b></span>
      <div className="vpack-bar"><i style={{ width: p + '%' }} /></div>
    </div>
  );
}
