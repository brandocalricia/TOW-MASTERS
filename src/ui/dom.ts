// The few helpers every screen uses. No framework: elements are made once and changed in place.
export type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, unknown> | null;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k]; if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v as string; else if (k.startsWith('on')) (e as any)[k.toLowerCase()] = v;
    else if (k === 'style') e.style.cssText = v as string; else if (k === 'html') e.innerHTML = v as string; else e.setAttribute(k, v === true ? '' : String(v));
  }
  add(e, kids); return e;
}
export function add(e: Element, kids: Kid): void { if (Array.isArray(kids)) for (const k of kids) add(e, k); else if (kids !== null && kids !== undefined && kids !== false) e.append(kids instanceof Node ? kids : String(kids)); }
export const fill = (e: Element, ...kids: Kid[]) => { e.replaceChildren(); add(e, kids); };
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
/** Text node that only touches the page when the value changes. */
export class Txt { readonly el: HTMLElement; private v = '\0'; constructor(el: HTMLElement) { this.el = el; } set(v: string) { if (v !== this.v) { this.v = v; this.el.textContent = v; } } }
export const clock = (hour: number) => { const m = Math.floor((((hour % 24) + 24) % 24) * 60 + 0.001); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const TIMES: [string, number][] = [['Dawn', 5.6], ['Morning', 8.5], ['Noon', 12.5], ['Golden hour', 18.2], ['Dusk', 19.8], ['Night', 22], ['Midnight', 0]];
export const speed = (ms: number, unit: string): [string, string] => (unit === 'mph' ? [String(Math.round(ms * 2.237)), 'mph'] : unit === 'kn' ? [String(Math.round(ms * 1.944)), 'knots'] : [String(Math.round(ms * 3.6)), 'km/h']);
