// 📰 ĐỌC BÁO MỖI NGÀY: Wikipedia (bài chọn lọc + đọc nhiều hôm nay), New York Times, Medium — tăng vốn từ bằng bài thật.
// Chạm từ: nghĩa + IPA + nghe giọng Anh + link Oxford. NYT/Medium chỉ hiện tiêu đề + tóm tắt (bản quyền) → "Đọc bài gốc";
// đoạn đang đọc ở trang gốc thì dán vào ô "📋 Dán đoạn" để tra từ & nghe đọc.
import { useEffect, useRef, useState } from 'react';
import { speak, stopSpeaking } from '../lib/speech';
import { addXP } from '../state/store';
import { SayBoth } from './AudioButton';
import { celebrate } from './Celebrate';
import { Dropdown } from './Dropdown';
import { TapText } from './TapText';
import { LoadBar } from './Progress';
import { aiFetch } from '../lib/ai';
import { lookup } from '../lib/lex';
import { shuffle } from '../lib/util';
import { useGenPref } from '../state/prefs';
import { ChoiceList } from './ChoiceList';
import { Section } from './ui';

interface Item { title: string; desc: string; link: string; img?: string; by?: string; date?: string; full?: string[]; wiki?: boolean }
type Src = string;
/** Nguồn đọc: [mã, tên, mô tả] — ngoài wiki/nyt/medium là RSS trong danh sách cho phép của /api/feed (src=rss&id=…) */
const SRC: [Src, string, string][] = [
  ['wiki', '📚 Wikipedia', 'Kiến thức · bài chọn lọc & đọc nhiều hôm nay'], ['nyt', '📰 New York Times', 'Tin tức Mỹ & thế giới theo chuyên mục'], ['medium', '✍️ Medium', 'Bài viết cá nhân, dễ đọc'],
  ['bbc-world', '🌍 BBC World', 'Tin thế giới · tiếng Anh-Anh'], ['bbc-science', '🔬 BBC Science', 'Khoa học & môi trường'],
  ['aeon', '🧠 Aeon', 'Triết học, văn hoá, tư duy · bài sâu'], ['psyche', '🪞 Psyche', 'Tâm lý & sống tốt hơn'], ['bigthink', '💡 Big Think', 'Ý tưởng lớn, khoa học, tư duy'],
  ['marginalian', '📖 The Marginalian', 'Văn chương, triết lý sống'], ['greatergood', '🌱 Greater Good (Berkeley)', 'Hạnh phúc, lòng biết ơn, khoa học về tâm'],
  ['mindful', '🧘 Mindful', 'Chánh niệm, thiền'], ['tinybuddha', '🪷 Tiny Buddha', 'Tâm linh & bình an, dễ đọc'], ['zenhabits', '🍃 Zen Habits', 'Sống tối giản, thói quen tốt'],
  ['smithsonian', '🏛️ Smithsonian', 'Lịch sử, văn hoá, khoa học'], ['atlas', '🗺️ Atlas Obscura', 'Địa danh & văn hoá kỳ lạ khắp thế giới'],
  ['nasa', '🚀 NASA', 'Vũ trụ & thiên văn'], ['ted', '🎤 TED Ideas', 'Ý tưởng truyền cảm hứng'], ['npr-health', '🩺 NPR Health', 'Sức khoẻ'],
];
const NYT: [string, string][] = [['HomePage', 'Trang nhất'], ['World', 'Thế giới'], ['Technology', 'Công nghệ'], ['Science', 'Khoa học'], ['Health', 'Sức khoẻ'], ['Business', 'Kinh doanh'], ['Climate', 'Khí hậu'], ['Education', 'Giáo dục'], ['Travel', 'Du lịch'], ['Arts', 'Nghệ thuật'], ['Sports', 'Thể thao']];
const MED: [string, string][] = [['self-improvement', 'Phát triển bản thân'], ['productivity', 'Năng suất'], ['psychology', 'Tâm lý'], ['technology', 'Công nghệ'], ['programming', 'Lập trình'], ['science', 'Khoa học'], ['education', 'Giáo dục'], ['marketing', 'Marketing'], ['startup', 'Khởi nghiệp'], ['writing', 'Viết lách'], ['travel', 'Du lịch']];
const GB = { g: 'f' as const, lang: 'en-GB' };
const READ_KEY = 'ht.news.read';
const readSet = (): string[] => { try { return JSON.parse(localStorage.getItem(READ_KEY) || '[]'); } catch { return []; } };
/** số bài đã đọc theo ngày (bài đã đọc giữ nguyên; bộ đếm "hôm nay" về 0 mỗi ngày) */
const DAY_KEY = 'ht.news.days';
const dayCounts = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(DAY_KEY) || '{}'); } catch { return {}; } };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Bộ nhớ đệm trên máy 2 tiếng mỗi nguồn: mở lại trong 2 tiếng không gửi yêu cầu nào */
const TTL = 2 * 3600_000;
async function cached(key: string, load: () => Promise<Item[]>): Promise<Item[]> {
  const k = 'ht.news.c.' + key;
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.at < TTL && c.items?.length) return c.items; } catch { /* bỏ qua */ }
  const items = await load();
  try { if (items.length) localStorage.setItem(k, JSON.stringify({ at: Date.now(), items })); } catch { /* đầy bộ nhớ: bỏ qua */ }
  return items;
}
async function wiki(): Promise<Item[]> {
  const d = new Date(), url = `https://en.wikipedia.org/api/rest_v1/feed/featured/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
  const j = await (await fetch(url)).json();
  type W = { titles?: { normalized: string }; extract?: string; thumbnail?: { source: string }; content_urls?: { desktop: { page: string } } };
  const map = (a: W): Item => ({ title: a.titles?.normalized || '', desc: a.extract || '', img: a.thumbnail?.source, link: a.content_urls?.desktop.page || 'https://en.wikipedia.org', wiki: true });
  return [...(j.tfa ? [{ ...map(j.tfa), by: '⭐ Bài chọn lọc hôm nay' }] : []), ...((j.mostread?.articles || []) as W[]).filter((a) => a.extract).slice(0, 10).map(map)];
}
async function feed(src: string, key: string): Promise<Item[]> {
  const q = src === 'nyt' ? `src=nyt&sec=${key}` : src === 'medium' ? `src=medium&tag=${key}` : `src=rss&id=${src}`;
  const r = await fetch(`/api/feed?${q}`);
  if (!r.ok) throw new Error(r.status === 404 ? 'Chỉ chạy trên web đã deploy' : 'Không tải được tin');
  return (await r.json()).items || [];
}

/** Toàn văn Wikipedia (API chính thức, CC BY-SA): đoạn văn + tiêu đề mục ("## …") */
async function wikiFull(title: string): Promise<string[]> {
  const j = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(title)}`)).json();
  const page = Object.values(j?.query?.pages || {})[0] as { extract?: string } | undefined;
  const out: string[] = [];
  for (const line of (page?.extract || '').split('\n')) {
    const t = line.trim(); if (!t) continue;
    const h = t.match(/^=+\s*(.*?)\s*=+$/);
    if (h) { if (/^(See also|References|Notes|External links|Further reading|Bibliography|Sources|Citations)$/i.test(h[1])) break; out.push('## ' + h[1]); } else out.push(t);
  }
  return out.slice(0, 120);
}

