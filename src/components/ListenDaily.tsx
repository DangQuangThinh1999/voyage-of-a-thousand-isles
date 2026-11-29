// 🎧 NGHE MỖI NGÀY (~10–15 phút): luyện não nghe tiếng Anh nói nhanh — tiếng Anh hay "mất chữ", không nghe từng chữ như tiếng Việt.
// 5 bước: ① nói tắt (wanna) ② nối âm ③ âm yếu / nuốt âm ④ nghe lại từng khúc + hình dung ảnh rồi chép ⑤ nói đuổi (shadowing).
// Mỗi ngày một bộ câu khác; giọng đổi mỗi ngày (nam/nữ, Anh/Úc/Mỹ). Hoàn thành được ⭐ và giữ chuỗi ngày.
import { useMemo, useState } from 'react';
import { LINK_SENTENCES } from '../data/linking';
import { daily, LINK_REAL, REDUCTIONS, WEAK } from '../data/listenDaily';
import { roleFor, speak, type Role } from '../lib/speech';
import { scoreSpeech } from '../lib/text';
import { dayKey, shuffle } from '../lib/util';
import { addXP, app, save, useApp } from '../state/store';
import { celebrate } from './Celebrate';
import { ChoiceList } from './ChoiceList';
import { SpeakCheck } from './MicRecorder';
import { Section } from './ui';
import { WordsHit } from './WordsHit';

const STEPS = [['🗜️', 'Nói tắt'], ['🔗', 'Nối âm'], ['🤫', 'Âm yếu'], ['🔁', 'Nghe khúc + hình dung'], ['🗣️', 'Nói đuổi']] as const;
/** Tốc độ nghe chọn chung (0.75× → 2.0×), nhớ trên máy */
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
let speed = (() => { try { return +(localStorage.getItem('ht.ld.speed') || 1) || 1; } catch { return 1; } })();
function SpeedPicker() {
  const [v, setV] = useState(speed);
  return <div className="ld-speed"><span className="muted small">⚡ Tốc độ:</span>{SPEEDS.map((x) => <button key={x} className={x === v ? 'on' : ''} onClick={() => { speed = x; setV(x); try { localStorage.setItem('ht.ld.speed', String(x)); } catch { /* bỏ qua */ } }}>{x}×</button>)}</div>;
}
/** 2 nút nghe: theo tốc độ đang chọn (tới 2.0× như người bản xứ nói nhanh) và chậm */
function Play({ text, role }: { text: string; role: Role }) {
  return <span className="row gap"><button className="btn sm" onClick={() => speak(text, false, role, speed)}>▶ Nghe</button><button className="btn ghost sm" onClick={() => speak(text, true, role)}>🐢 Chậm</button></span>;
}

/** Câu trắc nghiệm nghe: nghe câu, chọn đáp án; sai/đúng đều hiện giải thích */
function Pick({ q, opts, right, explain, onDone }: { q: React.ReactNode; opts: string[]; right: string; explain: React.ReactNode; onDone: (ok: boolean) => void }) {
  const items = useMemo(() => shuffle(opts), [opts]), [p, setP] = useState<number | null>(null), ci = items.indexOf(right);
  return (
    <div className="ld-q">
      {q}
      <ChoiceList items={items} answered={p !== null} correctIdx={ci} pickedIdx={p ?? undefined} onPick={(i) => { if (p !== null) return; setP(i); onDone(i === ci); if (i === ci) celebrate('+1 ⭐'); }} />
      {p !== null && <div className="ld-explain">{explain}</div>}
    </div>
  );
}

