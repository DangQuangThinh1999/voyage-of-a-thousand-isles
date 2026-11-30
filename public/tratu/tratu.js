/* Hải Trình · Tra từ trên mọi trang (bookmarklet). Chạy trong trình duyệt của người dùng, không chép bài về app.
   Chạm 1 từ → phiên âm + nghĩa + nghe + Oxford. Bôi đen cụm từ / câu → dịch cả cụm + phiên âm từng từ + nghe.
   Bấm lại bookmarklet hoặc nút ✕ trên huy hiệu để tắt. */
(() => {
  const W = window;
  if (W.__htTratu) { W.__htTratu.toggle(); return; }
  const BASE = (document.currentScript && document.currentScript.src.replace(/tratu\.js.*$/, '')) || 'https://voyage-of-a-thousand-isles.vercel.app/tratu/';
  let DICT = null, IPA = null, on = true;
  const POS = { noun: 'danh từ', verb: 'động từ', adjective: 'tính từ', adverb: 'trạng từ', preposition: 'giới từ', conjunction: 'liên từ', pronoun: 'đại từ', determiner: 'từ hạn định', number: 'số từ', interjection: 'thán từ' };
  const load = Promise.all([fetch(BASE + 'dict.json').then((r) => r.json()), fetch(BASE + 'ipa.json').then((r) => r.json())]).then(([d, i]) => { DICT = d; IPA = i; }).catch(() => {});

  // ---- giao diện trong Shadow DOM (không bị CSS của trang làm vỡ) ----
  const host = document.createElement('div'); host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;inset:0;pointer-events:none';
  const root = host.attachShadow({ mode: 'open' }); document.documentElement.appendChild(host);
  root.innerHTML = `<style>
    *{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
    .badge{position:fixed;right:12px;bottom:12px;pointer-events:auto;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;background:#0b1220;color:#e2e8f0;border:1px solid #22d3ee;box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:13px;font-weight:700}
    .badge button{all:unset;cursor:pointer;color:#94a3b8;font-size:15px;padding:0 2px}
    .pop{position:fixed;pointer-events:auto;width:min(340px,calc(100vw - 16px));background:#0f172a;color:#e2e8f0;border:1px solid #22d3ee;border-radius:14px;padding:12px 14px;box-shadow:0 14px 40px rgba(0,0,0,.45);font-size:14px;line-height:1.5;display:grid;gap:6px}
    .h{display:flex;align-items:baseline;gap:8px;white-space:nowrap;overflow-x:auto;scrollbar-width:none}.h b{font-size:16px}.ipa{color:#22d3ee}
    .vi{color:#f8fafc}.pos{color:#94a3b8;font-style:italic}.muted{color:#94a3b8;font-size:12px}
    .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
    .row button,.row a{all:unset;cursor:pointer;padding:4px 10px;border-radius:9px;border:1px solid #334155;color:#e2e8f0;font-size:13px;font-weight:700}
    .row a{color:#22d3ee}.ws{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:12px;color:#94a3b8}.ws span b{color:#e2e8f0;font-weight:600}
  </style><div class="badge"><span>🔎 Tra từ: chạm từ · bôi đen cụm từ</span><button title="Tắt">✕</button></div><div class="pop" hidden></div>`;
  const badge = root.querySelector('.badge'), pop = root.querySelector('.pop');
  badge.querySelector('button').onclick = () => toggle();

  // ---- tra cứu ----
  const clean = (w) => w.toLowerCase().replace(/[’]/g, "'").replace(/^[^a-z']+|[^a-z']+$/g, '');
  const stems = (t) => [t, t.replace(/'s$/, ''), t.replace(/ies$/, 'y'), t.replace(/es$/, ''), t.replace(/s$/, ''), t.replace(/ied$/, 'y'), t.replace(/ed$/, ''), t.replace(/d$/, ''), t.replace(/ing$/, ''), t.replace(/ing$/, 'e'), t.replace(/(.)\1ing$/, '$1'), t.replace(/(.)\1ed$/, '$1'), t.replace(/ly$/, ''), t.replace(/er$/, ''), t.replace(/est$/, '')];
  /** Quá khứ / phân từ của động từ bất quy tắc hay gặp (found → find…) để hiện thêm nghĩa gốc */
  const IRR = {}; 'arose:arise arisen:arise became:become began:begin begun:begin bent:bend bit:bite bitten:bite blew:blow blown:blow broke:break broken:break brought:bring built:build burnt:burn bought:buy caught:catch chose:choose chosen:choose came:come dealt:deal dug:dig did:do done:do drew:draw drawn:draw drank:drink drunk:drink drove:drive driven:drive ate:eat eaten:eat fell:fall fallen:fall fed:feed felt:feel fought:fight found:find fled:flee flew:fly flown:fly forgot:forget forgotten:forget froze:freeze frozen:freeze got:get gotten:get gave:give given:give went:go gone:go grew:grow grown:grow hung:hang had:have heard:hear hid:hide hidden:hide held:hold kept:keep knew:know known:know laid:lay led:lead left:leave lent:lend lain:lie lost:lose made:make meant:mean met:meet paid:pay ran:run rang:ring rose:rise risen:rise said:say saw:see seen:see sought:seek sold:sell sent:send shook:shake shaken:shake shone:shine shot:shoot sang:sing sung:sing sank:sink sat:sit slept:sleep spoke:speak spoken:speak spent:spend spun:spin stood:stand stole:steal stolen:steal stuck:stick struck:strike swore:swear swept:sweep swam:swim swum:swim took:take taken:take taught:teach tore:tear torn:tear told:tell thought:think threw:throw thrown:throw understood:understand woke:wake woken:wake wore:wear worn:wear won:win wrote:write written:write'.split(' ').forEach((p) => { const [a, b] = p.split(':'); IRR[a] = b; });
  const find = (w) => { const t = clean(w); for (const s of stems(t)) if (s && DICT && DICT[s]) return { w: s, vi: DICT[s][0], pos: DICT[s][1], ipa: IPA && IPA[s] }; return { w: t, ipa: IPA && IPA[t] }; };
  const say = (t, slow) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = slow ? 0.6 : 0.95; const v = speechSynthesis.getVoices().find((x) => /en-GB/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) { /* bỏ qua */ } };
  const mt = (q) => fetch('https://api.mymemory.translated.net/get?langpair=en|vi&q=' + encodeURIComponent(q.slice(0, 480))).then((r) => r.json()).then((d) => (d && d.responseData && d.responseData.translatedText) || '').catch(() => '');
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function place(rect) {
    pop.hidden = false;
    const w = Math.min(340, innerWidth - 16), left = Math.max(8, Math.min(rect.left, innerWidth - w - 8));
    pop.style.left = left + 'px';
    if (rect.bottom + 220 < innerHeight) { pop.style.top = rect.bottom + 8 + 'px'; pop.style.bottom = ''; } else { pop.style.bottom = innerHeight - rect.top + 8 + 'px'; pop.style.top = ''; }
  }
  async function showWord(word, rect) {
    await load; const e = find(word);
    pop.innerHTML = `<div class="h"><b>${esc(e.w)}</b>${e.ipa ? `<span class="ipa">${esc(e.ipa)}</span>` : ''}</div>
      <div class="vi" data-vi>${e.vi ? `${esc(e.vi)} <span class="pos">· ${esc(POS[e.pos] || e.pos || '')}</span>` : '<span class="muted">Đang dịch…</span>'}</div>
      ${(() => { const base = IRR[clean(word)]; const b = base && DICT && DICT[base]; return b ? `<div class="muted">↳ cũng là quá khứ / phân từ của <b style="color:#e2e8f0">${esc(base)}</b>: ${esc(b[0])}</div>` : ''; })()}
      <div class="row"><button data-s>🔊</button><button data-sl>🐢</button><a href="https://www.oxfordlearnersdictionaries.com/search/english/?q=${encodeURIComponent(e.w)}" target="_blank" rel="noopener">📖 Oxford</a></div>`;
    pop.querySelector('[data-s]').onclick = () => say(e.w); pop.querySelector('[data-sl]').onclick = () => say(e.w, true);
    place(rect); say(e.w);
    if (!e.vi) { const v = await mt(e.w); pop.querySelector('[data-vi]').innerHTML = v ? esc(v) : '<span class="muted">Không tìm thấy — xem ở Oxford</span>'; }
  }
  async function showPhrase(text, rect) {
    await load;
    const words = text.split(/\s+/).map(clean).filter(Boolean).slice(0, 12);
    pop.innerHTML = `<div class="h"><b>${esc(text.length > 60 ? text.slice(0, 60) + '…' : text)}</b></div>
      <div class="vi" data-vi><span class="muted">Đang dịch cụm từ…</span></div>
      <div class="ws">${words.map((w) => { const e = find(w); return `<span><b>${esc(w)}</b> ${e.ipa ? esc(e.ipa) : ''}</span>`; }).join('')}</div>
      <div class="row"><button data-s>🔊 Nghe</button><button data-sl>🐢 Chậm</button><a href="https://translate.google.com/?sl=en&tl=vi&text=${encodeURIComponent(text.slice(0, 800))}" target="_blank" rel="noopener">Google Dịch</a></div>`;
    pop.querySelector('[data-s]').onclick = () => say(text); pop.querySelector('[data-sl]').onclick = () => say(text, true);
    place(rect);
    const v = await mt(text); pop.querySelector('[data-vi]').innerHTML = v ? esc(v) : '<span class="muted">Chưa dịch được — thử Google Dịch</span>';
  }
  /** Từ tại điểm chạm */
  function wordAt(x, y) {
    const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : (() => { const p = document.caretPositionFromPoint && document.caretPositionFromPoint(x, y); if (!p) return null; const rr = document.createRange(); rr.setStart(p.offsetNode, p.offset); return rr; })();
    if (!r || r.startContainer.nodeType !== 3) return null;
    const s = r.startContainer.textContent, i = r.startOffset; let a = i, b = i;
    while (a > 0 && /[A-Za-z'’-]/.test(s[a - 1])) a--; while (b < s.length && /[A-Za-z'’-]/.test(s[b])) b++;
    if (b <= a) return null;
    const rg = document.createRange(); rg.setStart(r.startContainer, a); rg.setEnd(r.startContainer, b);
    return { w: s.slice(a, b), rect: rg.getBoundingClientRect() };
  }
  function onUp(ev) {
    if (!on || host.contains(ev.target) || ev.composedPath().includes(host)) return;
    setTimeout(() => {
      const sel = getSelection(), t = sel ? sel.toString().trim() : '';
      if (t && /[A-Za-z]/.test(t)) { const rect = sel.getRangeAt(0).getBoundingClientRect(); if (/\s/.test(t)) showPhrase(t, rect); else showWord(t, rect); return; }
      if (ev.target.closest && ev.target.closest('a,button,input,textarea,select,video')) { pop.hidden = true; return; }
      const p = ev.changedTouches ? ev.changedTouches[0] : ev, hit = wordAt(p.clientX, p.clientY);
      if (hit) showWord(hit.w, hit.rect); else pop.hidden = true;
    }, 10);
  }
  const onScroll = () => { pop.hidden = true; };
  function toggle() {
    on = !on; badge.style.display = on ? '' : 'none'; pop.hidden = true;
    if (!on) { removeEventListener('mouseup', onUp, true); removeEventListener('touchend', onUp, true); removeEventListener('scroll', onScroll, true); }
    else { addEventListener('mouseup', onUp, true); addEventListener('touchend', onUp, true); addEventListener('scroll', onScroll, true); }
  }
  addEventListener('mouseup', onUp, true); addEventListener('touchend', onUp, true); addEventListener('scroll', onScroll, true);
  W.__htTratu = { toggle };
})();
