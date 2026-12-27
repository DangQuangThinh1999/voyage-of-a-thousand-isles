// Chấm từng câu Listening / Reading đúng quy tắc IELTS (dùng chung cho Đề IELTS, Thi thử, phần luyện) — file thuần logic, test được.
import { gapOk } from './answer';
import type { Q, Test } from '../components/IeltsParts';
export const letter = (opt: string) => opt.trim().match(/^([A-Za-z]{1,4})[ .)]/)?.[1] || opt.trim();
/** instr = hướng dẫn của nhóm câu (giới hạn số từ) */
/** "Choose TWO/THREE letters": chấm theo TẬP như IELTS thật — chọn đúng các chữ ở thứ tự nào cũng được điểm (mỗi chữ đúng tính 1 lần).
 *  T + ans = cả đề và bài làm (để biết các câu cùng nhóm); thiếu thì chấm từng câu như cũ. */
const SET_RE = /choose (two|three) (letters|answers)/i;
export const right = (q: Q, v?: string, instr = '', T?: Pick<Test, 'groups' | 'questions'>, ans?: Record<number, string | undefined>) => {
  if (!v) return false;
  if (T && ans && SET_RE.test(instr) && q.type !== 'gap') {
    const g = (T.groups || []).find((x) => { const [a, b] = x.range.split(/[–-]/).map((y) => +y.trim()); return q.n >= a && q.n <= (b || a); });
    if (g) {
      const [a, b] = g.range.split(/[–-]/).map((y) => +y.trim()), sib = (T.questions || []).filter((x) => x.n >= a && x.n <= (b || a)).sort((x, y) => x.n - y.n);
      const keys = new Set(sib.map((x) => letter(x.answer).toLowerCase())), mine = v.trim().toLowerCase();
      // chọn trùng 1 chữ ở 2 câu → chỉ câu đầu được tính
      return keys.has(mine) && !sib.some((x) => x.n < q.n && (ans[x.n] || '').trim().toLowerCase() === mine);
    }
  }
  if (q.type === 'gap') return gapOk(q.answer, v, instr);
  if (q.type === 'tfng' || q.type === 'ynng') return v === q.answer.trim().toLowerCase();
  return v.trim().toLowerCase() === letter(q.answer).toLowerCase();
};
export const instrOf = (T: Pick<Test, 'groups'> | undefined, n: number) => (T?.groups || []).find((g) => { const [a, b] = g.range.split(/[–-]/).map((x) => +x.trim()); return n >= a && n <= (b || a); })?.instructions || '';
