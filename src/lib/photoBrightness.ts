/**
 * Détection des photos « noires » (objectif masqué, pièce sans lumière) avant
 * l'analyse : l'IA invente une espèce sombre sur un aplat noir, et l'analyse
 * serait débitée pour rien. Le seuil est volontairement bas pour laisser passer
 * les vraies photos de nuit, où un sujet éclairé ressort sur fond sombre.
 */

/** Luminance moyenne (0–255) sous laquelle l'image est considérée bouchée. */
export const DARK_MEAN_LUMA = 12;
/** Luminance à partir de laquelle un pixel compte comme « éclairé ». */
export const LIT_PIXEL_LUMA = 48;
/** Part de pixels éclairés qui suffit à garder la photo (sujet visible). */
export const LIT_PIXEL_SHARE = 0.005;

/** `rgba` : octets RGBA consécutifs, comme `ImageData.data`. */
export function isTooDark(rgba: ArrayLike<number>): boolean {
  const pixels = Math.floor(rgba.length / 4);
  if (pixels === 0) return false;
  let sum = 0;
  let lit = 0;
  for (let i = 0; i < pixels * 4; i += 4) {
    const luma = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    sum += luma;
    if (luma >= LIT_PIXEL_LUMA) lit++;
  }
  return sum / pixels < DARK_MEAN_LUMA && lit / pixels < LIT_PIXEL_SHARE;
}

/** Lit la photo en miniature et dit si elle est trop sombre pour être analysée.
 *  Toute erreur de lecture renvoie `false` : ce contrôle ne bloque jamais à tort. */
export async function isPhotoTooDark(dataUrl: string): Promise<boolean> {
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('unreadable'));
      img.src = dataUrl;
    });
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, size, size);
    return isTooDark(ctx.getImageData(0, 0, size, size).data);
  } catch {
    return false;
  }
}