interface Q { type: 'mcq' | 'tfng' | 'gap'; q: string; q_vi?: string; options: string[]; answer: number; evidence?: string; why_vi?: string }
const STOPW = new Set('about above after again against because before being below between could during every first other their there these those through under until where which while would should people years'.split(' '));
/** Không cần AI: câu điền từ lấy từ chính bài (từ nội dung ≥ 5 chữ cái, 3 phương án nhiễu cùng từ loại trong bài) */
function clozeQuiz(paras: string[]): Q[] {
  const sents = paras.filter((p) => !p.startsWith('## ')).join(' ').match(/[^.!?]+[.!?]/g) || [];
  const pool = new Map<string, string>();
  for (const s of sents) for (const w of s.match(/\b[a-z]{5,12}\b/g) || []) { const e = lookup(w); if (e && !STOPW.has(w)) pool.set(w, e.pos); }
  const out: Q[] = [], used = new Set<string>();
  for (const s of shuffle(sents.filter((x) => x.length > 50 && x.length < 260))) {
    const cand = (s.match(/\b[a-z]{5,12}\b/g) || []).filter((w) => pool.has(w) && !used.has(w));
    if (!cand.length) continue;
    const w = cand[Math.floor(Math.random() * cand.length)], same = [...pool].filter(([x, p]) => x !== w && p === pool.get(w)).map(([x]) => x);
    if (same.length < 3) continue;
    used.add(w);
    const options = shuffle([w, ...shuffle(same).slice(0, 3)]);
    out.push({ type: 'gap', q: s.trim().replace(new RegExp(`\\b${w}\\b`), '_____'), options, answer: options.indexOf(w), evidence: s.trim(), why_vi: `Từ đúng: “${w}” — ${lookup(w)?.vi || ''}` });
    if (out.length >= 6) break;
  }
  return out;
}

