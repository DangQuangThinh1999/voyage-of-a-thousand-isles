// 🔒 Che nội dung gọi API: trình duyệt gửi header `x-seal: 1` + thân {s: mã hoá} → giải mã trước khi vào handler;
// phản hồi JSON được nén + mã hoá thành {s, z:1}. Chìa khoá = chìa nội dung bài học (người đã đăng nhập mới có).
// Không có header (dev, máy chưa có chìa) → chạy như cũ. Phản hồi không phải JSON (audio) để nguyên.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';

/** chìa khoá nội dung (cùng công thức với tools/vaultPlugin.ts lúc build) */
export function contentKeyBuf(): Buffer | null {
  const s = process.env.CONTENT_SECRET || process.env.GEMINI_API_KEY || '';
  return s ? createHmac('sha256', s).update('ht-content-v1').digest() : null;
}

function open(b64: string, key: Buffer): string {
  const b = Buffer.from(b64, 'base64'), d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(b.length - 16));
  return Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString('utf8');
}
function close(buf: Buffer, key: Buffer): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]).toString('base64');
}

type H = (req: Request) => Promise<Response>;
export function sealed(h: H): H {
  return async (req) => {
    const key = contentKeyBuf();
    if (req.headers.get('x-seal') !== '1' || !key) return h(req);
    let inner = req;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      let plain: string;
      try { const b = await req.json() as { s?: string }; plain = open(String(b.s || ''), key); }
      catch { return new Response(JSON.stringify({ error: 'bad_seal' }), { status: 400, headers: { 'content-type': 'application/json' } }); }
      const hd = new Headers(req.headers); hd.delete('content-length'); hd.set('content-type', 'application/json');
      inner = new Request(req.url, { method: req.method, headers: hd, body: plain });
    }
    const r = await h(inner);
    if (!/json/i.test(r.headers.get('content-type') || '')) return r;
    const out = new Headers(r.headers); out.set('content-type', 'application/json'); out.set('x-seal', '1'); out.delete('content-length');
    const body = Buffer.from(await r.arrayBuffer());
    return new Response(JSON.stringify({ s: close(deflateRawSync(body), key), z: 1 }), { status: r.status, headers: out });
  };
}
