// Gọi API AI của app: tự gửi kèm vé đăng nhập (để máy chủ đếm lượt theo người) và báo rõ khi chưa đăng nhập / hết lượt / đủ người.
import { Cloud } from './cloud';
import { perm } from './perm';
import { canSeal, seal, unseal } from './vault';
import { emit, toast } from '../state/store';

let lastWarn = 0;
export async function aiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  // trang vừa mở: chờ Firebase xác nhận đăng nhập rồi mới gọi, tránh bị coi là chưa đăng nhập
  if (!Cloud.resolved) await Cloud.ready();
  const t = await Cloud.token();
  if (t) headers.set('Authorization', 'Bearer ' + t);
  // 🔒 che nội dung: thân gửi đi + phản hồi JSON đều mã hoá (api/_seal.ts) → tab Network chỉ thấy {"s":"…"}
  let body = init.body;
  const sealOn = canSeal() && (body === undefined || body === null || typeof body === 'string');
  if (sealOn) { headers.set('x-seal', '1'); if (typeof body === 'string') { body = JSON.stringify({ s: await seal(body) }); headers.set('Content-Type', 'application/json'); } }
  let r = await fetch(url, { ...init, headers, body });
  if (sealOn && r.headers.get('x-seal') === '1') {
    const j = await r.json() as { s: string; z?: number }, hd = new Headers(r.headers); hd.delete('x-seal');
    r = new Response(await unseal(j.s, j.z), { status: r.status, statusText: r.statusText, headers: hd });
  }
  if ([401, 403, 429].includes(r.status)) {
    const d = await r.clone().json().catch(() => ({} as { error?: string; msg?: string }));
    // chỉ nhắc đăng nhập khi thật sự chưa đăng nhập
    const skip = d.error === 'login_required' && !!Cloud.user;
    if (!skip && d.msg && ['login_required', 'daily_limit', 'full'].includes(d.error || '') && Date.now() - lastWarn > 4000) { lastWarn = Date.now(); toast((d.error === 'daily_limit' ? '⏳ ' : d.error === 'full' ? '👥 ' : '🔐 ') + d.msg); }
    if (d.error) aiLimit.last = d.error;
  }
  if (!url.startsWith('/api/admin')) refreshQuota(1500);
  return r;
}
/** Lỗi giới hạn gần nhất (để giao diện hiện thông báo phù hợp) */
export const aiLimit = { last: '' };

/** Lượt AI của người đang đăng nhập (hiện trên header). null = máy chủ chưa bật giới hạn */
export const quota: { on: boolean; login: boolean; admin: boolean; used: number; limit: number | null; remaining: number | null } = { on: false, login: false, admin: false, used: 0, limit: null, remaining: null };
let qT: ReturnType<typeof setTimeout> | undefined;
export function refreshQuota(delay = 0) {
  clearTimeout(qT);
  qT = setTimeout(async () => {
    try {
      const r = await aiFetch('/api/admin?me=1'), d = await r.json();
      perm.admin = !!d.admin; perm.unlock = !!(d.admin || d.unlock);
      Object.assign(quota, { on: !!d.enabled, login: !!d.login, admin: !!d.admin, used: d.used || 0, limit: d.limit ?? null, remaining: d.remaining ?? null });
      emit();
    } catch { /* bỏ qua */ }
  }, delay);
}

/** File ghi âm (blob: URL) → { audio: base64, mime } để AI nghe thật (chấm Pronunciation). Quá 1,8 MB / lỗi → {} (AI chấm theo chữ như cũ) */
export async function audioPayload(url?: string | null): Promise<{ audio?: string; mime?: string }> {
  if (!url) return {};
  try {
    const b = await (await fetch(url)).blob();
    if (!b.size || b.size > 1_800_000) return {};
    const s = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });
    return { audio: s.slice(s.indexOf(',') + 1), mime: (b.type || 'audio/webm').split(';')[0] };
  } catch { return {}; }
}
