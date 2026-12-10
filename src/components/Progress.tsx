import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

/** Thanh tiến trình theo bước cho việc chấm / phân tích (máy chấm nhanh → AI → tổng hợp), có đếm giây */
export function StepProgress({ steps, step, note }: { steps: string[]; step: number; note?: string }) {
  const [sec, setSec] = useState(0);
  useEffect(() => { const t = setInterval(() => setSec((s) => s + 1), 1000); return () => clearInterval(t); }, []);
  const pct = Math.min(96, ((step + 0.5) / steps.length) * 100 + Math.min(20, sec * 0.6));
  return (
    <div className="stepprog" role="status" aria-live="polite">
      <div className="sp-bar"><motion.i animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} /></div>
      <div className="sp-steps">
        {steps.map((s, i) => (
          <span key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
            {i < step ? '✓' : i === step ? <span className="spin" /> : '○'} {s}
          </span>
        ))}
      </div>
      <div className="muted small">⏱ {sec} giây{note ? ` · ${note}` : ''}</div>
    </div>
  );
}

/** Thanh chờ dùng chung cho MỌI chỗ đang tải: % chạy dần (chậm lại khi gần xong) + ước tính số giây còn lại.
 *  est = thời gian ước tính (giây). Không biết chính xác thời gian nên dừng ở ~95% tới khi xong thật. */
/** pct = tiến độ thật (0–100) nếu biết; không có thì ước lượng theo thời gian est giây */
export function LoadBar({ label = 'Đang tải', est = 5, className = '', pct: real }: { label?: string; est?: number; className?: string; pct?: number }) {
  const [t, setT] = useState(0);
  useEffect(() => { const s = Date.now(), id = setInterval(() => setT((Date.now() - s) / 1000), 200); return () => clearInterval(id); }, []);
  const pct = real ?? Math.min(95, 95 * (1 - Math.exp(-t / (est * 0.55)))), left = Math.ceil(est - t);
  return (
    <div className={'loadbar ' + className} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="lb-top"><span><span className="spin" /> {label}</span><b>{Math.round(pct)}%</b></div>
      <div className="lb-track"><i style={{ width: `${pct}%` }} /></div>
      <small className="muted">{left > 0 ? `Còn khoảng ${left} giây` : 'Sắp xong, chờ thêm chút…'}</small>
    </div>
  );
}
