// 🎧 NGHE THEO CỤM, TĂNG DẦN: nghe cụm 3 từ → 4 → 5 → 6 → 8 → 10 → 12 → cả câu. 5 cụm liền đúng ≥ 80% thì lên bậc, kém thì lùi.
// Mỗi cụm chứa 1 TỪ MỚI theo mức độ (kho 10.000 từ, từ chưa học) → nghe xong học từ đó, ＋ Ôn vào lịch ôn.
// Giọng đổi mỗi cụm (nam/nữ, Anh/Úc/Mỹ), chọn tốc độ, 2 kiểu: ✍️ chép lại / 🧩 chọn cụm đúng. Chấm từng từ, hiện phiên âm từng từ.
import { useEffect, useMemo, useState } from 'react';
import { bankRange, CEFR_RANGE, firstSense, type BankWord } from '../data/bank';
import { loadLex, wordIpa } from '../lib/lex';
import { roleFor, speak, stopSpeaking, LANG_NAME } from '../lib/speech';
import { scoreSpeech } from '../lib/text';
import { addDays, dayKey, shuffle } from '../lib/util';
import { addXP, emit, save, useApp } from '../state/store';
import { useGenPref } from '../state/prefs';
import { SayBoth } from './AudioButton';
import { celebrate } from './Celebrate';
import { LoadBar } from './Progress';
import { LevelPicker } from './TopicPicker';
import { Pills, Section } from './ui';
import { WordsHit } from './WordsHit';

