// 🔒 Khi đang phát âm thanh: nút vừa bấm đổi thành "🔊 Đang nghe…" và khoá (1 câu) hoặc "⏸ Pause / ▶ Play" (bài dài), các nút nghe khác tạm khoá; phát xong tự mở lại.
// Chạy toàn trang, không cần sửa từng nút: nhận diện nút nghe theo data-act="say", class "play" hoặc nhãn (🔊 ▶ 🐢 🔁 Nghe…).
import { isAudioBusy, isLongMode, onAudioBusy, stopSpeaking } from './speech';
import { canResume, isHeld, isVoiceLoading, onVoiceLoading, pauseAI, resumeAI } from './voiceAI';

const PLAY_RE = /^\s*(🔊|▶|🐢|🔁\s*Nghe|🔎\s*Nghe|🤖\s*Giọng|🎧\s*Nghe|Nghe\b)/u;
// Bỏ qua nút điều hướng (tab, thanh chọn, menu thả xuống, đóng/dừng)
const NAV = 'nav, .pills, .dd, [role="tab"], [data-act="tab"], .crumbs, .plbar'; // .plbar = thanh tua (components/PlayerBar)
const isPlayBtn = (b: Element) => !b.closest(NAV) && (b.matches('[data-act="say"], .play') || PLAY_RE.test(b.textContent || '')) && !/⏹|Dừng/.test(b.textContent || '');
let src: HTMLButtonElement | null = null, lastClick: { b: HTMLButtonElement; t: number } | null = null;
const locked = new Set<HTMLButtonElement>();

function lockAll() {
  // Nút nguồn: bài dài → bật để Pause/Play; 1 câu → khoá luôn (không có Pause), nghe xong mới bấm lại được
  if (src) {
    const ic = src.classList.contains('icon');
    if (isVoiceLoading()) { src.disabled = true; if (!src.classList.contains('is-loading')) { src.classList.add('is-loading'); src.classList.remove('long', 'stopper'); src.setAttribute('data-stop', ic ? '⏳' : '⏳ Đang tải giọng…'); } }
    else {
    if (src.classList.contains('is-loading')) { src.classList.remove('is-loading'); src.setAttribute('data-stop', ic ? '🔊' : '🔊 Đang nghe…'); }
    if (canResume()) { src.disabled = false; if (!src.classList.contains('long')) { src.classList.add('long'); src.setAttribute('data-stop', isHeld() ? (ic ? '▶' : '▶ Play') : (ic ? '⏸' : '⏸ Pause')); } }
    else if (isLongMode()) { src.disabled = false; if (!src.classList.contains('stopper')) { src.classList.add('stopper'); src.classList.remove('long'); src.setAttribute('data-stop', ic ? '⏹' : '⏹ Stop'); } }
    else if (!src.classList.contains('long')) src.disabled = true;
    }
  }
  document.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    if (b === src || locked.has(b) || b.disabled || !isPlayBtn(b)) return;
    b.disabled = true; b.classList.add('audio-off'); locked.add(b);
  });
}
function unlockAll() {
  locked.forEach((b) => { b.disabled = false; b.classList.remove('audio-off'); }); locked.clear();
  if (src) { src.disabled = false; src.classList.remove('is-playing', 'is-held', 'is-loading', 'long', 'stopper'); src.removeAttribute('data-stop'); src = null; }
  document.body.classList.remove('audio-busy');
}

let installed = false;
export function installAudioLock() {
  if (installed) return; installed = true;
  // Nhớ nút nào vừa bấm; nếu đang phát mà bấm lại chính nút đó → dừng
  document.addEventListener('click', (e) => {
    const b = (e.target as Element)?.closest?.('button') as HTMLButtonElement | null;
    if (!b) return;
    if (b === src && isAudioBusy()) {
      e.preventDefault(); e.stopPropagation();
      const ic = b.classList.contains('icon');
      // Bài dài: Pause giữ chỗ, Play nghe tiếp. 1 câu: dừng hẳn, bấm lại thì nghe từ đầu.
      if (b.classList.contains('long') && (canResume() || isLongMode())) { if (isHeld()) { resumeAI(); b.setAttribute('data-stop', ic ? '⏸' : '⏸ Pause'); b.classList.remove('is-held'); } else { pauseAI(); b.setAttribute('data-stop', ic ? '▶' : '▶ Play'); b.classList.add('is-held'); } return; }
      stopSpeaking(); unlockAll(); return;
    }
    lastClick = { b, t: Date.now() };
  }, true);
  let timer = 0;
  onVoiceLoading(() => { if (isAudioBusy()) lockAll(); });
  onAudioBusy((on) => {
    if (on) {
      // Nút vừa bấm trong 1,5 giây trước khi bắt đầu phát = nút nguồn → đổi icon ⏹
      // nút có data-nostop (băng thi thật) hoặc đã bị khoá → không biến thành nút Dừng/Pause
      // Tự phát (không ai bấm) → nút có data-auto (vd "▶ Nghe lại cả câu") làm nút hiển thị trạng thái tải/đang nghe
      const auto = !(lastClick && Date.now() - lastClick.t < 1500) ? document.querySelector<HTMLButtonElement>('button[data-auto]:not(:disabled)') : null;
      if (auto) lastClick = { b: auto, t: Date.now() };
      if (lastClick && Date.now() - lastClick.t < 1500 && isPlayBtn(lastClick.b) && !lastClick.b.disabled && !lastClick.b.hasAttribute('data-nostop')) { src = lastClick.b; src.classList.add('is-playing'); src.setAttribute('data-stop', src.classList.contains('icon') ? '🔊' : '🔊 Đang nghe…'); lockAll(); }
      document.body.classList.add('audio-busy');
      lockAll(); clearInterval(timer); timer = window.setInterval(lockAll, 400); // nút mới hiện ra lúc đang phát cũng khoá
    } else { clearInterval(timer); unlockAll(); }
  });
}
