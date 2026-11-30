/** Netteté d'une image : variance du laplacien sur une version en niveaux de
 *  gris réduite. Plus la valeur est haute, plus les contours sont francs. */
export const laplacianVariance = (gray: ArrayLike<number>, width: number, height: number): number => {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
};

/** Sous ce score, la photo est considérée comme floue (bougé ou mise au point ratée). */
export const BLUR_THRESHOLD = 40;

/** Index de la photo la plus nette d'une rafale (la première en cas d'égalité). */
export const sharpestIndex = (scores: number[]): number =>
  scores.reduce((best, s, i) => (s > scores[best] ? i : best), 0);

/** Score de netteté d'une dataURL (centre de l'image, là où se trouve le sujet). */
export const sharpnessOfDataUrl = async (dataUrl: string): Promise<number> => {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const bmp = await createImageBitmap(blob);
    const side = 256;
    const c = document.createElement('canvas');
    c.width = side;
    c.height = side;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return Infinity;
    // Carré central (60 % du plus petit côté) ramené à 256 px.
    const crop = Math.min(bmp.width, bmp.height) * 0.6;
    ctx.drawImage(bmp, (bmp.width - crop) / 2, (bmp.height - crop) / 2, crop, crop, 0, 0, side, side);
    bmp.close();
    const d = ctx.getImageData(0, 0, side, side).data;
    const gray = new Float32Array(side * side);
    for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    return laplacianVariance(gray, side, side);
  } catch {
    return Infinity; // illisible : on ne bloque jamais la capture
  }
};