const STEPS = [3, 4, 5, 6, 8, 10, 12, 99]; // 99 = cả câu
const ROUND = 5, SPEEDS = [0.75, 1, 1.25, 1.5];
const toks = (s: string) => s.split(/\s+/).filter(Boolean);
/** Cắt cụm N từ quanh từ mới (giữ trọn câu nếu câu ngắn hơn) */
function chunkOf(ex: string, w: string, n: number): string {
  const t = toks(ex); if (n >= t.length) return ex;
  const i = Math.max(0, t.findIndex((x) => x.toLowerCase().replace(/[^a-z'-]/g, '').startsWith(w.toLowerCase().slice(0, Math.max(3, w.length - 2)))));
  const s = Math.max(0, Math.min(t.length - n, i - Math.floor(Math.random() * Math.min(n - 1, i + 1))));
  return t.slice(s, s + n).join(' ').replace(/^[^A-Za-z0-9']+|[,;:]+$/g, '');
}

interface Item { w: BankWord; chunk: string; opts: string[] }

export function ListenLadder() {
  const { P } = useApp();
  const [{ cefr }, setPref] = useGenPref();
  const L = P.ladder || (P.ladder = { step: 0, best: 0 });
  const n = STEPS[L.step], [mode, setMode] = useState<'type' | 'pick'>('type'), [speed, setSpeed] = useState(1);
  const [pool, setPool] = useState<BankWord[] | null>(null), [k, setK] = useState(0), [round, setRound] = useState<number[]>([]);
  const [typed, setTyped] = useState(''), [picked, setPicked] = useState<number | null>(null), [checked, setChecked] = useState(false), [plays, setPlays] = useState(0), [hint, setHint] = useState(false);
  const [, setLex] = useState(0);
  useEffect(() => { loadLex().then(() => setLex(1)); }, []); // từ điển phiên âm cho từng từ trong cụm
  // từ mới theo mức độ, có câu ví dụ đủ dài, chưa học
  useEffect(() => {
    let live = true; setPool(null);
    const [a, b] = CEFR_RANGE[cefr] || CEFR_RANGE.A2;
    bankRange(a, b).then((ws) => { if (live) setPool(shuffle(ws.filter((w) => w.ex && toks(w.ex).length >= 4 && !P.srs[w.w])).slice(0, 200)); }).catch(() => live && setPool([]));
    return () => { live = false; };
  }, [cefr]); // eslint-disable-line react-hooks/exhaustive-deps
  const item: Item | null = useMemo(() => {
    if (!pool?.length) return null;
    const w = pool[k % pool.length], chunk = chunkOf(w.ex, w.w, n);
    const others = shuffle(pool.filter((x) => x !== w)).slice(0, 2).map((o) => chunkOf(o.ex, o.w, Math.min(n, toks(chunk).length)));
    return { w, chunk, opts: shuffle([chunk, ...others]) };
  }, [pool, k, n]);
  const role = useMemo(() => roleFor(String(k) + cefr + n), [k, cefr, n]);
  const play = (slow = false) => { if (!item) return; setPlays(plays + 1); speak(item.chunk, slow, role, slow ? undefined : speed); };
  useEffect(() => { if (item) { const t = setTimeout(() => speak(item.chunk, false, role, speed), 350); return () => { clearTimeout(t); stopSpeaking(); }; } }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!pool) return <LoadBar label="🎧 Đang chuẩn bị cụm nghe theo mức độ" est={2} />;
  if (!item) return <Section><p className="muted m-0">Đã học hết từ ở mức {cefr}. Chọn mức cao hơn nhé!</p><LevelPicker value={cefr} onChange={(c) => setPref({ cefr: c })} /></Section>;

  const sc = checked && mode === 'type' ? scoreSpeech(item.chunk, [typed]) : null;
  const acc = !checked ? 0 : mode === 'type' ? sc!.score : picked !== null && item.opts[picked] === item.chunk ? 1 : 0;
  const check = () => {
    setChecked(true);
    const a = mode === 'type' ? scoreSpeech(item.chunk, [typed]).score : picked !== null && item.opts[picked] === item.chunk ? 1 : 0;
    if (a >= 0.8) addXP(mode === 'type' ? 2 : 1);
    setRound([...round, a]);
  };
  const next = () => {
    let msg = '';
    if (round.length >= ROUND) {
      const avg = round.reduce((s, x) => s + x, 0) / round.length;
      if (avg >= 0.8 && L.step < STEPS.length - 1) { L.step++; msg = `⬆️ Lên bậc ${STEPS[L.step] === 99 ? 'cả câu' : STEPS[L.step] + ' từ'}!`; }
      else if (avg < 0.5 && L.step > 0) { L.step--; msg = `↩️ Lùi về ${STEPS[L.step]} từ cho chắc tai nhé`; }
      L.best = Math.max(L.best, L.step); save(); emit(); setRound([]);
      if (msg.startsWith('⬆️')) celebrate(msg, { big: true });
    }
    setK(k + 1); setTyped(''); setPicked(null); setChecked(false); setPlays(0); setHint(false);
  };
  const add = () => { const w = item.w; if (!P.srs[w.w]) { P.srs[w.w] = { b: 1, due: addDays(dayKey(), 1), f: w.f }; save(); emit(); } };
  const ok = acc >= 0.8, inStep = round.length % ROUND || (checked ? ROUND : 0);
  return (
    <>
      <Section>
        <h3 className="m-0">🎧 Nghe theo cụm, tăng dần</h3>
        <p className="muted small m-0">Nghe cụm ngắn trước, tai quen rồi tăng dần độ dài. Đúng ≥ 80% trong {ROUND} cụm liên tiếp thì lên bậc. Mỗi cụm có 1 từ mới để học.</p>
        <div className="ladder">{STEPS.map((s, i) => <span key={s} className={i < L.step ? 'done' : i === L.step ? 'on' : ''}>{s === 99 ? 'Câu' : s}</span>)}</div>
        <div className="pbar-row">
          <LevelPicker value={cefr} onChange={(c) => setPref({ cefr: c })} />
          <Pills id="ld-mode" value={mode} onChange={(m) => { setMode(m); setChecked(false); setPicked(null); }} items={[['type', '✍️ Chép lại'], ['pick', '🧩 Chọn cụm đúng']]} />
          <span className="ld-speed">{SPEEDS.map((x) => <button key={x} className={x === speed ? 'on' : ''} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
        </div>
      </Section>
      <section className="card ladder-card">
        <div className="row between wrap"><b>Bậc {n === 99 ? 'cả câu' : `${n} từ`} · cụm {Math.min(inStep + (checked ? 0 : 1), ROUND)}/{ROUND}</b><span className="muted small">{role.g === 'f' ? '👩' : '👨'} {LANG_NAME[role.lang]}</span></div>
        <div className="row gap wrap"><button className="btn glow" onClick={() => play()}>▶ Nghe lại{plays ? ` (${plays})` : ''}</button><button className="btn ghost" onClick={() => play(true)}>🐢 Chậm</button>
          {!checked && <button className="btn ghost sm" onClick={() => setHint(true)}>💡 Gợi ý</button>}</div>
        {hint && !checked && <p className="muted small m-0">{toks(item.chunk).length} từ · bắt đầu: {toks(item.chunk).map((t) => t[0] + '…').join(' ')}</p>}
        {mode === 'type'
          ? <textarea className="ans" rows={2} value={typed} disabled={checked} onChange={(e) => setTyped(e.target.value)} placeholder="Gõ lại cụm bạn nghe được…" spellCheck={false} autoCapitalize="off" />
          : <div className="opts">{item.opts.map((o, i) => <button key={i} disabled={checked} className={'opt ' + (checked ? (o === item.chunk ? 'right' : i === picked ? 'wrong' : 'dim') : i === picked ? 'on' : '')} onClick={() => setPicked(i)}>{o}</button>)}</div>}
        {!checked ? <button className="btn big" disabled={mode === 'type' ? !typed.trim() : picked === null} onClick={check}>✅ Kiểm tra</button> : (
          <div className={'qa-exp ' + (ok ? 'ok' : 'bad')}>
            <b>{ok ? '✅ Nghe chuẩn!' : '❌ Chưa đúng hết'} · {Math.round(acc * 100)}%</b>
            {sc && <div><WordsHit T={sc.T} hit={sc.hit} /></div>}
            <div className="ladder-ipa">{toks(item.chunk).map((t, i) => { const c = t.replace(/[^A-Za-z'-]/g, ''); return <span key={i}><b>{t}</b><small>{(c && wordIpa(c)) ? `/${wordIpa(c)}/` : ''}</small></span>; })}</div>
            <div><SayBoth text={item.chunk} size="xs" role={role} /> <span className="muted small">nghe lại cụm</span></div>
            <div className="small"><span className="muted">Câu đầy đủ:</span> {item.w.ex} <SayBoth text={item.w.ex} size="xs" role={role} />{item.w.exvi && <div className="muted">🇻🇳 {item.w.exvi}</div>}</div>
            <div className="ladder-new"><span>🆕 <b>{item.w.w}</b> <span className="ipa inline">{item.w.ipa}</span> — {firstSense(item.w.vi)}</span>
              <button className={'btn sm ' + (P.srs[item.w.w] ? '' : 'ghost')} disabled={!!P.srs[item.w.w]} onClick={add}>{P.srs[item.w.w] ? '✓ Đang ôn' : '＋ Ôn'}</button></div>
          </div>
        )}
        {checked && <button className="btn big glow" onClick={next}>Cụm tiếp →</button>}
      </section>
    </>
  );
}
