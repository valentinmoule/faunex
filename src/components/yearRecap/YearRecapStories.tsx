import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, Share2, Download } from 'lucide-react';
import { toast } from 'sonner';
import type { YearRecap } from '@/lib/yearRecap';
import { buildSlides, type PioneerItem, type RecapSlide } from './slides';
import { buildRecapImage } from './recapImage';
import { shareImageBlob } from '@/lib/shareCapture';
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
      const blob = await buildRecapImage(s, tag, speciesName);
      const res = await shareImageBlob(blob, `faunex-${recap.year}-${s.id}.png`, t('yearRecap.shareText', { year: recap.year }), download);
      if (res === 'downloaded') toast.success(t('yearRecap.saved'));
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

const SlideBody = ({ slide: s, name }: { slide: RecapSlide; name: (n: string) => string }) => (
  <div className="flex h-full flex-col justify-center gap-5 overflow-hidden px-6 pb-4">
    <p className="recap-in font-body text-xl font-semibold leading-snug opacity-90">{s.kicker}</p>
    {s.title && <h2 className="recap-in font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight" style={{ animationDelay: '120ms' }}>{s.title}</h2>}
    {s.photo?.image && (
      <div className="recap-pop mx-auto flex w-full flex-col items-center gap-2" style={{ animationDelay: '260ms' }}>
        <img src={gridThumbUrl(s.photo.image)} alt="" className={`${s.stats ? 'h-[26vh]' : 'h-[36vh]'} aspect-[4/5] rounded-[28px] object-cover shadow-2xl`} />
        <p className="text-center font-display text-2xl font-extrabold leading-tight">{name(s.photo.name)}</p>
        {s.photo.scientificName && <p className="text-center text-sm italic opacity-80">{s.photo.scientificName}</p>}
      </div>
    )}
    {s.big && <p className="recap-pop font-display text-[4.5rem] font-extrabold leading-[0.95] tracking-tighter" style={{ animationDelay: '220ms' }}>{s.big}</p>}
    {s.stats && (
      <div className="recap-in grid grid-cols-3 gap-2 text-center" style={{ animationDelay: '200ms' }}>
        {s.stats.map(st => (
          <div key={st.label}><p className="font-display text-5xl font-extrabold">{st.value}</p><p className="text-sm font-semibold opacity-80">{st.label}</p></div>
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
