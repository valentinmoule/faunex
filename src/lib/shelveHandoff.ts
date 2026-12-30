/**
 * Passage de relais entre la carte révélée (écran Capture) et son rangement
 * dans Mon Faunex. L'écran de révélation est figé à l'identique dans une copie
 * posée sur `document.body` : elle survit au changement de page, puis sa carte
 * part directement vers sa case. Aucune carte ne disparaît ni ne réapparaît.
 */

export interface ShelveHandoff {
  root: HTMLElement;
  card: HTMLElement;
  source: HTMLElement;
  sourceVisibility: string;
}

let current: ShelveHandoff | null = null;
let safetyTimer: number | undefined;

/** Au-delà, la page d'arrivée n'a pas pris le relais : on libère l'écran. */
const SAFETY_MS = 8000;
const EPHEMERAL = '.rv-confetti, .rv-flash, .rv-shock, .rv-twinkle, .rv-spark, .rv-charge-ring, .rv-shine';

const waitForImages = (root: HTMLElement) => {
  const images = Array.from(root.querySelectorAll('img'));
  const decoded = Promise.all(images.map((img) => (typeof img.decode === 'function' ? img.decode().catch(() => undefined) : undefined)));
  return Promise.race([decoded, new Promise((resolve) => window.setTimeout(resolve, 400))]);
};

/**
 * Fige l'écran de révélation affiché. Retourne `false` quand il n'y en a pas
 * (doublon comparé sur la fiche) : le rangement garde alors son vol classique.
 */
export const beginShelveHandoff = async (): Promise<boolean> => {
  if (typeof document === 'undefined') return false;
  if (current) return true;
  const source = document.querySelector<HTMLElement>('.reveal-stage');
  if (!source?.querySelector('.rv-card-front')) return false;

  const root = source.cloneNode(true) as HTMLElement;
  // Une copie rejouerait toutes ses animations d'entrée : chaque élément est
  // figé dans l'état exact où il est affiché.
  const originals = [source, ...Array.from(source.querySelectorAll<HTMLElement>('*'))];
  const copies = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];
  originals.forEach((original, index) => {
    const copy = copies[index];
    if (!copy?.style || original.matches(EPHEMERAL) || original.classList.contains('animate-spin')) return;
    const computed = window.getComputedStyle(original);
    copy.style.animation = 'none';
    copy.style.transition = 'none';
    copy.style.opacity = computed.opacity;
    copy.style.transform = computed.transform;
    if (original instanceof HTMLCanvasElement && copy instanceof HTMLCanvasElement) {
      try { copy.getContext('2d')?.drawImage(original, 0, 0); } catch { /* canvas vide */ }
    }
  });
  root.querySelectorAll(EPHEMERAL).forEach((el) => el.remove());
  root.classList.add('shelve-handoff');
  root.classList.remove('rv-quake');
  root.setAttribute('aria-hidden', 'true');

  const card = root.querySelector<HTMLElement>('.rv-card-front');
  if (!card) return false;
  // Le vol ne dépend plus du flex de la révélation ni de ses transforms.
  const rect = source.querySelector('.rv-card-front')!.getBoundingClientRect();
  Object.assign(card.style, {
    position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`,
    width: `${rect.width}px`, height: `${rect.height}px`,
    transform: 'none', margin: '0', zIndex: '9',
  });
  root.style.transform = 'none';
  root.appendChild(card);

  // Sous la révélation, l'écran Capture montre la photo plein cadre : on la
  // garde dessous pour que le changement de page ne se voie pas par transparence.
  const under = document.createElement('div');
  under.className = 'shelve-handoff-under';
  const photo = document.querySelector<HTMLImageElement>('img[alt="Captured"]');
  if (photo?.src) {
    const rect = photo.getBoundingClientRect();
    const img = document.createElement('img');
    img.src = photo.src;
    img.alt = '';
    Object.assign(img.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    under.appendChild(img);
  }
  root.prepend(under);

  // Ne jamais superposer les deux voiles semi-transparents : cela assombrit
  // l'écran puis provoque un flash au démontage de l'original.
  root.style.visibility = 'hidden';
  source.parentNode?.insertBefore(root, source);
  const bubble = source.querySelector('.rv-discovery-bubble');
  const bubbleCopy = root.querySelector('.rv-discovery-bubble');
  if (bubble && bubbleCopy) bubbleCopy.scrollTop = bubble.scrollTop;
  const handoff = { root, card, source, sourceVisibility: source.style.visibility };
  current = handoff;
  window.clearTimeout(safetyTimer);
  safetyTimer = window.setTimeout(() => dismissShelveHandoff(), SAFETY_MS);
  await waitForImages(root);
  if (current !== handoff) return false;
  source.style.visibility = 'hidden';
  root.style.visibility = '';
  return true;
};

export const peekShelveHandoff = (): ShelveHandoff | null =>
  current && current.root.isConnected ? current : null;

/** Tout ce qui entoure la carte s'efface pendant qu'elle part vers sa case. */
export const fadeShelveHandoffSurround = (handoff: ShelveHandoff, reduced: boolean): Animation[] => {
  handoff.root.style.pointerEvents = 'none';
  const fade = (selector: string, duration: number, shift = 0) =>
    Array.from(handoff.root.querySelectorAll<HTMLElement>(selector)).map((el) => {
      const from = el.style.opacity || '1';
      return el.animate(
        shift
          ? [{ opacity: from, transform: 'translate3d(0,0,0)' }, { opacity: 0, transform: `translate3d(0,${shift}px,0)` }]
          : [{ opacity: from }, { opacity: 0 }],
        { duration: reduced ? 1 : duration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
      );
    });
  return [
    ...fade('.shelve-handoff-under, .rv-backdrop, .rv-rays', 380),
    ...fade('.rv-texts, .rv-discovery', 200, 10),
    ...fade('.rv-actions', 200, 16),
    ...fade('.rv-close, .rv-card-slot > :not(.rv-card)', 160),
    ...fade('.rv-card-crop', 160),
  ];
};

export const dismissShelveHandoff = (fade = true) => {
  window.clearTimeout(safetyTimer);
  const handoff = current;
  current = null;
  if (!handoff) return;
  handoff.source.style.visibility = handoff.sourceVisibility;
  const { root } = handoff;
  if (!fade || !root.animate) { root.remove(); return; }
  root.style.pointerEvents = 'none';
  const out = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
  out.finished.catch(() => undefined).then(() => root.remove());
};
