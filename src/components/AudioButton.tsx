import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { say } from '../state/session';
import { app, inTest } from '../state/store';
import { speakFallback, type Role, type Within } from '../lib/speech';
import { loadingLabel, useVoiceReady, type VoiceState } from '../lib/useVoiceReady';

/** Bắt đầu tải giọng khi nút hiện trên màn hình (trang dài không tải hết một lúc) */
function useVisible<T extends Element>(): [RefObject<T>, boolean] {
  const ref = useRef<T>(null), [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || vis) return;
    if (typeof IntersectionObserver === 'undefined') { setVis(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setVis(true); io.disconnect(); } }, { rootMargin: '150px' });
    io.observe(el); return () => io.disconnect();
  }, [vis]);
  return [ref, vis];
}

/** Thuộc tính chung cho mọi nút phát: đang tải → khoá + hiện "⏳ 40%"/"⏳ 3s" + thanh tiến độ (--vp); lỗi → tooltip giọng máy */
export function loadProps(v: VoiceState, title?: string) {
  const loading = v.st === 'load' || v.st === 'idle';
  return {
    loading, disabled: loading, 'aria-busy': loading,
    title: loading ? 'Đang tải giọng chuẩn, xong sẽ bấm được' : v.st === 'fail' ? 'Giọng chuẩn chưa tải được → đang dùng giọng máy' : title,
    style: loading && v.pct >= 0 ? { ['--vp' as string]: `${v.pct}%` } : undefined,
  };
}

interface Props { text: string; label?: ReactNode; slow?: boolean; limited?: boolean; className?: string; title?: string; role?: Role; within?: Within; rate?: number; auto?: boolean }
/** Bài dài hơn mức này: không tải sẵn khi hiện ra (tốn lượt AI), bấm mới tải (hiện %) rồi tự phát */
const LONG = 1200;
/** Nút phát tiếng Anh dùng chung (🔊, 🐢, ▶ Nghe…). slow = đọc chậm, limited = tính lượt nghe trong bài kiểm tra, rate = tốc độ.
 *  Tự TẢI SẴN giọng khi nút hiện ra (KHÔNG tự phát): đang tải → "⏳ 40%" / "⏳ 3s" và chưa bấm được; xong → bấm là phát ngay;
 *  lỗi / quá 25 giây → vẫn bấm được bằng giọng máy. */
export function AudioButton({ text, label = '🔊', slow, limited, className = 'icon', title, role, within, rate, auto }: Props) {
  const [ref, vis] = useVisible<HTMLButtonElement>();
  const long = text.length > LONG, [want, setWant] = useState(false); // bài dài: chờ bấm mới tải
  const [v] = useVoiceReady(text, { role, within, enabled: vis && (!long || want) });
  const play = () => (v.st === 'fail' ? speakFallback(text, slow, role) : say(text, { slow, limited, role, within, rate }));
  useEffect(() => { if (want && (v.st === 'ready' || v.st === 'fail')) { setWant(false); play(); } }, [want, v.st]); // eslint-disable-line react-hooks/exhaustive-deps
  const idleLong = long && v.st === 'idle' && !want; // bài dài chưa bấm: nút bấm được để bắt đầu tải
  const { loading, ...lp } = idleLong ? { loading: false, title } : loadProps(v, title);
  const icon = /\bicon\b/.test(className); // nút có chữ → "⏳ Đang tải 40%", nút icon → "⏳ 40%"
  return (
    <button ref={ref} className={className + (loading ? ' v-loading' : '')} data-act="say" data-slow={slow ? '1' : undefined} data-lim={limited ? '1' : undefined} {...lp}
      data-auto={auto ? '' : undefined} onClick={() => (idleLong ? setWant(true) : play())}>
      {loading ? (icon ? loadingLabel(v) : loadingLabel(v).replace('⏳', '⏳ Đang tải')) : label}
    </button>
  );
}

/** Loa + đọc chậm. Trong bài kiểm tra (chưa trả lời): 1 nút loa có giới hạn 2 lượt. */
/** within = cụm nằm trong câu nào → phát đúng đoạn đó trong file của cả câu */
export function SayBoth({ text, size, role, within }: { text: string; size?: 'xs'; role?: Role; within?: Within }) {
  const ss = app.S && app.S.state, cls = size ? 'icon ' + size : 'icon';
  if (inTest() && ss && !ss.answered) {
    return <AudioButton text={text} limited className={cls} title="Số lượt nghe còn lại" label={`🔊 còn ${Math.max(0, 2 - ss.plays)}`} />;
  }
  return <span className="say-both"><AudioButton text={text} role={role} within={within} className={cls} /><AudioButton text={text} role={role} within={within} slow className={cls} title="Đọc chậm" label="🐢" /></span>;
}
