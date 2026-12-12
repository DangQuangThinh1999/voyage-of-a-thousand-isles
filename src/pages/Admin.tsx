// Lượt AI: thẻ "lượt còn lại hôm nay" (mọi người) + trang Quản lý cho admin (danh sách người học, lượt đã dùng, đổi hạn mức, xoá).
import { useEffect, useState } from 'react';
import { Bar } from '../components/ui';
import { aiFetch } from '../lib/ai';
import { Cloud } from '../lib/cloud';
import { askConfirm, go, toast, useApp, app } from '../state/store';
import { baseOf, generateToPool, staticIds } from '../state/exam';
import { LoadBar } from '../components/Progress';
import { roadmap } from '../lib/roadmap';

interface Me { enabled: boolean; login?: boolean; admin?: boolean; used?: number; limit?: number | null; remaining?: number | null; member?: boolean }
interface U { uid: string; email: string; name: string; used: number; limit: number; last: string; joined: string; total: number; unlock?: boolean }
interface AdminData extends Me { day: string; users: U[]; max: number; idleDays: number; totalFree: number; usedAll: number; reserved: number; adminShare: number }

async function load(): Promise<Me | AdminData | null> {
  try { const r = await aiFetch('/api/admin'); return r.ok ? await r.json() : null; } catch { return null; }
}

/** Thẻ trong Cài đặt: lượt AI hôm nay + nút vào trang Quản lý (admin) */
export function AiQuotaCard() {
  useApp();
  const [me, setMe] = useState<Me | null>(null), uid = Cloud.user?.uid;
  useEffect(() => { load().then(setMe); }, [uid]);
  if (!me || !me.enabled) return null;
  return (
    <section className="card">
      <h3 className="m-0">🤖 Lượt dùng AI hôm nay</h3>
      {!me.login ? <p className="small">🔐 Cần <b>đăng nhập Google</b> để dùng các phần chấm/soạn bằng AI (mỗi người 100 lượt/ngày, tối đa 9 người học).</p>
        : me.admin ? <><p className="small">🛡️ Bạn là <b>admin</b>: không giới hạn theo người (dùng phần lượt còn lại của cả app). Hôm nay đã dùng {me.used} lượt.</p><button className="btn" onClick={() => go('admin')}>🛡️ Mở trang Quản lý</button></>
        : <>
          <p className="small">Còn <b>{me.remaining}</b>/{me.limit} lượt · lượt mới lúc 15 giờ (giờ Việt Nam). Đề có sẵn và bài luyện ngữ pháp không tốn lượt.</p>
          <Bar pct={((me.used || 0) / Math.max(1, me.limit || 1)) * 100} h={8} color={(me.remaining || 0) > 20 ? 'var(--pri)' : 'var(--bad)'} />
          <p className="muted small m-0">Mỗi việc tốn: tạo 1 đề AI 1 lượt + chấm bài 1 lượt · học theo cụm 2 · mốc 100 từ 2 · kiểm tra 1 câu tự viết 1 · 3 ngày không dùng sẽ bị xoá khỏi danh sách để nhường chỗ.</p>
        </>}
    </section>
  );
}

