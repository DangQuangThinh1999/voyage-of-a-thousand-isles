// 📘 Cẩm nang Writing Task 2: bài mẫu tô màu vai trò từng câu, cấu trúc, dạng đề, phát triển ý, đổi chủ ngữ, hedging,
// chống lặp, brainstorm 6 khía cạnh (có bài tập tự gõ ý, lưu lại), checklist ôn tập. Câu tiếng Anh chạm từ để xem nghĩa, có nút nghe.
import { useState } from 'react';
import { ANTI_REPEAT, ASPECT_VI, ASPECTS, CHECKLIST, EXERCISES, GAMES_IDEAS, HEDGE, METHODS, SAMPLE, STRUCTURE, SUBJECTS, TAG_NAME, TEMPLATES, TYPES } from '../data/task2';
import { addXP, emit, save, useApp } from '../state/store';
import { SayBoth } from './AudioButton';
import { celebrate } from './Celebrate';
import { TapText } from './TapText';
import { ProgressBar } from './ProgressBar';

/** Câu tiếng Anh: chạm từ xem nghĩa + nghe */
const En = ({ t }: { t: string }) => <div className="t2-en"><TapText text={t} /> <SayBoth text={t} size="xs" /></div>;
/** Một mục thu gọn được */
function Part({ icon, title, open, children }: { icon: string; title: string; open?: boolean; children: React.ReactNode }) {
  return <details className="card t2-part" open={open}><summary><span>{icon}</span> {title}</summary><div className="t2-body">{children}</div></details>;
}

