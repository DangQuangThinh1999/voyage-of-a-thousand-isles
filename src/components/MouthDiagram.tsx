// 👄 Mặt cắt khoang miệng động cho từng âm IPA (ý tưởng ForumFlash): lưỡi, môi, ngạc mềm (mũi), dây thanh chuyển động
// tới vị trí phát âm. Nguyên âm đôi trượt từ âm đầu → âm cuối. Có tốc độ 0.5×–2×, chú thích từng bộ phận, link video hướng dẫn.
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useState } from 'react';
import { speak, speakDevice } from '../lib/speech';
import { useVoiceReady } from '../lib/useVoiceReady';

/** Tư thế: lưỡi (đỉnh thân lưỡi px,py · đầu lưỡi tx,ty), môi tròn/khép, ngạc mềm hạ (âm mũi), dây thanh rung */
interface Pose { px: number; py: number; tx: number; ty: number; round?: number; close?: number; nasal?: boolean; voiced?: boolean }
const REST: Pose = { px: 165, py: 140, tx: 92, ty: 150 };
/** Nguyên âm: front 0 (sau) → 1 (trước), high 0 (thấp) → 1 (cao) */
const V = (front: number, high: number, round = 0): Pose => ({ px: 205 - front * 75, py: 150 - high * 46, tx: 92, ty: 150 - high * 6, round, voiced: true });
const C = (p: Partial<Pose>): Pose => ({ ...REST, ...p });
const VOW: Record<string, Pose> = {
  'iː': V(1, 1), 'ɪ': V(0.85, 0.82), e: V(0.9, 0.55), 'æ': V(0.85, 0.15), 'ʌ': V(0.45, 0.3), 'ɑː': V(0.1, 0.05), 'ɒ': V(0.05, 0.15, 0.6),
  'ɔː': V(0.05, 0.45, 0.9), 'ʊ': V(0.2, 0.8, 0.7), 'uː': V(0.1, 1, 1), 'ɜː': V(0.5, 0.5), 'ə': V(0.5, 0.45),
};
const DIPH: Record<string, [string, string]> = { 'eɪ': ['e', 'ɪ'], 'aɪ': ['æ', 'ɪ'], 'ɔɪ': ['ɔː', 'ɪ'], 'əʊ': ['ə', 'ʊ'], 'aʊ': ['æ', 'ʊ'], 'ɪə': ['ɪ', 'ə'], 'eə': ['e', 'ə'], 'ʊə': ['ʊ', 'ə'] };
const CONS: Record<string, Pose> = {
  p: C({ close: 1 }), b: C({ close: 1, voiced: true }), m: C({ close: 1, nasal: true, voiced: true }),
  f: C({ close: 0.6 }), v: C({ close: 0.6, voiced: true }), 'θ': C({ tx: 80, ty: 128, py: 132 }), 'ð': C({ tx: 80, ty: 128, py: 132, voiced: true }),
  t: C({ tx: 99, ty: 100, py: 128 }), d: C({ tx: 99, ty: 100, py: 128, voiced: true }), s: C({ tx: 98, ty: 104, py: 126 }), z: C({ tx: 98, ty: 104, py: 126, voiced: true }),
  n: C({ tx: 99, ty: 100, py: 128, nasal: true, voiced: true }), l: C({ tx: 99, ty: 100, py: 135, voiced: true }), r: C({ tx: 116, ty: 106, py: 128, round: 0.4, voiced: true }),
  'ʃ': C({ tx: 108, ty: 104, py: 112, round: 0.5 }), 'ʒ': C({ tx: 108, ty: 104, py: 112, round: 0.5, voiced: true }), 'tʃ': C({ tx: 104, ty: 100, py: 110, round: 0.4 }), 'dʒ': C({ tx: 104, ty: 100, py: 110, round: 0.4, voiced: true }),
  j: C({ px: 135, py: 100, voiced: true }), k: C({ px: 198, py: 96 }), g: C({ px: 198, py: 96, voiced: true }), 'ŋ': C({ px: 198, py: 96, nasal: true, voiced: true }),
  w: C({ px: 195, py: 104, round: 1, voiced: true }), h: C({ py: 145 }),
};
function poses(ipa: string): Pose[] {
  const k = ipa.replace(/[/]/g, '');
  if (DIPH[k]) return [VOW[DIPH[k][0]], VOW[DIPH[k][1]]];
  return [VOW[k] || CONS[k] || REST];
}
const tongue = (p: Pose) => `M 222 208 Q 228 ${p.py + 12} ${p.px} ${p.py} Q ${(p.px + p.tx) / 2 + 6} ${Math.min(p.py, p.ty) - 2} ${p.tx} ${p.ty} Q ${p.tx + 4} ${p.ty + 16} 112 178 Q 160 200 222 208 Z`;
/** Chú thích: [tên, điểm chỉ x, y, vị trí chữ y ở cột phải] */
const LABELS: [string, number, number, number][] = [['Răng cửa trên', 78, 104, 30], ['Lợi (sau răng trên)', 100, 90, 52], ['Ngạc cứng', 150, 76, 74], ['Ngạc mềm', 214, 86, 96], ['Môi', 56, 128, 126], ['Lưỡi', 175, 160, 160], ['Răng cửa dưới', 80, 160, 184], ['Dây thanh', 234, 212, 212]];

