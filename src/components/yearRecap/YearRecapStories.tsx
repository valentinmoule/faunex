import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, Share2, Download, Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import type { YearRecap, RecapSpecies } from '@/lib/yearRecap';
import { buildSlides, type PioneerItem, type RecapSlide } from './slides';
import { buildRecapImage } from './recapImage';
import { shareImageBlob } from '@/lib/shareCapture';
import { openShareSheet } from '@/lib/shareSheet';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';

import { Button } from '@/components/ui/button';
import RecapCollectionCard from './RecapCollectionCard';
import CategoryChipIcon from '@/components/CategoryChipIcon';
import { recapMascot, pioneerArt } from './artwork';
import { useRecapMusic } from './useRecapMusic';
// Fichier embarqué : une adresse hébergée n'existe pas dans les apps iOS/Android.
import musicUrl from '@/assets/audio/faunex-recap-celebration.mp3';

const DURATION = 6500;

interface Props { recap: YearRecap; pioneers: PioneerItem[]; onClose: () => void }

const YearRecapStories = ({ recap, pioneers, onClose }: Props) => {
  const { t, i18n } = useTranslation();
  const { speciesName } = useSpeciesName();
  const slides = useMemo(() => buildSlides(recap, pioneers, t, i18n.language, speciesName), [recap, pioneers, t, i18n.language, speciesName]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { muted, toggleMute } = useRecapMusic(musicUrl, paused || sharing);
  const pressStart = useRef(0);
  const [busy, setBusy] = useState(false);
  const s = slides[index];
  const tag = t('yearRecap.tag', { year: recap.year });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || sharing) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex(i => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, slides.length, paused, sharing]);

  const next = () => (index < slides.length - 1 ? setIndex(index + 1) : onClose());
  const prev = () => setIndex(Math.max(0, index - 1));

  const exportSlide = async (download: boolean) => {
    if (busy || sharing) return;
    setBusy(true); setSharing(true);
    try {
      const fileName = `faunex-${recap.year}-${s.id}.png`;
      if (download) {
        const blob = await buildRecapImage(s, tag, speciesName);
        const res = await shareImageBlob(blob, fileName, t('yearRecap.shareText', { year: recap.year }), true);
        if (res === 'downloaded') toast.success(t('yearRecap.saved'));
      } else {
        setBusy(false);
        await openShareSheet({ title: 'Faunex', text: t('yearRecap.shareText', { year: recap.year }), url: 'https://faunex.fr', fileName, image: () => buildRecapImage(s, tag, speciesName) });
      }
    } catch {
      toast.error(t('yearRecap.error'));
    } finally { setBusy(false); setSharing(false); setPaused(false); }
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('yearRecap.card.title', { year: recap.year })}
      data-recap-slide={s.id} data-paused={paused || sharing} className="recap-scene fixed inset-0 z-[200] flex flex-col overflow-hidden select-none"
      style={{ ['--recap-paper' as string]: s.bg, ['--recap-ink' as string]: s.fg, ['--recap-highlight' as string]: s.accent }}>
      <RecapDecor key={s.id} slide={s} />
      <div className="relative z-10 px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex gap-1">
          {slides.map((sl, i) => (
            <div key={sl.id} className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, var(--recap-ink) 20%, transparent)' }}>
              <div
                key={i === index ? `run-${index}` : `idle-${i}`}
                className="h-full rounded-full"
                style={{
                  background: s.fg,
                  width: i < index ? '100%' : i > index ? '0%' : undefined,
                  animation: i === index ? `recap-progress ${DURATION}ms linear forwards` : undefined,
                  animationPlayState: paused || sharing ? 'paused' : 'running',
                }}
                onAnimationEnd={i === index ? next : undefined}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-display text-sm font-extrabold tracking-normal">{tag}</span>
          <div className="flex shrink-0 items-center gap-1">
            <Button variant="ghost" type="button" onClick={toggleMute} aria-label={t(muted ? 'yearRecap.unmute' : 'yearRecap.mute')} title={t(muted ? 'yearRecap.unmute' : 'yearRecap.mute')} aria-pressed={!muted} className="flex h-10 w-10 items-center justify-center rounded-full">
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </Button>
            <Button variant="ghost" type="button" onClick={onClose} aria-label={t('yearRecap.close')} className="flex h-10 w-10 items-center justify-center rounded-full">
              <X className="h-6 w-6" />
            </Button>
          </div>
        </div>
      </div>

      <div className="relative z-10 min-h-0 flex-1"
        onPointerDown={() => { pressStart.current = performance.now(); setPaused(true); }}
        onPointerUp={(e) => {
          setPaused(false);
          if (performance.now() - pressStart.current > 300) return;
          const { left, width } = e.currentTarget.getBoundingClientRect();
          (e.clientX - left < width * 0.3 ? prev : next)();
        }}
        onPointerCancel={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}>
        <SlideBody key={s.id} slide={s} name={speciesName} />
      </div>

      <div className="relative z-10 flex items-center gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-2">
        <Button variant="ghost" type="button" onClick={() => exportSlide(true)} disabled={busy} aria-label={t('yearRecap.download')}
          className="recap-download flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2">
          <Download className="h-6 w-6" />
        </Button>
        <Button variant="ghost" type="button" onClick={() => exportSlide(false)} disabled={busy}
          className="recap-share flex h-14 flex-1 items-center justify-center gap-2 rounded-full font-display text-base font-bold active:scale-[0.98] transition-transform">
          <Share2 className="h-5 w-5" /> {t('yearRecap.share')}
        </Button>
      </div>
    </div>,
    document.body,
  );
};

