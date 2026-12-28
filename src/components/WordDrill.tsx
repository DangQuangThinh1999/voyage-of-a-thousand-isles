// 🧬 Họ từ + 📝 trắc nghiệm của 1 từ mới (Lộ trình 1-1, dưới 5 câu mẫu). Dữ liệu AI soạn sẵn (PlanWord.fam / mq), trả lời lưu luôn vào từ.
import { AudioButton } from './AudioButton';
import { ChoiceList } from './ChoiceList';
import type { PlanWord } from '../lib/progress';
import { app, save } from '../state/store';
import { tallySkill } from '../lib/progress';
import { teacherFx } from './TeacherFx';

const POS_VI = { noun: 'Danh từ', verb: 'Động từ', adjective: 'Tính từ', adverb: 'Trạng từ' } as const;

export function WordFamily({ w }: { w: PlanWord }) {
  if (!w.fam?.length) return null;
  return (
    <div className="dl-fam">
      <b>③ 🧬 Họ từ của “{w.w}”</b>
      {w.fam.length === 1 && <p className="muted small m-0">Từ này thường chỉ dùng ở 1 dạng.</p>}
      {w.fam.map((f) => (
        <div key={f.pos + f.w} className="dl-f"><span className="chip3">{POS_VI[f.pos] || f.pos}</span>
          <div><AudioButton text={f.w} className="icon xs" /> <b>{f.w}</b> {f.ipa && <span className="ipa small">{f.ipa}</span>} <span className="muted small">· {f.vi}</span>
            {f.ex && <div className="small"><AudioButton text={f.ex} className="icon xs" /> {f.ex}{f.exvi && <div className="muted">{f.exvi}</div>}</div>}</div></div>
      ))}
    </div>
  );
}

/** onAnswer = báo giao diện vẽ lại sau khi chọn */
export function WordQuiz({ w, onAnswer }: { w: PlanWord; onAnswer: () => void }) {
  if (!w.mq?.length) return null;
  const done = w.mq.filter((q) => q.got !== undefined).length, right = w.mq.filter((q) => q.got === q.answer).length;
  return (
    <div className="dl-mq">
      <b>④ 📝 Trắc nghiệm ({done < w.mq.length ? `${done}/${w.mq.length}` : `đúng ${right}/${w.mq.length}`})</b>
      {w.mq.map((q, k) => (
        <div key={k} className="dl-q">
          <p className="m-0"><b>{k + 1}.</b> {q.q}</p>
          <ChoiceList items={q.options} answered={q.got !== undefined} correctIdx={q.answer} pickedIdx={q.got}
            onPick={(i) => { q.got = i; tallySkill(app.P, 'grammar', i === q.answer); save(); teacherFx(i === q.answer ? 'ok' : 'bad'); onAnswer(); }} />
          {q.got !== undefined && <p className={'small m-0 ' + (q.got === q.answer ? 'ok-line' : 'note')}>{q.got === q.answer ? '✅ Đúng! ' : `❌ Đáp án: ${q.options[q.answer]}. `}{q.why_vi}</p>}
          {q.got !== undefined && q.vi && <p className="small muted m-0">🇻🇳 {q.vi}</p>}
        </div>
      ))}
    </div>
  );
}
