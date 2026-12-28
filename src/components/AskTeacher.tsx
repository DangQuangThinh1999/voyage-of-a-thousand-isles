// 🧑‍🏫 Hỏi thầy: nút nổi góc phải, bấm mở khung chat hỏi trực tiếp (Gemini qua api/talk mode 'ask'), không phải mở trang Gemini riêng.
// Mặc định gửi kèm nội dung trang đang mở → hỏi được "câu này sao sai?" ngay khi đang làm bài.
// Lịch sử lưu trong máy (localStorage) và TỰ XOÁ sau 24 giờ kể từ tin nhắn đầu tiên. Gắn 1 lần ở App → hiện ở mọi trang.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { aiFetch } from '../lib/ai';
import { untilOk } from '../lib/retry';
import { LoadBar } from './Progress';
import { AudioButton } from './AudioButton';
import { TABS } from './Tabs';
import { askConfirm, SLUG, SUB, useApp, type Screen } from '../state/store';

interface Ex { en: string; ipa?: string; vi: string }
interface Ans { intro?: string; tip?: string; blocks?: { h?: string; points?: string[]; examples?: Ex[] }[] }
interface Msg { r: 'u' | 'a'; t: string; a?: Ans }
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
/** Menu gợi ý khi bắt đầu cuộc trò chuyện MỚI (đang chat thì không hiện) */
const MENU: [string, string[]][] = [
  ['🧭 Tìm chức năng', ['Muốn luyện nghe IELTS thì vào đâu?', 'Học từ vựng mỗi ngày ở trang nào?', 'Thi thử IELTS đủ 4 kỹ năng ở đâu?']],
  ['📝 Bài đang làm', ['Giải thích câu mình đang làm trên màn hình', 'Vì sao đáp án của mình bị sai?']],
  ['📐 Ngữ pháp', ['Khi nào dùng hiện tại hoàn thành?', 'Phân biệt "say" và "tell"']],
  ['🎧 Nghe · 🗣️ Nói · ✍️ Viết', ['Làm sao nghe IELTS tốt hơn?', 'Mẹo trả lời Speaking Part 1', 'Cách viết mở bài Writing Task 2']],
];

/** Tên các trang (ngoài thanh tab) để thầy chỉ đường */
const NAMES: Partial<Record<Screen, string>> = { review: '🔁 Ôn tập', speak: '🗣️ Giao tiếp / Speaking', journal: '✍️ Viết / Writing', settings: '⚙️ Cài đặt', mic: '🎤 Test micro', exam: '📄 Đề thi', ielts: '📝 Đề IELTS từng phần', mock: '🏁 Thi IELTS thử đủ 4 kỹ năng', skills: '🎯 Luyện tập kỹ năng (nghe, đọc)' };
/** Bản đồ website (lấy từ chính bảng đường dẫn của app → luôn khớp): "/duong-dan — tên" mỗi dòng. Bỏ trang quản lý. */
export function siteMap(): string {
  const name = (s: Screen) => NAMES[s] || TABS.find(([t]) => t === s)?.slice(1).join(' ') || s;
  const out = ['/ — 🏠 Trang chủ: bài học theo tuần (Tuần 1, 2…), thẻ "Hôm nay"', '/hoc-kem — 🎯 Lộ trình 1-1: mỗi ngày 1 buổi 6 bước (Từ vựng → Ngữ pháp → Nghe → Nói → Viết → Kiểm tra), xem tiến bộ', '/hoc-kem?ngay=N — buổi học ngày N của Lộ trình 1-1', '/goi-meo-mai — 📞 Gọi Mèo Mai: luyện nói như gọi điện với cô mèo giáo viên AI Mèo Mai (💬 trò chuyện theo chủ đề hoặc 🎓 thi thử Speaking Part 1-2-3), cuối cuộc gọi có band ước tính + câu trả lời tốt hơn'];
  (Object.entries(SLUG) as [Screen, string][]).forEach(([s, slug]) => {
    if (s === 'admin' || s === 'coach' || s === 'call') return;
    out.push(`/${slug} — ${name(s)}`);
    Object.values(SUB[s] || {}).forEach(([sub, label]) => out.push(`/${slug}/${sub} — ${name(s)} › ${label}`));
  });
  return out.join('\n');
}
const okPath = (p: string) => { const base = p.split('?')[0]; return base === '/' || base === '/hoc-kem' || siteMap().split('\n').some((l) => l.startsWith(base + ' ')) ; };
/** Chuyển trang trong app (như bấm link): đổi URL rồi để router đọc lại */
const goPath = (p: string) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')); };

