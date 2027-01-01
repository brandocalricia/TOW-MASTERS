// Lets the tools and checks, written on a Mac, run unchanged on Windows. Load it in front of any of them:
//   $env:NODE_OPTIONS = '--import=file:///C:/path/to/TOW-MASTERS/tools/windows.ts'; node tools/verify-release.ts code
// On other systems it does nothing. What it changes:
// - Chrome: uses Edge (same engine) when Chrome is not installed, or TM_BROWSER=chrome|msedge.
// - Laptops with two graphics chips: Windows gives a browser the weak one. TM_CHIP=weak keeps that, otherwise the fast one is asked for.
// - No window ever opens and nothing is heard, so somebody can use the computer meanwhile. TM_SHOW=1 shows the windows, TM_SIZE is the size of the hidden screen.
// - Metal, npm, npx, pmset and stopping a whole group of programs have other names here.
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

if (process.platform === 'win32') {
  const require = createRequire(import.meta.url), cp = require('node:child_process'), { chromium } = require('playwright');
  const hasChrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].some((d) => d && existsSync(join(d, 'Google/Chrome/Application/chrome.exe')));
  const channel = process.env.TM_BROWSER ?? (hasChrome ? 'chrome' : 'msedge'), fast = process.env.TM_CHIP !== 'weak';
  const show = process.env.TM_SHOW === '1', size = process.env.TM_SIZE ?? '2560,1600';
  const fit = (o: any = {}) => ({ ...o, ...(!o.executablePath ? { channel } : {}), ...(show ? {} : { headless: true }), args: [...(o.args ?? []).map((a: string) => a.replace('--use-angle=metal', '--use-angle=d3d11')), '--mute-audio', ...(show ? [] : [`--window-size=${size}`, '--disable-features=UseEcoQoSForBackgroundProcess']), ...(fast ? ['--force_high_performance_gpu'] : [])] });
  const launch = chromium.launch.bind(chromium), keep = chromium.launchPersistentContext.bind(chromium);
  // "as large as the window" means 800 x 600 when there is no window: the size of this screen instead, at the usual 150 %
  const [W, H] = size.split(',').map(Number), zoom = 1.5, full = { viewport: { width: Math.round(W / zoom), height: Math.round(H / zoom) }, deviceScaleFactor: zoom };
  const roomy = (b: any) => { if (show) return b; const make = b.newContext.bind(b); b.newContext = (o: any = {}) => make(o.viewport === null ? { ...o, ...full } : o); return b; };
  chromium.launch = async (o: any) => roomy(await launch(fit(o))); chromium.launchPersistentContext = (dir: string, o: any) => keep(dir, fit(o));

  const npm = join(dirname(process.execPath), 'node_modules/npm/bin'), { spawn, execSync } = cp;
  cp.spawn = (cmd: string, args: any, o: any) => (cmd === 'npm' || cmd === 'npx' ? spawn(process.execPath, [join(npm, `${cmd}-cli.js`), ...args], { windowsHide: true, ...o }) : spawn(cmd, args, o));
  cp.execSync = (cmd: string, o: any) => {
    if (!cmd.startsWith('pmset')) return execSync(cmd, o);
    const on = execSync('powershell -NoProfile -Command "(Get-CimInstance -Namespace root/wmi BatteryStatus -ErrorAction SilentlyContinue).PowerOnline"').toString(); return Buffer.from(/False/.test(on) ? 'Battery Power' : 'AC Power');
  };
  syncBuiltinESMExports();
  const kill = process.kill.bind(process); // a minus in front of the number means the program and everything it started
  process.kill = ((pid: number, sig?: any) => { if (pid >= 0) return kill(pid, sig); cp.spawnSync('taskkill', ['/PID', String(-pid), '/T', '/F'], { windowsHide: true }); return true; }) as typeof process.kill;
}
