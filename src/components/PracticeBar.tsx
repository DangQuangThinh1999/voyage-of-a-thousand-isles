// Thanh chọn chung của tab 🎯 Luyện tập: hoạt động (dropdown) · mức độ · chủ đề. Đọc/Nghe/Nói/Viết luôn là bài AI tạo mới.
// Ôn từ, Nói, Đọc, Nghe, Viết, Kỹ năng yếu gộp về 1 chỗ, chọn xong là vào luôn.
import { getParam, go, setParam, useApp, type Screen } from '../state/store';
import { useGenPref } from '../state/prefs';
import { Dropdown } from './Dropdown';
import { LevelPicker, TopicPicker } from './TopicPicker';

type Act = [key: string, scr: Screen, sub: string | null, icon: string, label: string, desc: string, ai: boolean];
export const ACTS: Act[] = [
  ['lib', 'skills', 'lib', '📚', 'Học liệu A2–C2', 'Gói từ vựng theo chủ đề, câu ví dụ, nghe & tra từ', false],
  ['news', 'skills', 'news', '📰', 'Đọc báo mỗi ngày', 'Wikipedia · New York Times · Medium — chạm từ tra nghĩa, nghe Oxford', false],
  ['ladder', 'skills', 'ladder', '🪜', 'Nghe theo cụm (tăng dần)', 'Cụm 3 từ → cả câu, mỗi cụm 1 từ mới', false],
  ['read', 'skills', 'read', '📖', 'Đọc hiểu', 'Bài đọc + câu hỏi kiểu IELTS', true],
  ['listen', 'skills', 'listen', '🎧', 'Nghe hiểu', 'Hội thoại, bài giảng, nhiều giọng', true],
  ['speak', 'speak', null, '🗣️', 'Nói', 'Nói theo chủ đề, mẫu câu, hỏi đáp giám khảo', true],
  ['write', 'journal', 'write', '✍️', 'Viết', 'Viết bài, AI chấm 4 tiêu chí', true],
  ['wexam', 'journal', 'exam', '📝', 'Writing đề thật (Task 1 & 2)', 'Biểu đồ Task 1 + bài luận Task 2 đúng format, AI chấm', false],
  ['guide', 'journal', 'guide', '📘', 'Cẩm nang Writing Task 2', 'Bài mẫu, dạng đề, phát triển ý, đổi chủ ngữ, brainstorm', false],
  ['review', 'review', null, '🔁', 'Ôn từ', 'Lặp lại ngắt quãng các từ đã học', false],
  ['mist', 'grammar', 'mist', '📒', 'Sổ lỗi sai', 'Ôn lại các lỗi đã sai khi viết, nói, dịch', false],
  ['weak', 'skills', 'weak', '📊', 'Kỹ năng yếu', 'Xem kỹ năng nào cần luyện thêm', false],
];
export const PRACTICE_SCREENS: Screen[] = ['skills', 'speak', 'journal', 'review'];
const curAct = (scr: Screen) => (scr === 'skills' ? getParam('t') || 'weak' : scr === 'journal' ? (getParam('t') === 'guide' ? 'guide' : getParam('t') === 'exam' ? 'wexam' : 'write') : scr);
/** Mở 1 hoạt động luyện tập */
export function openAct(key: string) {
  const a = ACTS.find((x) => x[0] === key); if (!a) return;
  go(a[1]); if (a[2]) setParam('t', a[2]);
}

/** fixed = nội dung cố định (vd 10 đề của thầy) → ẩn mức độ/chủ đề vì không ảnh hưởng */
export function PracticeBar({ fixed = false }: { fixed?: boolean } = {}) {
  const { scr } = useApp();
  const [p, set] = useGenPref();
  const cur = ACTS.find((a) => a[0] === curAct(scr)) || ACTS[0];
  return (
    <div className="card pbar">
      <div className="pbar-row">
        <Dropdown label="Luyện" value={cur[0]} onChange={openAct} options={ACTS.map(([k, , , ic, l, d]) => ({ value: k, icon: ic, label: l, sub: d }))} />
      </div>
      {cur[6] && !fixed && <div className="pbar-row"><LevelPicker value={p.cefr} onChange={(cefr) => set({ cefr })} />{p.src === 'ai' && <TopicPicker value={p.topic} onChange={(topic) => set({ topic })} />}</div>}
    </div>
  );
}
