// Vercel Function: GET /api/feed?src=nyt&sec=Technology  |  /api/feed?src=medium&tag=productivity
// Lấy TIÊU ĐỀ + TÓM TẮT bài mới từ RSS công khai (NYT, Medium) cho mục Đọc báo mỗi ngày. Không lấy toàn văn (tôn trọng bản quyền) —
// người học bấm "Đọc bài gốc" để mở trang thật. Chỉ cho phép các nguồn trong danh sách (không phải proxy tuỳ ý). Cache 30 phút.
const NYT = new Set(['HomePage', 'World', 'Technology', 'Science', 'Health', 'Business', 'Arts', 'Sports', 'Travel', 'Climate', 'Education']);
const strip = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&mdash;/g, '—').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const tag = (x: string, t: string) => (x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')) || [])[1] || '';
export async function GET(req: Request): Promise<Response> {
  const u = new URL(req.url), src = u.searchParams.get('src');
  let url = '';
  if (src === 'nyt') { const sec = u.searchParams.get('sec') || 'HomePage'; if (!NYT.has(sec)) return new Response('bad sec', { status: 400 }); url = `https://rss.nytimes.com/services/xml/rss/nyt/${sec}.xml`; }
  else if (src === 'medium') { const t = (u.searchParams.get('tag') || 'self-improvement').toLowerCase(); if (!/^[a-z0-9-]{2,30}$/.test(t)) return new Response('bad tag', { status: 400 }); url = `https://medium.com/feed/tag/${t}`; }
  else return new Response('bad src', { status: 400 });
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; learning-app)' } });
    if (!r.ok) return Response.json({ error: 'feed_' + r.status }, { status: 502 });
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map(([, it]) => {
      const desc = strip(tag(it, 'description') || tag(it, 'content:encoded'));
      return { title: strip(tag(it, 'title')), link: strip(tag(it, 'link')), desc: desc.slice(0, 420), date: strip(tag(it, 'pubDate')), by: strip(tag(it, 'dc:creator')),
        img: (it.match(/<media:content[^>]+url="([^"]+)"/) || it.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '' };
    }).filter((x) => x.title && x.link.startsWith('https://'));
    return Response.json({ items }, { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } });
  } catch { return Response.json({ error: 'feed_failed' }, { status: 502 }); }
}
