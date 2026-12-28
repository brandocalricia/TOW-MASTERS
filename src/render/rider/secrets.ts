import { buildRider, type RiderParts } from './create.ts';
import { PRESETS } from '../../data/look.ts';
export async function buildSecret(id: string): Promise<RiderParts> { void id; return buildRider(PRESETS[0]); }
