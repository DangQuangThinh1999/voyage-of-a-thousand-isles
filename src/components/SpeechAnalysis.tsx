import { AudioButton } from './AudioButton';
// Phân tích câu nói dùng chung (Nghe theo cụm, Nghe hiểu, lời thoại đề thi, trò Nghe điền từ, tab IPA):
// ① phiên âm từng từ ② phần bị "ngụy trang" (âm yếu, nối âm, âm mất/đổi) tô màu + giải thích ③ IPA cả câu khi nói tự nhiên.
import { useEffect, useMemo, useState } from 'react';
import { analyse, type MarkKind } from '../lib/connected';
import { loadLex } from '../lib/lex';
import { type Role } from '../lib/speech';

export const KIND: Record<MarkKind, [string, string]> = { weak: ['🤫', 'Âm yếu'], link: ['🔗', 'Nối âm'], elide: ['✂️', 'Âm bị mất'], assim: ['🔄', 'Âm bị đổi'] };
const GB: Role = { g: 'f', lang: 'en-GB' };

/** compact = gọn cho chỗ đang luyện nghe (thu gọn ①②, mở bằng nút) */
export function SpeechAnalysis({ text, role = GB, compact = false }: { text: string; role?: Role; compact?: boolean }) {
  const [ready, setReady] = useState(false), [open, setOpen] = useState(!compact);
  useEffect(() => { loadLex().then(() => setReady(true)); }, []);
  const A = useMemo(() => (ready ? analyse(text) : null), [text, ready]);
  if (!A) return null;
  const kindAt = (i: number) => A.at.find((m) => m.at === i || (m.kind !== 'weak' && m.at + 1 === i))?.kind;
  return (
    <div className={'sa' + (compact ? ' compact' : '')}>
      <p className="cs-sent">{A.words.map((x, i) => <span key={i} className={kindAt(i) ? 'k-' + kindAt(i) : ''}>{x.w} </span>)}</p>
      <div className="row gap wrap"><AudioButton className="btn sm" text={text} role={role} rate={1} label="▶ Tốc độ thật" /><AudioButton className="btn ghost sm" text={text} role={role} slow label="🐢 Chậm" />
        {compact && <button className="btn ghost sm" onClick={() => setOpen(!open)}>🔍 {open ? 'Ẩn phân tích' : `Phân tích câu nói (${A.marks.length})`}</button>}</div>
      <p className="cs-spoken" title="IPA cả câu khi nói tự nhiên">{A.spoken}</p>
      {open && <>
        <div className="ladder-ipa">{A.words.map((x, i) => <span key={i}><b>{x.w.replace(/[^A-Za-z'’-]/g, '')}</b><small>/{x.ipa.replace(/^\/|\/$/g, '')}/</small></span>)}</div>
        <div className="cs-legend">{(Object.keys(KIND) as MarkKind[]).map((k) => <span key={k} className={'k-' + k}>{KIND[k][0]} {KIND[k][1]}</span>)}</div>
        {A.marks.length ? <ol className="cs-marks">{A.marks.map((m, i) => <li key={i} className={'k-' + m.kind}><b>{KIND[m.kind][0]} {m.text}</b><span>{m.why}</span></li>)}</ol> : <p className="muted small m-0">Câu này không có hiện tượng nổi bật.</p>}
      </>}
    </div>
  );
}
