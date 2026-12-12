import type { ReactNode } from 'react';
import { say } from '../state/session';
import { app, inTest } from '../state/store';
import type { Role, Within } from '../lib/speech';

interface Props { text: string; label?: ReactNode; slow?: boolean; limited?: boolean; className?: string; title?: string; role?: Role; within?: Within }
/** Nút loa đọc tiếng Anh. slow = đọc chậm, limited = tính lượt nghe trong bài kiểm tra. */
export function AudioButton({ text, label = '🔊', slow, limited, className = 'icon', title, role, within }: Props) {
  return (
    <button className={className} data-act="say" data-slow={slow ? '1' : undefined} data-lim={limited ? '1' : undefined} title={title}
      onClick={() => say(text, { slow, limited, role, within })}>{label}</button>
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
