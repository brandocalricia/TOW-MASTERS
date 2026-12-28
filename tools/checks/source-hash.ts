// A fingerprint of everything that can change the frame rate. A speed measurement only counts for the code it was made with.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const DIRS = ['src/render', 'src/sim', 'src/workers', 'src/core', 'src/audio'], FILES = ['src/main.ts', 'src/game/app.ts', 'src/game/game.ts', 'src/game/modules.ts', 'src/ui/hud.ts', 'package-lock.json'];
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
export function sourceHash(): string { const h = createHash('sha256'); for (const f of [...DIRS.flatMap(walk), ...FILES].sort()) h.update(f).update(readFileSync(f)); return h.digest('hex').slice(0, 16); }
