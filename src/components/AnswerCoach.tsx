// 🎤 Trả lời câu hỏi IELTS Speaking rồi được thầy sửa: nói → máy nghe ra chữ → giám khảo AI (api/talk) chỉ lỗi + câu trả lời TỐT HƠN
// dựa trên ý của mình (nghe, đọc theo). Chưa biết nói gì → 💡 Xem câu trả lời mẫu. Dùng ở bước Nói của 🎯 Lộ trình.
import { useEffect, useRef, useState } from 'react';
import { untilOk } from '../lib/retry';
import { askExaminer, isEcho, type Talk } from '../lib/examiner';
import { hear, micErr, micLive, SR, stopListening } from '../lib/speech';
import { AudioButton } from './AudioButton';
import { Ipa } from './Ipa';
import { ListenBack, LiveText, MicMeter, SpeakCheck } from './MicRecorder';
import { LoadBar } from './Progress';

export function AnswerCoach({ q, cefr = 'A2', part = '1', onTry, use = '', onBand, onText }: { q: string; cefr?: string; part?: string; onTry?: () => void; /** từ / ngữ pháp buổi học nên dùng */ use?: string; onBand?: (b: number) => void; /** chữ máy nghe được (để app tự kiểm thêm luật) */ onText?: (t: string) => void }) {
  const [busy, setBusy] = useState(false), [say, setSay] = useState<{ text: string; audio: string | null } | null>(null);
  const [talk, setTalk] = useState<Talk | null>(null), [think, setThink] = useState(false), [err, setErr] = useState(''), [mode, setMode] = useState<'fix' | 'sample'>('fix'), [wait, setWait] = useState<[number, number] | null>(null);
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  // AI bận → tự hỏi lại tới khi được (lib/retry)
  const ask = async (a: string, smp: boolean) => { const id = ++run.current; setWait(null); const t = await untilOk(() => askExaminer(q, a, cefr, part, smp, use), (k, sec) => setWait([k, sec]), () => run.current === id); if (run.current !== id) return; setWait(null); setThink(false); setTalk(t); if (t?.band && !smp) onBand?.(t.band); };
  async function record() {
    if (busy) { stopListening(); return; }
    run.current++; setThink(false); setWait(null); setErr(''); setTalk(null); setSay(null); setBusy(true); micLive.reset();
    try {
      const h = await hear({ onText: micLive.setText, onLevel: micLive.setLevel, silenceMs: 3500, maxMs: 60000, ctx: q });
      setSay({ text: h.text, audio: h.audio }); setBusy(false); micLive.reset(); onTry?.(); onText?.(h.text);
      if (!h.text.trim()) return;
      if (isEcho(q, h.text)) { setTalk({ echo: true, reply: '', feedback_vi: 'Bạn đang đọc lại câu hỏi, chưa trả lời. Hãy trả lời bằng câu của bạn, ví dụ bắt đầu bằng “I think…”, “Yes, I do, because…”.', better: '', better_vi: '', errors: [] }); return; }
      setMode('fix'); setThink(true);
      await ask(h.text, false);
    } catch (e) { setErr(micErr(e)); setBusy(false); setThink(false); micLive.reset(); }
  }
  async function sample() {
    setErr(''); setMode('sample'); setThink(true); setTalk(null);
    await ask('', true);
  }
  return (
    <div className="ac">
      <div className="row gap">
        {SR ? <button className="btn sm" onClick={record}>{busy ? '⏹ Nói xong' : say ? '🔁 Nói lại' : '🎤 Trả lời'}</button>
          : <span className="small muted">Nói cần Chrome / Edge.</span>}
        <button className="btn ghost sm" onClick={sample} disabled={busy || think}>💡 Xem câu trả lời mẫu</button>
      </div>
      {busy && <div className="listening"><MicMeter /><LiveText placeholder="Đang nghe… nói 2–3 câu, im lặng vài giây là máy dừng." /></div>}
      {say && (
        <div className="small"><b>Bạn nói:</b> {say.text || <span className="muted">(không nghe được gì, nói to và gần mic hơn)</span>}
          {say.audio && <ListenBack audio={say.audio} maxMs={60000} />}</div>
      )}
      {think && <LoadBar key={wait ? 'w' + wait[0] : 'g'} label={wait ? `🧑‍🏫 Thầy đang bận, tự hỏi lại sau ${wait[1]}s (lần ${wait[0] + 1})…` : mode === 'sample' ? '🧑‍🏫 Thầy đang soạn câu trả lời mẫu…' : '🧑‍🏫 Thầy đang nghe và sửa câu trả lời của bạn…'} est={wait ? wait[1] : 6} />}
      {err && <p className="note small">{err}</p>}
      {talk && (
        <div className="ac-fb">
          {mode === 'fix' && !!talk.band && (
            <div className="ac-band"><b className="ac-bnum">{talk.band.toFixed(1)}</b><div className="flex-1">
              {(talk.crit || []).map((c) => <div key={c.name} className="small"><b>{c.name}</b> {c.band.toFixed(1)} · <span className="muted">{c.tip_vi}</span></div>)}
            </div></div>
          )}
          {mode === 'fix' && talk.used_vi && <p className="small">🎯 {talk.used_vi}</p>}
          <p className="small">💬 {talk.feedback_vi}</p>
          {talk.errors.length > 0 && <ul className="dl-iss">{talk.errors.map((e, i) => <li key={i}><s className="badc">{e.wrong}</s> → <b className="okc">{e.right}</b> <span className="muted small">{e.why}</span></li>)}</ul>}
          {talk.better && (
            <div className="ac-better">
              <b className="small">{mode === 'sample' ? '⭐ Câu trả lời mẫu' : '✨ Câu trả lời tốt hơn (dựa trên ý của bạn)'} — nghe rồi đọc theo:</b>
              <div><AudioButton text={talk.better} className="icon xs" /> <b>{talk.better}</b></div>
              <Ipa text={talk.better} className="ipa small" />
              {talk.better_vi && <div className="small muted">🇻🇳 {talk.better_vi}</div>}
              <SpeakCheck text={talk.better} maxMs={20000} silenceMs={2500} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
