// 🔁 Một thẻ ôn từ: TỰ NHỚ RA rồi máy tự chấm (không tự bấm "nhớ/quên"), khó dần theo mức nhớ.
// pick: nghe/nhìn từ → chọn nghĩa · type: nhìn nghĩa → gõ từ (gợi ý chữ cái đầu) · cloze: điền từ vào câu ví dụ.
// Sai → hiện đáp án, gõ lại đúng 1 lần (sai thì sửa) → thẻ quay lại sau 3 thẻ. Từ hay quên có 💡 mẹo nhớ (AI, lưu lại).
import { useMemo, useState } from 'react';
import { AudioButton, SayBoth } from './AudioButton';
import { Card } from './Card';
import { Ipa, Senses } from './Ipa';
import { SpeakCheck } from './MicRecorder';
import { aiFetch } from '../lib/ai';
import { norm } from '../lib/text';
import { shuffle } from '../lib/util';
import { cardInfo, clozeOf, type ReviewCard } from '../lib/srs';
import { firstSense } from '../data/bank';
import { resetCombo, teacherFx } from './TeacherFx';
import { save, useApp } from '../state/store';

const sense = (vi: string) => firstSense(vi).split(/[,(]/)[0].trim();

export function ReviewQ({ c, pool, onNext }: { c: ReviewCard; pool: string[]; onNext: (ok: boolean) => void }) {
  const { P } = useApp();
  const w = cardInfo(c.w), card = P.srs[c.w], cz = c.mode === 'cloze' ? clozeOf(c.w, w.ex) : null;
  const mode = c.mode === 'cloze' && !cz ? 'type' : c.mode || 'type';
  const opts = useMemo(() => {
    const right = sense(w.vi), others = shuffle(pool.filter((x) => x !== c.w).map((x) => sense(cardInfo(x).vi)).filter((v) => v && v !== right));
    return shuffle([right, ...[...new Set(others)].slice(0, 3)]);
  }, [c.w, c.again]); // eslint-disable-line react-hooks/exhaustive-deps
  const [txt, setTxt] = useState(''), [res, setRes] = useState<boolean | null>(null), [pick, setPick] = useState(-1), [fix, setFix] = useState('');
  const [hook, setHook] = useState(card?.h || ''), [hBusy, setHBusy] = useState(false);
  const want = mode === 'cloze' && cz ? [c.w, cz.form] : [c.w];
  const grade = (ok: boolean) => { setRes(ok); if (ok) teacherFx('ok'); else resetCombo(); };
  const check = () => { if (txt.trim()) grade(want.some((x) => norm(x) === norm(txt))); };
  const fixed = res === false && norm(fix) === norm(c.w);
  const getHook = async () => {
    setHBusy(true);
    try {
      const r = await aiFetch('/api/gen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'hook', w: c.w, vi: w.vi }) });
      const d = r.ok ? await r.json() : null;
      if (d?.hook) { const h = `${d.hook} · 🧩 ${d.phrase} = ${d.phrase_vi}`; setHook(h); if (P.srs[c.w]) { P.srs[c.w].h = h; save(); } }
    } catch { /* lỗi mạng: bấm lại */ }
    setHBusy(false);
  };
  const hint = c.w[0] + c.w.slice(1).replace(/[A-Za-z]/g, '_');
  return (
    <>
      <Card className="center flash rq">
        {c.again && <p className="small badc m-0">🔁 Thẻ vừa quên, thử lại nhé</p>}
        {mode === 'pick' && <><div className="en">{w.en}</div><Ipa text={w.en} /><div className="row gap center"><SayBoth text={w.en} /></div><p className="muted">Nghĩa là gì?</p>
          <div className="rq-opts">{opts.map((o, i) => (
            <button key={o} className={'opt' + (res !== null && o === sense(w.vi) ? ' ok' : '') + (res === false && i === pick ? ' bad' : '')} disabled={res !== null} onClick={() => { setPick(i); grade(o === sense(w.vi)); }}>{o}</button>
          ))}</div></>}
        {mode === 'type' && <>{w.em && <div className="huge">{w.em}</div>}<div className="vi">{sense(w.vi)}</div><p className="muted small">Tiếng Anh là gì? Gợi ý: <b className="rq-hint">{hint}</b> ({c.w.length} chữ cái)</p></>}
        {mode === 'cloze' && cz && <><p className="rq-cz">{cz.pre}<b className="rq-blank">{res === null ? '_____' : cz.form}</b>{cz.post}</p>{w.exvi && <p className="muted small">🇻🇳 {w.exvi}</p>}<p className="muted small">Điền từ có nghĩa “{sense(w.vi)}” · bắt đầu bằng <b>{c.w[0]}</b></p></>}
        {mode !== 'pick' && res === null && (
          <form className="row gap center" onSubmit={(e) => { e.preventDefault(); check(); }}>
            <input className="rq-in" autoFocus autoCapitalize="off" autoComplete="off" spellCheck={false} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="gõ từ tiếng Anh" />
            <button className="btn" disabled={!txt.trim()}>Kiểm tra</button>
            <button type="button" className="btn ghost sm" onClick={() => grade(false)}>🤔 Không nhớ</button>
          </form>
        )}
        {res !== null && <>
          <hr />
          <p className={res ? 'okc' : 'badc'}><b>{res ? '✅ Đúng rồi!' : '❌ Chưa đúng'}</b></p>
          <div className="en">{w.en} <AudioButton text={w.en} /></div><Ipa text={w.en} /><Senses vi={w.vi} />
          {w.ex && <><p className="ex"><b>{w.ex}</b> <AudioButton text={w.ex} /></p>{w.exvi && <p className="muted small">{w.exvi}</p>}</>}
          {P.vs?.[c.w] && <p className="tip">✍️ Câu của bạn: <b>{P.vs[c.w]}</b> <AudioButton text={P.vs[c.w]} /></p>}
          {hook ? <p className="tip rq-hook">💡 {hook}</p>
            : (!res || (card?.l || 0) >= 2) && <button className="btn ghost sm" disabled={hBusy} onClick={getHook}>{hBusy ? 'Đang nghĩ mẹo…' : (card?.l || 0) >= 2 ? `💡 Từ này bạn đã quên ${card!.l} lần: xem mẹo nhớ` : '💡 Mẹo nhớ'}</button>}
          <div className="row gap center small">Đọc to 1 lần cho nhớ: <SpeakCheck text={w.en} label="🎤 Đọc" /></div>
          {res === false && <label className="rq-fix">✍️ Gõ lại cho đúng 1 lần: <input autoCapitalize="off" autoComplete="off" spellCheck={false} value={fix} onChange={(e) => setFix(e.target.value)} placeholder={c.w} className={fixed ? 'ok' : ''} /></label>}
        </>}
      </Card>
      {res !== null && <div className="foot"><button className="btn big" disabled={res === false && !fixed} onClick={() => onNext(res)}>{res === false && !fixed ? 'Gõ lại đúng để tiếp' : 'Tiếp →'}</button></div>}
    </>
  );
}
