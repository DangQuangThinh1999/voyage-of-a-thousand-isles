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
import { IELTS_CHUNKS, type IeltsChunk } from '../data/ieltsChunks';
import { aiFetch } from '../lib/ai';
import { SpeechAnalysis } from './SpeechAnalysis';
import { speakScriptAI } from '../lib/voiceAI';
import { jobError, jobRunning, runJob, seenKey, useJobs } from '../lib/jobs';
import { WordsHit } from './WordsHit';
import { SceneCard } from './SceneCard';

const STEPS = [3, 4, 5, 6, 8, 10, 12, 99]; // 99 = cả câu
const ROUND = 5, SPEEDS = [0.75, 1, 1.25, 1.5];
const toks = (s: string) => s.split(/\s+/).filter(Boolean);
/** Cắt cụm N từ quanh từ mới (giữ trọn câu nếu câu ngắn hơn) */
function chunkOf(ex: string, w: string, n: number): string { return chunkAt(ex, w, n).chunk; }
/** Cụm + vị trí trong câu (để hiện câu ngữ cảnh với chỗ trống đúng cụm đó) */
function chunkAt(ex: string, w: string, n: number): { chunk: string; frame: string } {
  const t = toks(ex); if (n >= t.length) return { chunk: ex, frame: t.map(() => '____').join(' ') };
  const a = toks(w)[0].toLowerCase().replace(/[^a-z0-9'-]/g, ''), i = Math.max(0, t.findIndex((x) => x.toLowerCase().replace(/[^a-z0-9'-]/g, '').startsWith(a.slice(0, Math.max(3, a.length - 2)))));
  const s = Math.max(0, Math.min(t.length - n, i - Math.floor(Math.random() * Math.min(n - 1, i + 1))));
  const chunk = t.slice(s, s + n).join(' ').replace(/^[^A-Za-z0-9']+|[,;:]+$/g, '');
  return { chunk, frame: t.map((x, i) => (i >= s && i < s + n ? '____' + (i === s + n - 1 ? (x.match(/[,;:.!?]+$/)?.[0] || '') : '') : x)).join(' ') };
}

/** Nguồn câu: 🎓 câu kiểu đề IELTS (Section 1–4, đáp án cần ghi, bẫy) hoặc 📗 câu ví dụ của từ mới theo mức độ */
interface Src { full: string; vi?: string; anchor: string; w?: BankWord; sec?: number; key?: string; tip?: string }
interface Item { s: Src; chunk: string; frame: string; opts: string[] }
/** Câu IELTS do AI soạn thêm (lưu trên máy, tối đa 600) — kho câu lớn dần, không lặp mãi bộ có sẵn */
const EXTRA = 'ht.ielts.extra';
const extras = (): IeltsChunk[] => { try { return JSON.parse(localStorage.getItem(EXTRA) || '[]'); } catch { return []; } };
const wc = (s: string) => toks(s).length;
const SEC_NAME = ['', 'Section 1 · hội thoại đời sống (form, số, tên, ngày)', 'Section 2 · độc thoại giới thiệu (tour, địa điểm)', 'Section 3 · thảo luận học thuật', 'Section 4 · bài giảng học thuật'];

export function ListenLadder() {
  const { P } = useApp();
  const [{ cefr }, setPref] = useGenPref();
  const L = P.ladder || (P.ladder = { step: 0, best: 0 });
  const n = STEPS[L.step], [mode, setMode] = useState<'type' | 'pick'>('type'), [speed, setSpeed] = useState(1);
  const [more, setMore] = useState(0), [aiMsg, setAiMsg] = useState('');
  const [src, setSrc] = useState<'ielts' | 'words'>('ielts'), [pool, setPool] = useState<Src[] | null>(null), [k, setK] = useState(0), [round, setRound] = useState<number[]>([]);
  const [typed, setTyped] = useState(''), [picked, setPicked] = useState<number | null>(null), [checked, setChecked] = useState(false), [plays, setPlays] = useState(0), [hint, setHint] = useState(false), [showVi, setShowVi] = useState(false), [aiV, setAiV] = useState(false);
  const [, setLex] = useState(0);
  useEffect(() => { loadLex().then(() => setLex(1)); }, []); // từ điển phiên âm cho từng từ trong cụm
  // từ mới theo mức độ, có câu ví dụ đủ dài, chưa học
  useEffect(() => {
    let live = true; setPool(null);
    if (src === 'ielts') { setPool(shuffle([...extras(), ...IELTS_CHUNKS]).map((c) => ({ full: c.t, vi: c.vi, anchor: c.key, sec: c.sec, key: c.key, tip: c.tip }))); return; }
    const [a, b] = CEFR_RANGE[cefr] || CEFR_RANGE.A2;
    bankRange(a, b).then((ws) => { if (live) setPool(shuffle(ws.filter((w) => w.ex && toks(w.ex).length >= 4 && !P.srs[w.w])).slice(0, 200).map((w) => ({ full: w.ex, vi: w.exvi, anchor: w.w, w }))); }).catch(() => live && setPool([]));
    return () => { live = false; };
  }, [cefr, src, more]); // eslint-disable-line react-hooks/exhaustive-deps
  const item: Item | null = useMemo(() => {
    if (!pool?.length) return null;
    const s = pool[k % pool.length], { chunk, frame } = chunkAt(s.full, s.anchor, n);
    const others = shuffle(pool.filter((x) => x !== s)).slice(0, 2).map((o) => chunkOf(o.full, o.anchor, Math.min(n, toks(chunk).length)));
    return { s, chunk, frame, opts: shuffle([chunk, ...others]) };
  }, [pool, k, n]);
  const role = useMemo(() => roleFor(String(k) + cefr + n), [k, cefr, n]);
  const [showTxt, setShowTxt] = useState(false);
  useEffect(() => setShowTxt(false), [item]); // câu mới → làm mờ lại
  const play = (slow = false) => { if (!item) return; setPlays(plays + 1); speak(item.chunk, slow, role, slow ? undefined : speed); };
  useEffect(() => { if (item) { const t = setTimeout(() => speak(item.s.full, false, role, speed), 350); return () => { clearTimeout(t); stopSpeaking(); }; } }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 🤖 AI soạn 20 câu IELTS mới: kiểm tra đáp án có trong câu, độ dài 8–22 từ, không trùng → lưu thêm vào kho */
  // Soạn thêm câu chạy NỀN: rời trang vẫn chạy, xong có thông báo 🔔
  const JK = 'ht.ladder.job'; useJobs(); const aiBusy = jobRunning(JK);
  useEffect(() => {
    const f = (e: Event) => { if ((e as CustomEvent).detail !== JK) return; const m = jobError(JK); setAiMsg(m ? '⚠️ ' + m : `✅ Đã thêm câu mới (kho: ${extras().length + IELTS_CHUNKS.length} câu)`); if (!m) { setMore((x) => x + 1); setK(0); } seenKey(JK); };
    addEventListener('job-update', f); return () => removeEventListener('job-update', f);
  }, []);
  const genMore = () => {
    setAiMsg('');
    runJob({ label: '20 câu nghe kiểu đề IELTS', key: JK }, async () => {
      const have = [...extras(), ...IELTS_CHUNKS];
      const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'chunks', avoid: shuffle(have).slice(0, 12).map((c) => c.t) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.msg || 'AI đang bận');
      const seen = new Set(have.map((c) => c.t.toLowerCase()));
      const ok = ((d.items || []) as IeltsChunk[]).filter((c) => c.t && c.key && [1, 2, 3, 4].includes(c.sec) && c.t.toLowerCase().includes(c.key.toLowerCase()) && wc(c.t) >= 8 && wc(c.t) <= 24 && !seen.has(c.t.toLowerCase()));
      localStorage.setItem(EXTRA, JSON.stringify([...ok, ...extras()].slice(0, 600)));
      return `${ok.length} câu`;
    });
  };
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
    const lastAcc = round.length ? round[round.length - 1] : 1;
    if (pool && lastAcc < 0.8) { const p = [...pool]; p.splice(Math.min(p.length, (k % p.length) + 4), 0, item.s); setPool(p); } // nghe sai → quay lại sau 3 cụm
    setK(k + 1); setTyped(''); setPicked(null); setChecked(false); setPlays(0); setHint(false); setShowVi(false);
  };
  const add = () => { const w = item.s.w; if (w && !P.srs[w.w]) { P.srs[w.w] = { b: 1, due: addDays(dayKey(), 1), f: w.f }; save(); emit(); } };
  const ok = acc >= 0.8, inStep = round.length % ROUND || (checked ? ROUND : 0);
  return (
    <>
      <Section>
        <h3 className="m-0">🎧 Nghe theo cụm, tăng dần</h3>
        <p className="muted small m-0">Mỗi câu tự phát <b>cả câu</b> trước (như nghe đề thật); muốn nghe kỹ thì bấm <b>🔎 Nghe riêng cụm</b>. Cụm tăng dần độ dài khi tai đã quen. Đúng ≥ 80% trong {ROUND} cụm liên tiếp thì lên bậc. 🎓 Câu kiểu đề IELTS có đáp án cần ghi và bẫy hay gặp; 📗 Từ mới thì mỗi cụm có 1 từ mới.</p>
        {src === 'ielts' && <div className="row gap wrap mt-2">{aiBusy ? <LoadBar label="🤖 AI đang soạn 20 câu kiểu đề IELTS mới — cứ học tiếp, xong sẽ báo 🔔" est={20} /> : <button className="btn sm ghost" onClick={genMore}>🤖 Thêm 20 câu mới (AI)</button>}<span className="muted small">{aiMsg || `Kho: ${IELTS_CHUNKS.length + extras().length} câu`}</span></div>}
        <div className="mt-2"><Pills id="ld-src" value={src} onChange={(v) => { setSrc(v); setK(0); setRound([]); setChecked(false); setTyped(''); setPicked(null); }} items={[['ielts', '🎓 Câu kiểu đề IELTS'], ['words', '📗 Từ mới theo mức độ']]} /></div>
        <div className="ladder">{STEPS.map((s, i) => <span key={s} className={i < L.step ? 'done' : i === L.step ? 'on' : ''}>{s === 99 ? 'Câu' : s}</span>)}</div>
        <div className="pbar-row">
          {src === 'words' && <LevelPicker value={cefr} onChange={(c) => setPref({ cefr: c })} />}
          <Pills id="ld-mode" value={mode} onChange={(m) => { setMode(m); setChecked(false); setPicked(null); }} items={[['type', '✍️ Chép lại'], ['pick', '🧩 Chọn cụm đúng']]} />
          <span className="ld-speed">{SPEEDS.map((x) => <button key={x} className={x === speed ? 'on' : ''} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
        </div>
      </Section>
      <section className="card ladder-card">
        <div className="row between wrap"><b>Bậc {n === 99 ? 'cả câu' : `${n} từ`} · cụm {Math.min(inStep + (checked ? 0 : 1), ROUND)}/{ROUND}</b><span className="muted small">{role.g === 'f' ? '👩' : '👨'} {LANG_NAME[role.lang]}</span></div>
        <div className="ld-ctx">
          <div className="small"><b>📍 Ngữ cảnh:</b> {item.s.sec ? SEC_NAME[item.s.sec] : 'Câu ví dụ thật chứa một từ mới — nghe cụm còn thiếu'}</div>
          {/* Câu bị làm mờ: tập nghe cả câu trước, chạm vào mới hiện chữ (kiểm tra xong thì tự hiện) */}
          <div className={'ld-blurbox' + (checked || showTxt ? '' : ' hid')} role="button" tabIndex={0} title={checked || showTxt ? '' : 'Chạm để hiện câu'}
            onClick={() => setShowTxt(true)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setShowTxt(true)}>
            <p className={'ld-frame m-0' + (checked || showTxt ? '' : ' ld-hide')}>{checked ? item.s.full : item.frame}</p>
            {!checked && !showTxt && <span className="ld-tap">👆 Chạm để hiện chữ</span>}
          </div>
          {!checked && !showTxt && <small className="muted">👂 Nghe cả câu trước — chạm vào câu mờ để xem chữ</small>}
          {/* Tranh minh hoạ nội dung câu: trước khi làm chỉ có hình (không lộ chữ), làm xong / xem nghĩa thì hiện chữ */}
          <SceneCard text={item.s.full} words={checked} vi={showVi || checked} />
          {item.s.vi && (showVi || checked ? <div className="muted small">🇻🇳 {item.s.vi}</div> : <button className="btn ghost sm" onClick={() => setShowVi(true)}>🇻🇳 Xem nghĩa câu</button>)}
        </div>
        <div className="row gap wrap"><button className="btn ghost" data-auto onClick={() => speak(item.s.full, false, role, speed)}>▶ Nghe lại cả câu</button><button className="btn glow" onClick={() => play()}>🔎 Nghe riêng cụm{plays ? ` (${plays})` : ''}</button><button className="btn ghost" onClick={() => play(true)}>🐢 Cụm chậm</button>
          <button className="btn ghost sm" title="Giọng AI thần kinh, phát âm chuẩn từng âm (lần đầu 1 lượt AI, nghe lại miễn phí)" disabled={aiV} onClick={async () => { setAiV(true); const ok = await speakScriptAI([{ text: item.chunk, g: role.g }], role.lang === 'en-AU' ? 'Australian' : role.lang === 'en-US' ? 'American' : 'British'); setAiV(false); if (!ok) speak(item.chunk, false, role, speed); }}>{aiV ? '⏳ Đang tạo giọng…' : '🤖 Giọng AI chuẩn'}</button>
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
            <div className="small muted">🔍 Câu đầy đủ khi nói tự nhiên (IPA cả câu, âm yếu, nối âm, âm mất/đổi):</div>
            <SpeechAnalysis text={item.s.full} role={role} compact />
            {item.s.vi && <div className="muted small">🇻🇳 {item.s.vi}</div>}
            {item.s.sec && <div className="ladder-new"><span className="chip2">🎓 {SEC_NAME[item.s.sec]}</span><span>🎯 Cần ghi: <b>{item.s.key}</b></span></div>}
            {item.s.tip && <div className="small">⚠️ <b>Bẫy IELTS:</b> {item.s.tip}</div>}
            {item.s.w && <div className="ladder-new"><span>🆕 <b>{item.s.w.w}</b> <span className="ipa inline">{item.s.w.ipa}</span> — {firstSense(item.s.w.vi)}</span>
              <button className={'btn sm ' + (P.srs[item.s.w.w] ? '' : 'ghost')} disabled={!!P.srs[item.s.w.w]} onClick={add}>{P.srs[item.s.w.w] ? '✓ Đang ôn' : '＋ Ôn'}</button></div>}
          </div>
        )}
        {checked && <div className="row gap wrap">{!ok && <button className="btn big ghost" onClick={() => { setChecked(false); setTyped(''); setPicked(null); setRound(round.slice(0, -1)); play(); }}>🔁 Thử lại cụm này</button>}<button className="btn big glow" onClick={next}>Cụm tiếp →</button></div>}
        {checked && !ok && <p className="muted small m-0">💡 Nghe lại vài lần, nhìn câu ngữ cảnh và phiên âm ở trên rồi thử lại. Cụm này sẽ quay lại sau 3 cụm để bạn ôn.</p>}
      </section>
    </>
  );
}