const RecapDecor = ({ slide }: { slide: RecapSlide }) => (
  <div aria-hidden className="recap-scenery pointer-events-none absolute inset-0">
    <div className="recap-rays" />
    {(slide.id === 'first' || slide.id === 'rarity') && <div className="recap-shutter" />}
    {Array.from({ length: 12 }, (_, i) => <span key={i} className="recap-spark" style={{ left: `${8 + (i * 29) % 84}%`, top: `${12 + (i * 17) % 76}%`, animationDelay: `${i * 130}ms` }}>✦</span>)}
  </div>
);

/** Anime les nombres d'un texte de 0 à leur valeur (« 42 espèces »). */
const CountUp = ({ text, ms = 1200 }: { text: string; ms?: number }) => {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setP(1); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (now: number) => { const k = Math.min(1, (now - t0) / ms); setP(1 - Math.pow(1 - k, 3)); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, ms]);
  return <span className="recap-count-up"><span aria-hidden className="recap-count-measure">{text}</span><span className="recap-count-value">{text.replace(/\d+/g, d => (Number(d) > 1900 && Number(d) < 2100 ? d : String(Math.round(Number(d) * p))))}</span></span>;
};

const CONFETTI_COLORS = ['lime-bg', 'gold-bg', 'coral-bg', 'violet-accent', 'sky-bg', 'cream-bg'].map(t => `var(--recap-${t})`);
const Confetti = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
    {Array.from({ length: 36 }, (_, i) => (
      <span key={i} className="recap-confetti absolute top-0 block rounded-sm"
        style={{
          left: `${(i * 37) % 100}%`, width: 8 + (i % 3) * 3, height: 12 + (i % 4) * 3,
          background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          animationDelay: `${200 + (i % 9) * 90}ms`, ['--recap-fall' as string]: `${2.4 + (i % 5) * 0.35}s`,
        }} />
    ))}
  </div>
);

