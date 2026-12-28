import { Card } from '../components/Card';
import { ProgressBar } from '../components/ProgressBar';
import { DAILY_MAX, dueTomorrow, dueWords, REV_BACK } from '../lib/srs';
import { rate, startReview } from '../state/actions';
import { ReviewQ } from '../components/ReviewQ';
import { PracticeBar } from '../components/PracticeBar';
import { FocusReview } from '../components/FocusReview';
import { tab, useApp } from '../state/store';
import { dayKey } from '../lib/util';

/** Hình minh hoạ đường cong lãng quên: mỗi lần ôn trí nhớ lại lên cao, và tụt chậm hơn */
function ForgetCurve() {
  return (
    <figure className="fcurve" aria-label="Đường cong lãng quên: ôn đúng lúc sắp quên giúp nhớ lâu">
      <svg viewBox="0 0 320 110" role="img" aria-hidden>
        <path d="M20 10 V95 H310" fill="none" stroke="var(--line)" strokeWidth="2" />
        <path d="M22 14 C40 60 55 78 70 82 L70 18 C95 55 110 66 130 68 L130 20 C165 45 185 52 205 54 L205 22 C245 34 280 38 305 40" fill="none" stroke="var(--pri)" strokeWidth="2.5" strokeLinejoin="round" />
        {[70, 130, 205].map((x) => <g key={x}><path d={`M${x - 5} 104 L${x} 97 L${x + 5} 104 Z`} fill="#fbbf24" /></g>)}
        <text x="24" y="9" fontSize="9" fill="var(--muted)">trí nhớ</text><text x="270" y="106" fontSize="9" fill="var(--muted)">thời gian</text>
      </svg>
      <figcaption className="small muted">▲ = lần ôn. Ôn <b>ngay trước khi quên</b> → mỗi lần nhớ lâu hơn → vào trí nhớ dài hạn.</figcaption>
    </figure>
  );
}

/** Ôn từ vựng bằng thẻ nhớ */
export function Review() {
  const { P, R } = useApp();
  const learned = Object.keys(P.srs).length;
  // vào từ Lộ trình 1-1 (🧠 Ôn trước khi quên) → ôn xong có nút quay lại đúng buổi học
  const back = sessionStorage.getItem(REV_BACK);
  const goBack = () => { sessionStorage.removeItem(REV_BACK); sessionStorage.setItem(REV_BACK + '.done', dayKey()); history.pushState(null, '', back!); dispatchEvent(new PopStateEvent('popstate')); };
  if (!R || R.i >= R.q.length) {
    const due = dueWords(P).length, done = R && R.q.length;
    return (
      <>
        {back && done ? <div className="dl-due"><b>✅ Đã ôn xong {R!.q.length} từ đến hạn. +{R!.n} ⭐</b><button className="btn big" onClick={goBack}>← Quay lại buổi học</button></div> : <PracticeBar />}
        <FocusReview P={P} />
        <h2>🔁 Ôn từ vựng</h2>
        <Card className="center">
          {done ? <><div className="huge">✅</div><p>Đã ôn xong {R!.q.length} thẻ, nhớ đúng ngay <b>{R!.n}</b> lần. +{R!.n} ⭐</p>
            <p className="small muted">📅 Ngày mai cần ôn: <b>{dueTomorrow(P)}</b> từ. Ôn đều mỗi ngày 5 phút là đủ.</p>
</> : null}
          <p>Bạn đã học <b>{learned}</b> từ. Cần ôn hôm nay: <b>{due}</b> từ.</p>
          {due ? <><button className="btn big" data-act="review" onClick={() => startReview(false)}>Ôn {Math.min(due, DAILY_MAX)} từ (~{Math.max(1, Math.round(Math.min(due, DAILY_MAX) / 4))} phút)</button>
            {due > DAILY_MAX && <p className="small muted">Mỗi buổi tối đa {DAILY_MAX} từ cho nhớ chắc (từ hay quên ra trước). Xong có thể ôn tiếp.</p>}
            <p className="small muted">Thẻ tự khó dần: chọn nghĩa → gõ từ → điền vào câu. Máy tự chấm, sai thì sửa ngay.</p></>
            : learned ? <><p className="muted">Không còn từ nào cần ôn hôm nay 🎉</p><button className="btn ghost" data-act="review" data-extra="1" onClick={() => startReview(true)}>Ôn thêm 10 từ ngẫu nhiên</button></>
              : <p className="muted">Học phần 📚 Từ vựng của bài 1 hoặc 📗 Từ mới trước nhé.</p>}
        </Card>
        <ForgetCurve />
        <p className="muted small">Thẻ nhớ dùng cách “lặp lại ngắt quãng”: từ bạn nhớ sẽ ôn lại sau 1, 2, 4, 7, 14, 30 ngày; từ bạn quên sẽ ôn lại ngay.</p>
      </>
    );
  }
  const c = R.q[R.i];
  return (
    <>
      <div className="sess-top">
        <button className="icon" data-act="tab" data-tab="review" data-reset="1" onClick={() => tab('review', true)}>✕</button>
        <ProgressBar pct={Math.round((R.i / R.q.length) * 100)} /><span className="muted small">{R.i + 1}/{R.q.length}</span>
      </div>
      <ReviewQ key={R.i + c.w} c={c} pool={[...R.q.map((x) => x.w), ...Object.keys(P.srs).slice(-60)]} onNext={rate} />
    </>
  );
}