const nz = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Chỉ giữ câu hỏi AI CHẮC CHẮN đúng: đáp án hợp lệ, T/F/NG chuẩn, câu căn cứ thật sự có trong bài (trừ Not Given) */
function validQs(qs: Q[], text: string): Q[] {
  const T = nz(text);
  return qs.filter((q) => {
    if (q.type === 'tfng') q.options = ['True', 'False', 'Not Given'];
    if (!Array.isArray(q.options) || q.options.length < 2 || !(q.answer >= 0 && q.answer < q.options.length) || !q.q) return false;
    if (new Set(q.options.map(nz)).size !== q.options.length) return false; // 2 lựa chọn trùng nhau
    const ev = nz(q.evidence || '');
    if (q.type === 'tfng' && q.answer === 2) return true; // Not Given: không có câu căn cứ chính xác
    return ev.length > 15 && (T.includes(ev) || T.includes(ev.slice(0, 60)));
  });
}

/** Kiểm tra hiểu bài sau khi đọc toàn văn: 🤖 AI ra đề kiểu IELTS hoặc 📝 câu điền từ không cần AI */
function ArticleQuiz({ paras }: { paras: string[] }) {
  const [{ cefr }] = useGenPref();
  const [qs, setQs] = useState<Q[] | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [pick, setPick] = useState<Record<number, number>>({}), [ai, setAi] = useState(false);
  const text = paras.filter((p) => !p.startsWith('## ')).join('\n').slice(0, 9000);
  const runAI = async () => {
    setBusy(true); setErr(''); setPick({});
    try {
      const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'quiz', text, cefr }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.questions?.length) throw new Error(d.msg || 'AI đang bận');
      const ok = validQs(d.questions, text);
      if (ok.length < 3) throw new Error('AI ra đề chưa đủ chính xác');
      setQs(ok); setAi(true);
    } catch (e) { setErr(`${(e as Error).message} — đã chuyển sang câu điền từ (không cần AI).`); setQs(clozeQuiz(paras)); setAi(false); }
    setBusy(false);
  };
  const score = qs ? qs.filter((q, i) => pick[i] === q.answer).length : 0, done = qs && Object.keys(pick).length === qs.length;
  useEffect(() => { if (done && qs && score) addXP(score * 2); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!qs) return (
    <div className="t2-box">
      <b>🧠 Bạn hiểu bài tới đâu?</b>
      <p className="muted small m-0">Làm vài câu hỏi về chính bài vừa đọc (mức {cefr}, đổi ở Luyện tập → Mức độ).</p>
      {busy ? <LoadBar label="🤖 AI đang đọc bài và ra câu hỏi" est={25} /> : <div className="row gap wrap">
        <button className="btn glow" onClick={runAI}>🤖 AI ra đề kiểu IELTS (1 lượt AI)</button>
        <button className="btn ghost" onClick={() => { setQs(clozeQuiz(paras)); setAi(false); }}>📝 Điền từ (không cần AI)</button>
      </div>}
    </div>
  );
  return (
    <div className="t2-box quiz">
      <div className="row between wrap"><b>🧠 {ai ? 'Câu hỏi đọc hiểu (AI)' : 'Điền từ còn thiếu'}</b><span className="muted small">{Object.keys(pick).length}/{qs.length} câu · đúng {score}</span></div>
      {err && <p className="note small m-0">{err}</p>}
      {qs.length === 0 && <p className="muted m-0">Bài này chưa ra được câu hỏi điền từ, thử 🤖 AI nhé.</p>}
      {qs.map((q, i) => (
        <div key={i} className="ld-q">
          <b>{i + 1}. {q.q}</b>
          <ChoiceList items={q.options} answered={pick[i] !== undefined} correctIdx={q.answer} pickedIdx={pick[i]} onPick={(k) => { if (pick[i] === undefined) setPick({ ...pick, [i]: k }); }} />
          {pick[i] !== undefined && (
            <div className={'qa-exp ' + (pick[i] === q.answer ? 'ok' : 'bad')}>
              <b>{pick[i] === q.answer ? '✅ Chính xác!' : <>❌ Chưa đúng — đáp án đúng: <u>{q.options[q.answer]}</u></>}</b>
              {q.why_vi && <div>💡 {q.why_vi}</div>}
              {q.evidence && !(q.type === 'tfng' && q.answer === 2) && <div className="small">📍 Trong bài: <i>“{q.evidence}”</i></div>}
              {q.type === 'tfng' && q.answer === 2 && <div className="small muted">📍 Not Given = bài không nói đến thông tin này.</div>}
              {q.q_vi && <div className="muted small">🇻🇳 Câu hỏi: {q.q_vi}</div>}
            </div>
          )}
        </div>
      ))}
      {done && (
        <div className={'qa-result ' + (score >= qs.length * 0.7 ? 'ok' : 'bad')} role="status">
          <div className="qa-score">{score}/{qs.length}</div>
          <div><b>{score === qs.length ? '🏆 Xuất sắc, hiểu hết bài!' : score >= qs.length * 0.7 ? '👏 Hiểu bài tốt!' : '💪 Chưa sao, đọc lại nhé!'}</b>
            <div className="small">{score ? `+${score * 2} ⭐ · ` : ''}{score < qs.length ? 'Xem lại các câu ❌ và câu 📍 “Trong bài” ở ngay dưới mỗi câu.' : 'Thử một bài khó hơn nhé.'}</div></div>
          <button className="btn sm" onClick={() => { setQs(null); setPick({}); }}>🔁 Làm đề khác</button>
        </div>
      )}
    </div>
  );
}

