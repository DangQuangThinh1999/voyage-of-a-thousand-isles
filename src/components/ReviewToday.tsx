// 🔁 Ôn tập hôm nay (trang Học): số từ đến hạn ôn (SRS) + số lỗi trong Sổ lỗi sai, bấm là vào ôn ngay — gom các chỗ ôn tập.
import type { Progress } from '../lib/progress';
import { dayKey } from '../lib/util';
import { tab } from '../state/store';
import { openAct } from './PracticeBar';

export function ReviewToday({ P }: { P: Progress }) {
  const today = dayKey(), due = Object.values(P.srs).filter((c) => c.due <= today).length, mist = (P.mist || []).length;
  if (!due && !mist) return null;
  return (
    <section className="card rvt">
      <h3 className="m-0">🔁 Ôn tập hôm nay</h3>
      <div className="rvt-row">
        <button className="rvt-it" disabled={!due} onClick={() => tab('review', true)}><b>{due}</b><span>từ đến hạn ôn</span></button>
        <button className="rvt-it" disabled={!mist} onClick={() => openAct('mist')}><b>{mist}</b><span>lỗi trong Sổ lỗi sai</span></button>
      </div>
    </section>
  );
}
