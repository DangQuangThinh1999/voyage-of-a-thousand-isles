// 🔒 Khoá nội dung bài học khi build (chỉ build, dev vẫn đọc thẳng):
// mỗi module nội dung (src/data/**, data/vocab, data/exams, grammarLessons, quizHelp) → nén deflate-raw → mã hoá AES-256-GCM → base64.
// Module sau build chỉ còn: `const m = (await __open("<mã>", [tên import]))(...import); export const X = m.X`.
// Chìa khoá = HMAC(CONTENT_SECRET || GEMINI_API_KEY, 'ht-content-v1'), server cấp cho người đã đăng nhập Google (api/admin?ck).
// Module có import() / import.meta (vd bank.ts nạp file theo nhu cầu) để nguyên: mã hoá sẽ giấu đường dẫn khỏi bộ đóng gói.
import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import type { Plugin } from 'vite';

export const contentSecret = () => process.env.CONTENT_SECRET || process.env.GEMINI_API_KEY || '';
const MATCH = /\/(src\/data\/|data\/vocab\/|data\/exams\/|src\/lib\/grammarLessons\.ts$|src\/lib\/quizHelp\.ts$)/;

interface N { type: string; start: number; end: number; [k: string]: any } // eslint-disable-line @typescript-eslint/no-explicit-any

export function vault(): Plugin {
  const secret = contentSecret();
  const key = secret ? createHmac('sha256', secret).update('ht-content-v1').digest() : null;
  let n = 0;
  return {
    name: 'ht-vault', apply: 'build', enforce: 'post',
    config() { return { define: { __HT_LOCK__: JSON.stringify(!!key) } }; },
    buildStart() { if (!key && process.env.VERCEL) this.error('ht-vault: thiếu CONTENT_SECRET / GEMINI_API_KEY lúc build → không khoá được nội dung'); },
    transform(code, id) {
      if (!key || id.includes('?') || !MATCH.test(id) || /\bimport\s*\(|import\.meta/.test(code)) return null;
      const ast = this.parse(code) as unknown as { body: N[] };
      const keep: string[] = [], args: string[] = [], outs: [string, string][] = [];
      let body = '', last = 0;
      const cut = (a: number, b: number, put = '') => { body += code.slice(last, a) + put; last = b; };
      for (const s of ast.body) {
        if (s.type === 'ImportDeclaration') {
          keep.push(code.slice(s.start, s.end));
          for (const sp of s.specifiers) args.push(sp.local.name);
          cut(s.start, s.end);
        } else if (s.type === 'ExportNamedDeclaration') {
          if (s.source) return null;
          if (s.declaration) {
            const d = s.declaration;
            if (d.type === 'VariableDeclaration') { for (const v of d.declarations) { if (v.id.type !== 'Identifier') return null; outs.push([v.id.name, v.id.name]); } }
            else if (d.id) outs.push([d.id.name, d.id.name]); else return null;
            cut(s.start, d.start);
          } else { for (const sp of s.specifiers) outs.push([sp.exported.name ?? sp.exported.value, sp.local.name]); cut(s.start, s.end); }
        } else if (s.type === 'ExportDefaultDeclaration') {
          const d = s.declaration;
          if ((d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && d.id) { outs.push(['default', d.id.name]); cut(s.start, d.start); }
          else { outs.push(['default', '__ht_default']); cut(s.start, d.start, 'const __ht_default = '); }
        } else if (s.type === 'ExportAllDeclaration') return null;
      }
      body += code.slice(last) + `\nreturn {${outs.map(([e, l]) => `${JSON.stringify(e)}: ${l}`).join(', ')}};`;
      const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
      const ct = Buffer.concat([iv, c.update(deflateRawSync(Buffer.from(body), { level: 9 })), c.final(), c.getAuthTag()]);
      n++;
      const named = outs.filter(([e]) => e !== 'default' && /^[A-Za-z_$][\w$]*$/.test(e));
      return {
        code: `${keep.join('\n')}\nimport { __open } from '/src/lib/vault.ts';\nconst __m = (await __open(${JSON.stringify(ct.toString('base64'))}, ${JSON.stringify(args)}))(${args.join(', ')});\n`
          + named.map(([e]) => `export const ${e} = __m.${e};`).join('\n')
          + (outs.some(([e]) => e === 'default') ? '\nexport default __m.default;' : ''),
        map: null,
      };
    },
    // App (src/boot.tsx) được nạp sau khi kiểm tra chìa khoá → báo trình duyệt tải trước song song, khỏi chờ thêm 1 vòng mạng
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const B = ctx.bundle; if (!B) return html;
        const boot = Object.values(B).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/boot.tsx'));
        if (!boot || boot.type !== 'chunk') return html;
        const seen = new Set<string>(), walk = (f: string) => { if (seen.has(f)) return; seen.add(f); const c = B[f]; if (c?.type === 'chunk') c.imports.forEach(walk); };
        walk(boot.fileName);
        const have = new Set([...html.matchAll(/(?:src|href)="\/([^"]+\.js)"/g)].map((m) => m[1]));
        const links = [...seen].filter((f) => !have.has(f)).map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`).join('\n    ');
        return html.replace('</head>', `    ${links}\n  </head>`);
      },
    },
    buildEnd() { if (key) console.log(`\nht-vault: đã khoá ${n} module nội dung`); },
  };
}
