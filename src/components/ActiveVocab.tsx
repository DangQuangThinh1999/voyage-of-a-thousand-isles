// 🔁 TỪ VỰNG CHỦ ĐỘNG (bước ④ Nói của Lộ trình 1-1) — 15 phút, 4 bước:
// ① chọn 5 từ "nhìn là hiểu nhưng chưa nói ra" ② đọc to 3 lần + đặt 1 câu thật về mình
// ③ thẻ ngược: nhìn tiếng Việt → nói câu tiếng Anh → lật kiểm tra (2 vòng, thẻ cũ chạy trước)
// ④ nói 1 phút về hôm nay: không dùng "very", dùng ít nhất 3/5 từ (thầy AI chấm).
// Ít mà chắc: 5 từ nói được hơn 50 từ nằm im. Chọn từ có dịp xài (Part 1: công việc/việc học, quê hương, thời gian rảnh). Sai thì sửa.
import { useMemo, useState } from 'react';
import { save } from '../state/store';
import { norm } from '../lib/text';
import type { ActCard, DayRes, PlanWord, Progress } from '../lib/progress';
import { AudioButton } from './AudioButton';
import { Ipa } from './Ipa';
import { SentenceTask } from './SentenceTask';
import { SpeakCheck } from './MicRecorder';
import { AnswerCoach } from './AnswerCoach';

const MAX = 5, ROUNDS = 2;
/** từ (hoặc dạng của nó: -s, -ed, -ing, -er…) có trong câu nói không */
export const usedWord = (text: string, w: string) => {
  const t = ' ' + norm(text) + ' ', b = norm(w).replace(/e$/, '');
  return t.includes(' ' + norm(w) + ' ') || new RegExp(`\\b${b.replace(/[^a-z' ]/g, '')}(s|es|d|ed|ing|er|ers|ly|y|ies|ied)?\\b`).test(t);
};
export const veryCount = (text: string) => (norm(text).match(/\bvery\b/g) || []).length;

/** ôn ngắt quãng: thẻ làm cách đây đúng 1, 2, 4, 7, 14, 30 ngày (sắp quên) + thẻ nói chưa tốt (< 80%) trong 30 ngày; yếu nhất trước */
const GAPS = [1, 2, 4, 7, 14, 30];
function oldCards(P: Progress, n: number): { c: ActCard; d: number }[] {
  const out: { c: ActCard; d: number }[] = [];
  for (let d = n - 1; d >= Math.max(1, n - 30); d--) for (const c of P.planR?.[d]?.ac || []) if (c.en && c.vi && (GAPS.includes(n - d) || (c.r ?? 0) < 0.8)) out.push({ c, d });
  return out.sort((a, b) => (a.c.r ?? 0) - (b.c.r ?? 0)).slice(0, MAX);
}

