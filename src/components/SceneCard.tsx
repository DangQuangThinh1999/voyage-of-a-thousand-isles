// 🖼️ Tranh minh hoạ nội dung câu: nền theo bối cảnh (biển, phố, trường, thiên nhiên…) + hình sự vật + con số.
// words = hiện chữ tiếng Anh dưới hình (sau khi làm xong, tránh lộ đáp án); vi = hiện nghĩa tiếng Việt.
import { useMemo } from 'react';
import { sceneOf } from '../lib/scene';

export function SceneCard({ text, words, vi }: { text: string; words?: boolean; vi?: boolean }) {
  const s = useMemo(() => sceneOf(text), [text]);
  if (!s.pics.length && !s.facts.length) return null;
  return (
    <div className={'scene s-' + s.setting} aria-label="Tranh minh hoạ nội dung câu">
      <div className="scene-sky" aria-hidden />
      <div className="scene-pics">
        {s.pics.map((p, i) => (
          <figure key={p.e} className="scene-pic" style={{ animationDelay: `${i * 0.35}s` }} title={words ? `${p.en} = ${p.vi}` : vi ? p.vi : ''}>
            <span className="scene-e">{p.e}</span>
            {(words || vi) && <figcaption>{words && <b>{p.en}</b>}{vi && <small>{p.vi}</small>}</figcaption>}
          </figure>
        ))}
      </div>
      {!!s.facts.length && <div className="scene-facts">{s.facts.map((f) => <span key={f.en} className="scene-fact">{f.e} <b>{f.vi}</b>{words && <small> · {f.en}</small>}</span>)}</div>}
    </div>
  );
}
