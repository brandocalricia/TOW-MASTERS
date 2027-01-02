// Keyboard first: arrows move to the nearest control in that direction, Enter presses it, Esc goes back. The mouse does the same things.
export interface Screen { el: HTMLElement; back?: () => void; /** gets keys first; return true when used, 'pass' to let the page's own control have the key */ key?: (e: KeyboardEvent) => boolean | 'pass'; first?: HTMLElement | null; closed?: () => void; name: string }
/** While someone types, a passing mouse must not take the field away. */
const typingIn = (e: Element | null) => !!e && /^(INPUT|TEXTAREA)$/.test(e.tagName) && (e as HTMLInputElement).type !== 'range';
const FOCUS = 'button:not([disabled]),input:not([disabled]),select,canvas[tabindex],textarea,[tabindex="0"]';
export class Nav {
  screen: Screen | null = null; mouse = true; onMove: () => void = () => {}; onOk: (tab: boolean) => void = () => {}; onBack: () => void = () => {}; private lastXY = '';
  /** Return true to stop a key from reaching the menu (used while remapping keys). */
  trap: ((e: KeyboardEvent) => boolean) | null = null;
  /** Every key press, before anything can swallow it. Sound may only start from one. */
  wake: () => void = () => {};
  /** A key no page wanted, such as the ones for the music. */
  extra: (code: string) => void = () => {};
  /** Where the highlight was last. A click on an empty place must not lose it. */ private at: HTMLElement | null = null;
  constructor() {
    window.addEventListener('focusin', (e) => { this.at = e.target as HTMLElement; }); window.addEventListener('pointerup', () => setTimeout(() => { const s = this.screen; if (!s || (document.activeElement && document.activeElement !== document.body)) return; if (this.at?.isConnected && s.el.contains(this.at) && this.at.offsetParent) this.at.focus({ preventScroll: true }); else this.refocus(); }));
    window.addEventListener('keydown', (e) => { this.wake(); this.key(e); }, true);
    window.addEventListener('pointermove', (e) => { const xy = `${e.clientX},${e.clientY}`; if (!this.mouse || !this.screen || xy === this.lastXY || e.buttons || typingIn(document.activeElement)) return; this.lastXY = xy; const t = (e.target as HTMLElement).closest?.(FOCUS) as HTMLElement | null; if (t && this.screen.el.contains(t) && t !== document.activeElement && t.dataset.hover !== 'no') { t.focus({ preventScroll: true }); this.onMove(); } });
    window.addEventListener('pointerdown', (e) => { if (!this.mouse && this.screen) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // switched off means off: no click, no slider
    window.addEventListener('click', (e) => { if (!this.mouse && this.screen && e.detail > 0) { e.preventDefault(); e.stopImmediatePropagation(); return; } if (e.detail > 1 && performance.now() - this.since < 350) { e.preventDefault(); e.stopImmediatePropagation(); return; } /* the second half of a double-click belongs to the page before */ const b = this.screen && ((e.target as HTMLElement).closest?.('button') as HTMLElement | null); if (b) this.onOk(b.getAttribute('role') === 'tab' || !!b.dataset.sec); }, true);
  }
  list(): HTMLElement[] { return this.screen ? [...this.screen.el.querySelectorAll<HTMLElement>(FOCUS)].filter((x) => x.offsetParent !== null && !x.closest('[inert]')) : []; }
  private since = 0;
  open(s: Screen) { this.since = performance.now(); this.screen = s; const f = s.first ?? this.list()[0]; f?.focus({ preventScroll: true }); if (f) f.scrollIntoView({ block: 'nearest' }); }
  /** Puts focus back on the page after its content was built late. */
  refocus() { if (this.screen && !this.screen.el.contains(document.activeElement)) this.list()[0]?.focus({ preventScroll: true }); }
  close() { this.screen = null; (document.activeElement as HTMLElement | null)?.blur?.(); }
  private key(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && (this.trap || e.code !== 'KeyZ')) return; // reload, new tab and the like belong to the browser
    if (this.trap) { if (this.trap(e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const s = this.screen; if (!s) return; if ((s.name === 'results' || s.name === 'netresults') && e.code === 'Enter' && performance.now() - this.since < 600) { e.preventDefault(); e.stopImmediatePropagation(); return; } /* meant for the fall or the replay: the payslip must be seen first */ if (e.metaKey || e.ctrlKey) { if (e.code === 'KeyZ' && s.key?.(e) === true) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const typing = /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName) && !['range', 'checkbox', 'color'].includes((e.target as HTMLInputElement).type);
    const own = s.key?.(e); if (own === 'pass') return; if (own) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.code === 'Escape' && typing && (e.target as HTMLInputElement).type === 'search' && (e.target as HTMLInputElement).value) { const t = e.target as HTMLInputElement; t.value = ''; t.dispatchEvent(new Event('input')); e.preventDefault(); e.stopImmediatePropagation(); return; } // first the search is cleared, the next Esc leaves
    if (e.code === 'Escape' || (e.code === 'Backspace' && !typing)) { e.preventDefault(); e.stopImmediatePropagation(); if (s.back && !e.repeat) { this.onBack(); s.back(); } return; }
    const wasd: Record<string, string> = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
    const code = typing ? e.code : wasd[e.code] ?? e.code;
    if (code.startsWith('Arrow')) {
      const dir = code.slice(5).toLowerCase() as 'up' | 'down' | 'left' | 'right', cur = document.activeElement as HTMLElement;
      if (typing && (dir === 'left' || dir === 'right')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if ((dir === 'left' || dir === 'right') && cur && this.adjust(cur, dir === 'right' ? 1 : -1, e.shiftKey)) return;
      this.move(dir); return;
    }
    if ((code === 'KeyQ' || code === 'KeyE') && !typing && !e.repeat && this.tab(code === 'KeyE' ? 1 : -1)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (code === 'Space' && (s.name === 'results' || s.name === 'netresults')) { e.preventDefault(); e.stopImmediatePropagation(); return; } /* still jumping when the run ended: the payslip must not be skipped by that, so only Enter presses a button there */
    if (code === 'Enter' || (code === 'Space' && !typing)) { const cur = document.activeElement as HTMLElement; if (cur?.tagName === 'TEXTAREA') return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && cur && s.el.contains(cur)) { if (cur.tagName === 'INPUT') cur.dispatchEvent(new Event('commit')); else cur.click(); } return; }
    if (code === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); const l = this.list(), i = l.indexOf(document.activeElement as HTMLElement); this.focus(l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]); return; }
    if (!typing) { if (!e.repeat) this.extra(e.code); e.stopImmediatePropagation(); }
  }
  /** Q and E: the tab before or after, on every page that has some. Lists that open what is highlighted only need the highlight. */
  private tab(by: number): boolean {
    const el = this.screen!.el, all = () => { for (const q of ['[role=tab]', '[data-sec]', 'button[data-tab]', 'button[data-f]']) { const l = [...el.querySelectorAll<HTMLElement>(q)].filter((x) => x.offsetParent !== null && !x.closest('[inert]')); if (l.length > 1) return l; } return []; }, open = (x?: HTMLElement) => !!x && (x.getAttribute('aria-selected') === 'true' || x.classList.contains('on'));
    const l = all(); if (!l.length) return false; const i = (Math.max(0, l.findIndex(open)) + by + l.length) % l.length; l[i].focus({ preventScroll: true }); if (!open(all()[i])) all()[i]?.click(); all()[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.onMove(); return true;
  }
  /** Controls with an `adjust` event listener use left and right themselves. */
  private adjust(el: HTMLElement, by: number, big: boolean): boolean { if (!el.dataset.adjust) return false; el.dispatchEvent(new CustomEvent('adjust', { detail: by * (big ? 10 : 1) })); this.onMove(); return true; }
  focus(el: HTMLElement | undefined) { if (!el) return; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior }); this.onMove(); }
  move(dir: 'up' | 'down' | 'left' | 'right') {
    const l = this.list().filter((x) => x.tagName !== 'CANVAS'), cur = document.activeElement as HTMLElement; /* a 3D view keeps the arrow keys for itself, so only Tab goes there */ if (!cur || !l.includes(cur)) { this.focus(l[0]); return; }
    const a = cur.getBoundingClientRect(), v = dir === 'up' || dir === 'down', sg = dir === 'up' || dir === 'left' ? -1 : 1; const line = v ? null : cur.closest('[data-line]'); /* a row of buttons at the edge of a page: left and right stay in it */ let best: HTMLElement | undefined, bd = 1e9, wrap: HTMLElement | undefined, wd = 1e9;
    for (const x of l) {
      if (x === cur || (line && !line.contains(x))) continue; const b = x.getBoundingClientRect();
      const main = v ? (b.top + b.bottom - a.top - a.bottom) / 2 : (b.left + b.right - a.left - a.right) / 2;
      const gap = v ? Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)) : Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom));
      const off = v ? Math.abs(b.left - a.left) : Math.abs(b.top + b.bottom - a.top - a.bottom) / 2;
      if (!v && gap > 0 && (sg > 0 ? b.left < a.right - 4 : b.right > a.left + 4)) continue; // above or below, not beside
      if (main * sg > 4) { const d = Math.abs(main) + gap * (v ? 2.5 : 6) + (!v && gap > 0 ? 600 : 0) + off * 0.15; if (d < bd) { bd = d; best = x; } }
      else if (v && gap === 0 && main * sg < -4) { const d = -Math.abs(main) + off * 0.15; if (d < wd) { wd = d; wrap = x; } }
    }
    if (best && dir === 'down' && !best.classList.contains('primary') && best.parentElement && !best.parentElement.contains(cur)) best = [...best.parentElement.children].find((x) => x.matches('.tm-btn.primary:not([disabled])') && l.includes(x as HTMLElement)) as HTMLElement | undefined ?? best; // down into a row of buttons: its main one, never Cancel first
    this.focus(best ?? wrap);
  }
}
