// 🧬 Họ từ + 📝 trắc nghiệm của 1 từ mới (Lộ trình 1-1, dưới 5 câu mẫu). Dữ liệu AI soạn sẵn (PlanWord.fam / mq), trả lời lưu luôn vào từ.
import { AudioButton } from './AudioButton';
import { ChoiceList } from './ChoiceList';
import type { PlanWord, WordRel } from '../lib/progress';
import { app, save } from '../state/store';
import { tallySkill } from '../lib/progress';
import { teacherFx } from './TeacherFx';
import { isNegOf } from '../lib/text';

const POS_VI = { noun: 'Danh từ', verb: 'Động từ', adjective: 'Tính từ', adverb: 'Trạng từ' } as const;

export function WordFamily({ w }: { w: PlanWord }) {
  if (!w.fam?.length) return null;
  return (
    <div className="dl-fam">
      <b>③ 🧬 Họ từ của “{w.w}”</b>
      {w.fam.length === 1 && <p className="muted small m-0">Từ này thường chỉ dùng ở 1 dạng.</p>}
      {w.fam.map((f) => (
        <div key={f.pos + f.w} className="dl-f"><span className="chip3">{POS_VI[f.pos] || f.pos}</span>
          <div><AudioButton text={f.w} className="icon xs" /> <b>{f.w}</b> {f.ipa && <span className="ipa small">{f.ipa}</span>} <span className="muted small">· {f.vi}</span>{isNegOf(f.w, w.w) && <span className="chip3 rel-ant"> ↔️ trái nghĩa</span>}
            {f.ex && <div className="small"><AudioButton text={f.ex} className="icon xs" /> {f.ex}{f.exvi && <div className="muted">{f.exvi}</div>}</div>}</div></div>
      ))}
    </div>
  );
}

/** 🔁 Đồng nghĩa · ↔️ Trái nghĩa của từ đang học (nếu có), mỗi từ 1 câu ví dụ */
export function WordRelations({ w, busy }: { w: PlanWord; busy?: boolean }) {
  if (!w.sa) return busy ? <p className="small muted dl-rel">🔁 Đang tìm từ đồng nghĩa, trái nghĩa, cụm từ…</p> : null;
  const rows: [string, WordRel][] = [...(w.syn || []).map((x) => ['Đồng nghĩa', x] as [string, WordRel]), ...(w.ant || []).map((x) => ['Trái nghĩa', x] as [string, WordRel])];
  return (
    <div className="dl-fam dl-rel">
      <b>🔁 Đồng nghĩa · ↔️ Trái nghĩa · 🧩 Cụm từ của “{w.w}”</b>
      {!rows.length && <p className="muted small m-0">Từ này không có từ đồng nghĩa / trái nghĩa thông dụng, học chắc từ này là đủ.</p>}
      {!w.syn?.length && !!w.ant?.length && <p className="muted small m-0">Không có từ đồng nghĩa thông dụng.</p>}
      {!!w.syn?.length && !w.ant?.length && <p className="muted small m-0">↔️ Không có từ trái nghĩa trực tiếp.</p>}
      {rows.map(([k, x]) => (
        <div key={k + x.w} className="dl-f"><span className={'chip3 ' + (k === 'Đồng nghĩa' ? 'rel-syn' : 'rel-ant')}>{k}</span>
          <div><AudioButton text={x.w} className="icon xs" /> <b>{x.w}</b> {x.ipa && <span className="ipa small">{x.ipa}</span>} <span className="muted small">· {x.vi}</span>
            <div className="small"><AudioButton text={x.ex} className="icon xs" /> {x.ex}{x.exvi && <div className="muted">{x.exvi}</div>}</div></div></div>
      ))}
      {!!w.col?.length && <>
        <b className="mt-2">🧩 Cụm từ thường gặp với “{w.w}”</b>
        {w.col.map((x) => (
          <div key={'c' + x.w} className="dl-f"><span className="chip3 rel-col">Cụm từ</span>
            <div><AudioButton text={x.w} className="icon xs" /> <b>{x.w}</b>{x.eq && <span className="small"> = <b className="okc">{x.eq}</b></span>} <span className="muted small">· {x.vi}</span>
              <div className="small"><AudioButton text={x.ex} className="icon xs" /> {x.ex}{x.exvi && <div className="muted">{x.exvi}</div>}</div></div></div>
        ))}
      </>}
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