export function MouthDiagram({ ipa, word }: { ipa: string; word: string }) {
  const seq = poses(ipa), [speed, setSpeed] = useState(1), [phase, setPhase] = useState<'rest' | 'play' | 'done'>('rest');
  const [v, retry] = useVoiceReady(word);
  const t = useMotionValue(0); // 0 = nghỉ, 1 = tư thế 1, 2 = tư thế 2 (nguyên âm đôi)
  const lerp = (a: Pose, b: Pose, x: number): Pose => ({ px: a.px + (b.px - a.px) * x, py: a.py + (b.py - a.py) * x, tx: a.tx + (b.tx - a.tx) * x, ty: a.ty + (b.ty - a.ty) * x, round: (a.round || 0) + ((b.round || 0) - (a.round || 0)) * x, close: (a.close || 0) + ((b.close || 0) - (a.close || 0)) * x });
  const at = (v: number) => (v <= 1 ? lerp(REST, seq[0], v) : lerp(seq[0], seq[seq.length - 1], v - 1));
  const d = useTransform(t, (v) => tongue(at(v)));
  const lipUp = useTransform(t, (v) => { const p = at(v); return `M 64 96 Q ${50 - (p.round || 0) * 10} ${112 + (p.close || 0) * 8} 58 ${122 + (p.close || 0) * 10}`; });
  const lipLo = useTransform(t, (v) => { const p = at(v); return `M 58 ${150 - (p.close || 0) * 14} Q ${50 - (p.round || 0) * 10} ${158 - (p.close || 0) * 10} 66 172`; });
  useEffect(() => { t.set(0); setPhase('rest'); }, [ipa]); // eslint-disable-line react-hooks/exhaustive-deps
  const play = async () => {
    setPhase('play'); t.set(0); if (v.st === 'ready') speak(word, speed < 1, undefined, speed >= 1 ? speed : undefined); else speakDevice(word);
    await animate(t, 1, { duration: 0.6 / speed, ease: 'easeInOut' });
    if (seq.length > 1) await animate(t, 2, { duration: 0.7 / speed, ease: 'easeInOut' });
    setPhase('done');
  };
  const last = seq[seq.length - 1];
  return (
    <div className="mouth">
      <svg viewBox="0 0 380 240" role="img" aria-label={`Vị trí lưỡi và môi khi phát âm /${ipa}/`}>
        <path d="M 60 40 Q 70 60 64 96" className="m-face" /><path d="M 66 172 Q 72 200 60 230" className="m-face" />
        <motion.path d={lipUp} className="m-lip" /><motion.path d={lipLo} className="m-lip" />
        <path d="M 72 98 L 80 98 L 82 124 L 74 122 Z" className="m-tooth" /><path d="M 74 150 L 82 148 L 84 172 L 76 172 Z" className="m-tooth" />
        <path d="M 80 98 Q 92 86 104 88 Q 150 70 196 84" className="m-roof" />
        <path d={last.nasal ? 'M 196 84 Q 214 92 214 116' : 'M 196 84 Q 222 84 228 96'} className={'m-velum' + (last.nasal && phase !== 'rest' ? ' on' : '')} />
        <path d="M 228 96 Q 240 140 234 210" className="m-roof" />
        <motion.path d={d} className="m-tongue" />
        <rect x="222" y="208" width="24" height="8" rx="3" className={'m-vf' + ((last.voiced || seq.length > 1) && phase === 'play' ? ' buzz' : '')} />
        {last.nasal && phase !== 'rest' && <path d="M 214 110 Q 230 60 200 30" className="m-air" />}
        {LABELS.map(([s, x, y, ly]) => <g key={s}><path d={`M ${x} ${y} L 262 ${ly}`} className="m-lead" /><circle cx={x} cy={y} r="1.8" className="m-dot" /><text x="266" y={ly + 3} className="m-label">{s}</text></g>)}
      </svg>
      <div className="row between wrap">
        {v.st === 'load'
          ? <div className="vload" role="status"><span>⏳ Đang tải âm thanh{v.pct >= 0 ? ` ${v.pct}%` : v.sec >= 2 ? ` · ${v.sec}s` : '…'}</span><i style={{ width: `${v.pct >= 0 ? v.pct : Math.min(90, v.sec * 6)}%` }} /></div>
          : <span className="row gap" style={{ alignItems: 'center' }}><button className="btn glow sm" onClick={play}>▶ Phát /{ipa}/</button>{v.st === 'fail' && <button className="btn ghost sm" onClick={retry} title="Giọng chuẩn chưa tải được, đang dùng giọng máy">⚠️ Giọng máy · Tải lại</button>}</span>}
        <span className="ld-speed">{[0.5, 0.75, 1, 1.5, 2].map((x) => <button key={x} className={x === speed ? 'on' : ''} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
      </div>
      <p className="muted small m-0">{phase === 'done' ? 'Xong. Bấm Phát để xem lại.' : `${last.voiced ? 'Âm hữu thanh: dây thanh rung' : 'Âm vô thanh: dây thanh không rung'}${last.nasal ? ' · ngạc mềm hạ, hơi đi qua mũi' : ''}${seq.length > 1 ? ' · nguyên âm đôi: lưỡi trượt từ âm đầu sang âm cuối' : ''}.`}</p>
      <a className="btn sm ghost" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`BBC Learning English pronunciation /${ipa}/ sound`)}`} target="_blank" rel="noopener">▶ Video hướng dẫn /{ipa}/ (BBC Learning English)</a>
    </div>
  );
}
