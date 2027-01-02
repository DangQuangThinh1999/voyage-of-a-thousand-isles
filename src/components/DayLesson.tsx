// 🎯 Một ngày học của Lộ trình, LIỀN MẠCH trên 1 màn hình (không nhảy trang), như có thầy kèm:
// ① Từ vựng 10 từ (thẻ → kiểm tra) ② Ngữ pháp (bài giảng + luyện 20 câu) ③ Nghe chép chính tả 5 câu
// ④ Nói: từ vựng chủ động 15 phút (ActiveVocab) + trả lời câu hỏi Part 1 ⑤ Viết (máy chấm lỗi) ⑥ Kiểm tra cuối buổi (có từ các ngày trước = ôn ngắt quãng)
// → Báo cáo hôm nay so với hôm qua. Kết quả lưu P.planR[ngày]; dừng giữa chừng thì lần sau học tiếp đúng bước.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PLAN, monthOf, type PlanDay } from '../data/plan2';
import { TEACHER_TOPICS } from '../data/teacherSpeaking';
import { firstSense, nextBankWords, type BankWord } from '../data/bank';
import { LESSONS } from '../lib/grammarLessons';
import { LINK_REAL } from '../data/listenDaily';
import { SpeechAnalysis } from './SpeechAnalysis';
import { norm } from '../lib/text';
import { addXPTo, bankLearned, today, type DayRes, type ListenItem, type PlanWord, type Progress } from '../lib/progress';
import { addDays, dayKey, sample, shuffle } from '../lib/util';
import { dueWords, markKnown, REV_BACK, seenWord } from '../lib/srs';
import { startReview } from '../state/actions';
import { emit, save, tab, toast, useApp } from '../state/store';
import { AudioButton } from './AudioButton';
import { usePreloadAll } from '../lib/useVoiceReady';
import { fillFamVi, fillSynAnt, fillWordEx, SA_VER } from '../lib/wordEx';
import { ddOf } from '../data/dailyDictation';
import { DdLessons, ddIsDone } from './DdLessons';
import { SentenceTask } from './SentenceTask';
import { teacherFx } from './TeacherFx';
import { WordFamily, WordQuiz, WordRelations } from './WordDrill';
import { LessonBody } from './GrammarNotes';
import { Drill, hasDrill, reviewItems, type DrillItem } from './Drill';
import { GramText } from './GramText';
import { QuizRun, type Q } from './QuizRun';
import { Card } from './Card';
import { ClozeQuiz } from './ClozeQuiz';
import { hasMiss, ReviewMistakes } from './ReviewMistakes';
import { AnswerCoach } from './AnswerCoach';
import { ActiveVocab, usedWord } from './ActiveVocab';
import { AssessView, type Assess } from './TopicTalk';
import { assessWriting } from '../lib/writeGrade';
import { untilOk } from '../lib/retry';
import { aiFetch } from '../lib/ai';
import { Ipa } from './Ipa';
import { Bar } from './ui';
import { LoadBar } from './Progress';

export const STEPS = [
  { ic: '📗', name: 'Từ vựng', min: 20 }, { ic: '📐', name: 'Ngữ pháp', min: 25 }, { ic: '🎧', name: 'Nghe', min: 20 },
  { ic: '🗣️', name: 'Nói', min: 20 }, { ic: '✍️', name: 'Viết', min: 20 }, { ic: '✅', name: 'Kiểm tra', min: 10 },
] as const;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Kết quả của ngày n (tạo mới nếu chưa có) */
export const resOf = (P: Progress, n: number): DayRes => ((P.planR ||= {})[n] ||= { step: 0 });

