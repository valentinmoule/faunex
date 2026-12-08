/**
 * Miniatures d'affichage.
 *
 * Les photos de captures sont stockées en pleine résolution (1600 px) : les
 * grilles, le feed et la carte n'en ont pas besoin. Le stockage sait
 * redimensionner à la volée (`/render/image/public/...`), ce qui permet de
 * servir des miniatures pour TOUTES les captures existantes sans retraitement
 * ni colonne supplémentaire (≈ 176 Ko → ≈ 50 Ko par vignette).
 *
 * La pleine résolution reste utilisée dans la vue détail et le plein écran.
 *
 * `resize=contain` : le serveur réduit proportionalement dans la largeur
 * demandée et conserve le ratio d'origine. `resize=cover` avec une largeur
 * seule ne réduit que la largeur et laisse la hauteur d'origine (une photo
 * 3472×4624 devenait un ruban 480×4624), ce qui faisait zoomer la grille.
 */
const PUBLIC_OBJECT = '/storage/v1/object/public/';
const PUBLIC_RENDER = '/storage/v1/render/image/public/';

export const thumbUrl = (url?: string | null, width = 400, quality = 65): string => {
  if (!url || !url.includes(PUBLIC_OBJECT)) return url || '';
  // Les URLs déjà transformées ou externes ne sont pas retouchées.
  if (url.includes(PUBLIC_RENDER)) return url;
  const base = url.replace(PUBLIC_OBJECT, PUBLIC_RENDER);
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}width=${width}&quality=${quality}&resize=contain`;
};

/** Vignette des grilles (2 colonnes, écrans haute densité) : ≈ 30 Ko en WebP au lieu de la photo complète. */
export const gridThumbUrl = (url?: string | null): string => thumbUrl(url, 480, 70);

/** Avatars (80 px max à l'écran, ×3 en haute densité) : ≈ 15 Ko au lieu de ≈ 300 Ko. */
export const avatarThumbUrl = (url?: string | null): string => thumbUrl(url, 240, 75);
