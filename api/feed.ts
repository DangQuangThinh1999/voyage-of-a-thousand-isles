// Vercel Function: GET /api/feed?src=nyt&sec=Technology  |  /api/feed?src=medium&tag=productivity  |  /api/feed?src=rss&id=aeon
// Lấy TIÊU ĐỀ + TÓM TẮT bài mới từ RSS công khai (NYT, Medium) cho mục Đọc báo mỗi ngày. Không lấy toàn văn (tôn trọng bản quyền) —
// người học bấm "Đọc bài gốc" để mở trang thật. Chỉ cho phép các nguồn trong danh sách (không phải proxy tuỳ ý). CDN cache 2 tiếng: chỉ khi có người mở và bản lưu đã cũ mới lấy lại.
/** Nguồn đọc khắp thế giới (RSS công khai): tư duy, văn hoá, tâm linh, khoa học… — chỉ id trong danh sách này */
const FEEDS: Record<string, string> = {
  'bbc-world': 'https://feeds.bbci.co.uk/news/world/rss.xml', 'bbc-science': 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  aeon: 'https://aeon.co/feed.rss', psyche: 'https://psyche.co/feed', bigthink: 'https://bigthink.com/feed/', marginalian: 'https://www.themarginalian.org/feed/',
  greatergood: 'https://greatergood.berkeley.edu/site/rss/articles', mindful: 'https://www.mindful.org/feed/', tinybuddha: 'https://tinybuddha.com/feed/', zenhabits: 'https://zenhabits.net/feed/',
  smithsonian: 'https://www.smithsonianmag.com/rss/latest_articles/', atlas: 'https://www.atlasobscura.com/feeds/latest', nasa: 'https://www.nasa.gov/feed/', ted: 'https://ideas.ted.com/feed/',
  'npr-health': 'https://feeds.npr.org/1128/rss.xml',
};
/** Nguồn được phép đăng lại toàn văn (NASA: tài liệu chính phủ Mỹ, thuộc phạm vi công cộng) → trả kèm các đoạn văn đầy đủ */
const FULL_OK = new Set(['nasa']);
const NYT = new Set(['HomePage', 'World', 'Technology', 'Science', 'Health', 'Business', 'Arts', 'Sports', 'Travel', 'Climate', 'Education']);
const strip = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&mdash;/g, '—').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const tag = (x: string, t: string) => (x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')) || [])[1] || '';
export async function GET(req: Request): Promise<Response> {
  const u = new URL(req.url), src = u.searchParams.get('src');
  let url = '';
  if (src === 'nyt') { const sec = u.searchParams.get('sec') || 'HomePage'; if (!NYT.has(sec)) return new Response('bad sec', { status: 400 }); url = `https://rss.nytimes.com/services/xml/rss/nyt/${sec}.xml`; }
  else if (src === 'medium') { const t = (u.searchParams.get('tag') || 'self-improvement').toLowerCase(); if (!/^[a-z0-9-]{2,30}$/.test(t)) return new Response('bad tag', { status: 400 }); url = `https://medium.com/feed/tag/${t}`; }
  else if (src === 'rss') { const id = u.searchParams.get('id') || ''; if (!FEEDS[id]) return new Response('bad id', { status: 400 }); url = FEEDS[id]; }
  else return new Response('bad src', { status: 400 });
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; learning-app)' } });
    if (!r.ok) return Response.json({ error: 'feed_' + r.status }, { status: 502 });
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map(([, it]) => {
      const desc = strip(tag(it, 'description') || tag(it, 'content:encoded')).replace(/\s*Continue reading on [^»]*»?\s*$/i, '').trim();
      const full = src === 'rss' && FULL_OK.has(u.searchParams.get('id') || '')
        ? tag(it, 'content:encoded').replace(/<!\[CDATA\[|\]\]>/g, '').split(/<\/p>|<br\s*\/?>|<\/h\d>|<\/li>/i).map(strip).filter((p) => p.length > 30).slice(0, 80) : undefined;
      return { title: strip(tag(it, 'title')), link: strip(tag(it, 'link')), desc: (desc || (full || []).join(' ')).slice(0, 420), date: strip(tag(it, 'pubDate')), by: strip(tag(it, 'dc:creator')), full,
        img: (it.match(/<media:content[^>]+url="([^"]+)"/) || it.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '' };
    }).filter((x) => x.title && x.link.startsWith('https://'));
    return Response.json({ items }, { headers: { 'Cache-Control': 'public, s-maxage=7200, stale-while-revalidate=600' } });
  } catch { return Response.json({ error: 'feed_failed' }, { status: 502 }); }
}
