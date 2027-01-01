// Changes pages, graphics presets and the window size quickly, again and again. The page must not log one graphics error, and nothing the game drew with may be destroyed while it is still needed.
import type { Page } from 'playwright';
export async function switching(p: Page, url: string, rounds = 3): Promise<string[]> {
  const bad: string[] = [], top = () => p.evaluate(() => (window as any).__tm.app.top?.name as string | undefined);
  const until = async (n: string) => { const t = Date.now(); while ((await top()) !== n && Date.now() - t < 25000) await p.waitForTimeout(40); if ((await top()) !== n) bad.push(`${n} did not open, ${await top()} is on top`); };
  const press = (go: string) => p.evaluate((g) => (document.querySelector(`[data-go="${g}"]`) as HTMLElement | null)?.click(), go), sizes = [[1440, 900], [900, 600], [1280, 720], [1000, 800]];
  await p.addInitScript(() => { localStorage.clear(); (window as any).__tmNoFocus = true; });
  await p.goto(url); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await p.keyboard.press('Enter'); await until('first');
  await p.waitForFunction(() => document.activeElement?.id === 'tmc-done', null, { timeout: 40000 }).catch(() => bad.push('the first creator never got ready')); await p.keyboard.press('Enter');
  await p.waitForFunction(() => (window as any).__tm.app.state === 'run', null, { timeout: 40000 }).catch(() => bad.push('the first run did not start')); await p.waitForTimeout(500); await p.evaluate(() => (window as any).__tm.app.toMenu()); await until('menu'); await p.waitForTimeout(500);
  const home = async () => { for (let i = 0; i < 60 && (await top()) !== 'menu'; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(250); } await until('menu'); };
  for (let n = 0; n < rounds; n++) for (const page of ['character', 'settings', 'garage']) {
    await press(page); await until(page);
    if (page === 'character') { await p.waitForFunction(() => !!document.querySelector('.tmc canvas'), null, { timeout: 30000 }).catch(() => bad.push('no creator picture')); await p.waitForTimeout(n ? 700 : 2000); } // long enough for its own renderer to draw the rider
    for (const q of page === 'settings' ? ['low', 'high', 'extreme', 'ultra', 'medium', 'high'] : []) { await p.evaluate((x) => (window as any).__tm.app.set('preset', x), q); const [w, h] = sizes[(n + q.length) % 4]; await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(120); }
    const [w, h] = sizes[(n + page.length) % 4]; await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(80); await home(); await p.waitForTimeout(150);
  }
  return bad;
}
