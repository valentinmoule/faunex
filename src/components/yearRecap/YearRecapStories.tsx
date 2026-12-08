import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, Share2, Download } from 'lucide-react';
import { toast } from 'sonner';
import type { YearRecap } from '@/lib/yearRecap';
import { buildSlides, type PioneerItem, type RecapSlide } from './slides';
import { buildRecapImage } from './recapImage';
import { shareImageBlob } from '@/lib/shareCapture';
import { openShareSheet } from '@/lib/shareSheet';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { gridThumbUrl } from '@/lib/imageUrl';

const DURATION = 6500;

interface Props { recap: YearRecap; pioneers: PioneerItem[]; onClose: () => void }

const YearRecapStories = ({ recap, pioneers, onClose }: Props) => {
  const { t, i18n } = useTranslation();
  const { speciesName } = useSpeciesName();
  const slides = useMemo(() => buildSlides(recap, pioneers, t, i18n.language, speciesName), [recap, pioneers, t, i18n.language, speciesName]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const s = slides[index];
  const tag = t('yearRecap.tag', { year: recap.year });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex(i => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, slides.length]);

  const next = () => (index < slides.length - 1 ? setIndex(index + 1) : onClose());
  const prev = () => setIndex(Math.max(0, index - 1));

  const exportSlide = async (download: boolean) => {
    if (busy) return;
    setBusy(true); setPaused(true);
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
    } finally { setBusy(false); setPaused(false); }
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('yearRecap.card.title', { year: recap.year })}
      className="fixed inset-0 z-[200] flex flex-col overflow-hidden select-none"
      style={{ background: s.bg, color: s.fg, transition: 'background-color 500ms ease' }}>
      <RecapDecor slide={s} />
      <div className="relative z-10 px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex gap-1">
          {slides.map((sl, i) => (
            <div key={sl.id} className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: `${s.fg}33` }}>
              <div
                key={i === index ? `run-${index}` : `idle-${i}`}
                className="h-full rounded-full"
                style={{
                  background: s.fg,
                  width: i < index ? '100%' : i > index ? '0%' : undefined,
                  animation: i === index ? `recap-progress ${DURATION}ms linear forwards` : undefined,
                  animationPlayState: paused ? 'paused' : 'running',
                }}
                onAnimationEnd={i === index ? next : undefined}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-display text-sm font-extrabold tracking-tight">{tag}</span>
          <button type="button" onClick={onClose} aria-label={t('yearRecap.close')} className="flex h-10 w-10 items-center justify-center rounded-full">
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="relative z-10 flex-1"
        onPointerDown={() => setPaused(true)}
        onPointerUp={(e) => {
          setPaused(false);
          const { left, width } = e.currentTarget.getBoundingClientRect();
          (e.clientX - left < width * 0.3 ? prev : next)();
        }}
        onPointerLeave={() => setPaused(false)}>
        <SlideBody key={s.id} slide={s} name={speciesName} />
      </div>

      <div className="relative z-10 flex items-center gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-2">
        <button type="button" onClick={() => exportSlide(true)} disabled={busy} aria-label={t('yearRecap.download')}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2" style={{ borderColor: s.fg }}>
          <Download className="h-6 w-6" />
        </button>
        <button type="button" onClick={() => exportSlide(false)} disabled={busy}
          className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full font-display text-base font-bold active:scale-[0.98] transition-transform"
          style={{ background: s.fg, color: s.bg }}>
          <Share2 className="h-5 w-5" /> {t('yearRecap.share')}
        </button>
      </div>
    </div>,
    document.body,
  );
};

const RecapDecor = ({ slide }: { slide: RecapSlide }) => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    <div className="recap-blob absolute -right-24 -top-20 h-80 w-[28rem] rounded-[50%]" style={{ background: slide.accent, opacity: 0.2 }} />
    <div className="recap-blob absolute -bottom-24 -left-24 h-80 w-[30rem] rounded-[50%]" style={{ background: slide.accent, opacity: 0.2, animationDelay: '-4s' }} />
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
  return <>{text.replace(/\d+/g, d => (Number(d) > 1900 && Number(d) < 2100 ? d : String(Math.round(Number(d) * p))))}</>;
};

