import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Check, RotateCcw, Lock, Sparkles, X } from 'lucide-react';
import HolographicCard from '@/components/HolographicCard';
import RarityBadge from '@/components/RarityBadge';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import { CardEffectLayers } from './CardEffectLayers';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { InlineLoader } from '@/components/InlineLoader';
import { CARD_EFFECTS, effectById, canUseVoucher, hasAttachedEffect, type CardEffectSelection, type EffectCategory, type EffectVoucher } from '@/lib/cardEffects';
import { supabase } from '@/integrations/supabase/client';
import { type AnimalCard } from '@/data/mockData';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { WinnerHoloEffect } from '@/components/social/WinnerHoloEffect';
import { useCardEffects } from '@/hooks/useCardEffects';

interface Props { card: AnimalCard; open: boolean; onClose: () => void; current: CardEffectSelection; winner: boolean; cutoutUrl?: string | null }
export default function EffectGallery({ card, open, onClose, current, winner, cutoutUrl }: Props) {
  const { t } = useTranslation();
  const galleryRef = useRef<HTMLDivElement>(null);
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<EffectCategory>('holographic');
  const [selected, setSelected] = useState<string | null>(current.holographic ?? null);
  const [replay, setReplay] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [earn, setEarn] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const mediaState = useCardEffects(card.id, open);
  const stock = useQuery({ queryKey: ['card-effect-inventory', session?.user.id], enabled: open && !!session,
    queryFn: async () => { const { data, error } = await supabase.rpc('my_card_effect_inventory', { p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); if (error) throw error; return data as EffectVoucher[]; }, staleTime: 30_000 });
  const vouchers = stock.data ?? [];
  const preview = { ...current, [category]: selected ?? undefined };
  const effect = effectById(selected);
  const attached = !!selected && vouchers.some(v => hasAttachedEffect(v, card.id, selected));
  const available = !effect || attached || vouchers.some(v => canUseVoucher(v, effect));
  const unchanged = (current[category] ?? null) === selected;
  const needsDepth = !!effect?.depth && !cutoutUrl;
  const depthBlocked = ['processing','unknown'].includes(mediaState.data?.media?.status ?? '');
  const mutation = useMutation({ mutationFn: async () => {
    const { error } = await supabase.rpc('apply_card_effect', { p_capture: card.id, p_category: category, p_effect: selected });
    if (error) throw error;
    if (effect?.depth && !cutoutUrl && !depthBlocked) {
      setPreparing(true);
      try {
        const result = await supabase.functions.invoke('prepare-card-depth', { body: { captureId: card.id } });
        if (result.error || result.data?.status === 'failed') toast.error(t('cardEffects.depthError'));
        else if (result.data?.status !== 'ready') toast.info(t('cardEffects.depthUnknown'));
      } catch { toast.error(t('cardEffects.depthUnknown')); }
      finally { setPreparing(false); }
    }
  }, onSuccess: async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['card-effects', card.id] }), queryClient.invalidateQueries({ queryKey: ['card-effect-inventory', session?.user.id] })]);
    setConfirm(false); toast.success(t('cardEffects.saved')); onClose();
  }, onError: () => { setConfirm(false); toast.error(t('cardEffects.error')); } });
  const changeCategory = (value: EffectCategory) => { setCategory(value); setSelected(current[value] ?? null); setReplay(v => v + 1); };
  const choose = (value: string | null) => { setSelected(value); setReplay(v => v + 1); };
  const apply = () => { if (!available) { setEarn(true); return; } if (!selected || (attached && !needsDepth)) mutation.mutate(); else setConfirm(true); };
  const free = vouchers.filter(v => !v.consumed_at);
  return <Dialog open={open} onOpenChange={value => { if (!value && !confirm && !mutation.isPending) onClose(); }}>
    <DialogContent ref={galleryRef} className="fx-gallery" overlayClassName="z-[1600]" aria-describedby={undefined} onPointerDownOutside={event => { if (confirm || mutation.isPending) event.preventDefault(); }}>
      <DialogTitle className="sr-only">{t('cardEffects.title')}</DialogTitle>
      <div className="fx-gallery-preview">
        <button type="button" aria-label={t('cardEffects.close')} className="ds-icon-btn fx-gallery-close" disabled={mutation.isPending} onClick={onClose}><X size={20} /></button>
        <HolographicCard key={`${category}-${selected}-${replay}`} rarity={card.rarity} subjectBox={card.subjectBox} customHolo={!!preview.holographic} trackTouch containInteraction
          appearAnimation={preview.appearance ? `fx-appear--${preview.appearance}` : ''}
          className={`fx-preview-card ${winner && !preview.holographic ? 'holo-collector' : ''}`}>
          <div className="relative h-full w-full overflow-hidden rounded-[inherit]">
            <img src={card.image} alt={card.name} className={`h-full w-full object-cover ${cutoutUrl && preview.holographic?.endsWith('depth') ? 'fx-depth-background' : ''}`} draggable={false} />
            <CardEffectLayers effects={preview} cutoutUrl={cutoutUrl} />
            {winner && !preview.holographic && <WinnerHoloEffect />}
            <div className="absolute right-3 top-3 z-20"><RarityBadge rarity={card.rarity} plain /></div>
            <div className="fx-preview-name"><strong>{card.name}</strong>{winner && <CollectorEditionMark className="ml-2" />}<small>{card.scientificName}</small></div>
          </div>
        </HolographicCard>
        <button type="button" className="fx-replay" onClick={() => setReplay(v => v + 1)}><RotateCcw size={14} />{t('cardEffects.replay')}</button>
        {effect?.depth && !cutoutUrl && <p className="fx-depth-hint">{t('cardEffects.depthPreview')}</p>}
      </div>
      <section className="fx-gallery-bank">
        <div className="fx-gallery-heading"><h2 className="ds-subsection">{t('cardEffects.title')}</h2><button type="button" className="text-xs text-primary font-semibold" onClick={() => setEarn(true)}>{t('cardEffects.earnTitle')}</button></div>
        <p className="ds-meta mb-3" aria-live="polite">{t('cardEffects.stock', { style: free.filter(v => v.kind === 'style').length, holo: free.filter(v => v.kind === 'holographic').length })}</p>
        <div className="calm-seg fx-categories" role="tablist" aria-label={t('cardEffects.title')}>
          {(['appearance', 'holographic', 'contour'] as const).map(value => <button key={value} role="tab" aria-selected={category === value} type="button" className="calm-seg-item" data-active={category === value} onClick={() => changeCategory(value)}>{t(`cardEffects.categories.${value}`)}</button>)}
        </div>
        {stock.isLoading ? <InlineLoader label={t('cardEffects.title')} /> : stock.isError ? <div className="py-4"><p>{t('cardEffects.loadError')}</p><Button variant="outline" onClick={() => stock.refetch()}>{t('cardEffects.retry')}</Button></div> :
          <div className="fx-grid" role="group" aria-label={t(`cardEffects.categories.${category}`)}>
            <button type="button" aria-pressed={!selected} onClick={() => choose(null)} className="fx-option"><div className="fx-thumbnail fx-thumbnail--none"><RotateCcw size={24} /></div><span>{t('cardEffects.none')}</span></button>
            {CARD_EFFECTS.filter(e => e.category === category).map(e => {
              const owned = vouchers.some(v => canUseVoucher(v,e) || hasAttachedEffect(v,card.id,e.id));
              const isAttached = vouchers.some(v => hasAttachedEffect(v,card.id,e.id));
              return <button type="button" key={e.id} aria-label={t(`cardEffects.names.${e.id}`)} aria-pressed={selected === e.id} className="fx-option" onClick={() => choose(e.id)}>
                <div className={`fx-thumbnail ${e.category === 'appearance' ? `fx-sample--${e.id}` : ''}`}>
                  <img src={card.image} alt="" loading="lazy" draggable={false} />
                  <CardEffectLayers effects={{ [e.category]: e.id }} />
                  {selected === e.id && <span className="fx-selected"><Check size={14} /></span>}
                  {!owned && <span className="fx-locked"><Lock size={12} /></span>}
                </div>
                <span>{t(`cardEffects.names.${e.id}`)}</span><small>{t(isAttached ? 'cardEffects.attached' : owned ? 'cardEffects.available' : 'cardEffects.locked')}</small>
              </button>;
            })}
          </div>}
      </section>
      <div className="fx-gallery-footer"><Button className="w-full" disabled={stock.isLoading || stock.isError || mutation.isPending || (unchanged && (!needsDepth || depthBlocked))} onClick={apply}><Check size={18} />{t(preparing ? 'cardEffects.preparing' : unchanged && needsDepth ? 'cardEffects.prepare' : available ? 'cardEffects.apply' : 'cardEffects.earnTitle')}</Button></div>
      <ConfirmDialog portalContainer={galleryRef.current} open={confirm} title={t('cardEffects.confirmTitle',{name:t(`cardEffects.names.${selected}`)})}
        description={`${attached ? '' : t('cardEffects.confirmBody')}${effect?.depth ? ` ${t('cardEffects.depthConsent')}` : ''}`} confirmLabel={t(attached ? 'cardEffects.prepare' : 'cardEffects.confirmButton')} busy={mutation.isPending} onConfirm={() => mutation.mutate()} onOpenChange={setConfirm} icon={<Sparkles size={24}/>} />
      <ConfirmDialog portalContainer={galleryRef.current} open={earn} title={t('cardEffects.earnTitle')} description={t('cardEffects.earnBody')} confirmLabel="OK" onConfirm={() => setEarn(false)} onOpenChange={setEarn} />
    </DialogContent>
  </Dialog>;
}
