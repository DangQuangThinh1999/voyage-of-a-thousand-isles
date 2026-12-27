// 🎧 Bước Nghe (Lộ trình 1-1) · Phần A: 1 đề IELTS Listening PART 1 thật (api/ielts, 10 câu, giọng Anh-Anh) làm như phòng thi:
// ① đọc trước câu hỏi 30 giây (đoán loại từ cần điền) → ② băng phát 1 LẦN → ③ nộp, chấm: câu sai có câu gốc trong băng (🔊) + giải thích
// → được nghe lại + transcript. AI bận → tự tạo lại (lib/retry). Đề cache trong planR[n].ielts.
import { useEffect, useRef, useState } from 'react';
import { AudioLoading, bandOf, fetchPart, instrOf, playPart, QGroups, right, Transcript, useAudioReady, type Test } from './IeltsParts';
import { untilOk } from '../lib/retry';
import { stopSpeaking } from '../lib/speech';
import { AudioButton } from './AudioButton';
import { LoadBar } from './Progress';

export function IeltsListenMini({ band, cache, onCache, onDone }: { band: string; cache?: Test; onCache: (t: Test) => void; onDone: (pct: number) => void }) {
  const [T, setT] = useState<Test | null>(cache || null), [wait, setWait] = useState<[number, number] | null>(null);
  const [phase, setPhase] = useState<'read' | 'play' | 'done'>('read'), [sec, setSec] = useState(30), [played, setPlayed] = useState(false), [ended, setEnded] = useState(false);
  const [ans, setAns] = useState<Record<number, string>>({});
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; stopSpeaking(); }, []);
  useEffect(() => {
    if (T) return;
    untilOk(() => fetchPart('L1', band).catch(() => null), (k, s) => setWait([k, s]), () => alive.current).then((t) => { if (t && alive.current) { setT(t); onCache(t); setWait(null); } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase !== 'read' || !T) return; if (sec <= 0) return; const t = setTimeout(() => setSec(sec - 1), 1000); return () => clearTimeout(t); }, [phase, sec, T]);
  const au = useAudioReady(T ? [T] : []);
  if (!T) return <LoadBar key={wait ? 'w' + wait[0] : 'g'} label={wait ? `🧑‍🏫 Thầy đang bận, tự soạn lại sau ${wait[1]}s (lần ${wait[0] + 1})…` : '🎧 Thầy đang soạn 1 đề IELTS Listening Part 1 thật (10 câu)…'} est={wait ? wait[1] : 40} />;
  if (!au.ready) return <AudioLoading s={au} />;
  const qs = T.questions || [], ok = qs.filter((q) => right(q, ans[q.n], instrOf(T, q.n))).length;
  const play = () => { setPhase('play'); setPlayed(true); playPart(T).then(() => alive.current && setEnded(true)); };
  const submit = () => { stopSpeaking(); setPhase('done'); };
  return (
    <div className="ilm">
      <p className="dl-teacher">🧑‍🏫 <b>Phần A · Đề IELTS Listening Part 1 thật</b> ({qs.length} câu, giọng Anh-Anh). Làm như phòng thi:
        <br />① <b>Đọc trước câu hỏi</b>, đoán chỗ trống cần <b>số, tên, ngày hay danh từ</b> · ② băng phát <b>1 lần</b>, vừa nghe vừa điền · ③ nộp bài xem câu sai.
        {T.title && <><br /><span className="small muted">🎧 {T.title}</span></>}</p>
      {phase === 'read' && (
        <div className="ilm-bar"><span>⏱ Đọc câu hỏi: <b>{sec}s</b></span><button className="btn" onClick={play}>{sec > 0 ? '▶ Sẵn sàng, phát băng' : '▶ Phát băng'}</button></div>
      )}
      {phase === 'play' && (
        <div className="ilm-bar"><span>{ended ? '✅ Băng đã hết. Kiểm tra lại rồi nộp.' : '🔊 Đang phát băng (1 lần như thi thật)…'}</span><button className="btn" onClick={submit}>📤 Nộp bài</button></div>
      )}
      <QGroups T={T} ans={ans} setAns={setAns} done={phase === 'done'} />
      {phase === 'done' && (
        <>
          <div className={'qa-result ' + (ok / Math.max(1, qs.length) >= 0.6 ? 'ok' : 'bad')}><div className="qa-score">{ok}/{qs.length}</div>
            <div><b>Band nghe ước tính ~{bandOf(ok, qs.length, 'L')}</b><div className="small muted">Kéo lên xem từng câu: câu sai có câu gốc trong băng (📍) và giải thích. Nghe lại cả băng bên dưới.</div></div></div>
          <div className="row gap"><AudioButton text={(T.script || []).map((l) => l.text).join(' ')} className="btn ghost" label="🔁 Nghe lại cả băng" /></div>
          <Transcript T={T} />
          <div className="dl-next"><button className="btn big" onClick={() => onDone(Math.round((ok / Math.max(1, qs.length)) * 100))}>Sang Phần B · Chép chính tả →</button></div>
        </>
      )}
      {phase !== 'done' && !played && <p className="small muted">Mẹo IELTS: gạch chân từ khoá trong câu hỏi; chỗ trống sau “a/the” là danh từ, sau “£/at” thường là số.</p>}
    </div>
  );
}