/** **đậm** + dòng "- " thành gạch đầu dòng */
/** Câu trả lời có cấu trúc: mở đầu → các mục (tiêu đề, ý chính, thẻ ví dụ 🔊 + IPA + nghĩa) → 💡 mẹo */
function Answer({ a }: { a: Ans }) {
  return (
    <div className="akx">
      {a.intro && <Rich t={a.intro} />}
      {(a.blocks || []).map((b, i) => (
        <div key={i} className="akx-block">
          {b.h && <div className="akx-h">{b.h}</div>}
          {!!b.points?.length && <ul>{b.points.map((p, k) => <li key={k}><Rich t={p} inline /></li>)}</ul>}
          {(b.examples || []).map((e, k) => (
            <div key={k} className="akx-ex">
              <div className="akx-en"><AudioButton text={e.en} className="icon xs" /> <b>{e.en}</b></div>
              {e.ipa && <div className="akx-ipa">{e.ipa.startsWith('/') ? e.ipa : `/${e.ipa}/`}</div>}
              <div className="akx-vi">{e.vi}</div>
            </div>
          ))}
        </div>
      ))}
      {a.tip && <div className="akx-tip">💡 <Rich t={a.tip} inline /></div>}
    </div>
  );
}

function Rich({ t, inline: one }: { t: string; inline?: boolean }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]*\))/g).map((x, i) => {
    if (x.startsWith('**') && x.endsWith('**')) return <b key={i}>{x.slice(2, -2)}</b>;
    const m = x.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/);
    return m ? (okPath(m[2]) ? <button key={i} className="ask-link" onClick={() => goPath(m[2])}>{m[1]} →</button> : <b key={i}>{m[1]}</b>) : x;
  });
  if (one) return <>{inline(t)}</>;
  const out: ReactNode[] = []; let ul: ReactNode[] = [];
  const flush = () => { if (ul.length) { out.push(<ul key={'u' + out.length}>{ul}</ul>); ul = []; } };
  t.replace(/([.:!?)])\s+-\s+/g, '$1\n- ').split('\n').forEach((l, i) => {
    const m = l.match(/^\s*[-•*]\s+(.*)/);
    if (m) ul.push(<li key={i}>{inline(m[1])}</li>);
    else { flush(); if (l.trim()) out.push(<p key={i}>{inline(l)}</p>); }
  });
  flush();
  return <>{out}</>;
}

/** Chữ trên trang đang mở (bỏ khung chat, thanh tab) để thầy biết bạn đang làm câu nào */
const pageText = () => {
  const m = document.getElementById('main'); if (!m || location.pathname.startsWith('/quan-ly')) return ''; // trang quản lý: không gửi
  return (m.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 3000);
};

