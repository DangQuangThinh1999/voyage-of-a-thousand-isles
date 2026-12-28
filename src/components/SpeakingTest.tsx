// 🗣️ Speaking thi thử (Đề IELTS): đúng trình tự phòng thi — mở đầu (tên, xác nhận danh tính) → Part 1 → Part 2 (1 phút chuẩn bị + nói tới 2 phút)
// → Part 3. Bản ghi Part 2 + Part 3 gửi cho giám khảo AI NGHE thật và chấm đủ 4 tiêu chí (cả Pronunciation), chạy được cả trên điện thoại.
import { useState } from 'react';
import { RecordBack, SpeakCheck } from './MicRecorder';
import { PrepTimer } from './PrepTimer';
import { AssessView, type Assess } from './TopicTalk';
import { LoadBar } from './Progress';
import { AudioButton } from './AudioButton';
import { aiFetch, audioPayload } from '../lib/ai';
import { CAN_RECORD } from '../lib/speech';
import { addXP, app, tab } from '../state/store';
import { logBand } from '../lib/progress';
import type { Test } from './IeltsParts';

/** Lời mở đầu chuẩn của giám khảo (thi thật luôn có, không chấm) */
const OPEN = ['Good afternoon. Can you tell me your full name, please?', 'And what can I call you?', 'Can I see your identification, please? Thank you.', "Now, in this first part, I'd like to ask you some questions about yourself. Do you work or are you a student?"];
/** Tổng dung lượng bản ghi gửi 1 lần (giới hạn 4,5 MB của máy chủ, tính cả mã hoá) */
const MAX = 2_200_000;

export function SpeakingTest({ T }: { T: Test }) {
  const [clips, setClips] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [res, setRes] = useState<Assess | null>(null), [err, setErr] = useState('');
  const put = (k: string) => (u: string) => { setClips((c) => ({ ...c, [k]: u })); setRes(null); };
  async function grade() {
    setBusy(true); setErr(''); setRes(null);
    const order = [['p2', `Part 2 long turn — cue card: ${T.cue?.topic || ''}`], ...(T.part3 || []).map((q, i) => [`p3-${i}`, `Part 3 — câu ${i + 1}: ${q}`])];
    const send: { audio: string; mime: string; label: string }[] = []; let size = 0;
    for (const [k, label] of order) {
      if (!clips[k]) continue;
      const a = await audioPayload(clips[k]); if (!a.audio) continue;
      if (size + a.audio.length * 0.75 > MAX) break; // quá dài → gửi phần đầu (Part 2 luôn ưu tiên)
      size += a.audio.length * 0.75; send.push({ audio: a.audio, mime: a.mime!, label });
    }
    try {
      if (!send.length) throw new Error('Chưa có bản ghi nào gửi được.');
      const r = await aiFetch('/api/assess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'speaking-test', clips: send }) });
      const d = await r.json(); if (!r.ok || d.error) throw new Error(d.msg || 'Giám khảo AI đang bận, thử lại sau ít phút.');
      setRes(d); logBand(app.P, { k: 'S', b: Number.isFinite(d.overall) ? d.overall : d.bands?.length ? Math.round((d.bands as { band: number }[]).reduce((x, y) => x + y.band, 0) / d.bands.length * 2) / 2 : NaN, s: 'ai', p: 'S' }); addXP(15); // 📈 ghi band cho Dự đoán band
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const n = Object.keys(clips).length;
  return (
    <>
      <section className="card ie-group"><b className="ie-range">MỞ ĐẦU · Giám khảo chào và kiểm tra danh tính (không chấm)</b>
        {OPEN.map((q) => <div key={q} className="ie-q"><div className="ie-qt"><AudioButton text={q} role={{ g: 'm', lang: 'en-GB' }} className="icon xs" /><span>{q}</span></div></div>)}
        <p className="muted small m-0">💡 Trả lời ngắn, tự nhiên: “My full name is … You can call me …”. Chỉ trả lời đúng câu được hỏi.</p>
      </section>
      <section className="card ie-group"><b className="ie-range">PART 1 · Introduction and interview (4–5 phút)</b>
        {(T.part1 || []).map((q, i) => <div key={i} className="ie-q"><div className="ie-qt"><span className="ie-n">{i + 1}</span><span>{q}</span></div><SpeakCheck text={q} label="🎤 Trả lời (máy nghe)" silenceMs={2500} maxMs={45000} /></div>)}
      </section>
      {T.cue && <section className="card ie-group"><b className="ie-range">PART 2 · Long turn (1 phút chuẩn bị + 1–2 phút nói)</b>
        <div className="ie-box ie-cue"><b>{T.cue.topic}</b><div>You should say:</div><ul>{T.cue.points.map((p) => <li key={p}>{p}</li>)}</ul></div>
        <p className="ie-instr">You will have to talk about the topic for one to two minutes. You have one minute to think about what you are going to say. You can make some notes to help you if you wish.</p>
        <PrepTimer />
        <RecordBack label="⏺ Ghi âm bài nói Part 2 (tối đa 2 phút)" maxMs={120000} onClip={put('p2')} />
        {T.cue.follow && <p className="small"><b>Follow-up:</b> {T.cue.follow}</p>}
      </section>}
      <section className="card ie-group"><b className="ie-range">PART 3 · Discussion (4–5 phút)</b>
        {(T.part3 || []).map((q, i) => <div key={i} className="ie-q"><div className="ie-qt"><span className="ie-n">{i + 1}</span><span>{q}</span></div><RecordBack label="⏺ Ghi âm câu trả lời" maxMs={90000} onClip={put(`p3-${i}`)} /></div>)}
      </section>
      <section className="card ie-group">
        <b>🧑‍🏫 Chấm Speaking như giám khảo thật</b>
        {!CAN_RECORD ? <p className="note small">Trình duyệt này không ghi âm được. Mở bằng Chrome / Safari để được chấm.</p>
          : <p className="muted small m-0">Giám khảo AI <b>nghe</b> bản ghi Part 2 + Part 3 và chấm đủ 4 tiêu chí (Fluency, Lexical, Grammar, <b>Pronunciation</b>). Đã ghi {n} bản{clips.p2 ? '' : ' · cần ghi Part 2 trước'}.</p>}
        <button className="btn" disabled={!clips.p2 || busy} onClick={grade}>{busy ? '⏳ Giám khảo đang nghe…' : '🧑‍🏫 Chấm bài Speaking'}</button>
        {busy && <LoadBar label="Giám khảo AI đang nghe và chấm 4 tiêu chí" est={35} />}
        {err && <p className="note small">⚠️ {err}</p>}
        {res && <AssessView r={res} />}
        <p className="muted small m-0">Muốn luyện từng câu với giám khảo: <button className="btn ghost sm" onClick={() => tab('speak')}>🧑‍🏫 Hỏi đáp với giám khảo</button></p>
      </section>
    </>
  );
}
