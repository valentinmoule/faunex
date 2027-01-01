// Illustrations de sachets embarquées dans l'app : affichées sans réseau,
// contrairement à la couverture hébergée d'une collection.
const covers = import.meta.glob<string>('/src/assets/boosters-illustrated/*-title.webp', { eager: true, import: 'default', query: '?url' });

/** Part de la hauteur occupée par le ciel ajouté au-dessus du dessin d'origine. */
const skyBand: Record<string, number> = { jardin: 0.1265 };
const DEFAULT_SKY_BAND = 0.17;

export const bundledBoosterCover = (theme: string): { src: string; skyBand: number } | undefined => {
  const src = covers[`/src/assets/boosters-illustrated/${theme}-title.webp`];
  return src ? { src, skyBand: skyBand[theme] ?? DEFAULT_SKY_BAND } : undefined;
};