export function ActiveVocab({ n, R, P, onScore, onBand }: { n: number; R: DayRes; P: Progress; onScore: (key: string, s: number) => void; onBand: (b: number) => void }) {
  // ① kho chọn: từ hôm nay + 2 ngày trước (chưa từng làm thẻ)
  const pool = useMemo(() => {
    const had = new Set<string>(); for (let d = 1; d < n; d++) for (const c of P.planR?.[d]?.ac || []) had.add(c.w);
    const ws: PlanWord[] = [...(R.words || [])];
    for (const d of [n - 1, n - 2]) for (const w of P.planR?.[d]?.words || []) if (!ws.some((x) => x.w === w.w)) ws.push(w);
    return ws.filter((w) => !had.has(w.w));
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, force] = useState(0); const upd = () => { save(); force((x) => x + 1); };
  const cards = R.ac || [];
  const [pick, setPick] = useState<string[]>(() => cards.map((c) => c.w));
  const [reads, setReads] = useState<Record<string, number>>({});
  const chosen = cards.length > 0;
  const wordOf = (w: string) => pool.find((x) => x.w === w) || (R.words || []).find((x) => x.w === w);
  const toggle = (w: string) => setPick((p) => (p.includes(w) ? p.filter((x) => x !== w) : p.length < MAX ? [...p, w] : p));
  const lock = () => { R.ac = pick.map((w) => ({ w, en: wordOf(w)?.my || '', vi: '' })); upd(); };
  const ready = cards.filter((c) => c.en && c.vi);
  // ③ bộ thẻ: thẻ cũ chạy trước, rồi thẻ hôm nay; 2 vòng
  const deck = useMemo(() => [...oldCards(P, n).map((o) => o.c), ...ready], [ready.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [k, setK] = useState(0), [flip, setFlip] = useState(false);
  const cur = deck.length ? deck[k % deck.length] : null, round = deck.length ? Math.floor(k / deck.length) + 1 : 1, deckDone = deck.length > 0 && k >= deck.length * ROUNDS;
  // ④ nói 1 phút
  const [talk, setTalk] = useState('');
  const used = cards.filter((c) => talk && usedWord(talk, c.w)).map((c) => c.w), very = veryCount(talk);
  const use = `Bài "Từ vựng chủ động": người học PHẢI dùng ít nhất 3 trong các từ: ${cards.map((c) => c.w).join(', ')}; KHÔNG dùng "very" (thay bằng really / extremely hoặc từ mạnh hơn: exhausted, delighted, freezing…).`;

  return (
    <div className="av">
      <details className="av-tips"><summary><b>🔁 Từ vựng chủ động · 15 phút</b> <span className="muted small">vì sao học kiểu này?</span></summary>
        <ul className="small">
          <li><b>Ít mà chắc:</b> 5 từ nói ra được có ích hơn 50 từ chỉ nhìn là hiểu.</li>
          <li><b>Chọn từ có dịp dùng:</b> gắn với bạn, như công việc / việc học, quê hương, thời gian rảnh (đúng chủ đề Speaking Part 1).</li>
          <li><b>Sai thì sửa:</b> nói ra → kiểm tra → sửa → nói lại. Lỗi được sửa là lỗi nhớ lâu nhất.</li>
        </ul>
      </details>

      <div className="av-step"><div className="av-h"><b>① Chọn 5 từ</b> <span className="muted small">· 2 phút</span></div>
        <p className="small m-0">Chọn từ <b>nhìn là hiểu nhưng chưa từng nói ra</b>, và bạn sẽ có dịp dùng khi nói về mình.</p>
        {!chosen ? <>
          <div className="av-pool">{pool.map((w) => (
            <button key={w.w} className={'chip3' + (pick.includes(w.w) ? ' on' : '')} onClick={() => toggle(w.w)} aria-pressed={pick.includes(w.w)}>{w.w} <small className="muted">{w.vi}</small></button>
          ))}</div>
          <button className="btn sm" disabled={!pick.length} onClick={lock}>Chốt {pick.length}/{MAX} từ →</button>
        </> : <div className="av-pool">{cards.map((c) => <span key={c.w} className="chip3 on">{c.w}</span>)}<button className="btn ghost sm" onClick={() => { R.ac = undefined; upd(); }}>Đổi từ</button></div>}
      </div>

      {chosen && <div className="av-step"><div className="av-h"><b>② Đọc to 3 lần + đặt 1 câu thật về bạn</b> <span className="muted small">· 6 phút</span></div>
        {cards.map((c) => { const w = wordOf(c.w), r = reads[c.w] || 0;
          return (
            <div key={c.w} className="av-card">
              <div className="row gap"><b className="av-w">{c.w}</b><AudioButton text={c.w} /><AudioButton text={c.w} slow label="🐢" />{w?.ipa ? <span className="ipa small">/{w.ipa.replace(/^\/|\/$/g, '')}/</span> : <Ipa text={c.w} className="ipa small" />}<span className="muted small">{w?.vi}</span></div>
              <div className="row gap small">Đọc to: <span className="av-dots">{[0, 1, 2].map((i) => <i key={i} className={i < r ? 'on' : ''} />)}</span>
                {r < 3 && <SpeakCheck text={c.w} label="🎤 Đọc" onScore={(s) => s >= 0.6 && setReads((o) => ({ ...o, [c.w]: Math.min(3, (o[c.w] || 0) + 1) }))} />}</div>
              {w?.ex && <p className="small m-0">🧩 Câu mẫu: <i>{w.ex}</i> Giữ khung câu, thay bằng chuyện <b>của bạn</b>.</p>}
              <SentenceTask w={{ w: c.w, vi: w?.vi || '' }} init={c.en} onPass={(t) => { c.en = t; upd(); }} />
              {c.en && <label className="small av-vi">🇻🇳 Câu của bạn nghĩa là: <input value={c.vi} placeholder="viết nghĩa tiếng Việt để làm thẻ ngược" onChange={(e) => { c.vi = e.target.value; upd(); }} /></label>}
            </div>
          ); })}
      </div>}

      {chosen && <div className="av-step"><div className="av-h"><b>③ Thẻ ngược: nhìn tiếng Việt → nói tiếng Anh</b> <span className="muted small">· 5 phút · 2 vòng, thẻ cũ chạy trước</span></div>
        {!cur ? <p className="small muted m-0">Đặt câu và viết nghĩa tiếng Việt ở bước ② để có thẻ.</p>
          : deckDone ? <p className="small okc m-0">✅ Xong 2 vòng ({deck.length} thẻ). <button className="btn ghost sm" onClick={() => { setK(0); setFlip(false); }}>Chạy lại</button></p>
          : <div className="av-flip" key={k}>
            <div className="small muted">Vòng {round}/{ROUNDS} · thẻ {(k % deck.length) + 1}/{deck.length}{!ready.includes(cur) && ' · thẻ cũ'}</div>
            <p className="av-front">🇻🇳 {cur.vi}</p>
            <p className="small muted m-0">Gợi ý: dùng từ <b>{cur.w}</b>. Nói to cả câu, rồi mới lật.</p>
            <SpeakCheck text={cur.en} label="🎤 Nói câu tiếng Anh" onScore={(s) => { cur.r = Math.max(cur.r || 0, s); onScore(cur.en, cur.r); setFlip(true); upd(); }} />
            {flip ? <p className="av-back">🇬🇧 {cur.en} <AudioButton text={cur.en} /></p> : <button className="btn ghost sm" onClick={() => setFlip(true)}>👀 Lật xem</button>}
            {flip && <button className="btn sm" onClick={() => { setK(k + 1); setFlip(false); }}>Thẻ tiếp →</button>}
          </div>}
      </div>}

      {chosen && <div className="av-step"><div className="av-h"><b>④ Nói 1 phút về hôm nay của bạn</b> <span className="muted small">· 2 phút</span></div>
        <p className="small m-0">Luật: <b>không dùng “very”</b> và dùng <b>ít nhất 3/{cards.length} từ</b> vừa chọn. Nói xong thầy AI chấm và sửa lỗi.</p>
        <AnswerCoach q="Tell me about your day today." use={use} onBand={onBand} onText={setTalk} />
        {talk && <p className="small m-0"><span className={used.length >= Math.min(3, cards.length) ? 'okc' : 'badc'}>{used.length >= Math.min(3, cards.length) ? '✅' : '❌'} Dùng {used.length}/{cards.length} từ{used.length ? `: ${used.join(', ')}` : ''}</span> · <span className={very ? 'badc' : 'okc'}>{very ? `❌ còn ${very} lần “very”, thử thay bằng really / extremely` : '✅ không dùng “very”'}</span></p>}
      </div>}
    </div>
  );
}
