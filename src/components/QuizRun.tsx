import { teacherFx } from './TeacherFx';
// Câu hỏi nhanh dùng chung (Lộ trình, Ôn nền tảng): trắc nghiệm có/không nghe, hoặc xếp câu bằng ô chữ.
import { useState } from 'react';
import { AudioButton } from './AudioButton';
import { ChoiceList } from './ChoiceList';
import { TileBuilder } from './TileBuilder';
import { ProgressBar } from './ProgressBar';

export type Q = { kind: 'mean' | 'en' | 'listen' | 'build'; ask: string; audio?: string; opts: string[]; ans: number; bank?: string[]; target?: string };

/** Một câu hỏi: trắc nghiệm hoặc xếp câu. onDone(đúng?) */
export function QuizItem({ q, onDone }: { q: Q; onDone: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<number[]>([]), [pick, setPick] = useState(-1), [done, setDone] = useState(false);
  const built = q.bank ? picked.map((i) => q.bank![i]).join(' ') : '';
  const finish = (ok: boolean) => { setDone(true); teacherFx(ok ? 'ok' : 'bad'); setTimeout(() => onDone(ok), ok ? 700 : 1800); };
  return (
    <div>
      <p><b>{q.ask}</b> {q.audio && <AudioButton text={q.audio} className="icon" />}</p>
      {q.kind === 'build' ? (
        <>
          <TileBuilder bank={q.bank!} picked={picked} answered={done} onTile={(b) => setPicked([...picked, b])} onUnpick={(n) => setPicked(picked.filter((_, k) => k !== n))} />
          {!done && <button className="btn" disabled={picked.length !== q.bank!.length} onClick={() => finish(built === q.target)}>Kiểm tra</button>}
          {done && (built === q.target ? <p className="okc">✅ Đúng rồi!</p> : <p className="bad">❌ Câu đúng: <b>{q.target}</b> <AudioButton text={q.target!} className="icon" /></p>)}
        </>
      ) : (
        <ChoiceList items={q.opts} answered={done} correctIdx={q.ans} pickedIdx={pick} onPick={(i) => { if (done) return; setPick(i); finish(i === q.ans); }} />
      )}
    </div>
  );
}

/** Chạy một loạt câu hỏi, trả số câu đúng */
export function QuizRun({ qs, onEnd }: { qs: Q[]; onEnd: (right: number) => void }) {
  const [i, setI] = useState(0), [right, setRight] = useState(0);
  return (
    <div>
      <div className="row between small muted"><span>Câu {i + 1}/{qs.length}</span><span>Đúng {right}</span></div>
      <ProgressBar pct={Math.round((i / qs.length) * 100)} thin />
      <QuizItem key={i} q={qs[i]} onDone={(ok) => { const r = right + (ok ? 1 : 0); setRight(r); if (i + 1 < qs.length) setI(i + 1); else onEnd(r); }} />
    </div>
  );
}

