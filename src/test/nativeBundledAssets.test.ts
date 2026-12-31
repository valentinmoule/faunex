// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Les apps iOS/Android embarquent le build : une adresse hébergée (`/__l5e/...`)
 * n'y existe pas et donne une image cassée ou un son muet.
 */
function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

describe('médias embarqués dans les apps natives', () => {
  it('aucun écran ne dépend d’un média hébergé', () => {
    const offenders = sources('src').filter((file) => /\.asset\.json['"]|\/__l5e\//.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
