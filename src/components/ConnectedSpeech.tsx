// 🔍 Phân tích câu nói (tab IPA): nhập/chọn câu → phân tích đầy đủ (dùng chung SpeechAnalysis).
import { useState } from 'react';
import { IELTS_CHUNKS } from '../data/ieltsChunks';
import { LINK_REAL } from '../data/listenDaily';
import { SpeechAnalysis } from './SpeechAnalysis';
import { Section } from './ui';

const pick = () => { const all = [...LINK_REAL.map((x) => x.s), ...IELTS_CHUNKS.map((x) => x.t)]; return all[Math.floor(Math.random() * all.length)]; };

export function ConnectedSpeech() {
  const [text, setText] = useState(pick), [input, setInput] = useState('');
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
      <section className="card cs">
        <SpeechAnalysis text={text} />
        <p className="muted small m-0">‿ = đọc liền · /j/ /w/ /r/ giữa 2 từ = âm chèn khi nối · từ chức năng ở dạng yếu. Theo quy tắc phổ biến của giọng Anh-Anh; người nói thật có thể khác chút tuỳ tốc độ.</p>
      </section>
    </>
  );
}
