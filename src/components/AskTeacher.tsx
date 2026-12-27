// 🧑‍🏫 Hỏi thầy: nút nổi góc phải, bấm mở khung chat hỏi trực tiếp (Gemini qua api/talk mode 'ask'), không phải mở trang Gemini riêng.
// Mặc định gửi kèm nội dung trang đang mở → hỏi được "câu này sao sai?" ngay khi đang làm bài.
// Lịch sử lưu trong máy (localStorage) và TỰ XOÁ sau 24 giờ kể từ tin nhắn đầu tiên. Gắn 1 lần ở App → hiện ở mọi trang.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { aiFetch } from '../lib/ai';
import { untilOk } from '../lib/retry';
import { LoadBar } from './Progress';

interface Msg { r: 'u' | 'a'; t: string; follow?: string[] }
const KEY = 'ht-ask-v2', TTL = 24 * 3600e3;
if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('ht-ask-v1');
/** Lịch sử chat: quá 24 giờ kể từ tin đầu tiên → xoá */
const load = (): Msg[] => {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null') as { t0: number; msgs: Msg[] } | null;
    if (!d || Date.now() - d.t0 > TTL) { localStorage.removeItem(KEY); return []; } return d.msgs || []; } catch { return []; }
};
const store = (m: Msg[]) => {
  if (!m.length) { localStorage.removeItem(KEY); return; }
  let t0 = Date.now(); try { t0 = JSON.parse(localStorage.getItem(KEY) || 'null')?.t0 || t0; } catch { /* mới */ }
  localStorage.setItem(KEY, JSON.stringify({ t0, msgs: m.slice(-40) }));
};
/** Biểu tượng thầy AI: bong bóng chat gradient + tia sáng */
export const AskIcon = ({ size = 30 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <defs><linearGradient id="askg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22d3ee" /><stop offset=".55" stopColor="#8b5cf6" /><stop offset="1" stopColor="#ec4899" /></linearGradient></defs>
    <path d="M24 5c10.5 0 19 7.2 19 16.2S34.5 37.4 24 37.4c-1.9 0-3.7-.2-5.4-.7L10 41.8l2.2-7.6C7.8 31.2 5 26.5 5 21.2 5 12.2 13.5 5 24 5z" fill="url(#askg)" />
    <path d="M24 12.5l1.9 4.9 4.9 1.9-4.9 1.9-1.9 4.9-1.9-4.9-4.9-1.9 4.9-1.9z" fill="#fff" />
    <circle cx="32.5" cy="26.5" r="2" fill="#fff" opacity=".85" /><circle cx="16" cy="26" r="1.4" fill="#fff" opacity=".7" />
  </svg>
);
const STARTERS = ['Giải thích câu mình đang làm trên màn hình', 'Khi nào dùng hiện tại hoàn thành?', 'Phân biệt "say" và "tell"', 'Làm sao nghe IELTS tốt hơn?'];

/** **đậm** + dòng "- " thành gạch đầu dòng */
function Rich({ t }: { t: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') && x.endsWith('**') ? <b key={i}>{x.slice(2, -2)}</b> : x));
  const out: ReactNode[] = []; let ul: ReactNode[] = [];
  const flush = () => { if (ul.length) { out.push(<ul key={'u' + out.length}>{ul}</ul>); ul = []; } };
  t.split('\n').forEach((l, i) => {
    const m = l.match(/^\s*[-•*]\s+(.*)/);
    if (m) ul.push(<li key={i}>{inline(m[1])}</li>);
    else { flush(); if (l.trim()) out.push(<p key={i}>{inline(l)}</p>); }
  });
  flush();
  return <>{out}</>;
}

/** Chữ trên trang đang mở (bỏ khung chat, thanh tab) để thầy biết bạn đang làm câu nào */
const pageText = () => {
  const m = document.getElementById('main'); if (!m) return '';
  return (m.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 3000);
};

export function AskTeacher() {
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState<Msg[]>(load), [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false), [wait, setWait] = useState<[number, number] | null>(null), [err, setErr] = useState(''), [withPage, setWithPage] = useState(true);
  const run = useRef(0), box = useRef<HTMLDivElement>(null);
  useEffect(() => { store(msgs); box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy]);
  // app mở lâu: quá 24 giờ thì tự xoá lịch sử
  useEffect(() => { const t = setInterval(() => { if (msgs.length && !load().length) setMsgs([]); }, 60e3); return () => clearInterval(t); }, [msgs.length]);
  async function send(q: string) {
    q = q.trim(); if (!q || busy) return;
    const next: Msg[] = [...msgs, { r: 'u', t: q }]; setMsgs(next); setTxt(''); setErr(''); setBusy(true); setWait(null);
    const id = ++run.current, page = withPage ? pageText() : '';
    // thầy bận / lỗi mạng → tự hỏi lại; chưa đăng nhập / hết lượt → dừng, báo rõ
    const r = await untilOk<{ answer?: string; follow?: string[]; stop?: string }>(async () => {
      try {
        const res = await aiFetch('/api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'ask', msgs: next.map(({ r, t }) => ({ r, t })), page }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.answer) return d;
        if ([401, 403].includes(res.status) || d.error === 'daily_limit') return { stop: d.error === 'daily_limit' ? 'Hôm nay đã hết lượt hỏi AI, mai hỏi tiếp nhé.' : 'Cần 💾 Đăng nhập Google để hỏi thầy.' };
      } catch { /* mạng lỗi → hỏi lại */ }
      return null;
    }, (k, sec) => setWait([k, sec]), () => run.current === id);
    if (run.current !== id) return;
    setBusy(false); setWait(null);
    if (r?.answer) setMsgs([...next, { r: 'a', t: r.answer, follow: (r.follow || []).slice(0, 3) }]);
    else if (r?.stop) setErr(r.stop);
  }
  const stop = () => { run.current++; setBusy(false); setWait(null); };
  if (!open) return <button className="ask-fab" onClick={() => setOpen(true)} title="Hỏi thầy AI" aria-label="Hỏi thầy AI"><AskIcon /><span>Hỏi thầy</span></button>;
  const last = msgs[msgs.length - 1];
  return (
    <div className="ask-panel" role="dialog" aria-label="Hỏi thầy AI">
      <div className="ask-head">
        <AskIcon size={26} /><b>Hỏi thầy</b><span className="small muted flex-1">gia sư AI · tự xoá sau 24 giờ</span>
        {msgs.length > 0 && <button className="btn ghost sm" onClick={() => { stop(); setMsgs([]); setErr(''); }} title="Cuộc trò chuyện mới">🗑️</button>}
        <button className="btn ghost sm" onClick={() => setOpen(false)} aria-label="Thu nhỏ">✕</button>
      </div>
      <div className="ask-body" ref={box}>
        {!msgs.length && <div className="ask-empty"><p className="small muted">Hỏi bất cứ điều gì về tiếng Anh / IELTS. Đang làm bài thì hỏi luôn “câu này sao sai?”, thầy xem được màn hình bạn đang mở.</p>
          <div className="ask-chips">{STARTERS.map((s) => <button key={s} className="chip3" onClick={() => send(s)}>{s}</button>)}</div></div>}
        {msgs.map((m, i) => <div key={i} className={'ask-msg ' + m.r}>{m.r === 'a' ? <Rich t={m.t} /> : m.t}</div>)}
        {busy && <LoadBar key={wait ? 'w' + wait[0] : 'g'} label={wait ? `Thầy đang bận, tự hỏi lại sau ${wait[1]}s (lần ${wait[0] + 1})…` : 'Thầy đang trả lời…'} est={wait ? wait[1] : 8} />}
        {err && <p className="note small">{err}</p>}
        {!busy && last?.r === 'a' && last.follow?.length ? <div className="ask-chips">{last.follow.map((s) => <button key={s} className="chip3" onClick={() => send(s)}>{s}</button>)}</div> : null}
      </div>
      <label className="ask-page small muted"><input type="checkbox" checked={withPage} onChange={(e) => setWithPage(e.target.checked)} /> Gửi kèm nội dung trang đang mở</label>
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(txt); }}>
        <textarea value={txt} rows={2} placeholder="Gõ câu hỏi… (Enter để gửi)" onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(txt); } }} />
        {busy ? <button type="button" className="btn ghost" onClick={stop}>Dừng</button> : <button className="btn" disabled={!txt.trim()}>Gửi</button>}
      </form>
    </div>
  );
}