const CONFETTI_COLORS = ['#b6f36a', '#ffd84d', '#ff6a3d', '#e7b6ff', '#cfe6ff', '#f4f1e6'];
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
const PhotoWall = ({ images }: { images: string[] }) => {
  const rows = [0, 1, 2].map(r => images.filter((_, i) => i % 3 === r)).filter(r => r.length);
  return (
    <div aria-hidden className="recap-pop -mx-16 flex -rotate-6 flex-col gap-3" style={{ animationDelay: '200ms' }}>
      {rows.map((row, r) => {
        const loop = [...row, ...row, ...row, ...row];
        return (
          <div key={r} className="overflow-hidden">
            <div className="recap-marquee flex w-max gap-3"
              style={{ animationDirection: r % 2 ? 'reverse' : 'normal', ['--recap-speed' as string]: `${22 + r * 6}s` }}>
              {loop.map((src, i) => (
                <img key={i} src={gridThumbUrl(src)} alt="" loading="eager" decoding="async"
                  className="h-[17vh] aspect-[3/4] shrink-0 rounded-2xl object-cover shadow-xl" />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Constellation des captures : grille topo, tracé et points qui s'allument. */
const TravelMap = ({ points, accent, fg }: { points: Array<{ x: number; y: number }>; accent: string; fg: string }) => {
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${(p.x * 100).toFixed(1)} ${(p.y * 100).toFixed(1)}`).join(' ');
  const single = points.length === 1 || points.every(p => p.x === points[0].x && p.y === points[0].y);
  return (
    <div aria-hidden className="recap-pop relative mx-auto aspect-square w-full max-w-[19rem]" style={{ animationDelay: '200ms' }}>
      <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
        {[20, 34, 48].map((r, i) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke={fg} strokeOpacity={0.12 - i * 0.02} strokeWidth="0.4" strokeDasharray="1.2 1.6" />)}
        {[25, 50, 75].map(v => <g key={v}><line x1={v} y1="0" x2={v} y2="100" stroke={fg} strokeOpacity="0.06" strokeWidth="0.3" /><line x1="0" y1={v} x2="100" y2={v} stroke={fg} strokeOpacity="0.06" strokeWidth="0.3" /></g>)}
        {single ? (
          [0, 1, 2].map(i => <circle key={i} className="recap-ripple" cx={points[0].x * 100} cy={points[0].y * 100} r="6" fill="none" stroke={accent} strokeWidth="0.6" style={{ animationDelay: `${i * 0.8}s` }} />)
        ) : (
          <path className="recap-trace" d={path} fill="none" stroke={accent} strokeOpacity="0.55" strokeWidth="0.5" strokeLinejoin="round" pathLength={1} />
        )}
        {points.map((p, i) => (
          <circle key={i} className="recap-star" cx={p.x * 100} cy={p.y * 100} r={single ? 2.4 : 1.3} fill={accent}
            style={{ animationDelay: `${300 + (i * 1400) / Math.max(1, points.length)}ms` }} />
        ))}
      </svg>
    </div>
  );
};

const SlideBody = ({ slide: s, name }: { slide: RecapSlide; name: (n: string) => string }) => (
  <div className="relative flex h-full flex-col justify-center gap-5 overflow-hidden px-6 pb-4">
    {s.confetti && <Confetti />}
    <p className="recap-in font-body text-xl font-semibold leading-snug opacity-90">{s.kicker}</p>
    {s.title && <h2 className="recap-in font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight" style={{ animationDelay: '120ms' }}>{s.title}</h2>}
    {s.wall && <PhotoWall images={s.wall} />}
    {s.map && <TravelMap points={s.map} accent={s.accent} fg={s.fg} />}
    {s.photo?.image && (
      <div className="recap-pop mx-auto flex w-full flex-col items-center gap-2" style={{ animationDelay: '260ms' }}>
        <img src={gridThumbUrl(s.photo.image)} alt="" className={`${s.confetti && !s.stats ? 'recap-wiggle ' : ''}${s.stats ? 'h-[26vh]' : 'h-[36vh]'} aspect-[4/5] rounded-[28px] object-cover shadow-2xl`} />
        <p className="text-center font-display text-2xl font-extrabold leading-tight">{name(s.photo.name)}</p>
        {s.photo.scientificName && <p className="text-center text-sm italic opacity-80">{s.photo.scientificName}</p>}
      </div>
    )}
    {s.big && <p className="recap-pop font-display text-[4.5rem] font-extrabold leading-[0.95] tracking-tighter" style={{ animationDelay: '220ms' }}><CountUp text={s.big} /></p>}
    {s.stats && (
      <div className="recap-in grid grid-cols-3 gap-2 text-center" style={{ animationDelay: '200ms' }}>
        {s.stats.map(st => (
          <div key={st.label}><p className="font-display text-5xl font-extrabold"><CountUp text={st.value} /></p><p className="text-sm font-semibold opacity-80">{st.label}</p></div>
        ))}
      </div>
    )}
    {s.chips && (
      <div className="flex flex-wrap gap-2">
        {s.chips.map((c, i) => (
          <span key={c} className="recap-in rounded-full px-4 py-2 text-sm font-bold" style={{ background: s.accent, color: s.bg, animationDelay: `${300 + i * 80}ms` }}>{c}</span>
        ))}
      </div>
    )}
    {s.sub && <p className="recap-in text-lg font-semibold leading-snug opacity-90" style={{ animationDelay: '420ms' }}>{s.sub}</p>}
  </div>
);

export default YearRecapStories;