/** Trang chi tiết: đọc toàn văn trong app (Wikipedia, NASA — được phép đăng lại); nguồn khác: tóm tắt + bài gốc + dán đoạn */
function Article({ it, done, onRead, onBack }: { it: Item; done: boolean; onRead: (e: React.MouseEvent) => void; onBack: () => void }) {
  const [paras, setParas] = useState<string[] | null>(it.full || (it.wiki ? null : []));
  useEffect(() => { scrollTo({ top: 0 }); if (it.wiki) wikiFull(it.title).then(setParas).catch(() => setParas([])); }, [it]);
  useEffect(() => () => stopSpeaking(), []);
  const body = (paras || []).filter((p) => !p.startsWith('## ')).join(' ');
  return (
    <article className="card art">
      <button className="btn ghost sm" onClick={onBack}>← Danh sách bài</button>
      {it.img && <img className="art-img" src={it.img} alt="" />}
      {it.by && <small className="muted">{it.by}</small>}
      <h2 className="m-0"><TapText text={it.title} /> <SayBoth text={it.title} size="xs" role={GB} /></h2>
      {paras === null ? <LoadBar label="📖 Đang tải toàn văn bài viết" est={3} />
        : paras.length ? <>
          <div className="row gap wrap"><button className="btn sm" onClick={() => speak(body.slice(0, 4000), false, GB)}>▶ Nghe cả bài (giọng Anh)</button><button className="btn ghost sm" onClick={() => stopSpeaking()}>⏹ Dừng</button></div>
          <div className="art-body">{paras.map((p, i) => p.startsWith('## ') ? <h3 key={i}>{p.slice(3)}</h3>
            : <p key={i}><TapText text={p} /> <button className="icon xs" title="Nghe đoạn này" onClick={() => speak(p, false, GB)}>🔊</button></p>)}</div>
          <p className="muted small m-0">Nguồn: <a href={it.link} target="_blank" rel="noopener">{it.link}</a> · {it.wiki ? 'Wikipedia, giấy phép CC BY-SA 4.0' : 'NASA — tài liệu công cộng'}</p>
          <ArticleQuiz paras={paras} />
        </> : <>
          {it.desc && <div className="news-d"><TapText text={it.desc} /> <SayBoth text={it.desc} size="xs" role={GB} /></div>}
          <p className="note small m-0">📌 Nguồn này không cho phép đăng lại toàn văn, nên ở đây chỉ có tóm tắt. Bấm <b>🔗 Đọc bài gốc</b>, gặp đoạn khó thì copy dán vào ô <b>📋 Dán đoạn</b> ở cuối trang để tra từ và nghe.</p>
        </>}
      <div className="row gap wrap">
        <a className="btn sm ghost" href={it.link} target="_blank" rel="noopener">🔗 Đọc bài gốc</a>
        <button className={'btn sm ' + (done ? '' : 'glow')} disabled={done} onClick={onRead}>{done ? '✅ Đã đọc' : '✔ Đọc xong (+2 ⭐)'}</button>
      </div>
    </article>
  );
}