export function AskTeacher() {
  const { scr } = useApp(); // 📞 đang gọi Mèo Mai: ẩn nút nổi để không che nút gọi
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
    const r = await untilOk<Ans & { answer?: string; stop?: string }>(async () => {
      try {
        const res = await aiFetch('/api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'ask', msgs: next.map(({ r, t }) => ({ r, t })), page, site: siteMap(), at: location.pathname + location.search }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.answer) return d;
        if ([401, 403].includes(res.status) || d.error === 'daily_limit') return { stop: d.error === 'daily_limit' ? 'Hôm nay đã hết lượt hỏi AI, mai hỏi tiếp nhé.' : 'Cần 💾 Đăng nhập Google để hỏi thầy.' };
      } catch { /* mạng lỗi → hỏi lại */ }
      return null;
    }, (k, sec) => setWait([k, sec]), () => run.current === id);
    if (run.current !== id) return;
    setBusy(false); setWait(null);
    if (r?.answer) setMsgs([...next, { r: 'a', t: r.answer, a: r.blocks ? { intro: r.intro, tip: r.tip, blocks: r.blocks } : undefined }]);
    else if (r?.stop) setErr(r.stop);
  }
  const stop = () => { run.current++; setBusy(false); setWait(null); };
  if (!open) return scr === 'call' ? null : <AskFab onOpen={() => setOpen(true)} />;
  return (
    <div className="ask-panel" role="dialog" aria-label="Hỏi thầy AI">
      <div className="ask-head">
        <AskIcon size={26} /><b>Hỏi thầy</b><span className="small muted flex-1">tự xoá sau 24h</span>
        {msgs.length > 0 && <button className="ask-del" onClick={async () => {
          // bấm nhầm thì còn đường lui: hỏi lại trước khi xoá
          if (!(await askConfirm({ icon: '🗑️', title: 'Xoá cuộc trò chuyện này?', msg: `Toàn bộ ${msgs.length} tin nhắn với thầy sẽ bị xoá và không khôi phục được.`, ok: 'Xoá', cancel: 'Giữ lại', danger: true }))) return;
          stop(); setMsgs([]); setErr('');
        }} title="Xoá cuộc trò chuyện" aria-label="Xoá cuộc trò chuyện">🗑️</button>}
        <button className="btn ghost sm" onClick={() => setOpen(false)} aria-label="Thu nhỏ">✕</button>
      </div>
      <div className="ask-body" ref={box}>
        {!msgs.length && <div className="ask-empty"><p className="small muted">Chào bạn 👋 Hỏi thầy mọi thứ về tiếng Anh / IELTS, hoặc cần tìm chức năng nào của web. Đang làm bài thì hỏi luôn “câu này sao sai?”, thầy xem được màn hình bạn đang mở.</p>
          {MENU.map(([h, qs]) => <div key={h} className="ask-menu"><b className="small">{h}</b><div className="ask-chips">{qs.map((q) => <button key={q} className="chip3" onClick={() => send(q)}>{q}</button>)}</div></div>)}</div>}
        {msgs.map((m, i) => <div key={i} className={'ask-msg ' + m.r}>{m.r === 'a' ? (m.a ? <Answer a={m.a} /> : <Rich t={m.t} />) : m.t}</div>)}
        {busy && <LoadBar key={wait ? 'w' + wait[0] : 'g'} label={wait ? `Thầy đang bận, tự hỏi lại sau ${wait[1]}s (lần ${wait[0] + 1})…` : 'Thầy đang trả lời…'} est={wait ? wait[1] : 8} />}
        {err && <p className="note small">{err}</p>}
      </div>
      
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(txt); }}>
        <button type="button" className={"ask-eye" + (withPage ? " on" : "")} onClick={() => setWithPage(!withPage)} title={withPage ? "Thầy đang xem trang bạn mở (bấm để tắt)" : "Bật để thầy xem trang bạn đang mở"} aria-pressed={withPage}>👁️</button>
        <textarea value={txt} rows={2} placeholder="Gõ câu hỏi… (Enter để gửi)" onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(txt); } }} />
        {busy ? <button type="button" className="btn ghost" onClick={stop}>Dừng</button> : <button className="btn" disabled={!txt.trim()}>Gửi</button>}
      </form>
    </div>
  );
}

/** Nút nổi "Hỏi thầy": KÉO được tới chỗ không che bài (chuột / ngón tay), nhớ vị trí; bấm (không kéo) thì mở khung chat */
const POS_KEY = 'ht.askpos';
function AskFab({ onOpen }: { onOpen: () => void }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => { try { return JSON.parse(localStorage.getItem(POS_KEY) || 'null'); } catch { return null; } });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null), ref = useRef<HTMLButtonElement>(null);
  /** giữ nút trong màn hình (cả khi xoay máy / đổi cỡ cửa sổ) */
  const clamp = (x: number, y: number) => { const b = ref.current?.getBoundingClientRect(), w = b?.width || 120, h = b?.height || 44; return { x: Math.max(4, Math.min(innerWidth - w - 4, x)), y: Math.max(4, Math.min(innerHeight - h - 4, y)) }; };
  useEffect(() => { const f = () => setPos((p) => (p ? clamp(p.x, p.y) : p)); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button ref={ref} className={'ask-fab' + (pos ? ' moved' : '')} style={pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined}
      title="Hỏi thầy AI (giữ và kéo để di chuyển)" aria-label="Hỏi thầy AI"
      onPointerDown={(e) => { const b = e.currentTarget.getBoundingClientRect(); drag.current = { sx: e.clientX, sy: e.clientY, ox: b.left, oy: b.top, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.sx, dy = e.clientY - d.sy; if (!d.moved && Math.hypot(dx, dy) < 6) return; d.moved = true; setPos(clamp(d.ox + dx, d.oy + dy)); }}
      onPointerUp={() => { const d = drag.current; drag.current = null; if (d?.moved) { setPos((p) => { if (p) localStorage.setItem(POS_KEY, JSON.stringify(p)); return p; }); } else onOpen(); }}
      onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      onDoubleClick={() => { localStorage.removeItem(POS_KEY); setPos(null); }}><AskIcon /><span>Hỏi thầy</span></button>
  );
}
