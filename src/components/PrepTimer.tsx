// ⏱ 1 phút chuẩn bị Part 2 (đúng thi thật: giám khảo đưa cue card + giấy bút, 60 giây ghi ý rồi mới nói 1–2 phút).
// Dùng chung cho Luyện nói (Part 2) và Đề IELTS. Không tự phát âm thanh, không tự bật micro: hết giờ chỉ nhắc bấm nói.
import { useEffect, useState } from 'react';

export function PrepTimer({ sec = 60 }: { sec?: number }) {
  const [left, setLeft] = useState<number | null>(null), [notes, setNotes] = useState('');
  useEffect(() => {
    if (left === null || left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t);
  }, [left]);
  if (left === null) return <button className="btn ghost sm" onClick={() => setLeft(sec)}>⏱ Bắt đầu 1 phút chuẩn bị (như thi thật)</button>;
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <div className="prep">
      <div className="row between"><b>{left > 0 ? `⏱ Chuẩn bị: ${mm}` : '⏰ Hết 1 phút! Bấm ghi âm và nói ngay 1–2 phút'}</b>
        {left > 0 && <button className="btn ghost sm" onClick={() => setLeft(0)}>Sẵn sàng rồi</button>}</div>
      <div className="bar"><i style={{ width: `${(left / sec) * 100}%` }} /></div>
      <textarea className="ans" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi vài TỪ KHOÁ (không viết cả câu), mỗi gợi ý 1–2 từ… Thi thật cũng được ghi nháp như vậy." />
    </div>
  );
}
