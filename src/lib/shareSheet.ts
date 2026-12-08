/**
 * Feuille de partage unique de l'app (style Deezer) : tout partage passe par
 * `openShareSheet`, qui affiche la modale et résout quand l'utilisateur a choisi.
 */
export interface SharePayload {
  title: string;
  text: string;
  url?: string;
  /** Image prête (ou à générer à l'ouverture) pour les cibles visuelles. */
  image?: Blob | (() => Promise<Blob>);
  fileName?: string;
  /** Titre affiché en haut de la feuille. */
  heading?: string;
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'downloaded';

export interface ShareRequest { payload: SharePayload; resolve: (r: ShareResult) => void }

type Listener = (req: ShareRequest | null) => void;
let current: ShareRequest | null = null;
const listeners = new Set<Listener>();

export const subscribeShareSheet = (l: Listener) => {
  listeners.add(l);
  l(current);
  return () => { listeners.delete(l); };
};

export const openShareSheet = (payload: SharePayload): Promise<ShareResult> =>
  new Promise((resolve) => {
    current?.resolve('cancelled');
    current = {
      payload,
      resolve: (r) => { current = null; listeners.forEach((l) => l(null)); resolve(r); },
    };
    listeners.forEach((l) => l(current));
  });
