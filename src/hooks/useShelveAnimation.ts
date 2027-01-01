import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { consumePendingShelve, peekPendingShelve, setShelveRunning, type PendingShelve } from '@/lib/shelveAnimation';
import { markPermissionOpportunity } from '@/lib/permissionTiming';
import { hapticDiscovery } from '@/lib/haptics';
import { dismissShelveHandoff, fadeShelveHandoffSurround, peekShelveHandoff } from '@/lib/shelveHandoff';

interface Options {
  /** Le catalogue est encore en chargement : on attend avant de jouer l'animation. */
  loading: boolean;
  /** La grille a fini de défiler jusqu'à l'emplacement (défaut : true). */
  ready?: boolean;
  /** Prépare la vue (ferme collections/territoires, vide les filtres) avant l'animation. */
  onPrepare?: () => void;
  /** Retourne l'élément DOM de la carte cible s'il est monté dans la grille. */
  resolveSlot: (shelve: PendingShelve) => HTMLElement | null;
}

export interface ShelveFlight {
  /** Carte dessinée à sa taille de départ (net), centrée sur l'emplacement cible. */
  style: React.CSSProperties;
  dx: number;
  dy: number;
  slot: PendingShelve;
  /** La carte révélée de l'écran Capture vole elle-même vers sa case. */
  handoff?: boolean;
}

/** Attend le décodage sans jamais bloquer le parcours sur un réseau lent. */
const prepareImage = (src: string) => new Promise<void>((resolve) => {
  if (!src) {
    resolve();
    return;
  }
  const image = new Image();
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timeout);
    image.onload = null;
    image.onerror = null;
    resolve();
  };
  const timeout = window.setTimeout(finish, 700);
  image.onload = () => {
    if (typeof image.decode === 'function') image.decode().catch(() => undefined).finally(finish);
    else finish();
  };
  image.onerror = () => {
    finish();
  };
  image.src = src;
  if (image.complete) image.onload?.(new Event('load'));
});

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Durée d'affichage du compteur « +XP ». Doit rester calée sur la durée de
 * `shelve-xp-reveal` dans index.css, sinon le compteur est coupé avant la fin
 * de son fondu.
 */
const XP_REWARD_MS = 1800;

/** Durée du trajet de la carte révélée jusqu'à sa case. */
export const HANDOFF_FLIGHT_MS = 640;

/**
 * Animation « la carte se range dans le bestiaire » après une capture.
 * Uniquement des transform/opacity (GPU) via Web Animations : aucun reflow
 * pendant le vol, donc fluide même sur des téléphones modestes.
 */
