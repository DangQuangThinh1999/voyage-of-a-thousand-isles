// 🔍 Phân tích câu nói (Phát âm): nhập/chọn câu → ① phiên âm từng từ ② phần bị "ngụy trang" (âm yếu, nối âm, âm mất/đổi)
// tô màu + giải thích ③ phiên âm cả câu khi nói tự nhiên + nghe tốc độ thật / chậm.
import { useEffect, useMemo, useState } from 'react';
import { IELTS_CHUNKS } from '../data/ieltsChunks';
import { LINK_REAL } from '../data/listenDaily';
import { analyse, type MarkKind } from '../lib/connected';
import { loadLex } from '../lib/lex';
import { speak } from '../lib/speech';
import { Section } from './ui';

const KIND: Record<MarkKind, [string, string]> = { weak: ['🤫', 'Âm yếu'], link: ['🔗', 'Nối âm'], elide: ['✂️', 'Âm bị mất'], assim: ['🔄', 'Âm bị đổi'] };
const GB = { g: 'f' as const, lang: 'en-GB' };
const pick = () => { const all = [...LINK_REAL.map((x) => x.s), ...IELTS_CHUNKS.map((x) => x.t)]; return all[Math.floor(Math.random() * all.length)]; };

export function ConnectedSpeech() {
  const [ready, setReady] = useState(false), [text, setText] = useState(pick), [input, setInput] = useState('');
  useEffect(() => { loadLex().then(() => setReady(true)); }, []);
  const A = useMemo(() => (ready ? analyse(text) : null), [text, ready]);
  const kindAt = (i: number) => A?.at.find((m) => m.at === i || (m.kind !== 'weak' && m.at + 1 === i))?.kind;
  return (
    <>
      <Section>
        <h3 className="m-0">🔍 Phân tích câu nói tự nhiên</h3>
        <p className="muted small m-0">Người bản xứ nói nhanh sẽ "ngụy trang" câu: từ nhỏ đọc yếu, các từ dính vào nhau, có âm bị mất hoặc đổi. Hiểu 3 điều này thì nghe IELTS dễ hơn nhiều.</p>
        <form className="row gap wrap mt-2" onSubmit={(e) => { e.preventDefault(); if (input.trim()) setText(input.trim()); }}>
          <input className="ans flex-1" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Gõ / dán 1 câu tiếng Anh để phân tích…" />
          <button className="btn" disabled={!input.trim()}>Phân tích</button>
          <button type="button" className="btn ghost" onClick={() => setText(pick())}>🎲 Câu khác</button>
        </form>
      </Section>
      {!A ? <p className="muted">Đang tải từ điển phiên âm…</p> : <>
        <section className="card cs">
          <p className="cs-sent">{A.words.map((x, i) => <span key={i} className={kindAt(i) ? 'k-' + kindAt(i) : ''}>{x.w} </span>)}</p>
          <div className="row gap wrap"><button className="btn glow" onClick={() => speak(text, false, GB, 1.1)}>▶ Nghe tốc độ thật</button><button className="btn ghost" onClick={() => speak(text, true, GB)}>🐢 Chậm (rõ từng từ)</button></div>
          <h4 className="m-0">① Phiên âm từng từ</h4>
          <div className="ladder-ipa">{A.words.map((x, i) => <span key={i}><b>{x.w.replace(/[^A-Za-z'’-]/g, '')}</b><small>/{x.ipa.replace(/^\/|\/$/g, '')}/</small></span>)}</div>
          <h4 className="m-0">② Phần bị "ngụy trang" ({A.marks.length})</h4>
          <div className="cs-legend">{(Object.keys(KIND) as MarkKind[]).map((k) => <span key={k} className={'k-' + k}>{KIND[k][0]} {KIND[k][1]}</span>)}</div>
          {A.marks.length ? <ol className="cs-marks">{A.marks.map((m, i) => <li key={i} className={'k-' + m.kind}><b>{KIND[m.kind][0]} {m.text}</b><span>{m.why}</span></li>)}</ol> : <p className="muted small m-0">Câu này không có hiện tượng nổi bật.</p>}
          <h4 className="m-0">③ Cả câu khi nói tự nhiên</h4>
          <p className="cs-spoken">{A.spoken}</p>
          <p className="muted small m-0">‿ = đọc liền · /j/ /w/ /r/ nhỏ giữa 2 từ = âm chèn khi nối · từ chức năng ở dạng yếu. Phân tích theo quy tắc phổ biến của giọng Anh-Anh; người nói thật có thể khác chút tuỳ tốc độ.</p>
        </section>
      </>}
    </>
  );
}