export function Admin() {
  useApp();
  const [d, setD] = useState<AdminData | null>(null), [err, setErr] = useState(''), [edit, setEdit] = useState<Record<string, string>>({});
  const reload = () => load().then((x) => {
    if (x && 'users' in x) { setD(x); return; }
    const y = x as (Me & { reason?: string; adminEmailSet?: boolean }) | null;
    setErr(!y ? 'Không kết nối được máy chủ.'
      : !y.enabled ? (y.reason === 'bad_json' ? '❌ Biến FIREBASE_SERVICE_ACCOUNT trên Vercel bị dán sai (không phải JSON hợp lệ). Mở file JSON tải từ Firebase, copy TOÀN BỘ từ { đến }, dán lại rồi Redeploy.'
        : y.reason === 'init_failed' ? '❌ Khoá FIREBASE_SERVICE_ACCOUNT không dùng được (sai dự án hoặc đã bị xoá). Tạo khoá mới trong Firebase, dán lại rồi Redeploy.'
        : '❌ Máy chủ CHƯA có biến FIREBASE_SERVICE_ACCOUNT. Trên Vercel: Settings → Environments → Production → thêm biến (nhớ bấm Save), rồi Deployments → ⋯ → Redeploy.')
      : !y.adminEmailSet ? '❌ Máy chủ chưa có biến ADMIN_EMAIL (email Google của admin). Thêm trên Vercel rồi Redeploy.'
      : !y.login ? '🔐 Hãy đăng nhập Google (⚙️ Cài đặt) bằng email admin.'
      : `Tài khoản ${Cloud.user?.email || ''} không phải admin (khác ADMIN_EMAIL trên Vercel).`);
  });
  useEffect(() => { reload(); }, [Cloud.user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const post = async (body: unknown) => {
    const r = await aiFetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) toast('⚠️ Không thực hiện được'); else { toast('✅ Đã lưu'); reload(); }
  };
  if (err) return <section className="card"><h2 className="m-0">🛡️ Quản lý</h2><p className="muted">{err}</p></section>;
  if (!d) return <LoadBar label="Đang tải danh sách người học" est={2} />;
  return (
    <>
      <div className="pagehead"><h2>🛡️ Quản lý lượt AI</h2></div>
      <section className="card">
        <div className="bands4">
          <div className="bandbox"><small>Người học</small><b>{d.users.length}/{d.max}</b></div>
          <div className="bandbox"><small>Đã dùng hôm nay</small><b>{d.usedAll}</b></div>
          <div className="bandbox"><small>Đã cấp cho người học</small><b>{d.reserved}</b></div>
          <div className="bandbox"><small>Phần của admin</small><b>~{d.adminShare}</b></div>
        </div>
        <Bar pct={(d.usedAll / d.totalFree) * 100} h={8} color={d.usedAll / d.totalFree > 0.8 ? 'var(--bad)' : 'var(--pri)'} />
        <p className="muted small m-0">Tổng miễn phí ≈ {d.totalFree} lượt/ngày (Flash 2×20 + Flash Lite 2×500). Ngày {d.day} theo giờ Google (đặt lại lúc 15 giờ VN). Admin hôm nay đã dùng {d.used} lượt. Người {d.idleDays} ngày không dùng tự bị xoá, lượt dồn về admin.</p>
      </section>
      <VoiceCheck />
      <ExamStock />
      <section className="card">
        <h3 className="m-0">👥 Người học</h3>
        {!d.users.length && <p className="muted small">Chưa có ai. Người đăng nhập và dùng AI lần đầu sẽ tự vào danh sách (tối đa {d.max}).</p>}
        <div className="adm-list">{d.users.map((u) => (
          <div key={u.uid} className="adm-row">
            <div className="flex-1"><b>{u.name}</b> <span className="muted small">{u.email}</span>
              <div className="small">Hôm nay {u.used}/{u.limit} · tổng {u.total} · dùng gần nhất {u.last} · vào từ {u.joined}</div>
              <Bar pct={(u.used / Math.max(1, u.limit)) * 100} h={5} /></div>
            <div className="row gap">
              <input className="ans adm-num" type="number" min={0} max={500} value={edit[u.uid] ?? String(u.limit)} onChange={(e) => setEdit({ ...edit, [u.uid]: e.target.value })} />
              <button className="btn sm" onClick={() => post({ action: 'limit', uid: u.uid, limit: +(edit[u.uid] ?? u.limit) })}>Lưu</button>
              <button className={'btn sm ' + (u.unlock ? '' : 'ghost')} title="Mở / khoá các tuần mốc IELTS 7.5+ cho người này" onClick={() => post({ action: 'unlock', uid: u.uid, unlock: !u.unlock })}>{u.unlock ? '🔓 Đã mở 7.5+' : '🔒 Mở 7.5+'}</button>
              <button className="btn ghost sm" onClick={() => askConfirm({ icon: '🗑️', title: `Xoá ${u.name} khỏi danh sách?`, msg: 'Người này mất chỗ; nếu dùng lại sẽ cần còn chỗ trống.', ok: 'Xoá', cancel: 'Hủy', danger: true }).then((ok) => { if (ok) post({ action: 'remove', uid: u.uid }); })}>Xoá</button>
            </div>
          </div>
        ))}</div>
      </section>
    </>
  );
}

/** Kho đề: mỗi nhóm (tuần 1–12, các mức band sau đó) có bao nhiêu đề (tự động bổ sung); admin có thể soạn thêm ngay bằng nút +1 */
function ExamStock() {
  const P = app.P;
  const RM = roadmap(P), groups: { base: string; key: string; label: string }[] = [];
  for (const w of Object.keys(RM).map(Number)) {
    const key = 'w' + w, base = baseOf(key);
    if (base && !groups.some((g) => g.base === base)) groups.push({ base, key, label: w <= 12 ? `Tuần ${w}` : `Band ${RM[w].band} (từ tuần ${w})` });
  }
  const [count, setCount] = useState<Record<string, number>>({}), [busy, setBusy] = useState(''), need = 3;
  const refresh = () => fetch('/api/bank?base=all').then((r) => r.json()).then((d) => setCount(d.count || {})).catch(() => {});
  useEffect(() => { refresh(); }, []);
  const total = (g: { base: string; key: string }) => staticIds(g.key).length + (count[g.base] || 0);
  const one = async (g: { base: string; key: string; label: string }) => {
    setBusy(g.label + ': đang soạn…');
    const id = await generateToPool(g.key, (n) => setBusy(`${g.label}: phần ${n}/3…`));
    if (!id) toast('⚠️ ' + g.label + ': AI bận, chưa soạn được');
    await refresh(); return !!id;
  };
  return (
    <section className="card">
      <h3 className="m-0">📚 Kho đề có sẵn</h3>
      <p className="muted small">🤖 <b>Tự động:</b> mỗi người học, lúc rảnh, app tự soạn ngầm đề cho <b>tuần đang học và tuần kế tiếp</b> (đúng level của tuần) tới khi kho đủ 3 đề — không trừ lượt người học, tối đa 2 đề/ngày mỗi máy. Kho chung giữ <b>tối đa 3 đề mỗi nhóm</b> (đề mới thay đề cũ nhất). Khi mở đề có sẵn cuối cùng, app soạn trước đề tiếp theo. Nút +1 chỉ dùng khi muốn soạn thêm ngay.</p>
      {busy && <p className="small"><span className="spin" /> {busy}</p>}
      <div className="stock">{groups.map((g) => { const t = total(g); return (
        <div key={g.base} className={'stock-i ' + (t >= need ? 'ok' : 'low')}>
          <b>{g.label}</b><span>{t} đề</span>
          <button className="btn ghost sm" disabled={!!busy} onClick={() => one(g).then(() => setBusy(''))}>+1</button>
        </div>); })}</div>
    </section>
  );
}

/** 🎙️ Kiểm tra giọng đọc chuẩn IELTS: giọng nào đã cấu hình, bấm thử từng giọng (hiện lỗi nếu có) */
const ENG: Record<string, string> = { elevenlabs: 'ElevenLabs', deepgram: 'Deepgram Aura', cartesia: 'Cartesia Sonic', gemini: 'Gemini TTS', kokoro: 'Kokoro (chạy trên máy)' };
const SAMPLE = [{ g: 'f' as const, text: 'Good morning. Could I book a double room for three nights, please? My surname is Lasttiel, L-A-S-T-T-I-E-L.' }, { g: 'm' as const, text: "Certainly. That's fifty-five pounds per night, including breakfast. Your reference number is 07946 382 115." }];
function VoiceCheck() {
  const [st, setSt] = useState<{ engines: { id: string; on: boolean; resting: boolean }[] } | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { fetch('/api/voice').then((r) => r.json()).then(setSt).catch(() => setMsg('⚠️ Không gọi được /api/voice')); }, []);
  // Nghe thử đúng như người học: app tự chọn giọng chuẩn IELTS nhất còn lượt, hết thì tự chuyển giọng sau
  const test = async () => {
    setBusy(true); setMsg(''); const t0 = Date.now();
    const { ieltsSay } = await import('../lib/speech');
    const lines = SAMPLE.map((l) => ({ ...l, text: ieltsSay(l.text) }));
    const r = await aiFetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accent: 'British', lines }) });
    if (r.ok && (r.headers.get('content-type') || '').includes('audio')) {
      setMsg(`✅ Đang dùng: ${ENG[r.headers.get('x-voice-engine') || ''] || 'giọng AI'} (${((Date.now() - t0) / 1000).toFixed(1)} giây) — đang phát thử`);
      new Audio(URL.createObjectURL(await r.blob())).play().catch(() => {});
    } else { const d = await r.json().catch(() => ({})); setMsg(`❌ Các giọng trên server đều lỗi (người học sẽ nghe Kokoro trên máy): ${r.status} ${d.detail || d.error || ''}`); }
    setBusy(false);
  };
  // So sánh từng giọng trên cùng 1 câu (chỉ trang Quản lý; người học không phải chọn)
  const [txt, setTxt] = useState('My grandparents live in a small village.'), [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const one = async (engine: string) => {
    setBusy(true); setMsg(''); const t0 = Date.now();
    const { ieltsSay } = await import('../lib/speech');
    const r = await aiFetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accent: 'British', engine, lines: [{ g: 'f', text: ieltsSay(txt) }] }) });
    if (r.ok && (r.headers.get('content-type') || '').includes('audio')) {
      const b = await r.blob(), url = URL.createObjectURL(b); setFile({ url, name: `${engine}-${txt.slice(0, 30).replace(/\W+/g, '-')}.${b.type.includes('wav') ? 'wav' : 'mp3'}` });
      setMsg(`▶ ${ENG[engine]} · ${((Date.now() - t0) / 1000).toFixed(1)} giây · máy nghe kiểm tra: ${r.headers.get('x-voice-check') === '0' ? 'đúng từng chữ' : (r.headers.get('x-voice-check') || '?') + ' chữ lệch'}`);
      new Audio(url).play().catch(() => {});
    } else { const d = await r.json().catch(() => ({})); setMsg(`❌ ${ENG[engine]}: ${r.status} ${d.detail || d.error || ''}`); }
    setBusy(false);
  };
  return (
    <section className="card">
      <h3 className="m-0">🎙️ Giọng đọc chuẩn IELTS</h3>
      <p className="muted small">Người học không phải chọn gì: app tự dùng giọng chuẩn IELTS nhất còn lượt theo thứ tự dưới, hết lượt / lỗi thì tự chuyển giọng sau (rồi Kokoro trên máy → giọng máy). Bài nào đã tải thì lưu lại, nghe lại không tải nữa.</p>
      {!st ? <p className="muted small">Đang kiểm tra…</p> : <ol className="small m-0">{st.engines.map((e) => <li key={e.id}><b>{ENG[e.id]}</b>: {e.on ? (e.resting ? '⏸ tạm nghỉ (vừa hết lượt / lỗi)' : '✅ sẵn sàng') : '— chưa có khoá'}</li>)}</ol>}
      <div className="row gap wrap mt-1"><button className="btn sm" disabled={busy} onClick={test}>{busy ? '⏳ Đang thử…' : '▶ Nghe thử (như người học)'}</button></div>
      <div className="mt-2"><b className="small">So sánh giọng trên 1 câu</b>
        <input className="ans w-full" value={txt} onChange={(e) => setTxt(e.target.value)} />
        <div className="row gap wrap mt-1">{['elevenlabs', 'deepgram', 'cartesia', 'gemini'].map((e) => <button key={e} className="btn ghost sm" disabled={busy || !txt.trim()} onClick={() => one(e)}>▶ {ENG[e]}</button>)}
          {file && <a className="btn ghost sm" href={file.url} download={file.name}>⬇ Tải file</a>}</div></div>
      {msg && <p className="small mt-1 m-0">{msg}</p>}
    </section>
  );
}