export const useShelveAnimation = ({ loading, ready = true, onPrepare, resolveSlot }: Options) => {
  const [pendingShelve, setPendingShelve] = useState<PendingShelve | null>(null);
  const [flight, setFlight] = useState<ShelveFlight | null>(null);
  const [xpReward, setXpReward] = useState<{ amount: number } | null>(null);
  const hiddenSlot = false;
  const flashing = false;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);
  const ran = useRef(false);
  const slotEl = useRef<HTMLElement | null>(null);
  const prepared = useRef(false);
  const completionTimer = useRef<number>();

  // Le compteur d'XP a sa propre durée de vie : il reste affiché après
  // l'atterrissage de la carte, le temps de jouer tout son fondu.
  useEffect(() => {
    if (!xpReward) return;
    const timer = window.setTimeout(() => setXpReward(null), prefersReducedMotion() ? 1 : XP_REWARD_MS);
    return () => window.clearTimeout(timer);
  }, [xpReward]);

  useEffect(() => {
    const peeked = peekPendingShelve();
    if (peeked) { setShelveRunning(true); setPendingShelve(peeked); }
    return () => {
      window.clearTimeout(completionTimer.current);
      consumePendingShelve();
      dismissShelveHandoff(false);
      setShelveRunning(false);
    };
  }, []);

  useEffect(() => {
    if (!pendingShelve || prepared.current) return;
    prepared.current = true;
    onPrepare?.();
  }, [pendingShelve, onPrepare]);

  // 1. Attendre que la carte cible soit montée, la centrer, mesurer.
  useEffect(() => {
    if (!pendingShelve || ran.current || loading || !ready) return;
    let cancelled = false;
    let attempts = 0;
    const timers: number[] = [];

    const finish = () => {
      dismissShelveHandoff();
      consumePendingShelve();
      setShelveRunning(false);
      markPermissionOpportunity();
      setPendingShelve(null);
    };

    const tryStart = async () => {
      if (cancelled) return;
      const slot = resolveSlot(pendingShelve);
      if (!slot) {
        attempts += 1;
        if (attempts < 40) timers.push(window.setTimeout(tryStart, 80));
        else { ran.current = true; finish(); }
        return;
      }
      const r0 = slot.getBoundingClientRect();
      // La case doit être entièrement dégagée (en-tête, barre du bas) pour
      // que la carte s'y pose en pleine vue.
      if (r0.top < 72 || r0.bottom > window.innerHeight - 96) slot.scrollIntoView({ behavior: 'auto', block: 'center' });

      // La photo doit être décodée avant l'apparition de la carte volante :
      // son chargement ne vient ainsi plus couper la première image du vol.
      // La case utilise une vignette distincte de la photo de révélation :
      // une seule attente plafonnée, même si decode() ne se termine jamais.
      await Promise.all([
        prepareImage(pendingShelve.imageUrl),
        ...Array.from(slot.querySelectorAll('img')).map((img) => prepareImage(img.currentSrc || img.src)),
      ]);
      if (cancelled) return;

      // Deux frames : la virtualisation et le scroll sont stabilisés.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (cancelled) return;
        ran.current = true;
        consumePendingShelve();
        const live = resolveSlot(pendingShelve) || slot;
        const to = live.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const sw = Math.min(112, vw * 0.28);
        const sh = sw * 1.25; // petite carte qui file directement dans sa case
        const cx = to.left + to.width / 2;
        const cy = to.top + to.height / 2;
        // Masquage direct dans le DOM : pas de re-rendu de toute la grille.
        live.style.visibility = 'hidden';
        slotEl.current = live;
        if (peekShelveHandoff()) {
          // La carte révélée est restée à l'écran : c'est elle qui part.
          setFlight({ style: {}, dx: 0, dy: 0, slot: pendingShelve, handoff: true });
        } else setFlight({
          style: { left: cx - sw / 2, top: cy - sh / 2, width: sw, height: sh },
          // Départ en bas au centre (là où était l'écran de capture).
          dx: vw / 2 - cx,
          dy: vh - sh / 2 - cy,
          slot: pendingShelve,
        });
        // Le « +XP » démarre avec le vol et lui survit le temps de son animation.
        const xpAmount = pendingShelve.xpGained ?? 0;
        if (xpAmount > 0) setXpReward({ amount: xpAmount });
      }));
    };

    timers.push(window.setTimeout(tryStart, 60));
    return () => {
      cancelled = true;
      timers.forEach(window.clearTimeout);
    };
  }, [pendingShelve, loading, ready, resolveSlot]);

  // 2. Jouer l'animation une fois la carte volante montée.
  useLayoutEffect(() => {
    if (!flight) return;
    const handoff = flight.handoff ? peekShelveHandoff() : null;
    const card = handoff?.card ?? cardRef.current;
    if (!card) return;
    const label = labelRef.current;
    const { dx, dy } = flight;
    const reduced = prefersReducedMotion();
    const anims: Animation[] = [];
    let landingCard: HTMLElement | null = null;
    let cancelled = false;

    const at = (x: number, y: number, sx: number, sy: number, r: number) =>
      `translate3d(${x}px, ${y}px, 0) scale(${sx}, ${sy}) rotate(${r}deg)`;

    // Mesurer la vraie carte (et non la hauteur théorique de la ligne virtuelle).
    // On re-mesure à l'envol : des images/polices ou le scroll peuvent avoir bougé la case.
    const destination = () => {
      const target = resolveSlot(flight.slot);
      if (!target || !target.isConnected) return null;
      const rect = target.getBoundingClientRect();
      // Relais : la carte part de l'endroit exact où elle est affichée.
      const base = handoff ? card.getBoundingClientRect() : flight.style;
      const left = Number(base.left);
      const top = Number(base.top);
      const width = Number(base.width);
      const height = Number(base.height);
      if (!rect.width || !rect.height || !width || !height) return null;
      return {
        x: rect.left + rect.width / 2 - (left + width / 2),
        y: rect.top + rect.height / 2 - (top + height / 2),
        sx: rect.width / width,
        sy: rect.height / height,
      };
    };

    /**
     * Une seule courbe continue. Le rendu exact de la case prend le relais
     * pendant le trajet, pas après l'arrivée (cadre, photo, titre et étoiles).
     * Seuls transform/opacity s'animent : aucun padding/ombre à recalculer.
     */
    const flyFromReveal = (end: { x: number; y: number; sx: number; sy: number }) => {
      const duration = reduced ? 1 : HANDOFF_FLIGHT_MS;
      anims.push(...fadeShelveHandoffSurround(handoff!, reduced));
      const target = resolveSlot(flight.slot);
      const easing = 'cubic-bezier(0.22, 0.7, 0.18, 1)';
      if (target) {
        const rect = target.getBoundingClientRect();
        landingCard = target.cloneNode(true) as HTMLElement;
        landingCard.removeAttribute('data-shelve-slot');
        landingCard.removeAttribute('data-shelve-sci');
        landingCard.removeAttribute('data-capture-index');
        landingCard.setAttribute('aria-hidden', 'true');
        landingCard.classList.add('shelve-landing-card');
        Object.assign(landingCard.style, {
          position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`,
          width: `${rect.width}px`, height: `${rect.height}px`,
          visibility: 'visible', margin: '0', pointerEvents: 'none',
          transition: 'none', transformOrigin: '50% 50%', zIndex: '10',
        });
        handoff!.root.appendChild(landingCard);
        anims.push(landingCard.animate([
          { transform: at(-end.x, -end.y, 1 / end.sx, 1 / end.sy, 0) },
          { transform: at(0, 0, 1, 1, 0) },
        ], { duration, easing, fill: 'forwards' }));
        // Révélation intacte au départ, case exacte avant l'atterrissage.
        anims.push(landingCard.animate([
          { opacity: 0, offset: 0 }, { opacity: 0, offset: 0.5 },
          { opacity: 1, offset: 0.86 }, { opacity: 1 },
        ], { duration, fill: 'forwards' }));
        anims.push(card.animate([
          // Garder un fond opaque sous la case pendant son apparition :
          // deux fondus inverses à 50 % laissent voir le décor au travers.
          { opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 },
        ], { duration, fill: 'forwards' }));
      }
      return card.animate(
        [
          { transform: at(0, 0, 1, 1, 0) },
          { transform: at(end.x, end.y, end.sx, end.sy, 0) },
        ],
        { duration, easing, fill: 'forwards' },
      );
    };

    const run = async () => {
      try {
        // Un seul trajet direct, une seule courbe : la carte file vers sa case.
        const end = destination();
        if (!end) throw new Error('Shelve slot disappeared');
        const fly = handoff ? flyFromReveal(end) : card.animate(
          [
            { transform: at(dx, dy, 1, 1, 0), opacity: 1 },
            { transform: at(end.x, end.y, end.sx, end.sy, 0), opacity: 1 },
          ],
          { duration: reduced ? 1 : 480, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)', fill: 'forwards' },
        );
        anims.push(fly);
        if (label && !handoff) anims.push(label.animate([{ opacity: 0 }, { opacity: 0 }], { duration: reduced ? 1 : 480, fill: 'forwards' }));
        await fly.finished;
        if (cancelled) return;

        // Atterrissage : la vraie carte, déjà peinte avec la photo optimiste,
        // remplace la volante dans la même frame pour éviter tout trou visuel.
        hapticDiscovery();
        const landed = resolveSlot(flight.slot) || slotEl.current;
        if (slotEl.current) slotEl.current.style.visibility = '';
        if (landed) {
          landed.style.visibility = '';
          landed.classList.add('shelve-slot-flash');
          window.setTimeout(() => landed.classList.remove('shelve-slot-flash'), 800);
        }
        if (handoff) {
          // Deux rendus identiques, échangés dans la même frame : pas de
          // double contour ni de fondu qui change le cadrage à l'arrivée.
          dismissShelveHandoff(false);
        } else {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          if (cancelled) return;
          const out = card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 1 : 90, easing: 'linear', fill: 'forwards' });
          anims.push(out);
          await out.finished;
          if (cancelled) return;
        }
        setFlight(null);
        setPendingShelve(null);
        // Laisser le flash de la case démarrer avant la montée de niveau.
        completionTimer.current = window.setTimeout(() => {
          setShelveRunning(false);
          markPermissionOpportunity();
        }, reduced ? 1 : 350);
      } catch {
        // Animation annulée (démontage) : on nettoie.
        if (cancelled) return;
        if (slotEl.current) slotEl.current.style.visibility = '';
        if (handoff) dismissShelveHandoff();
        setFlight(null);
        setPendingShelve(null);
        setShelveRunning(false);
      }
    };
    run();
    return () => {
      cancelled = true;
      anims.forEach((a) => a.cancel());
      landingCard?.remove();
      if (slotEl.current) slotEl.current.style.visibility = '';
      if (handoff) dismissShelveHandoff(false);
    };
  }, [flight]);

  const isTarget = useCallback(
    (name: string, scientific?: string | null) => {
      if (!pendingShelve) return false;
      // Plusieurs espèces/races peuvent partager le même binôme : ne pas
      // masquer ni illuminer leurs cases voisines pendant le rangement.
      const sameName = name.trim().toLocaleLowerCase('fr') === pendingShelve.animalName.trim().toLocaleLowerCase('fr');
      if (!sameName) return false;
      const expectedScientific = pendingShelve.scientificName?.trim().toLowerCase();
      const candidateScientific = scientific?.trim().toLowerCase();
      return !expectedScientific || !candidateScientific || expectedScientific === candidateScientific;
    },
    [pendingShelve],
  );

  return {
    pendingShelve,
    flight,
    xpReward,
    cardRef,
    labelRef,
    isHidden: (name: string, sci?: string | null) => hiddenSlot && isTarget(name, sci),
    isFlashing: (name: string, sci?: string | null) => flashing && isTarget(name, sci),
  };
};
