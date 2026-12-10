import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { generate, genHistory, hourly, type GenItem, type GenKind } from '../lib/gen';
import { useGenPref } from '../state/prefs';
import { LoadBar } from './Progress';
import { jobError, jobRunning, runJob, seenKey, useJobs } from '../lib/jobs';
const NAME: Record<string, string> = { reading: 'đọc', listening: 'nghe', writing: 'viết', speaking: 'nói' };
import { Dropdown } from './Dropdown';

const SEEN = 'ht.gen.seen.v1';
const keyOf = (it: GenItem) => it.kind + '|' + it.title;
const seenSet = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch { return []; } };
const seen = (it: GenItem) => seenSet().includes(keyOf(it));
const markSeen = (it: GenItem) => { try { localStorage.setItem(SEEN, JSON.stringify([keyOf(it), ...seenSet().filter((k) => k !== keyOf(it))].slice(0, 200))); } catch { /* bỏ qua */ } };
const WAIT = ['AI đang chọn chủ đề…', 'Đang soạn bài theo chuẩn IELTS…', 'Đang kiểm tra đáp án có căn cứ trong bài…', 'Sắp xong rồi…'];

/** Thanh tạo bài mới bằng AI: chọn cấp độ + chủ đề, bấm tạo; có danh sách bài đã tạo để làm lại */
export function GenBar({ kind, onItem }: { kind: GenKind; onItem: (it: GenItem) => void }) {
  const [{ cefr, topic }] = useGenPref();
  // Tạo bài chạy NỀN (lib/jobs): rời trang vẫn chạy, xong có thông báo 🔔; đang ở trang thì bài tự hiện
  const JK = 'ht.genjob.' + kind; useJobs(); const busy = jobRunning(JK);
  const [err, setErr] = useState('');
  const take = () => { try { const it = JSON.parse(localStorage.getItem(JK) || 'null') as GenItem | null; if (it) { localStorage.removeItem(JK); markSeen(it); onItem(it); seenKey(JK); return true; } } catch { /* bỏ qua */ } return false; };
  useEffect(() => {
    const f = (e: Event) => { if ((e as CustomEvent).detail !== JK) return; const m = jobError(JK); if (m) { setErr(m); seenKey(JK); } else take(); };
    addEventListener('job-update', f); return () => removeEventListener('job-update', f);
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!busy) return; setStep(0); const t = setInterval(() => setStep((s) => Math.min(WAIT.length - 1, s + 1)), 9000); return () => clearInterval(t); }, [busy]);
  const [step, setStep] = useState(0);
  const hist = genHistory(kind);
  // Bài của giờ này: tự tải khi mở trang (đổi mỗi giờ), cùng trình độ đang chọn
  const [hr, setHr] = useState<GenItem | null>(null), [hrBusy, setHrBusy] = useState(false), auto = useRef(false);
  // Quay lại trang sau khi bài nền đã xong → mở luôn bài đó
  useEffect(() => { if (!jobRunning(JK) && take()) auto.current = true; }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true; setHrBusy(true);
    hourly(kind, cefr).then((it) => {
      if (!live) return; setHr(it); setHrBusy(false);
      if (auto.current) return; auto.current = true;
      // mở trang: bài của giờ này chưa làm → dùng luôn; làm rồi (hoặc không có) → AI tạo bài mới
      if (it && !seen(it)) { markSeen(it); onItem(it); } else if (!jobRunning(JK)) go();
    });
    const t = setInterval(() => hourly(kind, cefr).then((it) => { if (live && it) setHr(it); }), 10 * 60_000);
    return () => { live = false; clearInterval(t); };
  }, [kind, cefr]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextHour = (new Date().getHours() + 1) % 24;
  function go() {
    setErr('');
    runJob({ label: `Bài ${NAME[kind] || kind} mới (AI)`, key: JK }, async () => { const it = await generate(kind, cefr, topic); localStorage.setItem(JK, JSON.stringify(it)); return it.title; });
  }
  return (
    <div className={'card genbar' + (busy || (hrBusy && !hr) ? ' loading' : '')} aria-busy={busy || (hrBusy && !hr)}>
      <div className="flex flex-wrap items-center gap-2">
        {hr ? <button className="btn ghost hourly-btn" onClick={() => { markSeen(hr); onItem(hr); }} title={hr.title}>🕐 Bài của giờ này <small>· bài mới lúc {nextHour}:00</small></button>
          : null}
        <motion.button className="btn glow" disabled={busy || (hrBusy && !hr)} onClick={go} whileTap={{ scale: 0.96 }}>{busy ? '⏳ Đang tạo…' : hrBusy && !hr ? '⏳ Đang lấy bài…' : '✨ Tạo bài mới (AI)'}</motion.button>
        {hist.length > 0 && <Dropdown align="right" label="Đã tạo" value={-1} onChange={(id) => { const it = hist.find((h) => h.id === id); if (it) onItem(it); }}
          options={[{ value: -1, label: `${hist.length} bài` }, ...hist.map((h) => ({ value: h.id, label: h.title, sub: `${h.cefr} · ${h.topic}` }))]} />}
      </div>
      <AnimatePresence>
        {(busy || (hrBusy && !hr)) && (
          <motion.div className="gen-wait mt-2" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            {busy ? <><LoadBar key="gen" label={`🤖 ${WAIT[step]}`} est={35} /><p className="muted small m-0">Bạn cứ sang phần khác học — xong sẽ có thông báo 🔔, hoặc đợi ở đây bài sẽ tự hiện.</p></> : <LoadBar key="hr" label="📥 Đang lấy bài của giờ này" est={5} />}
          </motion.div>
        )}
      </AnimatePresence>
      {err && <p className="note small mt-2">{err} Bạn vẫn có thể làm các bài có sẵn bên dưới.</p>}
    </div>
  );
}
