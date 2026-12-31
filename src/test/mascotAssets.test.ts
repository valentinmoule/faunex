import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Durées relevées sur les scènes originales, avant compression.
const scenes = [['fox-photo', 73], ['fox-binoculars', 101], ['fox-compass', 101], ['fox-jump', 101], ['fox-scratch', 101]] as const;

describe('Compressed mascot artwork', () => {
  it.each(scenes)('%s preserves its original frames and two-second end pause', (name, count) => {
    const data = readFileSync(`src/assets/mascot/${name}.webp`);
    expect(data.toString('ascii', 0, 4)).toBe('RIFF');
    expect(data.toString('ascii', 8, 12)).toBe('WEBP');
    const durations: number[] = [];
    let loop: number | undefined;
    for (let offset = 12; offset + 8 <= data.length;) {
      const type = data.toString('ascii', offset, offset + 4);
      const length = data.readUInt32LE(offset + 4);
      if (type === 'ANMF') durations.push(data.readUIntLE(offset + 8 + 12, 3));
      if (type === 'ANIM') loop = data.readUInt16LE(offset + 8 + 4);
      offset += 8 + length + (length % 2);
    }
    expect(durations).toEqual([...Array(count - 1).fill(50), 2000]);
    expect(loop).toBe(0);
    const still = readFileSync(`src/assets/mascot/${name}-still.webp`);
    expect(still.byteLength).toBeLessThan(30_000);
    expect(still.includes(Buffer.from('ANMF'))).toBe(false);
  });
});