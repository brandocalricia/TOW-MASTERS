// Shop clothes to mix and match: what each painted item covers and how it looks. Tools and the older items are in garments.ts.
import type { Worn } from '../../data/look.ts';
import { SHELLS, rgb, type Make, type Shell } from './garments.ts';
const CLOTHES: Record<string, Make> = {};
export const shellsFor = (w: Worn): Shell[] => (CLOTHES[w.id] ?? SHELLS[w.id])?.(w.c.map(rgb)) ?? [];