/** Công cụ tra từ trên MỌI trang (bookmarklet): chạy trong trình duyệt của người dùng, không chép bài về app */
function TratuTool() {
  const bm = `javascript:(function(){var s=document.createElement('script');s.src='${location.origin}/tratu/tratu.js?v=1';document.body.appendChild(s)})()`;
  const a = useRef<HTMLAnchorElement>(null), [copied, setCopied] = useState(false);
  useEffect(() => { a.current?.setAttribute('href', bm); }, [bm]);
  return (
    <details className="card t2-part tratu">
      <summary><span>🧩</span> Tra từ ngay trên trang báo gốc (NYT, Medium, BBC…)</summary>
      <div className="t2-body">
        <p className="m-0">Cài 1 lần, sau đó ở <b>bất kỳ trang tiếng Anh nào</b>: <b>chạm 1 từ</b> → phiên âm, nghĩa, nghe, Oxford · <b>bôi đen cụm từ / câu</b> → dịch cả cụm + phiên âm từng từ + nghe.</p>
        <div className="t2-box"><b>💻 Máy tính (Chrome, Edge, Cốc Cốc)</b>
          <ol className="m-0"><li>Bấm <b>Ctrl+Shift+B</b> để hiện thanh dấu trang.</li><li><b>Kéo thả</b> nút này lên thanh dấu trang: <a ref={a} className="btn sm tratu-bm" onClick={(e) => e.preventDefault()}>🔎 Hải Trình Tra từ</a></li><li>Mở bài báo → bấm <b>🔎 Hải Trình Tra từ</b> trên thanh dấu trang → chạm từ hoặc bôi đen cụm từ.</li></ol></div>
        <div className="t2-box"><b>📱 Điện thoại (Chrome Android)</b>
          <ol className="m-0"><li>Bấm <button className="btn sm" onClick={() => { navigator.clipboard?.writeText(bm).then(() => setCopied(true)); }}>{copied ? '✅ Đã copy' : '📋 Copy mã'}</button></li>
            <li>Chrome → ⋮ → ☆ thêm dấu trang cho trang bất kỳ → <b>Sửa</b>: tên <b>tratu</b>, ô URL <b>dán mã vừa copy</b> → Lưu.</li>
            <li>Mở bài báo → bấm vào thanh địa chỉ, gõ <b>tratu</b> → chọn dấu trang <b>tratu</b> (dòng có ngôi sao) → bắt đầu chạm từ.</li></ol></div>
        <p className="muted small m-0">Bấm lại dấu trang hoặc ✕ trên huy hiệu góc dưới để tắt. Một số trang chặn công cụ ngoài (bảo mật) — khi đó dùng ô 📋 Dán đoạn bên dưới.</p>
      </div>
    </details>
  );
}

function Card({ it, done, onRead, onOpen }: { it: Item; done: boolean; onRead: (e: React.MouseEvent) => void; onOpen: () => void }) {
  return (
    <article className={'card news' + (done ? ' done' : '')}>
      {it.img && <img src={it.img} alt="" loading="lazy" />}
      <div className="news-b">
        {it.by && <small className="muted">{it.by}</small>}
        <h3 className="m-0"><TapText text={it.title} /> <SayBoth text={it.title} size="xs" role={GB} /></h3>
        {it.desc && <div className="news-d"><TapText text={it.desc} /> <SayBoth text={it.desc} size="xs" role={GB} /></div>}
        <div className="row gap wrap">
          <button className="btn sm" onClick={onOpen}>📖 {it.wiki || it.full ? 'Đọc toàn bài' : 'Xem chi tiết'}</button>
          <a className="btn sm ghost" href={it.link} target="_blank" rel="noopener">🔗 Bài gốc</a>
          <button className={'btn sm ' + (done ? '' : 'ghost')} disabled={done} onClick={onRead}>{done ? '✅ Đã đọc' : '✔ Đánh dấu đã đọc (+2 ⭐)'}</button>
        </div>
      </div>
    </article>
  );
}

