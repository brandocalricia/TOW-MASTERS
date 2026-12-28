// Walks the whole game with nothing but the keyboard, from a brand new save, and says what is broken.
import type { Page } from 'playwright';
export async function walk(p: Page, url: string, shot: (name: string) => Promise<void> = async () => {}): Promise<string[]> {
  const bad: string[] = [], info = () => p.evaluate(() => { const a = (window as any).__tm.app, f = document.activeElement as HTMLElement; return { top: a.top?.name as string | undefined, state: a.state as string, depth: a.depth as number, focus: f?.dataset?.go ?? f?.dataset?.tab ?? f?.dataset?.sec ?? f?.dataset?.row ?? f?.textContent?.slice(0, 40) ?? '', on: !!f && f !== document.body }; });
  const until = async (what: string, ok: (i: Awaited<ReturnType<typeof info>>) => boolean, ms = 25000) => { const t = Date.now(); let i = await info(); while (!ok(i) && Date.now() - t < ms) { await p.waitForTimeout(40); i = await info(); } if (!ok(i)) bad.push(`${what}: stuck at ${JSON.stringify(i)}`); return Date.now() - t; };
  const top = (n: string) => until(`open ${n}`, (i) => i.top === n && i.on), key = async (...k: string[]) => { for (const x of k) { await p.keyboard.press(x); await p.waitForTimeout(25); } }, settle = () => p.waitForTimeout(260);
  await p.addInitScript(() => { if (!sessionStorage.getItem('walk')) { sessionStorage.setItem('walk', '1'); localStorage.clear(); } (window as any).__tmNoFocus = true; });
  await p.goto(url); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 });
  await shot('title'); await key('Enter'); await top('first'); await settle(); await shot('first'); await key('ArrowRight', 'Enter'); await top('menu'); await settle(); await shot('menu');
  const items = ['play', 'free', 'garage', 'character', 'book', 'goals', 'music', 'settings', 'credits'];
  for (let n = 0; n < items.length; n++) {
    const i = await info(); if (i.focus !== items[n]) bad.push(`menu line ${n + 1} should be ${items[n]}, focus is on "${i.focus}"`);
    await key('Enter'); await top(items[n]); await settle(); await p.waitForTimeout(['garage', 'book'].includes(items[n]) ? 700 : 100); await shot(items[n]);
    if (items[n] === 'garage') for (const t of ['boats', 'clothes', 'colours']) { await key('e'); await p.waitForTimeout(500); if (!(await info()).focus) bad.push('garage tab ' + t + ' has no focus'); await shot('garage-' + t); }
    if (items[n] === 'book') { await key('/'); await p.keyboard.type('cork 7'); await p.waitForTimeout(500); const r = await p.locator('.book .row').count(); if (r !== 1) bad.push(`trick search found ${r}, expected 1`); await p.keyboard.press('Control+a'); await key('Backspace'); }
    if (items[n] === 'goals') { await key('ArrowUp'); await p.waitForTimeout(200); if ((await info()).focus !== 'secrets') bad.push('secrets page not reached from the goals list'); await shot('secrets'); await key('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown'); if (!(await p.evaluate(() => (document.querySelector('[data-page]') as HTMLElement).scrollTop > 0))) bad.push('the secrets page cannot be scrolled with the keyboard'); await key('ArrowLeft'); }
    if (items[n] === 'settings') for (const s of ['gameplay', 'controls', 'audio', 'hud', 'access', 'data']) {
      await key('ArrowDown'); await p.waitForTimeout(80); const f = (await info()).focus; if (f !== s) bad.push(`settings page ${s} not reached, focus on ${f}`); await shot('settings-' + s);
      if (s === 'gameplay') { await key('ArrowRight', 'ArrowRight'); const v = await p.evaluate(() => (window as any).__tm.app.v.camDist); if (v !== 1.05) bad.push(`camera distance did not move with the arrow key (${v})`); await key('ArrowLeft'); await p.evaluate(() => (document.querySelector('.secs .on') as HTMLElement).focus()); }
      if (s === 'controls') { await key('ArrowRight', 'ArrowDown', 'ArrowDown', 'Enter', 'KeyD'); await p.waitForTimeout(60); if (!(await p.locator('.warn').first().isVisible())) bad.push('no warning when one key is used twice'); await key('Enter', 'KeyA'); await p.waitForTimeout(60); if (await p.locator('.vals .warn').count()) bad.push('key clash did not clear'); await p.evaluate(() => (document.querySelector('.secs .on') as HTMLElement).focus()); }
    }
    await key('Escape'); await top('menu'); await settle(); if ((await info()).focus !== items[n]) bad.push(`coming back from ${items[n]} lost the place in the menu`); await key('ArrowDown'); await p.waitForTimeout(40);
  }
  // From the menu, two presses must start a run.
  await key('Enter'); await top('play'); await settle(); await key('Enter'); await until('run within two presses', (i) => i.state === 'run'); await p.waitForTimeout(400); await shot('run');
  await key('Escape'); await until('pause', (i) => i.state === 'paused' && i.top === 'pause'); await settle(); await shot('pause'); await key('Escape'); await until('resume', (i) => i.state === 'run');
  const t0 = Date.now(); await key('r'); await p.waitForTimeout(60); await until('restart', (i) => i.state === 'run'); const took = await p.evaluate(() => (window as any).__tm.game.sim.t as number); if (Date.now() - t0 > 2000) bad.push(`restart took ${Date.now() - t0} ms`); void took;
  await p.waitForTimeout(500); await p.evaluate(() => { const t = (window as any).__tm; t.game.sim.fall('landing', ''); }); await until('wipeout', (i) => i.state === 'wipeout'); await p.waitForTimeout(400); await key('Enter'); await until('results after a fall', (i) => i.state === 'results' || i.state === 'replay'); if ((await info()).state === 'replay') await key('Space'); await top('results'); await settle(); await shot('results');
  await key('r'); await until('ride again from results', (i) => i.state === 'run'); await p.waitForTimeout(500); await p.evaluate(() => { window.dispatchEvent(new Event('blur')); }); await until('losing focus pauses', (i) => i.state === 'paused'); await key('ArrowUp', 'Enter'); await until('leave the run', (i) => i.state === 'results' || i.top === 'menu');
  return bad;
}