/** Rubans de photos qui défilent en sens alternés. */
const PhotoWall = ({ images, name }: { images: RecapSpecies[]; name: (n: string) => string }) => {
  const rows = [0, 1, 2].map(r => images.filter((_, i) => i % 3 === r)).filter(r => r.length);
  return (
    <div aria-hidden className="recap-pop -mx-16 flex -rotate-6 flex-col gap-3" style={{ animationDelay: '200ms' }}>
      {rows.map((row, r) => {
        const loop = [...row, ...row, ...row, ...row];
        return (
          <div key={r} className="overflow-hidden">
            <div className="recap-marquee flex w-max gap-3"
              style={{ animationDirection: r % 2 ? 'reverse' : 'normal', ['--recap-speed' as string]: `${22 + r * 6}s` }}>
              {loop.map((species, i) => <RecapCollectionCard key={i} species={species} name={name} frozen />)}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Freeze the bundled animated WebP when the device requests reduced motion. */
export const RecapFox = ({ src }: { src: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setStill(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!still) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      const ctx = canvas.current?.getContext('2d');
      if (cancelled || !ctx) return;
      const scale = Math.min(400 / image.width, 400 / image.height);
      ctx.clearRect(0, 0, 400, 400);
      ctx.drawImage(image, (400 - image.width * scale) / 2, (400 - image.height * scale) / 2, image.width * scale, image.height * scale);
    };
    image.src = src;
    return () => { cancelled = true; };
  }, [src, still]);
  return still ? <canvas ref={canvas} width={400} height={400} aria-hidden className="recap-mascot" /> : <img src={src} alt="" aria-hidden className="recap-mascot recap-pop" />;
};

const SlideBody = ({ slide: s, name }: { slide: RecapSlide; name: (n: string) => string }) => {
  const mascot = recapMascot(s.id);
  return (
    <div className={`recap-body recap-body-${s.id} relative flex h-full flex-col justify-center overflow-hidden px-6 pb-3`}>
      {s.confetti && <Confetti />}
      <p className="recap-in recap-kicker font-body font-semibold leading-snug opacity-90">{s.kicker}</p>
      {s.title && <h2 className="recap-in recap-title font-display font-extrabold leading-[1.05]">{s.title}</h2>}
      {s.pioneers && s.sub && <p className="recap-in recap-sub font-semibold leading-snug opacity-90">{s.sub}</p>}
      {mascot && <RecapFox src={mascot} />}
      {s.wall && <PhotoWall images={s.wall} name={name} />}
      {s.photo?.image && (
        <div className="recap-card-reveal mx-auto flex w-full flex-col items-center gap-2">
          <RecapCollectionCard species={s.photo} name={name} />
        </div>
      )}
      {s.big && <p className="recap-pop recap-number font-display font-extrabold leading-[1.02]"><CountUp text={s.big} /></p>}
      {s.stats && (
        <div className="recap-in grid grid-cols-3 gap-2 text-center">
          {s.stats.map(st => <div key={st.label}><p className="font-display text-4xl font-extrabold"><CountUp text={st.value} /></p><p className="text-sm font-semibold opacity-80">{st.label}</p></div>)}
        </div>
      )}
      {s.categories && <div className="recap-categories grid grid-cols-4 gap-x-3 gap-y-4">
        {s.categories.map((c, i) => <div key={c.category} className="recap-pop flex min-w-0 flex-col items-center gap-1 text-center" style={{ animationDelay: `${200 + i * 90}ms` }}>
          <span className="recap-category-icon overflow-hidden rounded-full"><CategoryChipIcon category={c.category} /></span>
          <span className="text-xs font-bold leading-tight">{c.label}</span><span className="font-display text-xl font-extrabold">{c.count}</span>
        </div>)}
      </div>}
      {s.pioneers && <div className="flex flex-col gap-3">
        {s.pioneers.map((p, i) => <div key={p.label} className="recap-pop flex items-center gap-3" style={{ animationDelay: `${250 + i * 110}ms` }}>
          <div className="relative h-20 w-16 shrink-0">
            {p.image ? <img src={p.image} alt="" className="h-full w-full rounded-lg object-cover" /> : pioneerArt && <img src={pioneerArt} alt="" className="h-full w-full object-contain" />}
            {p.image && pioneerArt && <img src={pioneerArt} alt="" className="absolute -bottom-1 -right-2 h-8 w-8 object-contain" />}
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold leading-tight break-words">{p.label}</p>
            <p className="mt-1 text-sm font-semibold leading-snug">{p.rankLabel}</p>
          </div>
        </div>)}
      </div>}
      {!s.pioneers && s.sub && <p className="recap-in recap-sub font-semibold leading-snug opacity-90">{s.sub}</p>}
    </div>
  );
};

export default YearRecapStories;
