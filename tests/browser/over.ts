// Shared by the page checks: which texts lie on each other, and which parts of the riding display do.
/** Runs in the page: pairs of texts that lie on each other. Every line of text counts with the height of its letters, cut to what its boxes let through. */
export const find = `window.__over = (root) => {
  const out = [], runs = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) {
    const text = n.data.trim(), el = n.parentElement; if (!text || el.closest('script,style,svg,[inert],option')) continue; let o = 1, clip = [0, 0, innerWidth, innerHeight], hide = false;
    for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); o *= Number(c.opacity); if (c.display === 'none' || (e === el && c.visibility !== 'visible')) hide = true; if (e !== document.body && e !== document.documentElement && c.overflow !== 'visible') { const r = e.getBoundingClientRect(); clip = [Math.max(clip[0], r.left), Math.max(clip[1], r.top), Math.min(clip[2], r.right), Math.min(clip[3], r.bottom)]; } }
    if (hide || o < 0.08) continue; const g = document.createRange(); g.selectNodeContents(n);
    for (const r of g.getClientRects()) { const pad = r.height * 0.2, a = [Math.max(clip[0], r.left), Math.max(clip[1], r.top + pad), Math.min(clip[2], r.right), Math.min(clip[3], r.bottom - pad)]; if (a[2] - a[0] > 2 && a[3] - a[1] > 2) runs.push({ a, el, n, text: text.slice(0, 32) }); }
  }
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) { const p = runs[i], q = runs[j]; if (p.n === q.n) continue; const w = Math.min(p.a[2], q.a[2]) - Math.max(p.a[0], q.a[0]), h = Math.min(p.a[3], q.a[3]) - Math.max(p.a[1], q.a[1]); if (w > 3 && h > 3) out.push('"' + p.text + '" / "' + q.text + '" ' + Math.round(w) + 'x' + Math.round(h)); }
  return [...new Set(out)];
};
/** The parts of the riding display against each other, as whole boxes. */
window.__parts = (root) => {
  const l = [...root.children].filter((e) => { const c = getComputedStyle(e); return c.display !== 'none' && Number(c.opacity) > 0.08 && e.textContent.trim(); }).map((e) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of [e, ...e.querySelectorAll('*')]) { if (q.children.length || q.closest('svg')) continue; const r = q.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); } return { n: e.className, a: [x0, y0, x1, y1] }; }), out = [];
  for (let i = 0; i < l.length; i++) { const p = l[i]; if (p.a[0] < -2 || p.a[1] < -2 || p.a[2] > innerWidth + 2 || p.a[3] > innerHeight + 2) out.push(p.n + ' leaves the window'); for (let j = i + 1; j < l.length; j++) { const q = l[j], w = Math.min(p.a[2], q.a[2]) - Math.max(p.a[0], q.a[0]), h = Math.min(p.a[3], q.a[3]) - Math.max(p.a[1], q.a[1]); if (w > 2 && h > 2) out.push(p.n + ' over ' + q.n + ' ' + Math.round(w) + 'x' + Math.round(h)); } }
  return out;
};`;
