// Savings that are being tried out: ?try=rays,fog,... switches them on, for measuring and for picture pairs. Everything is off without it.
// What passes becomes the normal way and leaves this list; what does not is removed.
const P = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('try');
/** even: a 4x4 dither, averaged away in the small picture itself. rays: sun rays and fog every second picture. fog: the same at a quarter instead of 0.3 of the width. mirror: mirror picture at a quarter instead of a third of the screen. */
export type Trial = 'rays' | 'fog' | 'mirror' | 'even';
export const trial = (t: Trial): boolean => P !== null && P.split(',').includes(t);
