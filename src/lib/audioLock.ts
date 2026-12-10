// 🔒 Khi đang phát âm thanh: nút vừa bấm đổi thành "⏹ Dừng" (bấm để dừng), các nút nghe khác tạm khoá; phát xong tự mở lại.
// Chạy toàn trang, không cần sửa từng nút: nhận diện nút nghe theo data-act="say", class "play" hoặc nhãn (🔊 ▶ 🐢 🔁 Nghe…).
import { isAudioBusy, onAudioBusy, stopSpeaking } from './speech';

const PLAY_RE = /^\s*(🔊|▶|🐢|🔁\s*Nghe|🔎\s*Nghe|🤖\s*Giọng|🎧\s*Nghe|Nghe\b)/u;
// Bỏ qua nút điều hướng (tab, thanh chọn, menu thả xuống, đóng/dừng)
const NAV = 'nav, .pills, .dd, [role="tab"], [data-act="tab"], .crumbs';
const isPlayBtn = (b: Element) => !b.closest(NAV) && (b.matches('[data-act="say"], .play') || PLAY_RE.test(b.textContent || '')) && !/⏹|Dừng/.test(b.textContent || '');
let src: HTMLButtonElement | null = null, lastClick: { b: HTMLButtonElement; t: number } | null = null;
const locked = new Set<HTMLButtonElement>();

function lockAll() {
  document.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    if (b === src || locked.has(b) || b.disabled || !isPlayBtn(b)) return;
    b.disabled = true; b.classList.add('audio-off'); locked.add(b);
  });
}
function unlockAll() {
  locked.forEach((b) => { b.disabled = false; b.classList.remove('audio-off'); }); locked.clear();
  if (src) { src.classList.remove('is-playing'); src.removeAttribute('data-stop'); src = null; }
  document.body.classList.remove('audio-busy');
}

let installed = false;
export function installAudioLock() {
  if (installed) return; installed = true;
  // Nhớ nút nào vừa bấm; nếu đang phát mà bấm lại chính nút đó → dừng
  document.addEventListener('click', (e) => {
    const b = (e.target as Element)?.closest?.('button') as HTMLButtonElement | null;
    if (!b) return;
    if (b === src && isAudioBusy()) { e.preventDefault(); e.stopPropagation(); stopSpeaking(); unlockAll(); return; }
    lastClick = { b, t: Date.now() };
  }, true);
  let timer = 0;
  onAudioBusy((on) => {
    if (on) {
      // Nút vừa bấm trong 1,5 giây trước khi bắt đầu phát = nút nguồn → đổi icon ⏹
      if (lastClick && Date.now() - lastClick.t < 1500 && isPlayBtn(lastClick.b)) { src = lastClick.b; src.classList.add('is-playing'); src.setAttribute('data-stop', src.classList.contains('icon') ? '⏹' : '⏹ Đang phát · bấm để dừng'); }
      document.body.classList.add('audio-busy');
      lockAll(); clearInterval(timer); timer = window.setInterval(lockAll, 400); // nút mới hiện ra lúc đang phát cũng khoá
    } else { clearInterval(timer); unlockAll(); }
  });
}
