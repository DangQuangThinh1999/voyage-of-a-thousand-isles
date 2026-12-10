// 🔔 Thông báo việc nền: "Đang soạn đề…" / "Đã tạo xong đề — bấm để mở" / lỗi. ✕ = bỏ (đề chưa làm sẽ xoá vào ngày mai).
import { AnimatePresence, motion } from 'motion/react';
import { dismissJob, openJob, useJobs } from '../lib/jobs';

export function JobBell() {
  const list = useJobs().filter((j) => !j.hidden).slice(0, 4);
  return (
    <div className="jobs">
      <AnimatePresence>
        {list.map((j) => (
          <motion.div key={j.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} className={'job ' + j.status}>
            <button className="job-main" disabled={j.status === 'run'} onClick={() => openJob(j.id)}>
              <b>{j.status === 'run' ? '⏳ Đang soạn' : j.status === 'done' ? '🔔 Đã tạo xong' : '⚠️ Lỗi'} · {j.label}</b>
              <small>{j.status === 'run' ? 'Bạn cứ học phần khác, xong sẽ báo ở đây' : j.status === 'done' ? 'Bấm để mở đề' : j.msg}</small>
            </button>
            {j.status !== 'run' && <button className="icon xs" title={j.status === 'done' ? 'Bỏ đề này (chưa làm thì mai tự xoá)' : 'Đóng'} onClick={() => dismissJob(j.id)}>✕</button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
