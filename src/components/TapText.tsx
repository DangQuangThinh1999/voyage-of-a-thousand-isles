import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { loadLex, lookup, type Entry } from '../lib/lex';
import { speak } from '../lib/speech';

const POS_VI: Record<string, string> = { noun: 'danh từ', verb: 'động từ', adjective: 'tính từ', adverb: 'trạng từ', preposition: 'giới từ', conjunction: 'liên từ', pronoun: 'đại từ', determiner: 'từ hạn định', number: 'số từ', interjection: 'thán từ' };
export const posVi = (p: string) => POS_VI[p] || p;

/** Câu tiếng Anh: chạm vào từng từ để xem nghĩa, từ loại, phiên âm và nghe */
/** Bảng tra từ nổi (gắn vào body, vị trí cố định theo từ được chạm): không bị thẻ khác che, tự lật lên trên nếu gần đáy màn hình */
function WordPop({ e, raw, rect, onClose }: { e?: Entry; raw: string; rect: DOMRect; onClose: () => void }) {
  useEffect(() => {
    // chỉ đóng khi CẢ TRANG cuộn đi xa (điện thoại hay tự cuộn nhẹ khi chạm) / đổi kích thước / chạm ra ngoài
    const y0 = scrollY, close = () => { if (Math.abs(scrollY - y0) > 40) onClose(); }, rs = () => onClose();
    const out = (ev: Event) => { if (!(ev.target as Element).closest?.('.pop, .tap .tw.on')) onClose(); };
    addEventListener('scroll', close, { passive: true }); addEventListener('resize', rs); addEventListener('pointerdown', out);
    return () => { removeEventListener('scroll', close); removeEventListener('resize', rs); removeEventListener('pointerdown', out); };
  }, [onClose]);
  const W = Math.min(320, innerWidth - 16), left = Math.max(8, Math.min(rect.left, innerWidth - W - 8)), below = rect.bottom + 180 < innerHeight;
  const word = e ? e.w : raw, say = (slow: boolean) => speak(word, slow, { g: 'f', lang: 'en-GB' });
  return createPortal(
    <div className="pop" role="tooltip" style={{ left, width: W, ...(below ? { top: rect.bottom + 6 } : { bottom: innerHeight - rect.top + 6 }) }}>
      <div className="pop-h"><b>{word}</b>{e?.ipa && <span className="pop-ipa">/{e.ipa}/</span>}</div>
      <div>{e ? <>{e.vi} <i className="muted">· {posVi(e.pos)}</i>{e.awl && <span className="band"> · học thuật</span>}</> : <span className="muted">Chưa có trong kho từ — xem nghĩa ở Oxford</span>}</div>
      <div className="pop-act">
        <button type="button" className="icon xs" title="Nghe giọng Anh" onClick={() => say(false)}>🔊</button>
        <button type="button" className="icon xs" title="Nghe chậm" onClick={() => say(true)}>🐢</button>
        <a href={`https://www.oxfordlearnersdictionaries.com/search/english/?q=${encodeURIComponent(word.toLowerCase())}`} target="_blank" rel="noopener">📖 Oxford</a>
      </div>
    </div>, document.body);
}

/** Câu tiếng Anh: chạm vào từng từ để xem nghĩa, từ loại, phiên âm và nghe */
export function TapText({ text, className = '' }: { text: string; className?: string }) {
  const [, force] = useState(0);
  const [sel, setSel] = useState<{ i: number; e?: Entry; raw: string; rect: DOMRect } | null>(null);
  useEffect(() => { loadLex().then(() => force((n) => n + 1)); }, []);
  const close = useCallback(() => setSel(null), []);
  const parts = text.split(/(\s+)/);
  return (
    <span className={`tap ${className}`}>
      {parts.map((p, i) => {
        if (/^\s+$/.test(p) || !/[A-Za-z]/.test(p)) return <span key={i}>{p}</span>;
        const raw = p.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
        return (
          <button key={i} type="button" className={sel && sel.i === i ? 'tw on' : 'tw'}
            onClick={(ev) => { if (sel && sel.i === i) { setSel(null); return; } setSel({ i, e: lookup(raw), raw, rect: ev.currentTarget.getBoundingClientRect() }); speak(raw); }}>{p}</button>
        );
      })}
      {sel && <WordPop e={sel.e} raw={sel.raw} rect={sel.rect} onClose={close} />}
    </span>
  );
}
