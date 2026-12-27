// 🔒 Giải mã nội dung bài học (đã mã hoá lúc build bởi tools/vaultPlugin.ts).
// Chìa khoá chỉ server cấp cho người đã đăng nhập Google (/api/admin?ck), lưu trên máy để lần sau mở ngay không phải hỏi lại.
declare const __HT_LOCK__: boolean;
export const LOCKED = typeof __HT_LOCK__ !== 'undefined' && __HT_LOCK__;
const KS = 'ht.ck';
let keyP: Promise<CryptoKey> | null = null;

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const getK = () => { try { return localStorage.getItem(KS) || ''; } catch { return ''; } };
export const hasKey = () => !LOCKED || !!getK();
export function setKey(k: string) { try { localStorage.setItem(KS, k); } catch { /* bỏ qua */ } keyP = null; }
export function clearKey() { try { localStorage.removeItem(KS); } catch { /* bỏ qua */ } keyP = null; }

const importK = () => crypto.subtle.importKey('raw', b64(getK()), 'AES-GCM', false, ['encrypt', 'decrypt']);
const toB64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const inflate = async (buf: ArrayBuffer): Promise<string> => typeof DecompressionStream === 'function'
  ? new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
  : import('fflate').then((f) => f.strFromU8(f.inflateSync(new Uint8Array(buf))));

/** Có che nội dung gọi API không (bản có khoá + máy đã có chìa) */
export const canSeal = () => LOCKED && !!getK();
/** Mã hoá chuỗi gửi lên API */
export async function seal(text: string): Promise<string> {
  keyP ||= importK();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyP, new TextEncoder().encode(text)));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return toB64(out);
}
/** Giải mã phản hồi API {s, z} */
export async function unseal(s: string, z?: number): Promise<string> {
  keyP ||= importK();
  const b = b64(s), plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, await keyP, b.subarray(12));
  return z ? inflate(plain) : new TextDecoder().decode(plain);
}

/** Xin chìa khoá bằng vé đăng nhập Google; false = chưa đăng nhập / bị từ chối */
export async function fetchKey(token: string | null): Promise<boolean> {
  if (!token) return false;
  try {
    const r = await fetch('/api/admin?ck=1', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
    if (!r.ok) return false;
    const j = await r.json() as { k?: string };
    if (!j.k) return false;
    setKey(j.k); return true;
  } catch { return false; }
}

/** Dùng trong module đã mã hoá: giải mã → giải nén → trả hàm dựng module */
export async function __open(data: string, names: string[]): Promise<(...a: unknown[]) => Record<string, unknown>> {
  const buf = b64(data);
  let plain: ArrayBuffer;
  try {
    keyP ||= importK();
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, await keyP, buf.subarray(12));
  } catch (e) {
    // chìa khoá cũ / sai → xoá, tải lại trang để xin chìa mới (chỉ 1 lần, tránh lặp vô hạn)
    clearKey();
    try { if (sessionStorage.getItem('ht.ckfail') !== '1') { sessionStorage.setItem('ht.ckfail', '1'); location.reload(); } } catch { /* bỏ qua */ }
    throw e;
  }
  // trình duyệt cũ (iOS < 16.4) chưa có DecompressionStream → dùng fflate (chỉ tải khi cần)
  const text = await inflate(plain);
  return new Function(...names, text) as (...a: unknown[]) => Record<string, unknown>;
}
