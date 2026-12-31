// 🔁 Ôn ngữ pháp bằng 1 đoạn văn điền từ (AI viết theo các bài đã học, mỗi chỗ trống 1 bài)
import { useEffect, useState } from 'react';
import { aiFetch } from '../lib/ai';
import { norm } from '../lib/text';
import { LoadBar } from './Progress';
import { SayBoth } from './AudioButton';

export interface GText { title: string; text: string; gaps: { n: number; a: string; lesson: string; why_vi: string }[]; vi: string }
const fill = (g: GText) => g.text.replace(/\[(\d+)\]\s*(\([^)]*\))?/g, (_, n) => g.gaps.find((x) => x.n === +n)?.a.split('|')[0] || '___');

/** cache/onCache: lưu đoạn văn vào buổi học (mở lại không sinh mới); onDone(% đúng) */
export function GramText({ gram, cefr, cache, onCache, onDone }: { gram: string[]; cefr: string; cache?: GText; onCache: (g: GText) => void; onDone: (pct: number) => void }) {
  const [g, setG] = useState<GText | undefined>(cache), [fail, setFail] = useState(false), [ans, setAns] = useState<Record<number, string>>({}), [shown, setShown] = useState(false);
  const load = async () => {
    setFail(false);
    try {
      const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'gramtext', gram, cefr }) });
      const d = r.ok ? ((await r.json()) as GText) : null;
      if (d?.text && d.gaps?.length && /\[\d+\]/.test(d.text)) { setG(d); onCache(d); } else setFail(true);
    } catch { setFail(true); }
  };
  useEffect(() => { if (!g) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return fail ? <p className="small muted">⚠️ Thầy chưa viết được đoạn văn (mạng / AI bận). <button className="btn ghost sm" onClick={load}>Thử lại</button> <button className="btn ghost sm" onClick={() => onDone(-1)}>Bỏ qua đoạn văn</button></p>
    : <LoadBar label="🧑‍🏫 Thầy đang viết đoạn văn ôn ngữ pháp…" est={12} />;
  const ok = (n: number) => { const x = g.gaps.find((y) => y.n === n); return !!x && x.a.split('|').some((a) => norm(a) === norm(ans[n] || '')); };
  const right = g.gaps.filter((x) => ok(x.n)).length;
  const check = () => { setShown(true); onDone(Math.round((right / g.gaps.length) * 100)); };
  return (
    <div className="gt">
      <b>📝 Đoạn văn điền từ: {g.title}</b>
      <p className="gt-text">{g.text.split(/(\[\d+\])/).map((x, i) => {
        const m = x.match(/^\[(\d+)\]$/); if (!m) return <span key={i}>{x}</span>;
        const n = +m[1];
        return <span key={i} className="gt-gap"><sup>{n}</sup><input className={'ans sm' + (shown ? (ok(n) ? ' okb' : ' badb') : '')} value={ans[n] || ''} disabled={shown} size={Math.max(6, (g.gaps.find((y) => y.n === n)?.a.split('|')[0].length || 6) + 2)} autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => setAns({ ...ans, [n]: e.target.value })} /></span>;
      })}</p>
      {!shown ? <button className="btn" disabled={!Object.values(ans).some((v) => v.trim())} onClick={check}>Kiểm tra đoạn văn</button> : (
        <div className="qexp ok">
          <div className="qexp-h">Đúng {right}/{g.gaps.length} chỗ</div>
          {g.gaps.map((x) => <div key={x.n} className="small">{ok(x.n) ? '✅' : '❌'} <b>[{x.n}] {x.a.split('|')[0]}</b>{!ok(x.n) && ans[x.n] ? <s className="muted"> {ans[x.n]}</s> : null} · <span className="muted">📘 {x.lesson}</span> · {x.why_vi}</div>)}
          <div className="qexp-full mt-2">{fill(g)} <SayBoth text={fill(g)} size="xs" /></div>
          <details className="small"><summary>🇻🇳 Xem nghĩa cả đoạn</summary><p className="m-0">{g.vi}</p></details>
        </div>
      )}
    </div>
  );
}