export function Task2Guide() {
  const { P } = useApp();
  const T = P.t2 || (P.t2 = { ck: [], bs: {}, at: 0 });
  const [showTags, setShowTags] = useState(true);
  const touch = () => { T.at = Date.now(); save(); emit(); };
  const toggle = (i: number, e: React.MouseEvent) => {
    const on = T.ck.includes(i); T.ck = on ? T.ck.filter((x) => x !== i) : [...T.ck, i];
    if (!on) { addXP(1); const r = (e.currentTarget as Element).getBoundingClientRect(); celebrate(T.ck.length === CHECKLIST.length ? '🏆 Nắm hết Task 2!' : '+1 ⭐', { x: r.left + 30, y: r.top, big: T.ck.length === CHECKLIST.length }); }
    touch();
  };
  return (
    <div className="t2">
      <section className="card">
        <h2 className="m-0">📘 Cẩm nang IELTS Writing Task 2</h2>
        <p className="muted small m-0">Tổng hợp từ ghi chú học của bạn. Với mức hiện tại, ưu tiên 3 việc: <b>nhận đúng dạng đề</b> → <b>brainstorm 2 ý mỗi thân bài</b> → <b>phát triển ý bằng Nguyên nhân – Kết quả – Ví dụ</b>.</p>
        <div className="mt-2"><b className="small">✅ Đã nắm {T.ck.length}/{CHECKLIST.length}</b><ProgressBar pct={(T.ck.length / CHECKLIST.length) * 100} /></div>
      </section>

      <Part icon="📝" title="Bài mẫu: Học tiếp hay đi làm ngay?" open>
        <p className="t2-topic"><b>Đề:</b> {SAMPLE.topic} <SayBoth text={SAMPLE.topic} size="xs" /></p>
        <label className="small row gap"><input type="checkbox" checked={showTags} onChange={(e) => setShowTags(e.target.checked)} /> Hiện vai trò từng câu (màu)</label>
        {SAMPLE.paras.map((p) => (
          <div key={p.name} className="t2-para"><div className="t2-pname">{p.name}</div>
            <p className="m-0">{p.s.map(([s, tag], i) => <span key={i} className={showTags && tag ? `t2-s tg-${tag}` : 't2-s'}>{showTags && tag && <sup>{TAG_NAME[tag]}</sup>}<TapText text={s} />{' '}</span>)} <SayBoth text={p.s.map((x) => x[0]).join(' ')} size="xs" /></p>
          </div>
        ))}
        <p className="muted small m-0">👆 Chạm vào từ để xem nghĩa. Màu cho thấy cách bài mẫu nối <b>nguyên nhân → kết quả → ví dụ</b>.</p>
      </Part>

      <Part icon="🧱" title="Cấu trúc 4 đoạn">
        <div className="t2-grid">{STRUCTURE.map(([n, xs], i) => <div key={n} className="t2-box"><b>{i + 1}. {n}</b><ul>{xs.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div>
      </Part>

      <Part icon="🗂️" title="Các dạng đề & cách chia thân bài">
        <div className="t2-table">
          <div className="t2-tr th"><span>Dạng</span><span>Thân bài 1</span><span>Thân bài 2</span><span>Kết luận</span></div>
          {TYPES.map(([n, ex, b1, b2, c]) => <div key={n} className="t2-tr"><span><b>{n}</b><small className="muted">{ex}</small></span><span>{b1}</span><span>{b2}</span><span>{c}</span></div>)}
        </div>
        <p className="muted small m-0">Đây là cách sắp xếp gợi ý: bên mình <b>không theo</b> viết trước, bên mình <b>theo</b> viết sau để kết luận tự nhiên.</p>
      </Part>

      <Part icon="🌱" title="4 cách phát triển ý">
        {METHODS.map((m) => (
          <div key={m.n} className="t2-box"><b>{m.n}</b><p className="muted small m-0">{m.how}</p>
            <div className="t2-forms">{m.forms.map(([f, v]) => <span key={f} className="t2-form"><b>{f}</b><small>{v}</small></span>)}</div>
            {m.ex.map((e) => <En key={e} t={e} />)}</div>
        ))}
      </Part>

      <Part icon="🔄" title="Đổi chủ ngữ (cùng 1 ý, 8 cách viết)">
        <p className="muted small m-0">Ý: <i>Nhiều người trẻ đang tiêu thụ nhiều chất béo và đường gần đây.</i></p>
        {SUBJECTS.map(([n, s]) => <div key={n} className="t2-row"><span className="chip2">{n}</span><En t={s} /></div>)}
      </Part>

      <Part icon="🎚️" title="Hạ mức độ chắc chắn (hedging)">
        <div className="t2-row"><span className="chip2 bad">Quá chắc</span><En t={HEDGE.strong} /></div>
        <div className="t2-row"><span className="chip2 ok">Thận trọng</span><En t={HEDGE.soft} /></div>
        <div className="t2-forms">{HEDGE.words.map((w) => <span key={w} className="t2-form"><b>{w}</b></span>)}</div>
      </Part>

      <Part icon="♻️" title="Chống lặp từ">
        <div className="t2-forms">{ANTI_REPEAT.map(([e, v]) => <span key={e} className="t2-form"><b>{e}</b><small>{v}</small></span>)}</div>
        <En t="Playing video games excessively can affect students' academic performance. This activity may also reduce the time they spend studying." />
      </Part>

      <Part icon="🧠" title="Brainstorm theo 6 khía cạnh">
        <p className="muted small m-0">Bí ý thì đi lần lượt: {ASPECTS.map((a) => `${a} (${ASPECT_VI[a]})`).join(' → ')}.</p>
        <b className="small">Ví dụ: Playing games</b>
        <div className="t2-table">
          <div className="t2-tr th three"><span>Khía cạnh</span><span>👍 Thuận lợi</span><span>👎 Bất lợi</span></div>
          {GAMES_IDEAS.map(([a, p, n]) => <div key={a} className="t2-tr three"><span><b>{a}</b></span><span>{p}</span><span>{n}</span></div>)}
        </div>
        {EXERCISES.map((x) => (
          <div key={x.id} className="t2-box"><b>✍️ Bài tập: {x.title}</b><p className="m-0 small">{x.topic}</p>{x.hint && <p className="muted small m-0">{x.hint}</p>}
            <div className="t2-bs">{ASPECTS.map((a) => { const k = `${x.id}.${a}`; return (
              <label key={a}><span>{a} <small className="muted">{ASPECT_VI[a]}</small></span>
                <textarea className="ans" rows={2} value={T.bs[k] || ''} placeholder="Ý tưởng (tiếng Anh hoặc Việt)…" onChange={(e) => { T.bs[k] = e.target.value; touch(); }} /></label>); })}</div>
            <p className="muted small m-0">Tự lưu. Viết đủ ít nhất 4 khía cạnh rồi sang ✍️ Viết để viết thành bài và cho AI chấm.</p>
          </div>
        ))}
      </Part>

      <Part icon="🧩" title="Mẫu câu mở bài & thân bài">
        {TEMPLATES.map(([n, xs]) => <div key={n} className="t2-row"><span className="chip2">{n}</span><div>{xs.map((x) => <En key={x} t={x} />)}</div></div>)}
      </Part>

      <Part icon="✅" title={`Checklist ôn tập (${T.ck.length}/${CHECKLIST.length})`} open>
        <div className="t2-check">{CHECKLIST.map((c, i) => <button key={c} className={T.ck.includes(i) ? 'on' : ''} onClick={(e) => toggle(i, e)}><span>{T.ck.includes(i) ? '✓' : ''}</span>{c}</button>)}</div>
      </Part>
    </div>
  );
}
