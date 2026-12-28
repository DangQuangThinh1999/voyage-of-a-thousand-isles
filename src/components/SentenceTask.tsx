// ✍️ Tự đặt 1 câu với từ mới (dùng chung: trang Từ mới + Lộ trình 1-1): luật câu cơ bản → AI chấm ngữ pháp, nghĩa, độ tự nhiên
// → câu sai lưu vào 📒 Sổ lỗi sai. onPass(câu) khi câu đạt (✅ / 🟡 / 🔵).
import { useState } from 'react';
import { Dictate } from './Dictate';
import { VerdictCard } from './VerdictCard';
import { StepProgress } from './Progress';
import { GrammarNotes } from './GrammarNotes';
import { ruleChecks } from '../lib/sentence';
import { smartCheck, type SmartCheck } from '../lib/aicheck';
import { firstSense } from '../data/bank';
import { addMistake, tallySkill } from '../lib/progress';
import { app, save } from '../state/store';
import { teacherFx } from './TeacherFx';

export function SentenceTask({ w, onPass, onTry, init = '' }: { w: { w: string; vi: string; forms?: string[] }; onPass?: (text: string) => void; onTry?: (n: number) => void; init?: string }) {
  const [text, setText] = useState(init), [busy, setBusy] = useState(false);
  const [rules, setRules] = useState<[boolean, string][] | null>(null);
  const [res, setRes] = useState<{ r: SmartCheck; text: string } | null>(null);
  const [tries, setTries] = useState(0);
  const rulesOk = !!rules && rules.every(([ok]) => ok);
  const passed = rulesOk && !!res && res.r.status !== 'incorrect' && res.r.usesWordCorrectly !== false && res.text === text;
  const miss = () => setTries((n) => { onTry?.(n + 1); return n + 1; });
  async function check() {
    const t = text.trim(); if (!t || busy) return;
    const rc = ruleChecks(t, w); setRules(rc); setRes(null);
    if (!rc.every(([ok]) => ok)) { miss(); return; }
    setBusy(true);
    const r = await smartCheck(t, { word: w.w, meaning: firstSense(w.vi) });
    setBusy(false); setRes({ r, text });
    if (r.status === 'incorrect' || r.usesWordCorrectly === false) {
      miss();
      addMistake(app.P, t, r.correction, r.explanation || r.errors.map((e) => e.why).join(' '));
      tallySkill(app.P, 'write', false); save(); teacherFx('bad', 'Câu chưa ổn chút thôi, sửa theo gợi ý nhé ✏️');
    } else { tallySkill(app.P, 'write', true); teacherFx('ok', 'Câu hay lắm! Bạn tự đặt được rồi ✍️'); onPass?.(t); }
  }
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); check(); }}>
        <textarea className="ans" rows={2} placeholder={`Ví dụ: I ... ${w.w} ...`} value={text} disabled={passed}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); check(); } }} />
        {!passed && <Dictate value={text} onChange={setText} />}
        {!passed && <button className="btn" type="submit" disabled={busy || !text.trim()} style={{ marginTop: 10 }}>{busy ? 'Đang chấm…' : tries ? '🔁 Kiểm tra lại' : 'Kiểm tra câu'}</button>}
      </form>
      {rules && !rulesOk && <ul className="checks mt-2">{rules.filter(([ok]) => !ok).map(([, m]) => <li key={m} className="badc">✗ {m}</li>)}</ul>}
      {busy && <StepProgress steps={['Kiểm tra từ và luật câu', 'AI chấm ngữ pháp theo ngữ cảnh', 'Tổng hợp']} step={1} note="AI miễn phí có lúc mất 10–40 giây" />}
      {!busy && res && res.r.source !== 'ai' && <p className="note small mt-2">⚠️ AI đang bận nên câu được chấm bằng máy chấm cơ bản, <b>có thể chưa chính xác hoàn toàn</b>.</p>}
      {res && <VerdictCard r={res.r} text={res.text} />}
      {res && !passed && res.text === text && <p className="note mt-2">✏️ Sửa lại câu trong ô ở trên (có thể dựa vào “Câu đúng”), rồi bấm <b>Kiểm tra lại</b>. Lỗi này đã được lưu vào <b>📒 Sổ lỗi sai</b> để luyện lại sau.</p>}
      {passed && <GrammarNotes en={text} title="Ngữ pháp trong câu bạn vừa viết" />}
    </>
  );
}
