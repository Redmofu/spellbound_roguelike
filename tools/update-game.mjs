#!/usr/bin/env node
// Copies a version of the game into this site.
//   node tools/update-game.mjs <folder with the game's index.html, game.js, ...>
// Everything in that folder is copied as it is. Only index.html changes: it gets the home screen
// tags and loads three.js and the font from this site instead of from other servers.
import { cpSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THREE_VERSION = '0.170.0'; // the version in app/vendor/three.module.min.js
const stop = msg => { console.error(`Stopped, nothing was copied: ${msg}`); process.exit(1); };

const src = process.argv[2] && resolve(process.argv[2]);
if (!src) stop('name the folder of the game.');
const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(join(d, f.name)) : [join(d, f.name)]);
const files = walk(src).map(f => relative(src, f));
if (!files.includes('index.html') || !files.includes('game.js')) stop(`no index.html and game.js in ${src}`);
const own = files.filter(f => /^(app|tools|\.git)\/|^(sw\.js|manifest\.webmanifest|README\.md|CREDITS\.md)$/.test(f));
if (own.length) stop(`these names belong to the site itself: ${own.join(', ')}`);

let html = readFileSync(join(src, 'index.html'), 'utf8');
const swap = (what, from, to) => { if (!from.test(html)) stop(`index.html has no ${what}; update tools/update-game.mjs.`); html = html.replace(from, () => to); };
const three = html.match(/three@([\d.]+)\//)?.[1];
if (three !== THREE_VERSION) stop(`the game uses three.js ${three}, this site has ${THREE_VERSION}. Replace app/vendor/three.module.min.js and THREE_VERSION.`);

html = html.replace(/<meta name="claude:[^>]*>\n?/g, '').replace(/<link rel="preconnect"[^>]*>\n?/g, '');
swap('font link', /<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Metal\+Mania[^>]*>/, `<meta name="description" content="A phone roguelike where you draw your spells.">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="app/icons/icon-192.png">
<link rel="apple-touch-icon" href="app/icons/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Spellbound">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<link rel="stylesheet" href="app/app.css">
<script src="app/app.js"></script>`);
swap('three.js address', /https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\/three\.module(\.min)?\.js/, './app/vendor/three.module.min.js');

// app/app.css sets these from env(), and corrects them for browsers that report them wrongly.
html = html.replace(/env\(safe-area-inset-(top|right|bottom|left)(?:,[^()]*)?\)/g, 'var(--safe-$1)');

// This site is public and must not depend on other servers.
const outside = html.match(/(?:src|href)="https?:[^"]*"|"https?:[^"]*\.m?js"/g);
if (outside) stop(`index.html still loads from elsewhere: ${outside.join(', ')}`);
for (const f of files.filter(f => /\.(js|mjs|css|html|json|md|txt)$/.test(f))) {
  const found = (f === 'index.html' ? html : readFileSync(join(src, f), 'utf8')).match(/claude\.ai\/\S*|\/mnt\/project-files\S*|[\w.+-]+@(?!2x)[a-z\d-]+\.(?:com|net|org|jp)\b/i);
  if (found) stop(`${f} contains a private link or an address: ${found[0]}`);
}

for (const f of files) if (f !== 'index.html') cpSync(join(src, f), join(site, f));
writeFileSync(join(site, 'index.html'), html);
console.log(`Copied ${files.length} files (${Math.round(files.reduce((n, f) => n + statSync(join(src, f)).size, 0) / 1024)} KB).`);
