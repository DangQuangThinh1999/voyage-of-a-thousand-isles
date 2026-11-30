// Sau vite build: chép từ điển (nghĩa + phiên âm) vào dist/tratu/ cho công cụ "Tra từ trên mọi trang" (public/tratu/tratu.js).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist', 'tratu');
fs.mkdirSync(out, { recursive: true });
for (const f of ['dict.json', 'ipa.json']) fs.copyFileSync(path.join(root, 'data', 'extra', f), path.join(out, f));
console.log('tratu: copied dict.json, ipa.json');
