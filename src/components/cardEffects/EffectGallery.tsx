import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Ban, Check, ChevronRight, Crown, Lock, Sparkles, X } from 'lucide-react';
import HolographicCard from '@/components/HolographicCard';
import RarityBadge from '@/components/RarityBadge';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import { CardEffectLayers } from './CardEffectLayers';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { InlineLoader } from '@/components/InlineLoader';
import { CARD_EFFECTS, cardFrameClass, effectById, canUseVoucher, hasAttachedEffect, type CardEffectSelection, type EffectCategory, type EffectVoucher } from '@/lib/cardEffects';
import { supabase } from '@/integrations/supabase/client';
import { type AnimalCard, normalizeRarity } from '@/data/mockData';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { WinnerHoloEffect } from '@/components/social/WinnerHoloEffect';

interface Props { card: AnimalCard; open: boolean; onClose: () => void; current: CardEffectSelection; winner: boolean }
const FOIL_ALIAS: Record<string, string> = { cosmos: 'holo-silver', sunset: 'holo-illustration-rare' };
export default function EffectGallery({ card, open, onClose, current, winner }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const galleryRef = useRef<HTMLDivElement>(null);
  const { session } = useAuth();
  const { isPremium } = useSubscription(session?.user.id);
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<EffectCategory>('holographic');
  const [selected, setSelected] = useState<string | null>(current.holographic ?? null);
  // Each tap replays the appearance or the light sweep on the preview card.
  const [play, setPlay] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const stock = useQuery({ queryKey: ['card-effect-inventory', session?.user.id], enabled: open && !!session,
    queryFn: async () => { const { data, error } = await supabase.rpc('my_card_effect_inventory', { p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); if (error) throw error; return data as EffectVoucher[]; }, staleTime: 30_000 });
  const vouchers = stock.data ?? [];
  const preview: CardEffectSelection = { ...current, [category]: selected ?? undefined };
  const effect = effectById(selected);
  const attached = !!selected && vouchers.some(v => hasAttachedEffect(v, card.id, selected));
  const available = !effect || isPremium || attached || vouchers.some(v => canUseVoucher(v, effect));
  const unchanged = (current[category] ?? null) === selected;
  const rarityClass = normalizeRarity(card.rarity).replace(/_/g, '-');
  const mutation = useMutation({ mutationFn: async () => {
    const { error } = await supabase.rpc('apply_card_effect', { p_capture: card.id, p_category: category, p_effect: selected });
    if (error) throw error;
  }, onSuccess: async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['card-effects', card.id] }), queryClient.invalidateQueries({ queryKey: ['card-effect-inventory', session?.user.id] })]);
    setConfirm(false); onClose();
  }, onError: () => { setConfirm(false); toast.error(t('cardEffects.error')); } });
  const changeCategory = (value: EffectCategory) => { setCategory(value); setSelected(current[value] ?? null); setPlay(v => v + 1); };
  const choose = (value: string | null) => { setSelected(value); setPlay(v => v + 1); };
  const goToPremium = () => { onClose(); navigate('/premium'); };
  const apply = () => { if (!available) { goToPremium(); return; } if (!selected || isPremium || attached) mutation.mutate(); else setConfirm(true); };
  const free = vouchers.filter(v => !v.consumed_at);
  const tabCount = (value: EffectCategory) => free.filter(v => canUseVoucher(v, { id: '', category: value })).length;
  return <Dialog open={open} onOpenChange={value => { if (!value && !confirm && !mutation.isPending) onClose(); }}>
    <DialogContent ref={galleryRef} className="fx-gallery" overlayClassName="z-[1600]" aria-describedby={undefined} onPointerDownOutside={event => { if (confirm || mutation.isPending) event.preventDefault(); }}>
      <DialogTitle className="sr-only">{t('cardEffects.title')}</DialogTitle>
      <div className="fx-gallery-preview">
        <button type="button" aria-label={t('cardEffects.close')} className="ds-icon-btn fx-gallery-close" disabled={mutation.isPending} onClick={onClose}><X size={20} /></button>
        <HolographicCard key={category === 'appearance' ? `appear-${play}` : 'card'} rarity={card.rarity} holoEffect={preview.holographic ?? (card.isShiny ? 'shiny' : undefined)} trackTouch containInteraction
          showcase={category === 'holographic' ? play : null}
          appearAnimation={category === 'appearance' && preview.appearance ? `fx-appear--${preview.appearance}` : ''}
          className={`fx-preview-card ${winner && !preview.holographic ? 'holo-collector' : ''}`}>
          <div data-testid="fx-preview-frame" className={`relative h-full w-full overflow-hidden rounded-[22px] ${cardFrameClass(rarityClass, preview.contour, winner, !!card.isShiny)}`}>
            <div className="absolute right-3 top-3 z-20"><RarityBadge rarity={card.rarity} plain className="rarity-badge--card" /></div>
            <div className="relative h-full w-full overflow-hidden rounded-[14px]">
              <img src={card.image} alt={card.name} className="h-full w-full object-cover" draggable={false} />
              {category === 'appearance' && <CardEffectLayers effects={{ appearance: preview.appearance }} />}
              {winner && !preview.holographic && <WinnerHoloEffect />}
              <div className="fx-preview-name"><strong>{card.name}</strong>{winner && <CollectorEditionMark className="ml-2" />}<small>{card.scientificName}</small></div>
            </div>
          </div>
        </HolographicCard>
      </div>
      <section className="fx-gallery-bank">
        <div className="fx-gallery-heading"><h2 className="ds-subsection">{t('cardEffects.title')}</h2>
          {isPremium
            ? <p className="fx-premium-status" aria-live="polite"><Crown size={13} aria-hidden="true" />{t('cardEffects.premiumUnlimited')}</p>
            : <button type="button" className="fx-premium-pill" onClick={goToPremium}><Crown size={13} aria-hidden="true" /><span>{t('cardEffects.includedInPremium')}</span><ChevronRight size={13} aria-hidden="true" /></button>}
        </div>
        <div className="calm-seg fx-categories" role="tablist" aria-label={t('cardEffects.title')}>
          {(['appearance', 'holographic', 'contour'] as const).map(value => {
            const count = isPremium ? 0 : tabCount(value);
            return <button key={value} role="tab" aria-selected={category === value} type="button" className="calm-seg-item fx-tab-btn" data-active={category === value} onClick={() => changeCategory(value)}>
              <span>{t(`cardEffects.categories.${value}`)}</span>
              {count > 0 && <span className="fx-tab-count" aria-label={t('cardEffects.tabStock', { count })}>{count}</span>}
            </button>;
          })}
        </div>
        <div className="fx-gallery-scroll">{!isPremium && stock.isLoading ? <InlineLoader label={t('cardEffects.title')} /> : !isPremium && stock.isError ? <div className="py-4"><p>{t('cardEffects.loadError')}</p><Button variant="outline" onClick={() => stock.refetch()}>{t('cardEffects.retry')}</Button></div> :
          <div className="fx-grid" role="group" aria-label={t(`cardEffects.categories.${category}`)}>
            <button type="button" aria-pressed={!selected} onClick={() => choose(null)} className="fx-option">
              {category === 'contour'
                ? <div className={`fx-thumbnail ${cardFrameClass(rarityClass, undefined, false)}`}><img src={card.image} alt="" loading="lazy" draggable={false} /></div>
                : <div className="fx-thumbnail fx-thumbnail--none"><Ban size={24} /></div>}
              <span>{t('cardEffects.none')}</span></button>
            {CARD_EFFECTS.filter(e => e.category === category).map(e => {
              const owned = isPremium || vouchers.some(v => canUseVoucher(v,e) || hasAttachedEffect(v,card.id,e.id));
              const isAttached = !isPremium && vouchers.some(v => hasAttachedEffect(v,card.id,e.id));
              const active = selected === e.id;
              const marks = <>{active && <span className="fx-selected"><Check size={14} /></span>}{!owned && <span className="fx-locked"><Lock size={12} /></span>}</>;
              const photo = <img src={card.image} alt="" loading="lazy" draggable={false} />;
              return <button type="button" key={e.id} aria-label={t(`cardEffects.names.${e.id}`)} aria-pressed={active} className="fx-option" onClick={() => choose(e.id)}>
                {e.category === 'holographic' && <div className={`fx-thumbnail holo-fx ${FOIL_ALIAS[e.id] ?? `holo-fx--${e.id}`}`}>{photo}<div className="holo-shine" /><div className="holo-glare" />{marks}</div>}
                {e.category === 'contour' && <div className={`fx-thumbnail ${cardFrameClass(rarityClass, e.id, false)}`}>{photo}{marks}</div>}
                {e.category === 'appearance' && <div className="fx-thumbnail">{photo}{marks}</div>}
                <span>{t(`cardEffects.names.${e.id}`)}</span><small>{t(isAttached ? 'cardEffects.attached' : owned ? 'cardEffects.available' : 'cardEffects.locked')}</small>
              </button>;
            })}
          </div>}</div>
      </section>
      <div className="fx-gallery-footer"><Button className="w-full" disabled={(!isPremium && (stock.isLoading || stock.isError)) || mutation.isPending || unchanged} onClick={apply}>{available ? <Check size={18} /> : <Crown size={16} />}{t(available ? 'cardEffects.apply' : 'cardEffects.unlockWithPremium')}</Button></div>
      <ConfirmDialog portalContainer={galleryRef.current} open={confirm} title={t('cardEffects.confirmTitle',{name:t(`cardEffects.names.${selected}`)})}
        description={t(`cardEffects.confirmBodyByCategory.${category}`)} confirmLabel={t('cardEffects.confirmButton')} busy={mutation.isPending} onConfirm={() => mutation.mutate()} onOpenChange={setConfirm} icon={<Sparkles size={24}/>} />
    </DialogContent>
  </Dialog>;
}
