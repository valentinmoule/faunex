import { Children, useCallback, useEffect, useRef, type ReactNode } from 'react';

/**
 * Dernière position du carrousel (index du sachet centré), conservée au
 * démontage pour y revenir quand l'utilisateur revient d'une collection.
 */
let rememberedActive = 0;
let rememberedKey = 'all';

/**
 * Carrousel horizontal de boosters : un sachet centré en grand, les voisins
 * réduits de chaque côté ; défilement au doigt avec aimantation.
 */
const BoosterCarousel = ({ children, resetKey = 'all' }: { children: ReactNode; resetKey?: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  const previousKey = useRef(resetKey);
  const items = Children.toArray(children);
  const activeRef = useRef(rememberedKey === resetKey ? Math.min(rememberedActive, items.length - 1) : 0);

  const geometry = useRef<{ node: HTMLElement; mid: number; width: number; side?: number; ratio?: number; reduced?: boolean }[]>([]);
  const frame = useRef<number | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrolling = useRef(false);

  // Read layout together, only when sizes change; never between style writes.
  const measure = useCallback(() => {
    geometry.current = Array.from(ref.current?.children ?? []).map(child => {
      const node = child as HTMLElement;
      return { node, mid: node.offsetLeft + node.offsetWidth / 2, width: node.offsetWidth };
    });
  }, []);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const viewportWidth = el.clientWidth;
    const center = el.scrollLeft + viewportWidth / 2;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let best = 0;
    let bestDist = Infinity;
    geometry.current.forEach((item, i) => {
      const { node, mid, width } = item;
      if (!width) return;
      const dist = Math.abs(mid - center);
      const ratio = Math.min(dist / width, 1);
      const side = Math.max(-1, Math.min(1, (mid - center) / width));
      const near = dist < viewportWidth / 2 + width;
      if (node.dataset.near !== String(near)) node.dataset.near = String(near);
      if (item.side !== side || item.ratio !== ratio || item.reduced !== reducedMotion) {
        node.style.transform = reducedMotion ? 'none' : `perspective(1000px) translateY(${ratio * 5}px) rotateY(${-side * 14}deg) rotateZ(${side * 1.8}deg) scale(${1 - ratio * 0.13})`;
        node.style.opacity = String(1 - ratio * 0.18);
        item.side = side;
        item.ratio = ratio;
        item.reduced = reducedMotion;
      }
      // Keep the foil raster stable while the native scroll moves the wrapper.
      if (!scrolling.current && near) node.style.setProperty('--booster-light-position', `${50 - side * 24}%`);
      if (dist < bestDist) { bestDist = dist; best = i; }
    });
    activeRef.current = best;
  }, []);

  const scheduleUpdate = useCallback(() => {
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => { frame.current = null; update(); });
  }, [update]);

  const onScroll = useCallback(() => {
    scrolling.current = true;
    if (ref.current) ref.current.dataset.scrolling = 'true';
    scheduleUpdate();
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      scrolling.current = false;
      if (ref.current) ref.current.dataset.scrolling = 'false';
      scheduleUpdate();
    }, 120);
  }, [scheduleUpdate]);

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (snapTimer.current) clearTimeout(snapTimer.current);
  }, []);

  // Largeur du booster dérivée de la hauteur réellement disponible : tout
  // (titre et sachet) tient dans l'écran sans défilement vertical.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const styles = getComputedStyle(el);
      const available =
        el.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom);
      // Garder une portion lisible des voisins, même après leur réduction.
      const w = Math.min(available * 0.56, 320, el.clientWidth * 0.68);
      const value = `${Math.round(w)}px`;
      if (el.parentElement?.style.getPropertyValue('--booster-w') !== value) {
        el.parentElement?.style.setProperty('--booster-w', value);
      }
      measure();
      update();
    };
    fit();
    let fitFrame: number | null = null;
    const scheduleFit = () => {
      if (fitFrame !== null) return;
      fitFrame = requestAnimationFrame(() => { fitFrame = null; fit(); });
    };
    const ro = new ResizeObserver(scheduleFit);
    ro.observe(el);
    window.addEventListener('resize', scheduleFit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', scheduleFit);
      if (fitFrame !== null) cancelAnimationFrame(fitFrame);
    };
  }, [measure, update, items.length]);

  // Retour d'une collection : replacer le carrousel sur le dernier sachet centré.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (previousKey.current === resetKey) return;
    previousKey.current = resetKey;
    rememberedActive = 0;
    activeRef.current = 0;
    restoredRef.current = true;
    if (ref.current) ref.current.scrollLeft = 0;
    update();
  }, [resetKey, update]);
  useEffect(() => {
    const el = ref.current;
    if (!el || restoredRef.current || rememberedKey !== resetKey || rememberedActive <= 0 || rememberedActive >= items.length) return;
    restoredRef.current = true;
    let innerRaf: number | null = null;
    const raf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => {
        const node = ref.current?.children[rememberedActive] as HTMLElement | undefined;
        if (!ref.current || !node) return;
        ref.current.scrollLeft = node.offsetLeft - (ref.current.clientWidth - node.offsetWidth) / 2;
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      if (innerRaf !== null) cancelAnimationFrame(innerRaf);
    };
  }, [items.length, resetKey]);

  // Mémorise la position au démontage (ouverture d'une collection, autre onglet…).
  useEffect(() => () => { rememberedActive = activeRef.current; rememberedKey = previousKey.current; }, []);

  // Glisser à la souris (Chrome desktop) : le défilement natif ne répond qu'au tactile.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  // Type de pointeur à l'origine du dernier appui : souris ou doigt.
  const lastPointer = useRef<PointerEvent['pointerType'] | ''>('');

  const onPointerDown = (e: React.PointerEvent) => {
    lastPointer.current = e.pointerType;
    if (e.pointerType !== 'mouse' || e.button !== 0 || !ref.current) return;
    drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      el.style.scrollSnapType = 'none';
      el.style.cursor = 'grabbing';
      el.setPointerCapture(e.pointerId);
    }
    if (d.moved) el.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    const d = drag.current;
    const el = ref.current;
    drag.current = null;
    if (!d?.moved || !el) return;
    suppressClick.current = true;
    el.style.cursor = '';
    // Aimante vers le sachet le plus proche du centre.
    const center = el.scrollLeft + el.clientWidth / 2;
    let target = 0; let bestDist = Infinity;
    Array.from(el.children).forEach((c) => {
      const n = c as HTMLElement;
      const mid = n.offsetLeft + n.offsetWidth / 2;
      if (Math.abs(mid - center) < bestDist) { bestDist = Math.abs(mid - center); target = mid - el.clientWidth / 2; }
    });
    el.scrollTo({ left: target, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    if (snapTimer.current) clearTimeout(snapTimer.current);
    snapTimer.current = setTimeout(() => { if (ref.current) ref.current.style.scrollSnapType = ''; }, 400);
  };

  // Un appui sur un sachet voisin le recentre au lieu d'ouvrir la collection.
  const scrollToItem = (i: number) => {
    const el = ref.current;
    const node = el?.children[i] as HTMLElement | undefined;
    if (!el || !node) return;
    suppressClick.current = false;
    el.scrollTo({ left: node.offsetLeft - (el.clientWidth - node.offsetWidth) / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  return (
    <div className="booster-carousel -mx-4 flex min-h-0 flex-1 flex-col">
      <div
        ref={ref}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={(e) => {
          if (suppressClick.current) { e.preventDefault(); e.stopPropagation(); suppressClick.current = false; }
        }}
        onDragStart={(e) => e.preventDefault()}
        className="flex min-h-0 flex-1 cursor-grab select-none snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pt-2 pb-10 no-scrollbar"
        style={{ paddingInline: 'calc(50% - var(--booster-w) / 2)' }}
      >
        {items.map((child, i) => (
          <div
            key={i}
            onClickCapture={(e) => {
              if (i === activeRef.current) return;
              // À la souris, un clic ouvre la collection visée ; le recentrage
              // reste réservé au tactile, où il sert à faire défiler.
              if (lastPointer.current !== 'touch') {
                activeRef.current = i;
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              suppressClick.current = false;
              scrollToItem(i);
            }}
            className="booster-carousel-item w-[var(--booster-w)] shrink-0 snap-center"
          >
            {child}
          </div>
        ))}
      </div>
    </div>
  );
};

export default BoosterCarousel;
