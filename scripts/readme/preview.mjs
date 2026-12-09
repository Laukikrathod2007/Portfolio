// Rough GitHub-like preview of profile/README.md -> profile/_preview.html
import fs from 'node:fs';
let s = fs.readFileSync('profile/README.md', 'utf8').replace(/^<!--.*-->$/gm, '');
s = s.replace(/((?:^\|.*\n)+)/gm, (tbl) => {
  const rows = tbl.trim().split('\n').filter((r) => !/^\|[-| ]+\|$/.test(r));
  return '<table>' + rows.map((r, i) => '<tr>' + r.slice(1, -1).split('|').map((c) => `<${i ? 'td' : 'th'}>${c.trim().replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>').replace(/`([^`]+)`/g, '<code>$1</code>')}</${i ? 'td' : 'th'}>`).join('') + '</tr>').join('') + '</table>\n';
});
const css = 'body{margin:0;background:#0d1117;display:flex;justify-content:center}article{width:832px;padding:32px;background:#fff;font:16px system-ui;color:#1f2328}img{max-width:100%;vertical-align:middle}p{margin:0 0 16px}td,th{border:1px solid #d0d7de;padding:6px 13px;font-size:14px}table{border-collapse:collapse;margin:16px 0}';
fs.writeFileSync('profile/_preview.html', `<!doctype html><meta charset="utf-8"><style>${css}</style><body><article>${s.replace(/\n\n/g, '\n<p></p>\n')}</article>`);
console.log('ok');
