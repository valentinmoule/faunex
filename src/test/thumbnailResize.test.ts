import { describe, expect, it } from 'vitest';
import { avatarThumbUrl, gridThumbUrl, thumbUrl } from '@/lib/imageUrl';

const PHOTO =
  'https://pakwuooxumrghsbwczwx.supabase.co/storage/v1/object/public/captures/users/uid/1787083389132.jpg';
const RENDERED =
  'https://pakwuooxumrghsbwczwx.supabase.co/storage/v1/render/image/public/captures/users/uid/1787083389132.jpg?width=480&quality=70&resize=contain';

describe('Miniatures d\'affichage', () => {
  it('réduit la photo proportionnellement au lieu de la déformer', () => {
    const url = gridThumbUrl(PHOTO);
    // `cover` avec une largeur seule ne réduit que la largeur : une 3472×4624
    // devenait un ruban 480×4624 que la tuile rognait de 85 %.
    expect(url).toContain('resize=contain');
    expect(url).not.toContain('resize=cover');
    expect(url).toContain('width=480');
    expect(url).toContain('quality=70');
  });

  it('ne retouche ni une miniature déjà transformée ni une URL externe', () => {
    expect(thumbUrl(RENDERED)).toBe(RENDERED);
    expect(thumbUrl('https://example.org/a.jpg')).toBe('https://example.org/a.jpg');
    expect(thumbUrl(null)).toBe('');
    expect(thumbUrl(undefined)).toBe('');
  });

  it('sert des vignettes plus petites pour les avatars', () => {
    const url = avatarThumbUrl(PHOTO);
    expect(url).toContain('/render/image/public/');
    expect(url).toContain('width=240');
    expect(url).toContain('resize=contain');
  });
});