export function DailyReading() {
  const [src, setSrc] = useState<Src>('wiki'), [nyt, setNyt] = useState('Technology'), [med, setMed] = useState('self-improvement');
  const [items, setItems] = useState<Item[] | null>(null), [err, setErr] = useState(''), [read, setRead] = useState(readSet), [paste, setPaste] = useState(''), [days, setDays] = useState(dayCounts), [open, setOpen] = useState<Item | null>(null);
  useEffect(() => {
    let live = true; setItems(null); setErr(''); setOpen(null);
    (src === 'wiki' ? cached('wiki', wiki) : cached(src + (src === 'nyt' ? '.' + nyt : src === 'medium' ? '.' + med : ''), () => feed(src, src === 'nyt' ? nyt : med))).then((x) => live && setItems(x)).catch((e) => { if (live) { setErr((e as Error).message); setItems([]); } });
    return () => { live = false; };
  }, [src, nyt, med]);
  useEffect(() => () => stopSpeaking(), []);
  const markRead = (it: Item, e: React.MouseEvent) => {
    const next = [it.link, ...read].slice(0, 300); setRead(next);
    try { localStorage.setItem(READ_KEY, JSON.stringify(next)); } catch { /* bỏ qua */ }
    const dc = dayCounts(); dc[todayKey()] = (dc[todayKey()] || 0) + 1; setDays(dc);
    try { localStorage.setItem(DAY_KEY, JSON.stringify(dc)); } catch { /* bỏ qua */ }
    addXP(2); const r = (e.currentTarget as Element).getBoundingClientRect(); celebrate('+2 ⭐', { x: r.left + r.width / 2, y: r.top });
  };
  const today = read.length;
  return (
    <>
      <Section>
        <h3 className="m-0">📰 Đọc báo mỗi ngày</h3>
        <p className="muted small m-0">Đọc bài thật để tăng vốn từ. <b>Chạm vào từ</b> để xem nghĩa, phiên âm, nghe giọng Anh hoặc mở <b>📖 Oxford</b> nghe phát âm chuẩn. Đọc ở trang gốc gặp đoạn khó thì <b>copy dán vào ô “📋 Dán đoạn”</b> bên dưới.</p>
        <div className="pbar-row mt-2">
          <Dropdown label="Nguồn" value={src} onChange={setSrc} options={SRC.map(([v, l, s]) => ({ value: v, label: l, sub: s }))} />
          <button className="btn ghost sm" title="Nguồn ngẫu nhiên" onClick={() => setSrc(SRC[Math.floor(Math.random() * SRC.length)][0])}>🎲 Nguồn khác</button>
          {src === 'nyt' && <Dropdown label="Chuyên mục" value={nyt} onChange={setNyt} options={NYT.map(([v, l]) => ({ value: v, label: l, sub: v }))} />}
          {src === 'medium' && <Dropdown label="Chủ đề" value={med} onChange={setMed} options={MED.map(([v, l]) => ({ value: v, label: l, sub: v }))} />}
          <span className="muted small">📚 Hôm nay đọc <b>{days[todayKey()] || 0}</b> bài · tổng {today} bài</span>
        </div>
      </Section>
      {items === null ? <LoadBar label="📥 Đang lấy bài mới từ nguồn đã chọn" est={4} />
        : err ? <Section><p className="note m-0">⚠️ {err}</p></Section>
        : open ? <Article it={open} done={read.includes(open.link)} onRead={(e) => markRead(open, e)} onBack={() => setOpen(null)} />
        : items.map((it) => <Card key={it.link + it.title} it={it} done={read.includes(it.link)} onRead={(e) => markRead(it, e)} onOpen={() => setOpen(it)} />)}
      <TratuTool />
      <Section>
        <h3 className="m-0">📋 Dán đoạn bạn đang đọc</h3>
        <textarea className="ans" rows={4} value={paste} onChange={(e) => setPaste(e.target.value.slice(0, 3000))} placeholder="Copy 1 đoạn từ Medium, NYT, Wikipedia… rồi dán vào đây" />
        {paste.trim() && <>
          <div className="row gap wrap"><button className="btn sm" onClick={() => speak(paste, false, GB)}>▶ Nghe giọng Anh</button><button className="btn ghost sm" onClick={() => speak(paste, true, GB)}>🐢 Chậm</button><button className="btn ghost sm" onClick={() => stopSpeaking()}>⏹ Dừng</button></div>
          <div className="news-d"><TapText text={paste} /></div>
        </>}
      </Section>
    </>
  );
}