export function ListenDaily() {
  const { P } = useApp();
  const day = dayKey(), role = useMemo(() => roleFor(day + 'ld'), [day]);
  // mỗi ngày: 6 câu nói tắt, 5 câu nối âm, 6 câu âm yếu (lấy từ kho ~80 câu mỗi loại, đời sống thật), 1 câu nghe chép
  const LINKS = useMemo(() => [...LINK_REAL, ...LINK_SENTENCES.map((x) => ({ s: x.s, marked: x.marked, vi: x.vi }))], []);
  const red = useMemo(() => daily(REDUCTIONS, 6, day, 1), [day]), lnk = useMemo(() => daily(LINKS, 5, day, 2), [day, LINKS]), wk = useMemo(() => daily(WEAK, 6, day, 3), [day]);
  const dict = useMemo(() => daily([...LINKS.map((x) => [x.s, x.vi] as const), ...REDUCTIONS.map((x) => [x[0], x[4]] as const), ...WEAK.map((x) => [x[0], x[4]] as const)], 1, day, 4)[0], [day, LINKS]);
  const doneToday = (P.ld || {})[day] || 0;
  const [step, setStep] = useState(Math.min(doneToday, 4)), [answered, setAnswered] = useState<Record<string, boolean>>({});
  const mark = (k: string, ok: boolean) => { setAnswered((a) => ({ ...a, [k]: ok })); if (ok) addXP(1); };
  const finishStep = () => {
    const ld = P.ld || (P.ld = {}); ld[day] = Math.max(ld[day] || 0, step + 1); save();
    if (step === 4) { addXP(10); celebrate('🏆 Xong bài nghe hôm nay! +10 ⭐', { big: true }); } else setStep(step + 1);
    app.scrollReq = 'top';
  };
  const streak = (() => { let n = 0; const d = new Date(); for (;;) { const k = dayKey(d); if ((P.ld || {})[k] >= 5) { n++; d.setDate(d.getDate() - 1); } else break; } return n; })();
  const all = (keys: string[]) => keys.every((k) => k in answered);
  // ④ nghe từng khúc: chia câu thành khúc 2–4 từ
  const chunks = useMemo(() => { const w = dict[0].split(' '), out: string[] = []; for (let i = 0; i < w.length; i += 3) out.push(w.slice(i, i + 3).join(' ')); return out; }, [dict]);
  const [plays, setPlays] = useState<Record<number, number>>({}), [typed, setTyped] = useState(''), [checked, setChecked] = useState(false);
  const sc = checked ? scoreSpeech(dict[0], [typed]) : null;

  return (
    <>
      <Section>
        <div className="row between wrap"><h3 className="m-0">🎧 Nghe mỗi ngày</h3><span className="muted small">🔥 chuỗi {streak} ngày · hôm nay {Math.min(doneToday, 5)}/5 bước</span></div>
        <p className="muted small m-0">Tiếng Việt nghe <b>từng chữ</b>, còn tiếng Anh nói nhanh thì <b>mất chữ</b>: nói tắt (want to → wanna), nối âm (an apple → a-napple), âm yếu (to → /tə/). Luyện 3 kiểu này mỗi ngày để não quen. Nghe không ra thì <b>nghe lại đúng khúc đó</b> và <b>hình dung ra hình ảnh</b>, đừng dịch từng chữ.</p>
        <SpeedPicker />
        <div className="ld-steps">{STEPS.map(([ic, n], i) => <button key={n} className={(i === step ? 'on ' : '') + (i < doneToday ? 'done' : '')} onClick={() => setStep(i)}>{i < doneToday ? '✅' : ic} {n}</button>)}</div>
      </Section>

      {step === 0 && <Section>
        <h4 className="m-0">🗜️ Nói tắt — người bản xứ nói nhanh sẽ gộp chữ</h4>
        {red.map((r, i) => <Pick key={r[0]} q={<><div className="row gap wrap"><b>Câu {i + 1}:</b><Play text={r[0]} role={role} /></div><p className="m-0">Bạn nghe thấy <b>“{r[1]}”</b> — đó là dạng nói tắt của:</p></>}
          opts={[r[2], ...r[3]]} right={r[2]} onDone={(ok) => mark('r' + i, ok)}
          explain={<><b>{r[0]}</b> = {r[0].replace(new RegExp(r[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), r[2])} <br />🇻🇳 {r[4]}</>} />)}
        <button className="btn big" disabled={!all(red.map((_, i) => 'r' + i))} onClick={finishStep}>Bước tiếp →</button>
      </Section>}

      {step === 1 && <Section>
        <h4 className="m-0">🔗 Nối âm — âm cuối dính vào âm đầu của từ sau</h4>
        {lnk.map((l, i) => (
          <div key={l.s} className="ld-q">
            <div className="row gap wrap"><b>Câu {i + 1}:</b><Play text={l.s} role={role} /></div>
            {!(('l' + i) in answered) ? <button className="btn ghost sm" onClick={() => mark('l' + i, true)}>👀 Nghe xong rồi — hiện chỗ nối</button>
              : <div className="ld-explain"><b className="ld-mark">{l.marked}</b><br />🇻🇳 {l.vi}<br /><span className="muted small">‿ là chỗ nối: đọc liền như một từ. Nghe lại vài lần để tai bắt được.</span></div>}
          </div>
        ))}
        <button className="btn big" disabled={!all(lnk.map((_, i) => 'l' + i))} onClick={finishStep}>Bước tiếp →</button>
      </Section>}

      {step === 2 && <Section>
        <h4 className="m-0">🤫 Âm yếu — từ nhỏ bị đọc lướt, gần như biến mất</h4>
        {wk.map((w, i) => <Pick key={w[0]} q={<><div className="row gap wrap"><b>Câu {i + 1}:</b><Play text={w[0]} role={role} /></div><p className="m-0">{w[0].replace(new RegExp(`\\b${w[1]}\\b`, 'i'), '____')}</p></>}
          opts={[w[1], ...w[3]]} right={w[1]} onDone={(ok) => mark('w' + i, ok)}
          explain={<>Từ <b>{w[1]}</b> được đọc yếu là <b className="ipa inline">{w[2]}</b> — rất nhanh và nhẹ.<br />🇻🇳 {w[4]}</>} />)}
        <button className="btn big" disabled={!all(wk.map((_, i) => 'w' + i))} onClick={finishStep}>Bước tiếp →</button>
      </Section>}

      {step === 3 && <Section>
        <h4 className="m-0">🔁 Nghe lại từng khúc + hình dung hình ảnh</h4>
        <p className="muted small m-0">Nghe cả câu trước. Khúc nào chưa nghe ra thì bấm nghe lại <b>đúng khúc đó</b> (bao nhiêu lần cũng được), nhắm mắt <b>tưởng tượng cảnh</b> đang diễn ra. Rồi chép lại cả câu.</p>
        <Play text={dict[0]} role={role} />
        <div className="row gap wrap">{chunks.map((c, i) => <button key={i} className="btn ghost sm" onClick={() => { speak(c, false, role, speed); setPlays({ ...plays, [i]: (plays[i] || 0) + 1 }); }}>🔁 Khúc {i + 1}{plays[i] ? ` ×${plays[i]}` : ''}</button>)}</div>
        <textarea className="ans" rows={2} value={typed} disabled={checked} onChange={(e) => setTyped(e.target.value)} placeholder="Chép lại câu bạn nghe được…" spellCheck={false} />
        {!checked ? <button className="btn" disabled={!typed.trim()} onClick={() => { setChecked(true); const r = scoreSpeech(dict[0], [typed]); if (r.score >= 0.8) { addXP(3); celebrate('🎯 Nghe ra rồi! +3 ⭐'); } }}>✅ Kiểm tra</button>
          : sc && <div className="ld-explain"><WordsHit T={sc.T} hit={sc.hit} /> <b className={sc.score >= 0.8 ? 'okc' : 'badc'}>{Math.round(sc.score * 100)}%</b><br />Câu đúng: <b>{dict[0]}</b><br />🇻🇳 {dict[1]}<br /><span className="muted small">Từ màu đỏ là chỗ tai bạn còn "mất chữ" — nghe lại khúc đó vài lần nữa.</span></div>}
        <button className="btn big" disabled={!checked} onClick={finishStep}>Bước tiếp →</button>
      </Section>}

      {step === 4 && <Section>
        <h4 className="m-0">🗣️ Nói đuổi (shadowing) — nói theo ngay sau người đọc</h4>
        <p className="muted small m-0">Nghe 1 câu rồi nói lại <b>đúng tốc độ, đúng chỗ nối, đúng chỗ nói tắt</b>. Nói được giống thì tai cũng nghe ra.</p>
        {[red[0][0], lnk[0].s, dict[0]].map((s) => <div key={s} className="ld-q"><b>{s}</b><Play text={s} role={role} /><SpeakCheck text={s} label="🎤 Nói theo" silenceMs={1800} maxMs={12000} /></div>)}
        <button className="btn big glow" onClick={finishStep}>🏁 Hoàn thành hôm nay</button>
        {doneToday >= 5 && <p className="okc center m-0">✅ Hôm nay bạn đã hoàn thành. Mai có bộ câu mới!</p>}
      </Section>}
    </>
  );
}
