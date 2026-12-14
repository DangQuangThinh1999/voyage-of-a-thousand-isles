// 10 đề Speaking cố định của lớp: chọn đề → xem câu hỏi Part 1/2/3 nguyên văn (gợi ý) → 4 bài nói mẫu liền mạch theo khung của thầy (nghe, dịch, từ vựng, đánh dấu thuộc).
import { useState } from 'react';
import { TEACHER_TOPICS, type TTalk } from '../data/teacherSpeaking';
import { TALKS_1 } from '../data/teacherTalks1';
import { TALKS_2 } from '../data/teacherTalks2';
import { TALKS_3 } from '../data/teacherTalks3';
import { useRouteNum } from '../lib/route';
import { AudioButton } from './AudioButton';
import { SpeakCheck } from './MicRecorder';
import { Section } from './ui';

const KEY = 'ht.teacher.speak.v2';
const TALKS: Record<number, TTalk[]> = { ...TALKS_1, ...TALKS_2, ...TALKS_3 };
const loadDone = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

type Card = { head: string; sub?: string; q?: string; en: string; vi: string; vocab: [string, string][] };
const fromTalk = (t: TTalk, i: number): Card => ({ head: `Bài mẫu ${i + 1}: ${t.title}`, sub: t.vi_title, en: t.en, vi: t.vi, vocab: t.vocab });

function AnswerCard({ a, id, done, toggle }: { a: Card; id: string; done: boolean; toggle: () => void }) {
  const [open, setOpen] = useState(false), [vi, setVi] = useState(false);
  return (
    <div className="card mt-2">
      <div className="row between"><b>{a.head}{a.sub && <span className="muted small"> ({a.sub})</span>}</b>{a.q && <AudioButton text={a.q} className="icon xs" />}</div>
      {!open ? <button className="btn ghost sm mt-2" onClick={() => setOpen(true)}>👀 Xem bài mẫu</button> : <>
        <div className="row wrap mt-2" style={{ gap: 6 }}>
          <AudioButton text={a.en} label="▶ Nghe" className="btn sm" />
          <AudioButton text={a.en} slow label="🐢 Nghe chậm" className="btn ghost sm" />
          <button className="btn ghost sm" onClick={() => setVi(!vi)}>{vi ? 'Ẩn dịch' : '🇻🇳 Dịch'}</button>
          <button className={'btn sm ' + (done ? '' : 'ghost')} onClick={toggle}>{done ? '✅ Đã thuộc' : '☐ Đánh dấu thuộc'}</button>
        </div>
        <div className="mt-2"><SpeakCheck text={a.en} label="🎤 Đọc thử cả bài" silenceMs={4000} maxMs={240000} timed /></div>
        {a.en.split('\n\n').map((p, i) => <p key={id + i} className="mt-2" style={{ lineHeight: 1.6 }}>{p}</p>)}
        {vi && a.vi.split('\n\n').map((p, i) => <p key={'v' + i} className="muted small">{p}</p>)}
        <div className="row wrap mt-2" style={{ gap: 6 }}>{a.vocab.map(([w, m]) => <span key={w} className="chip small"><b>{w}</b>: {m}</span>)}</div>
      </>}
    </div>
  );
}

export function TeacherSpeaking() {
  const [n, setN] = useRouteNum('de', 1);
  const [done, setDone] = useState(loadDone);
  const T = TEACHER_TOPICS.find((t) => t.n === n) || TEACHER_TOPICS[0];
  const toggle = (k: string) => { const d = { ...done, [k]: !done[k] }; setDone(d); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* bỏ qua */ } };
  const cnt = (m: number) => [0, 1, 2, 3].filter((i) => done[`${m}-${i}`]).length;
  return (
    <>
      <Section>
        <div className="row wrap" style={{ gap: 6 }}><button className="btn sm" onClick={() => { const o = TEACHER_TOPICS.filter((t) => t.n !== T.n); setN(o[Math.floor(Math.random() * o.length)].n); }}>🎲 Bốc đề</button>{TEACHER_TOPICS.map((t) => (
          <button key={t.n} className={'btn sm ' + (t.n === T.n ? '' : 'ghost')} onClick={() => setN(t.n)}>{t.icon} {t.n}. {t.title} <span className="muted small">{cnt(t.n)}/4</span></button>
        ))}</div>
      </Section>
      <Section>
        <h3 className="m-0">{T.icon} Đề {T.n}: {T.title} <span className="muted small">({T.vi})</span></h3>
        <h4>Part 1</h4>
        <ul>{T.p1.map((q) => <li key={q}>{q} <AudioButton text={q} className="icon xs" /></li>)}</ul>
        <h4>Part 2</h4>
        <div className="card"><b>{T.cue}</b><div className="mt-2">You should say:</div><ul className="m-0">{T.points.map((p) => <li key={p}>{p}</li>)}</ul></div>
        <h4>Part 3</h4>
        <ul>{T.p3.map((q) => <li key={q}>{q} <AudioButton text={q} className="icon xs" /></li>)}</ul>
      </Section>
      <Section>
        <h4 className="m-0">✍️ 4 bài mẫu: tự nói trước, rồi mới mở bài mẫu</h4>
        {(TALKS[T.n] || []).map(fromTalk).map((a, i) => <AnswerCard key={T.n + '-' + i} a={a} id={T.n + '-' + i} done={!!done[`${T.n}-${i}`]} toggle={() => toggle(`${T.n}-${i}`)} />)}
      </Section>
    </>
  );
}
