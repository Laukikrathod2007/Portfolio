// Temporary: render profile/README.md with GitHub's markdown styles, for a screenshot.
import { readFileSync, writeFileSync } from 'node:fs';
const md = readFileSync('profile/README.md', 'utf8');
writeFileSync(
  'profile/_preview.html',
  `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.5.1/github-markdown-light.min.css">
<script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
<body style="background:#fff;margin:0">
<article class="markdown-body" id="c" style="max-width:880px;margin:24px auto;padding:32px;border:1px solid #d0d7de;border-radius:6px"></article>
<script>document.getElementById('c').innerHTML = marked.parse(${JSON.stringify(md)});</script>`
);
console.log('ok');
