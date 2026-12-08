import { describe, expect, it } from 'vitest';
import { commonsCandidates } from '@/lib/speciesCall';

describe('Wikimedia Commons animal sounds', () => {
  it('keeps only files naming the species, ignoring word pronunciations', () => {
    const info = (author: string) => [{ url: 'https://upload.wikimedia.org/a.mp3', mime: 'audio/mpeg', extmetadata: { Artist: { value: `<a>${author}</a>` }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }];
    const out = commonsCandidates('Vulpes vulpes', [
      { title: 'File:De-Rotfuchs.ogg', imageinfo: info('Jeuwre') },
      { title: 'File:Red Fox (Vulpes vulpes) BD12.ogg', imageinfo: info('Kurthy') },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].author).toBe('Kurthy');
  });
});
