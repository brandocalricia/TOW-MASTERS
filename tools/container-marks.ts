// node tools/container-marks.ts   Draws the shipping firms on the containers (all invented) into public/models/props/tex/marks.webp.
// 2 x 8 fields; red = main paint (light or dark, whichever shows on the box), green = second colour. Containers draw one of 16 numbers and stay without a name from 12 on; vans use fields 12 to 15.
// Fonts are the game's own (public/fonts, OFL). A copy of the crate or the adrift container picks its field from its seed, see kitShips.ts.
import { chromium } from 'playwright'; import { readFileSync } from 'node:fs'; import sharp from 'sharp';
const f = (n: string) => `url(data:font/woff2;base64,${readFileSync(`public/fonts/${n}.woff2`).toString('base64')})`, R = '#f00', A = '#0f0';
const t = (x: number, y: number, size: number, font: string, s: string, o = '') => `<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" fill="${R}" ${o}>${s}</text>`, mid = 'text-anchor="middle"';
const fields: string[] = [
  t(256, 82, 66, 'B8', 'HALCYON LINE', mid) + `<path d="M40 104 H472" stroke="${A}" stroke-width="8"/>`,
  t(256, 88, 72, 'BB', 'Brisk &amp; Sons', mid + ' textLength="450" lengthAdjust="spacingAndGlyphs"'),
  `<circle cx="64" cy="64" r="50" fill="${A}"/><path d="M28 70 q18 -26 36 0 t36 0 M28 90 q18 -26 36 0 t36 0" stroke="${R}" stroke-width="9" fill="none"/>` + t(132, 62, 56, 'B8', 'OTTERBAY') + t(134, 104, 36, 'B6', 'FREIGHT CO.', 'letter-spacing="7"'),
  t(256, 98, 108, 'KW', 'Moonjaw', mid),
  `<path d="M22 108 L64 16 L106 108 L64 82 Z" fill="${R}"/><path d="M64 16 L106 108 L64 82 Z" fill="${A}"/>` + t(128, 98, 100, 'B8', 'VARROW', 'textLength="366" lengthAdjust="spacingAndGlyphs" font-style="oblique"'),
  `<rect x="8" y="14" width="496" height="100" rx="50" fill="none" stroke="${R}" stroke-width="8"/>` + t(256, 84, 54, 'BB', 'TANSY CARGO', mid + ' textLength="410" lengthAdjust="spacingAndGlyphs"'),
  t(20, 60, 52, 'B6', 'Salt &amp; Lantern') + t(20, 106, 32, 'B5', 'cold stores and sea freight') + `<path d="M440 112 V48 L464 20 L488 48 V112 Z" fill="${R}"/><circle cx="464" cy="72" r="16" fill="${A}"/>`,
  `<rect x="8" y="12" width="104" height="104" fill="${R}"/><path d="M26 96 V32 L94 96 V32" stroke="${A}" stroke-width="15" fill="none"/>` + t(134, 64, 58, 'B8', 'NORTHMOLE') + t(134, 108, 38, 'B5', 'CONTAINER LEASING'),
  t(256, 72, 70, 'KW', 'Big Goose', mid) + t(256, 112, 34, 'B8', 'LOGISTICS', mid + ' letter-spacing="14"'),
  `<path d="M0 30 H512 V44 H0 Z M0 92 H512 V106 H0 Z" fill="${A}"/><rect x="110" y="20" width="292" height="96" fill="#000"/>` + t(256, 100, 92, 'B8', 'P.K.W.', mid),
  t(256, 82, 50, 'B6', 'PELLWICK HARBOUR', mid + ' letter-spacing="2"'), `<circle cx="52" cy="64" r="36" fill="none" stroke="${R}" stroke-width="14"/><circle cx="92" cy="64" r="36" fill="none" stroke="${A}" stroke-width="14"/>` + t(150, 88, 66, 'B6', 'driftwell', 'textLength="340" lengthAdjust="spacingAndGlyphs"'),
  // the last four belong to the vans
  t(256, 78, 92, 'B8', 'PRONTO', mid + ' font-style="oblique"') + t(256, 114, 27, 'B6', 'anything, any night', mid),
  `<path d="M12 96 q34 -74 78 -22 q14 -34 44 -20 q-10 22 -34 24 q-10 40 -88 18 Z" fill="${R}"/>` + t(150, 66, 56, 'BB', 'TWO OTTERS') + t(152, 106, 33, 'B6', 'REMOVALS AND STORAGE'),
  `<ellipse cx="66" cy="64" rx="54" ry="38" fill="${A}"/><path d="M112 48 l18 8 l-14 14 Z" fill="${A}"/>` + t(150, 90, 84, 'KW', 'Night Lemon', 'textLength="352" lengthAdjust="spacingAndGlyphs"'),
  t(256, 62, 60, 'B8', 'HOLLIS &amp; DAUGHTER', mid) + `<path d="M20 80 H492" stroke="${A}" stroke-width="6"/>` + t(256, 114, 32, 'B5', 'PIPES  BOILERS  LEAKS', mid),
];
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
await p.setContent(`<style>@font-face{font-family:B8;src:${f('barlow-800')}}@font-face{font-family:B6;src:${f('barlow-600')}}@font-face{font-family:B5;src:${f('barlow-500')}}@font-face{font-family:BB;src:${f('bowlby')}}@font-face{font-family:KW;src:${f('knewave')}}body{margin:0;background:#000}svg{display:block}</style><svg width="1024" height="1024">${fields.map((s, i) => `<g transform="translate(${(i % 2) * 512 + 26} ${Math.floor(i / 2) * 128 + 6}) scale(.9)">${s}</g>`).join('')}</svg>`);
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await sharp(await p.screenshot()).webp({ quality: 88 }).toFile('public/models/props/tex/marks.webp'); await b.close();