/** Nút tiếp tục to, đặt cuối mỗi bước */
function Next({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <div className="dl-next"><button className="btn big" disabled={disabled} onClick={onClick}>{children}</button></div>;
}
function Teacher({ children }: { children: ReactNode }) { return <p className="dl-teacher">🧑‍🏫 {children}</p>; }

// 🧠 ÔN TRƯỚC KHI QUÊN: đầu buổi, từ đã học đến hạn ôn (lịch 1, 2, 4, 7, 14, 30, 60 ngày) → ôn ở trang Ôn tập rồi quay lại
function DueReview({ P }: { P: Progress }) {
  const due = dueWords(P).length, [hide, setHide] = useState(() => sessionStorage.getItem(REV_BACK + '.done') === dayKey()); // vừa ôn xong 1 lượt hôm nay → không nhắc lại
  if (!due || hide) return null;
  const go = () => { sessionStorage.setItem(REV_BACK, location.pathname + location.search); tab('review'); void startReview(false); };
  return (
    <div className="dl-due">
      <b>🧠 Ôn trước khi quên: {due} từ đến hạn hôm nay</b>
      <span className="small muted">Ôn đúng lúc sắp quên thì từ vào trí nhớ dài hạn. Chỉ 3–5 phút, xong quay lại học từ mới.</span>
      <div className="row gap"><button className="btn sm" onClick={go}>🔁 Ôn {due} từ</button><button className="btn ghost sm" onClick={() => setHide(true)}>Để sau</button></div>
    </div>
  );
}

// ① TỪ VỰNG ─────────────────────────────────────────────────────────────
/** Người học ~2.0 đã biết 300 từ thông dụng nhất (the, he, and, of…) → lộ trình bắt đầu sau đó; từ nào biết rồi thì bấm "Đã biết" */
const BASIC = 300;
/** Tô đậm từ đang học (cả dạng chia: decide → decided, deciding) trong câu mẫu */
const mark = (en: string, w: string) => {
  const re = new RegExp(`(\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/e$/, '')}[a-z]*)`, 'i');
  return en.split(re).map((p, k) => (k % 2 ? <mark key={k}>{p}</mark> : p));
};
const toPW = (b: BankWord): PlanWord => ({ w: b.w, vi: firstSense(b.vi), ipa: b.ipa, ex: b.ex, exvi: b.exvi, f: b.f, pos: b.pos });
/** Chọn 10 từ mới chưa học (dùng chung: bước Từ vựng + chuẩn bị sẵn buổi sau) */
const pickWords = (P: Progress, skip: string[] = []) => nextBankWords((w, e) => seenWord(P, w) || e.r <= BASIC || skip.includes(w), 10).then((g) => g.map(toPW));
/** Học xong hôm nay → chọn sẵn 10 từ của BUỔI SAU và tải sẵn giọng ở nền → mai vào học bấm 🔊 nghe ngay, không phải chờ */
function PrepNext({ P, n, skip }: { P: Progress; n: number; skip: string[] }) {
  const N = PLAN.find((d) => d.n === n), [ws, setWs] = useState<PlanWord[] | undefined>(P.planR?.[n]?.words);
  useEffect(() => {
    if (!N || ws) return;
    pickWords(P, skip).then((w) => { if (!w.length) return; const R = resOf(P, n); if (!R.words) { R.words = w; save(); } setWs(R.words); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  usePreloadAll((ws || []).flatMap((x) => [x.w, x.ex]));
  return null;
}
function VocabStep({ R, P, grammar, onDone }: { R: DayRes; P: Progress; grammar: string; onDone: (v: number) => void }) {
  const [words, setWords] = useState<PlanWord[] | null>(R.words || null), [i, setI] = useState(0), [quiz, setQuiz] = useState(false);
  const [xsBusy, setXsBusy] = useState(false), [, force] = useState(0), [tries, setTries] = useState<Record<string, number>>({});
  const fxSeen = useRef(new Set<string>()); // từ đã khen ⭐ (lùi lại rồi tiến không khen lần 2)
  useEffect(() => {
    if (words) return;
    pickWords(P).then((ws) => { R.words = ws; save(); setWords(ws); }).catch(() => setWords([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // buổi học thiếu từ (bản cũ: đổi từ lỗi mạng thì bị xoá) / trùng từ → bỏ trùng rồi bù cho đủ 10 từ
  useEffect(() => {
    if (!words) return;
    const uniq = words.filter((x, k) => words.findIndex((y) => y.w === x.w) === k);
    if (uniq.length >= 10 && uniq.length === words.length) return;
    pickWords(P, uniq.map((x) => x.w)).then((more) => {
      const ws = [...uniq, ...more.filter((m) => !uniq.some((x) => x.w === m.w))].slice(0, Math.max(10, uniq.length));
      R.words = ws; save(); setWords(ws);
    }).catch(() => {});
  }, [words?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // 5 câu ví dụ theo tình huống cho mỗi từ (soạn 1 lần cho cả buổi, lưu lại; từ đổi mới cũng được soạn thêm)
  const needXs = (words || []).filter((x) => !x.xs?.length).map((x) => x.w).join();
  useEffect(() => {
    if (!words || !needXs || !R.wok) return; // chỉ soạn câu mẫu SAU KHI người học chốt 10 từ (đỡ phí cho từ đã biết)
    let live = true; setXsBusy(true);
    fillWordEx(words).then((ch) => { if (ch) save(); if (live) { setXsBusy(false); force((n) => n + 1); } });
    return () => { live = false; };
  }, [needXs, R.wok]); // eslint-disable-line react-hooks/exhaustive-deps
  // bài đã soạn từ trước (chưa có phiên âm / nghĩa câu của họ từ) → bổ sung 1 lần
  const needFv = (words || []).some((x) => x.fam?.some((f) => !f.exvi || !f.ipa || /r\/$/.test(f.ipa)) || x.mq?.some((q) => !q.vi));
  useEffect(() => {
    if (!words || !needFv) return;
    let live = true;
    fillFamVi(words).then((ch) => { if (ch) save(); if (live) force((n) => n + 1); });
    return () => { live = false; };
  }, [needFv, words]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🔁 đồng nghĩa / trái nghĩa: soạn 1 lần cho cả buổi SAU KHI chốt 10 từ (cả bài cũ chưa có)
  const needSa = (words || []).filter((x) => (x.sa || 0) < SA_VER).map((x) => x.w).join(), [saBusy, setSaBusy] = useState(false);
  useEffect(() => {
    if (!words || !needSa || !R.wok) return;
    let live = true; setSaBusy(true);
    fillSynAnt(words).then((ch) => { if (ch) save(); if (live) { setSaBusy(false); force((n) => n + 1); } });
    return () => { live = false; };
  }, [needSa, R.wok]); // eslint-disable-line react-hooks/exhaustive-deps
  usePreloadAll((words || []).flatMap((x) => [x.w, x.ex])); // tải sẵn giọng cả 10 từ + câu ví dụ → bấm 🔊 nghe ngay
  if (!words) return <LoadBar label="Đang chọn 10 từ mới cho bạn" est={2} />;
  if (!words.length) return <><Teacher>Bạn đã học hết kho từ hiện có. Sang bước tiếp nhé.</Teacher><Next onClick={() => onDone(100)}>Tiếp →</Next></>;
  const finish = (right: number, missed: string[] = []) => { // right = % đúng ngay lần đầu; missed = từ sai lần đầu → ôn đầu buổi sau
    (R.miss ||= {}).w = missed;
    const due = addDays(dayKey(), 1);
    words.forEach((w) => { if (!P.srs[w.w]) P.srs[w.w] = { b: 0, due, f: w.f }; });
    const d = today(P); d.nw = (d.nw || 0) + words.length;
    onDone(right);
  };
  if (quiz) return <ClozeQuiz words={words} grammar={grammar} cache={R.cloze} onCache={(c) => { R.cloze = c; save(); }} onEnd={finish} onRelearn={() => { R.cloze = undefined; save(); setQuiz(false); setI(0); }} />;
  /** "Đã biết": lưu là đã thuộc (không lặp lại ở Từ mới / Ôn từ / Lộ trình), thay bằng 1 từ mới chưa học để hôm nay vẫn đủ 10 từ thật sự mới */
  // sang từ khác → đưa lên đầu trang để học từ mới từ đầu (không phải tự cuộn)
  const toTop = () => requestAnimationFrame(() => window.scrollTo({ top: 0 })); // sau khi vẽ từ mới (cuộn mượt bị huỷ khi trang vẽ lại)
  const goW = (n: number) => { if (n > i) wordDone(); setI(n); toTop(); };
  const wordDone = () => { if (fxSeen.current.has(words[i].w)) return; fxSeen.current.add(words[i].w); teacherFx('word'); }; // ⭐ mỗi từ khen 1 lần
  const known = async (w: PlanWord) => {
    // luôn lấy danh sách MỚI NHẤT (bấm đổi nhanh nhiều từ liên tiếp không bị mất / trùng từ)
    const cur = () => R.words || words || [];
    const [nw] = await nextBankWords((x, e) => seenWord(P, x) || x === w.w || e.r <= BASIC || cur().some((y) => y.w === x), 1).catch(() => []);
    if (!nw) { toast('Chưa lấy được từ thay thế (mạng chậm?). Thử bấm lại nhé.'); return; } // KHÔNG xoá từ → luôn đủ 10 từ
    markKnown(P, w.w, w.f); toast(`Đã lưu “${w.w}” là từ bạn biết: sẽ không hỏi lại`);
    const ws = cur().map((x) => (x.w === w.w ? toPW(nw) : x));
    R.words = ws; save(); setWords(ws);
  };
  // ① CHỌN TỪ: xem cả 10 từ, từ đã biết thì đổi → chốt xong mới soạn câu mẫu và vào học
  if (!R.wok) return (
    <>
      <Teacher>Hôm nay có {words.length} từ mới. Xem nhanh: từ nào <b>bạn đã biết rồi</b> thì bấm “Biết rồi, đổi” để lấy từ khác. Xong bấm <b>Chốt</b>, thầy sẽ soạn 5 câu mẫu cho từng từ.</Teacher>
      <div className="dl-pick">{words.map((x) => (
        <div key={x.w} className="dl-pk"><AudioButton text={x.w} className="icon xs" /><div><b>{x.w}</b> <span className="muted small">/{x.ipa.replace(/^\/+|\/+$/g, '')}/ · {x.pos}</span><div className="small">{x.vi}</div></div>
          <button className="btn ghost sm" onClick={() => known(x)}>✓ Biết rồi, đổi</button></div>
      ))}</div>
      <Next onClick={() => { R.wok = 1; save(); force((n) => n + 1); }}>✅ Chốt {words.length} từ, bắt đầu học →</Next>
    </>
  );
  const w = words[i], mqLeft = (w.mq || []).filter((q) => q.got === undefined).length, ok = !!w.my && !mqLeft;
  return (
    <>
      <Teacher>Mỗi từ: ① nghe 2 lần, đọc to theo → ② đọc 5 câu mẫu → ③ xem họ từ → ④ làm trắc nghiệm → ⑤ tự đặt 1 câu. Từ {i + 1}/{words.length}.</Teacher>
      <div className="dl-word">
        <div className="dl-w">{w.w} <AudioButton text={w.w} className="icon" /><AudioButton text={w.w} slow className="icon" label="🐢" title="Đọc chậm" /></div>
        <div className="muted">/{w.ipa.replace(/^\/+|\/+$/g, '')}/ · {w.pos}</div>
        <div className="dl-vi">{w.vi}</div>
      </div>
      <div className="dl-xs">
        <b>② 📚 {w.xs?.length || 1} câu mẫu với “{w.w}”</b>
        {(w.xs?.length ? w.xs : w.ex ? [{ sit: '', en: w.ex, vi: w.exvi }] : []).map((x) => (
          <div key={x.en} className="dl-x">{x.sit && <span className="chip3">{x.sit}</span>}
            <div><AudioButton text={x.en} className="icon xs" /> <b>{mark(x.en, w.w)}</b><div className="muted small">{x.vi}</div></div></div>
        ))}
        {!w.xs?.length && xsBusy && <LoadBar label="🧑‍🏫 Thầy đang soạn 5 câu mẫu, họ từ và trắc nghiệm" est={10} />}
      </div>
      <WordFamily w={w} />
      <WordRelations w={w} busy={saBusy} />
      <WordQuiz w={w} onAnswer={() => force((n) => n + 1)} />
      <div className="dl-my">
        <b>{w.fam?.length || w.mq?.length ? '⑤' : '③'} ✍️ Tự đặt 1 câu với “{w.w}”</b>
        {w.my ? <p className="ok-line">✅ Câu của bạn: <b>{w.my}</b> <button className="btn ghost sm" onClick={() => { w.my = undefined; save(); force((n) => n + 1); }}>Đặt câu khác</button></p>
          : <><p className="muted small m-0">Viết 1 câu thật về bạn (ít nhất 5 từ), có thể bắt chước 1 câu mẫu ở trên. Thầy AI chấm và sửa cho bạn.</p>
            <SentenceTask key={w.w} w={w} onTry={(n) => setTries({ ...tries, [w.w]: n })} onPass={(t) => { w.my = t; save(); force((n) => n + 1); }} /></>}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}><button className="btn ghost sm" onClick={() => { known(w); toTop(); }}>✓ Từ này mình biết rồi, đổi từ khác</button></div>
      <div className="dots">{words.map((x, k) => <span key={x.w} className={k === i ? 'on' : k < i ? 'ok' : ''} />)}</div>
      <div className="row between"><button className="btn ghost" disabled={!i} onClick={() => goW(i - 1)}>← Trước</button>
        {i + 1 < words.length ? <button className="btn" disabled={!ok} onClick={() => goW(i + 1)}>Từ tiếp →</button> : <button className="btn" disabled={!ok} onClick={() => { wordDone(); setQuiz(true); toTop(); }}>Kiểm tra 10 từ →</button>}</div>
      {!ok && <p className="muted small center m-0">🔒 {mqLeft ? `Làm ${mqLeft} câu trắc nghiệm và ` : ''}Đặt được 1 câu đúng với “{w.w}” để sang từ tiếp.{(tries[w.w] || 0) >= 3 && <> Khó quá? <button className="btn ghost sm" onClick={() => { w.my = '(bỏ qua)'; save(); force((n) => n + 1); }}>Bỏ qua câu này</button></>}</p>}
    </>
  );
}

// ② NGỮ PHÁP ────────────────────────────────────────────────────────────
/** 🔁 TẤT CẢ bài ngữ pháp đã học, xếp ưu tiên: đến hạn theo giãn cách (1·3·7·14·30·60 ngày học) → đang yếu (<14/20) → lâu chưa ôn (xoay vòng) */
const GR_GAPS = [1, 3, 7, 14, 30, 60];
/** ngữ pháp gửi AI soạn câu: bài hôm nay + TẤT CẢ bài đã học trước đó (để câu đa dạng, không lạm dụng 1 cấu trúc) */
export function gramMix(day: PlanDay): string {
  const known = [...new Set(PLAN.filter((d) => d.n < day.n).flatMap((d) => d.gram))].filter((g) => !day.gram.includes(g));
  return `${day.gram.join(', ')}${known.length ? ` || ĐÃ HỌC: ${known.slice(-25).join(', ')}` : ''}`;
}
export function gramToReview(P: Progress, day: PlanDay): string[] {
  const last: Record<string, number> = {};
  for (const d of PLAN) if (d.n < day.n && P.planR?.[d.n]?.d) for (const g of d.gram) if (hasDrill(g) && !day.gram.includes(g)) last[g] = d.n;
  const sc = (g: string) => (GR_GAPS.includes(day.n - last[g]) ? 4 : 0) + ((P.drill?.[g] ?? 20) < 14 ? 2 : 0) + (((day.n + g.length) * 7919) % 100) / 100;
  return Object.keys(last).sort((a, b) => sc(b) - sc(a));
}

/** đầu buổi: ① câu tổng hợp (mỗi bài đã học 1 câu, tối đa 8, trộn dạng chọn/điền/sửa) ② 1 đoạn văn điền từ AI viết theo các bài đã học */
function GramReview({ day, R, names, onDone }: { day: PlanDay; R: DayRes; names: string[]; onDone: (pct: number) => void }) {
  const [items, setItems] = useState<DrillItem[] | null>(null), [a, setA] = useState<number | null>(null), [b, setB] = useState<number | null>(null);
  const pick = names.slice(0, 8), per = pick.length >= 4 ? 1 : pick.length >= 2 ? 2 : 3;
  useEffect(() => { reviewItems(pick, per, day.n).then(setItems); }, [day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const score = a === null ? 0 : b === null || b < 0 ? a : Math.round((a + b) / 2);
  return (
    <div className="gr-rev">
      <Teacher>🔁 <b>Ôn ngữ pháp đã học</b> ({names.length} bài) trước khi học bài mới. Hôm nay ôn: {pick.join(' · ')}{names.length > pick.length ? ' (các bài còn lại xoay vòng ngày sau)' : ''}.</Teacher>
      <b className="small">① Câu tổng hợp</b>
      {!items ? <LoadBar label="Đang lấy câu ôn" est={2} /> : <Drill name="review" pool={items} onDone={(sc, t) => setA(Math.round((sc / t) * 100))} />}
      {a !== null && <GramText gram={names.slice(0, 6)} cefr={monthOf(day.n) <= 2 ? 'A2' : 'B1'} cache={R.gt} onCache={(g) => { R.gt = g; save(); }} onDone={setB} />}
      {a !== null && b !== null ? <Next onClick={() => onDone(score)}>Vào học từ mới →</Next>
        : <button className="btn ghost sm" onClick={() => onDone(a ?? -1)}>Bỏ qua ôn hôm nay</button>}
    </div>
  );
}

function GrammarStep({ day, P, onDone }: { day: PlanDay; P: Progress; onDone: (g: number) => void }) {
  const [k, setK] = useState(0), [got, setGot] = useState<Record<string, number>>({});
  const name = day.gram[k], sure = (x: string) => (P.drill?.[x] || 0) >= 18;
  const ready = day.gram.every((x) => got[x] !== undefined || sure(x));
  const avg = () => Math.round(day.gram.reduce((a, x) => a + (got[x] ?? pct(P.drill?.[x] || 0, 20)), 0) / day.gram.length);
  return (
    <>
      <Teacher>{day.n === 1 ? 'Hôm nay kiểm tra lại 3 thì bạn đã biết. ' : ''}Đọc công thức và câu đúng/sai, rồi bấm <b>🏋️ Luyện 20 câu</b>. Cần đúng 16/20 trở lên.</Teacher>
      {day.gram.length > 1 && <div className="row gap wrap">{day.gram.map((x, j) => <button key={x} className={'chip3' + (j === k ? ' now' : '')} onClick={() => setK(j)}>{got[x] !== undefined || sure(x) ? '✓ ' : ''}{x}</button>)}</div>}
      <h3>📐 {name}</h3>
      <LessonBody key={name} name={name} onDrill={(s, t) => { setGot({ ...got, [name]: pct(s, t) }); if (k + 1 < day.gram.length) setTimeout(() => setK(k + 1), 1500); }} />
      {sure(name) && got[name] === undefined && <p className="small muted">Bạn đã từng đạt {P.drill![name]}/20 bài này, có thể bỏ qua phần luyện.</p>}
      <Next disabled={!ready} onClick={() => onDone(avg())}>{ready ? 'Sang Nghe →' : `Làm xong phần luyện ${day.gram.length > 1 ? 'của các bài' : ''} để đi tiếp`}</Next>
    </>
  );
}

// ③ NGHE CHÉP CHÍNH TẢ ──────────────────────────────────────────────────
/** Thầy AI soạn 5 đoạn nghe kiểu IELTS (3 câu, giấu câu đầu/cuối); thiếu / AI bận → câu lẻ như cũ */
async function composeListen(day: PlanDay, R: DayRes, topic = ''): Promise<ListenItem[]> {
  let got: ListenItem[] = [];
  try {
    const r = await aiFetch('/api/chunk', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ part: 'listen', n: 5, topic, gapMin: day.n < 14 ? 8 : 6, grammar: gramMix(day), words: (R.words || []).map((w) => w.w) }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && Array.isArray(d.items)) got = d.items;
  } catch { /* AI bận → câu lẻ */ }
  const good = got.filter((it) => Array.isArray(it.lines) && it.lines.length === 3 && it.lines.every((l) => typeof l === 'string' && /[.!?]["']?$/.test(l.trim()))
    && (it.gap === 0 || it.gap === 2) && !/\d/.test(it.lines[it.gap]) && ((n) => n >= (day.n < 14 ? Math.min(8, gapWords(day.n) + 2) : 5) && n <= 16)(it.lines[it.gap].trim().split(/\s+/).length))
    .map((it) => ({ ctx: String(it.ctx || '').slice(0, 60), lines: it.lines.map((l) => l.trim()), gap: it.gap, vi: String(it.vi || ''), ai: true }));
  const g = day.gram.flatMap((x) => LESSONS[x]?.ok || []), ex = (R.words || []).map((w) => w.ex).filter((x) => x && x.split(' ').length <= 12);
  const solo = [...sample(g, 3), ...sample(ex, 1), ...sample(LINK_REAL, 1).map((x) => x.s)].map((x) => ({ ctx: '', lines: [x], gap: 0, vi: '' }));
  return [...good, ...solo].slice(0, 5);
}

/** Lộ trình nghe 14 ngày: số từ phải nghe điền tăng dần đều, ngày 14 trở đi chép CẢ CÂU */
export const GAP_WORDS = [1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 6];
export const gapWords = (n: number) => (n >= 14 ? 99 : GAP_WORDS[Math.max(0, n - 1)]);
const FUNC = new Set(['a', 'an', 'the', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'is', 'am', 'are', 'was', 'to', 'of', 'and', 'in', 'on', 'at', 'for', 'my', 'your']);
const clean = (w: string) => w.replace(/[^A-Za-z']/g, '').toLowerCase();
/** Chọn k từ LIỀN NHAU trong câu để giấu: ưu tiên từ có nghĩa (không phải a/the/is…), tránh từ đầu câu; cố định theo câu */
function hideSpan(target: string, k: number): [number, number] {
  const T = target.split(/\s+/); if (k >= T.length) return [0, T.length];
  let h = 0; for (const c of target) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let best = -1e9, bi = 0;
  for (let a = 0; a + k <= T.length; a++) {
    const w = T.slice(a, a + k).map(clean);
    const sc = w.filter((x) => x.length >= 3 && !FUNC.has(x) && !x.includes("'")).reduce((n, x) => n + 10 + Math.min(x.length, 8) * 0.5, 0) - (a === 0 ? 5 : 0) - (FUNC.has(w[0]) || FUNC.has(w[k - 1]) ? 3 : 0) + ((h + a * 7) % 10) / 10;
    if (sc > best) { best = sc; bi = a; }
  }
  return [bi, bi + k];
}

/** Bước Nghe: ① 2 bài DailyDictation (nghe nhiều) → tick bài chính → ② bài kiểm tra cuối (AI soạn câu MỚI cùng chủ đề) */
function DictStep({ day, R, onDone }: { day: PlanDay; R: DayRes; onDone: (l: number) => void }) {
  useApp(); const L = ddOf(day.n), dd = R.dd || {};
  const open = !!(ddIsDone(L.m.u) || dd.m || dd.s || R.listen?.length); // tick bài chính (hoặc bài cũ đã soạn kiểm tra) → mở bài kiểm tra cuối
  return (
    <>
      <Teacher>Muốn nghe giỏi thì phải <b>nghe thật nhiều</b>. Hôm nay 3 bài: ⚡ micro-skill (kỹ năng nhỏ hay mất điểm), bài chính, và bài nghe thêm. Học xong bài chính thì làm <b>bài kiểm tra cuối</b>.</Teacher>
      <DdLessons k={L.k} m={L.m} x={L.x} onTick={() => emit()} />
      {open ? <><h3 className="mt-2">📝 Bài kiểm tra cuối · chủ đề “{L.m.t}”</h3><DictTest day={day} R={R} topic={L.m.t} onDone={onDone} /></>
        : <p className="muted small center">🔒 Tick ✅ <b>bài chính</b> để mở bài kiểm tra cuối. <button className="btn ghost sm" onClick={() => { R.dd = { ...R.dd, s: 1 }; save(); emit(); }}>Không mở được trang? Làm kiểm tra luôn</button></p>}
    </>
  );
}
function DictTest({ day, R, topic, onDone }: { day: PlanDay; R: DayRes; topic: string; onDone: (l: number) => void }) {
  const [items, setItems] = useState<ListenItem[] | null>(R.listen?.length ? R.listen : null);
  useEffect(() => { if (!items) composeListen(day, R, topic).then((x) => { R.listen = x; save(); setItems(x); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0), [txt, setTxt] = useState(''), [res, setRes] = useState<boolean[] | null>(null), [scores, setScores] = useState<number[]>([]);
  if (!items) return <LoadBar label="🎧 Thầy đang soạn 5 đoạn nghe kiểu IELTS cho bạn…" est={12} />;
  const it = items[i];
  if (!it) return <Next onClick={() => onDone(0)}>Tiếp →</Next>;
  const target = it.lines[it.gap], all = it.lines.join(' '), T = target.split(/\s+/);
  const k = gapWords(day.n), [a, b] = hideSpan(target, k), whole = b - a >= T.length, nw = b - a;
  const check = () => {
    const have = norm(txt).split(' '), hit = T.slice(a, b).map((t) => { const n = norm(t); return !n || n.split(' ').every((x) => have.includes(x)); }); // I'm = i am
    setRes(hit); setScores([...scores, pct(hit.filter(Boolean).length, nw)]); teacherFx(hit.every(Boolean) ? 'ok' : 'bad');
    if (hit.some((x) => !x)) { const m = (R.miss ||= {}); m.l = [...new Set([...(m.l || []), target])].slice(-5); save(); }
  };
  const next = () => { if (i + 1 < items.length) { setI(i + 1); setTxt(''); setRes(null); } else onDone(Math.round(scores.reduce((x, y) => x + y, 0) / scores.length)); };
  const multi = it.lines.length > 1;
  // câu cần nghe: chữ thường + chỗ trống (chưa chấm) / chữ xanh-đỏ (đã chấm)
  const gapLine = whole && !res ? <>✍️ ______________ (cả câu){' '}</>
    : <>{T.map((t, q) => q < a || q >= b ? <span key={q}>{t} </span>
      : res ? <span key={q} className={res[q - a] ? 'okc' : 'badc'} style={{ fontWeight: 800, textDecoration: res[q - a] ? undefined : 'underline' }}>{t} </span>
      : <span key={q} className="dl-blank">{'_'.repeat(Math.max(4, Math.min(8, t.length)))}{' '}</span>)}</>;
  return (
    <>
      <Teacher>
        {multi ? <>Như băng <b>IELTS Listening</b>: giọng Anh-Anh, tốc độ thật, có nối âm. Đọc câu gợi ý để <b>đoán ngữ cảnh</b>, bấm 🔊 nghe cả đoạn. </>
          : <>Giọng Anh-Anh, <b>tốc độ thật như băng IELTS</b>, có nối âm. </>}
        Hôm nay (ngày {day.n}) nghe và điền <b>{whole ? 'CẢ CÂU' : `${nw} từ còn thiếu`}</b> ✍️. Nghe tối đa 3 lần; khó quá mới bấm 🐢. Đoạn {i + 1}/{items.length}.
        <div className="small muted">Lộ trình nghe: ngày 1–3 điền 1 từ → tăng dần mỗi 2–3 ngày → ngày 14 chép cả câu.</div>
      </Teacher>
      {it.ctx && <div className="small muted">🎧 {it.ctx}</div>}
      <div className="dl-pass">
        {it.lines.map((l, j) => j === it.gap ? <span key={j} className="dl-gapline">{gapLine}</span> : <span key={j} className="dl-ctxline">{l} </span>)}
      </div>
      <div className="row gap" style={{ justifyContent: 'center' }}>
        <AudioButton text={all} className="btn" label={multi ? '🔊 Nghe cả đoạn' : '🔊 Nghe'} />
        {multi && <AudioButton text={target} className="btn ghost" label="🔁 Câu cần nghe" />}
        <AudioButton text={target} slow className="btn ghost" label="🐢 Chậm" />
      </div>
      <textarea className="dl-input" rows={whole ? 2 : 1} value={txt} disabled={!!res} placeholder={whole ? 'Gõ cả câu bạn nghe được ✍️…' : `Gõ ${nw} từ còn thiếu ✍️…`} onChange={(e) => setTxt(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!res && txt.trim()) check(); } }} />
      {res ? (
        <div className="dl-check">
          <Ipa text={target} className="ipa small" />
          {it.vi && <div className="small muted">🇻🇳 {it.vi}</div>}
          <div className="small muted">Đúng {scores[scores.length - 1]}% · chữ đỏ gạch chân là chữ bạn nghe sót: bấm 🔁 nghe lại đúng chỗ đó.</div>
          <div className="dl-why"><b>Vì sao khó nghe?</b> Người bản xứ nói các từ dính vào nhau (‿), từ nhỏ đọc rất nhẹ, có âm bị nuốt. Xem phân tích dưới rồi nghe lại:</div>
          <SpeechAnalysis key={target} text={target} compact />
          <Next onClick={next}>{i + 1 < items.length ? 'Đoạn tiếp →' : 'Sang Nói →'}</Next>
        </div>
      ) : <Next disabled={!txt.trim()} onClick={check}>Kiểm tra</Next>}
    </>
  );
}

// ④ NÓI ─────────────────────────────────────────────────────────────────
function SpeakStep({ day, R, P, onDone }: { day: PlanDay; R: DayRes; P: Progress; onDone: (s?: number) => void }) {
  const topic = TEACHER_TOPICS[day.speak - 1], qs = useMemo(() => sample(topic?.p1 || [], 3), [day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sc, setSc] = useState<Record<string, number>>({}), [bands, setBands] = useState<Record<string, number>>({});
  const vals = Object.values(sc), bs = Object.values(bands);
  const words = (R.words || []).map((w) => w.w), ex = day.gram.map((g) => LESSONS[g]?.ok?.[0]).filter(Boolean) as string[];
  const use = `Từ hôm nay: ${words.join(', ') || '(không)'}. Ngữ pháp hôm nay: ${day.gram.join(', ')}.`;
  // điểm Nói: 40% thẻ ngược (nói lại câu của mình) + 60% band trả lời (quy ra %)
  const finish = () => {
    const sh = vals.length ? (vals.reduce((a, x) => a + x, 0) / vals.length) * 100 : undefined, bd = bs.length ? bs.reduce((a, x) => a + x, 0) / bs.length : undefined;
    if (bd !== undefined) R.sb = Math.round(bd * 2) / 2;
    onDone(sh === undefined && bd === undefined ? undefined : Math.round(sh === undefined ? (bd! / 9) * 100 : bd === undefined ? sh : sh * 0.4 + (bd / 9) * 100 * 0.6));
  };
  return (
    <>
      <ActiveVocab n={day.n} R={R} P={P} onScore={(k, x) => setSc((o) => ({ ...o, [k]: x }))} onBand={(b) => setBands((o) => ({ ...o, '1min': b }))} />
      <Teacher><b>IELTS Speaking Part 1</b> ({topic?.title}): giám khảo hỏi 3 câu về bản thân. Mỗi câu nói <b>20–30 giây</b> (2–3 câu), rồi thầy AI chấm band và đưa câu trả lời tốt hơn để bạn đọc theo.</Teacher>
      <div className="sp-frame">
        <b>🧩 Khung trả lời ăn điểm (A-R-E)</b>
        <span>① <b>Answer</b>: trả lời thẳng: “Yes, I do. / Actually, I…”</span>
        <span>② <b>Reason</b>: vì sao: “…because…”</span>
        <span>③ <b>Example</b>: ví dụ / chi tiết: “For example, last week I…”</span>
        {ex.length > 0 && <span>📐 Dùng ngữ pháp hôm nay, vd: <i>{ex.join(' / ')}</i></span>}
        {words.length > 0 && <><span>📗 Cố dùng ít nhất <b>2 từ hôm nay</b>:</span><div className="sp-words">{words.map((w) => <span key={w} className="chip3">{w}</span>)}</div></>}
      </div>
      {qs.map((q, k) => (
        <div key={q} className="dl-say"><div><span className="small muted">Câu {k + 1}/{qs.length} · </span><AudioButton text={q} className="icon" /> <b>{q}</b><Ipa text={q} className="ipa small" /></div>
          <AnswerCoach q={q} use={use} onBand={(b) => setBands((o) => ({ ...o, [q]: b }))} /></div>
      ))}
      {bs.length > 0 && <p className="small">📊 Band Speaking trung bình hôm nay: <b>{(Math.round((bs.reduce((a, x) => a + x, 0) / bs.length) * 2) / 2).toFixed(1)}</b> ({bs.length}/{qs.length} câu đã chấm)</p>}
      <Next onClick={finish}>Sang Viết →</Next>
    </>
  );
}

// ⑤ VIẾT ────────────────────────────────────────────────────────────────
function WriteStep({ day, R, onDone }: { day: PlanDay; R: DayRes; onDone: (w: { n: number; e: number }) => void }) {
  const task = day.rw.kind === 'write' ? day.rw.task : `Viết 5 câu về chính bạn, dùng: ${day.gram.join(', ')}`;
  const need = day.rw.kind === 'write' ? +(task.match(/(\d+) từ/)?.[1] || 60) : 30;
  const [txt, setTxt] = useState(''), [ai, setAi] = useState<Assess | null>(null), [busy, setBusy] = useState(false), [wait, setWait] = useState<[number, number] | null>(null);
  const [stale, setStale] = useState(false); // đã sửa bài sau khi chấm (giữ kết quả cũ để học, chấm lại khi muốn)
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  const n = txt.trim() ? txt.trim().split(/\s+/).length : 0;
  // 💡 từ hôm nay nên dùng (✅ khi đã có trong bài); 🚀 từ nâng cấp thầy gợi ý (✅ khi đã viết lại có dùng)
  const today = (R.words || []).slice(0, 10), usedT = today.filter((w) => usedWord(txt, w.w)).length;
  const ups = ai?.upgrade_vocab || [], usedU = ups.filter((v) => usedWord(txt, v.w)).length;
  // CHỈ thầy AI chấm (api/assess, chế độ học): bận / lỗi mạng → tự chấm lại (5s, 10s… tối đa 30s) tới khi được
  const grade = async () => {
    const id = ++run.current; setBusy(true); setWait(null);
    const r = await untilOk(() => assessWriting(task, txt, need, undefined, true), (k, sec) => setWait([k, sec]), () => run.current === id);
    if (run.current !== id) return;
    if (r) { setAi(r); setStale(false); (R.miss ||= {}).wr = r.errors.slice(0, 5).map((e) => ({ o: e.original, c: e.corrected, why: e.explain_vi })); save(); }
    setBusy(false); setWait(null);
  };
  const edit = (v: string) => { setTxt(v); if (busy) { run.current++; setBusy(false); setWait(null); } if (ai) setStale(true); };
  return (
    <>
      {day.rw.kind === 'read' && (
        <div className="dd-box"><b>📖 Bài đọc hôm nay</b><p className="small m-0">{day.rw.task}</p>
          <div className="row gap"><a className="btn sm" href="/ky-nang/doc-hieu" target="_blank" rel="noopener">📖 Mở bài đọc IELTS (tab mới)</a><span className="muted small">Đọc xong quay lại đây viết tiếp.</span></div></div>
      )}
      <Teacher>Đề: <b>{task}</b>. Viết câu ngắn, đúng ngữ pháp là được; không cần từ khó. Khoảng {need} từ.</Teacher>
      {today.length > 0 && !ai && (
        <div className="wr-tips"><b className="small">💡 Từ hôm nay nên dùng: cố dùng ít nhất 3 từ ({usedT}/3)</b>
          <div className="sp-words">{today.map((w) => <span key={w.w} className={'chip3' + (usedWord(txt, w.w) ? ' on' : '')} title={w.vi}>{usedWord(txt, w.w) ? '✅ ' : ''}{w.w} <small className="muted">{w.vi.split(/[;,]/)[0]}</small></span>)}</div></div>
      )}
      <textarea className="dl-input" rows={7} value={txt} onChange={(e) => edit(e.target.value)} placeholder="Viết ở đây…" />
      <div className="row between small"><span className={n >= need ? 'okc' : 'muted'}>{n}/{need} từ</span>{ai && <b className={ai.errors.length ? 'badc' : 'okc'}>{stale ? '✏️ Đã sửa, bấm chấm lại để xem điểm mới' : ai.errors.length ? `${ai.errors.length} lỗi cần sửa` : '✅ Không thấy lỗi'}</b>}</div>
      {ai && ups.length > 0 && (
        <div className="wr-tips"><b className="small">✍️ Học luôn: sửa bài trong ô trên, dùng ít nhất {Math.min(3, ups.length)} từ nâng cấp ({usedU}/{Math.min(3, ups.length)})</b>
          <div className="sp-words">{ups.map((v) => <span key={v.w} className={'chip3' + (usedWord(txt, v.w) ? ' on' : '')} title={v.vi}>{usedWord(txt, v.w) ? '✅' : '⬜'} {v.replaces} → <b>{v.w}</b></span>)}</div></div>
      )}
      {busy && <LoadBar key={wait ? 'w' + wait[0] : 'g'} label={wait ? `🧑‍🏫 Thầy đang bận, tự chấm lại sau ${wait[1]}s (lần ${wait[0] + 1})…` : '🧑‍🏫 Thầy đang chấm, sửa lỗi, gợi ý từ nâng cấp và viết bài mẫu dài hơn cho bạn…'} est={wait ? wait[1] : 20} />}
      {ai && stale && !busy && <button className="btn sm" onClick={grade}>🔁 Chấm lại bài đã sửa</button>}
      {ai && <><p className="small muted">🧑‍🏫 Xem từng lỗi và <b>🚀 từ nâng cấp</b>, đọc <b>⭐ Bài mẫu</b> (dài hơn bài bạn, chữ đậm là từ nâng cấp, bấm 🔊 nghe), rồi sửa bài của bạn trong ô ở trên.</p><AssessView r={ai} writing /></>}
      {!ai ? <Next disabled={n < Math.min(need, 15) || busy} onClick={grade}>{busy ? 'Đang chấm…' : '📝 Chấm bài'}</Next>
        : <Next onClick={() => onDone({ n, e: ai.errors.length })}>Sang Kiểm tra →</Next>}
    </>
  );
}

// ⑥ KIỂM TRA CUỐI BUỔI ──────────────────────────────────────────────────
function TestStep({ day, R, P, onDone }: { day: PlanDay; R: DayRes; P: Progress; onDone: (t: number) => void }) {
  const qs = useMemo<Q[]>(() => {
    const old = PLAN.filter((d) => d.n < day.n).flatMap((d) => P.planR?.[d.n]?.words || []);
    const pool = [...sample(R.words || [], 4), ...sample(old, 2)], all = [...(R.words || []), ...old];
    const wq: Q[] = pool.map((w, k) => { const o = shuffle([w, ...sample(all.filter((x) => x.w !== w.w), 2)]);
      return k % 2 ? { kind: 'en', ask: `“${w.vi}” trong tiếng Anh là gì?`, opts: o.map((x) => x.w), ans: o.indexOf(w) }
        : { kind: 'listen', ask: 'Nghe rồi chọn nghĩa đúng', audio: w.w, opts: o.map((x) => x.vi), ans: o.indexOf(w) }; });
    const gq: Q[] = day.gram.map((x) => LESSONS[x]?.quiz).filter(Boolean).map((z) => ({ kind: 'mean', ask: z!.q, opts: z!.opts, ans: z!.a }));
    return shuffle([...wq, ...gq]);
  }, [day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <><Teacher>Kiểm tra {qs.length} câu: từ hôm nay, từ các ngày trước (để không quên) và ngữ pháp hôm nay. Không xem lại bài nhé!</Teacher>
    <QuizRun qs={qs} onEnd={(r) => onDone(pct(r, qs.length))} /></>;
}

// BÁO CÁO ───────────────────────────────────────────────────────────────
function Report({ day, R, P, onExit }: { day: PlanDay; R: DayRes; P: Progress; onExit: () => void }) {
  const prev = PLAN.filter((d) => d.n < day.n).map((d) => P.planR?.[d.n]).filter((x): x is DayRes => !!x && x.step >= 6).pop();
  const nextDay = PLAN.find((d) => d.n === day.n + 1);
  const row = (ic: string, name: string, v: number | undefined, pv: number | undefined, unit = '%') => (
    <div className="dl-rrow"><span>{ic} {name}</span>{v === undefined ? <span className="muted small">chưa có</span> : <Bar pct={v} color={v >= 80 ? 'var(--good)' : v >= 60 ? '#f59e0b' : 'var(--bad)'} />}
      <span className="small"><b>{v ?? '–'}{v !== undefined ? unit : ''}</b>{pv !== undefined && v !== undefined && v !== pv ? <span className={v > pv ? 'okc' : 'badc'}> {v > pv ? '↑' : '↓'}{Math.abs(v - pv)}</span> : null}</span></div>
  );
  return (
    <div className="center">
      <div style={{ fontSize: '2.6rem' }}>{(R.t || 0) >= 80 ? '🎉' : '💪'}</div>
      <h2 className="m-0">Xong ngày {day.n}!</h2>
      <p className="muted">{prev ? 'So với buổi trước (↑ tăng, ↓ giảm):' : 'Buổi đầu tiên, đây là mốc để so sánh các ngày sau.'}</p>
      <div className="dl-report">
        {row('📗', 'Từ vựng', R.v, prev?.v)}{row('📐', 'Ngữ pháp', R.g, prev?.g)}{row('🎧', 'Nghe chép', R.l, prev?.l)}
        {row('🗣️', 'Nói', R.s, prev?.s, ' điểm')}{row('✅', 'Kiểm tra', R.t, prev?.t)}
        <div className="dl-rrow"><span>✍️ Viết</span><span className="small">{R.w ? `${R.w.n} từ · ${R.w.e < 0 ? 'chưa chấm' : R.w.e + ' lỗi'}` : '–'}</span><span /></div>
      </div>
      <p>📚 Tổng từ đã học: <b>{bankLearned(P)}</b></p>
      {nextDay && <p className="small muted">Ngày mai (ngày {nextDay.n}): <b>{nextDay.title}</b></p>}
      <button className="btn big" onClick={onExit}>Về trang Lộ trình</button>
    </div>
  );
}

/** Cả buổi học của 1 ngày */
export function DayLesson({ day, onExit }: { day: PlanDay; onExit: () => void }) {
  const { P } = useApp();
  const R = resOf(P, day.n);
  if (day.weak && !R.wg) R.wg = day.gram; // chốt danh sách ôn điểm yếu, lưu cùng bước đầu tiên
  const [step, setStep] = useState(Math.min(R.step, 6)), [, force] = useState(0);
  // buổi trước (đã xong) có lỗi sai → ôn 3–5 phút đầu buổi này (1 lần)
  const prev = PLAN.filter((d) => d.n < day.n).map((d) => P.planR?.[d.n]).filter((x): x is DayRes => !!x?.d).pop();
  const warm = step === 0 && R.step === 0 && !R.rev && !!prev && hasMiss(prev);
  const grNames = useMemo(() => (day.weak ? [] : gramToReview(P, day)), [day.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const grRev = step === 0 && R.step === 0 && !warm && R.gr === undefined && grNames.length > 0;
  const done = (patch: Partial<DayRes>) => {
    Object.assign(R, patch); const nx = step + 1; R.step = Math.max(R.step, nx);
    if (nx === 6 && !R.d) { R.d = dayKey(); (P.plan ||= {})[day.n] = [0, 1, 2, 3, 4, 5]; addXPTo(P, 40); teacherFx('day', `Xuất sắc! Xong ngày ${day.n} rồi 🎉 Mai học tiếp nhé!`); }
    else addXPTo(P, 5);
    save(); emit(); setStep(nx); window.scrollTo({ top: 0 });
  };
  return (
    <div className="dl">
      <div className="row between"><button className="btn ghost sm" onClick={onExit}>← Lộ trình</button><span className="muted small">Tháng {monthOf(day.n)} · Ngày {day.n}/{PLAN.length} · Tuần {day.week}</span></div>
      <h2 className="m-0">{day.title}</h2>
      {day.weak && <p className="small muted m-0">🎯 Ôn {day.gram.length} bài bạn đang điểm thấp nhất: <b>{day.gram.join(' · ')}</b></p>}
      <div className="dl-steps">{STEPS.map((s, i) => (
        <button key={s.name} className={(i === step ? 'on ' : '') + (i < R.step ? 'ok' : '')} disabled={i > R.step} onClick={() => setStep(i)} title={s.name}>
          <span>{i < R.step && i !== step ? '✓' : s.ic}</span><small>{s.name}</small></button>
      ))}</div>
      <Card>
        {warm && <ReviewMistakes prev={prev!} onDone={() => { R.rev = 1; save(); emit(); force((x) => x + 1); }} />}
        {grRev && <GramReview day={day} R={R} names={grNames} onDone={(g) => { R.gr = g; save(); emit(); force((x) => x + 1); window.scrollTo({ top: 0 }); }} />}
        {step === 0 && !warm && !grRev && R.step === 0 && <DueReview P={P} />}
        {step === 0 && !warm && !grRev && <VocabStep R={R} P={P} grammar={gramMix(day)} onDone={(v) => done({ v })} />}
        {step === 1 && <GrammarStep day={day} P={P} onDone={(g) => done({ g })} />}
        {step === 2 && <DictStep day={day} R={R} onDone={(l) => done({ l })} />}
        {step === 3 && <SpeakStep day={day} R={R} P={P} onDone={(s) => done({ s })} />}
        {step === 4 && <WriteStep day={day} R={R} onDone={(w) => done({ w })} />}
        {step === 5 && <TestStep day={day} R={R} P={P} onDone={(t) => done({ t })} />}
        {step >= 6 && <Report day={day} R={R} P={P} onExit={onExit} />}
        {R.step >= 6 && <PrepNext P={P} n={day.n + 1} skip={(R.words || []).map((x) => x.w)} />}
      </Card>
    </div>
  );
}
