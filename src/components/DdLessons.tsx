// 🌐 Bài nghe DailyDictation (trang ngoài, mở tab mới): 3 bài/ngày trong Lộ trình 1-1 + tab 🌐 Kho nghe (2.031 bài).
// Tick ✅ lưu chung ở Progress.ddDone (theo đường dẫn bài) → tick ở Lộ trình hay ở Kho đều hiện cả 2 nơi.
import { useEffect, useMemo, useState } from 'react';
import { DD_BASE, type DdLesson } from '../data/dailyDictation';
import { app, save, useApp } from '../state/store';
import { Pills } from './ui';
import { LoadBar } from './Progress';

export const ddIsDone = (u: string) => !!app.P.ddDone?.[u];
export function ddToggle(u: string) { const d = (app.P.ddDone ||= {}); if (d[u]) delete d[u]; else d[u] = 1; save(); }
/** loại bài theo đường dẫn */
const kindOf = (u: string) => /\/numbers\//.test(u) ? 'Nghe số' : /spelling-names/.test(u) ? 'Đánh vần tên' : /english-pronunciation/.test(u) ? 'Cặp âm dễ nhầm'
  : /ielts-listening/.test(u) ? 'IELTS Listening' : /short-stories/.test(u) ? 'Truyện ngắn' : /english-conversations/.test(u) ? 'Hội thoại' : '';

function Row({ L, tag, onTick }: { L: DdLesson; tag?: string; onTick?: () => void }) {
  useApp();
  const done = ddIsDone(L.u);
  return (
    <div className={'dd-row' + (done ? ' ok' : '')}>
      {tag && <span className="chip3">{tag}</span>}
      <div className="dd-t"><b>{L.t}</b><div className="muted small">{[kindOf(L.u), L.lv, L.n ? `${L.n} câu` : ''].filter(Boolean).join(' · ')}</div></div>
      <a className="btn ghost sm" href={DD_BASE + L.u} target="_blank" rel="noopener noreferrer">🌐 Mở bài</a>
      <button className={'btn sm ' + (done ? '' : 'ghost')} onClick={() => { ddToggle(L.u); onTick?.(); }}>{done ? '✅ Đã học xong' : '☐ Học xong thì tick'}</button>
    </div>
  );
}

/** 3 bài của 1 ngày Lộ trình */
export function DdLessons({ k, m, x, onTick }: { k: DdLesson; m: DdLesson; x: DdLesson; onTick: () => void }) {
  return (
    <div className="dd-box">
      <b>🌐 Nghe nhiều mỗi ngày · DailyDictation</b>
      <p className="small muted m-0">Mở bài (tab mới) → nghe <b>từng câu</b> rồi gõ lại / chọn, trang đó chấm, sai thì nghe lại tới khi đúng → học xong quay lại đây tick ✅.</p>
      <Row L={k} tag="⚡ Micro-skill" onTick={onTick} />
      <Row L={m} tag="Bài chính" onTick={onTick} />
      <Row L={x} tag="➕ Nghe thêm" onTick={onTick} />
    </div>
  );
}

// ---------- 🌐 Kho nghe: toàn bộ bài, theo mục + trình độ ----------
const CATS: [name: string, note: string][] = [
  ['🔢 Numbers', 'Nghe số, số điện thoại, giá tiền: hay mất điểm IELTS Part 1'], ['🔤 Spelling Names', 'Nghe đánh vần tên: IELTS Part 1 rất hay hỏi'],
  ['👂 IPA · cặp âm dễ nhầm', 'Nghe rồi chọn: ship/sheep, fan/van…'], ['💬 Conversations', 'Hội thoại đời thường A1–B1: bắt đầu ở đây'],
  ['📖 Short Stories', 'Truyện ngắn A1–C1: nghe nhiều, tăng dần'], ['🧚 Stories for Kids', 'Truyện cổ tích (video)'],
  ['💼 TOEIC Listening', 'Hội thoại công việc, câu ngắn'], ['🎯 IELTS Listening', 'Bản ghi Cambridge, giọng Anh/Úc: luyện khi đã ~B1'],
  ['📰 News', 'Tin tức (video)'], ['▶️ Random Videos', 'Video YouTube người bản xứ xem'], ['🎓 TOEFL Listening', 'Hội thoại & bài giảng học thuật'],
  ['💡 TED', 'Bài nói TED, rất khó'], ['🩺 Medical English (OET)', 'Tiếng Anh y khoa'],
];
type Lib = [cat: number, t: string, u: string, n: number, lv: string][];
const LVS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export function DdLibrary() {
  useApp();
  const [lib, setLib] = useState<Lib | null>(null), [cat, setCat] = useState(() => Number(localStorage.getItem('ht.dd.cat') || 3)), [lv, setLv] = useState('all'), [more, setMore] = useState(40);
  useEffect(() => { import('../data/ddLibrary.json').then((m) => setLib(m.default as unknown as Lib)); }, []);
  const list = useMemo(() => (lib || []).filter((x) => x[0] === cat && (lv === 'all' || x[4] === lv)), [lib, cat, lv]);
  if (!lib) return <LoadBar label="Đang mở kho bài nghe" est={1} />;
  const done = app.P.ddDone || {}, all = Object.keys(done).length;
  const cnt = (c: number) => { const a = lib.filter((x) => x[0] === c); return `${a.filter((x) => done[x[2]]).length}/${a.length}`; };
  const lvs = LVS.filter((l) => lib.some((x) => x[0] === cat && x[4] === l));
  return (
    <section className="card">
      <h3 className="m-0">🌐 Kho nghe DailyDictation · đã học {all} bài</h3>
      <p className="small muted">Nghe nhiều là cách lên trình nhanh nhất. Chọn mục hợp trình độ, mở bài (tab mới), nghe từng câu rồi gõ lại, xong quay lại tick ✅. Bài tick ở <b>Lộ trình 1-1</b> cũng được tính ở đây.</p>
      <div className="dd-cats">{CATS.map(([n], i) => (
        <button key={n} className={'btn sm ' + (i === cat ? '' : 'ghost')} onClick={() => { setCat(i); setLv('all'); setMore(40); localStorage.setItem('ht.dd.cat', String(i)); }}>{n} <span className="muted">{cnt(i)}</span></button>
      ))}</div>
      <p className="small m-0">💡 {CATS[cat][1]}</p>
      {lvs.length > 1 && <Pills id="dd-lv" value={lv} onChange={(v) => { setLv(v); setMore(40); }} items={[['all', 'Tất cả'], ...lvs.map((l) => [l, l] as [string, string])]} />}
      <div className="dd-list">{list.slice(0, more).map((x) => <Row key={x[2]} L={{ t: x[1], u: x[2], n: x[3], lv: x[4] }} />)}</div>
      {list.length > more && <button className="btn ghost" onClick={() => setMore(more + 40)}>Xem thêm ({list.length - more} bài)</button>}
    </section>
  );
}
