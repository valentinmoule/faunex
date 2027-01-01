import { categoryLineIcon } from '@/components/icons/CategoryIcons';
import { FunFactCard } from '@/components/FunFactCard';
import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, type ComponentType } from 'react';
import { avatarThumbUrl } from '@/lib/imageUrl';
import { avatarFallbackStyle } from '@/lib/avatarPalette';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { notifyCaptureInteraction } from '@/lib/notifyCaptureInteraction';
import { Drawer } from 'vaul';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { type AnimalCard, type Rarity, RARITY_LABELS, RARITY_FX, normalizeRarity } from '@/data/mockData';
import { categoryLabel } from '@/lib/bestiary';
import { MapPin, Leaf, UtensilsCrossed, Shield, Sparkles, Heart, MessageCircle, Send, PawPrint, Bird, Fish, Bug, Turtle, Shell, Snail, Waves, Lock, Camera, Pencil, Calendar, StickyNote, Users, ImagePlus, type LucideIcon } from 'lucide-react';
import { FrogIcon } from '@/components/icons/FrogIcon';
import { SpiderIcon } from '@/components/icons/SpiderIcon';
import { fetchCaptureComments } from '@/lib/captureComments';
import { markPermissionOpportunity } from '@/lib/permissionTiming';
import { writeCaptureRows } from '@/lib/captureSession';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import HolographicCard from '@/components/HolographicCard';
import RarityBadge from '@/components/RarityBadge';
import SpeciesNumberBadge from '@/components/SpeciesNumberBadge';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import { WinnerHoloEffect } from '@/components/social/WinnerHoloEffect';
import { useContestWinnerCaptures } from '@/hooks/usePhotoContest';
import { hapticTap } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';
import { toast } from '@/hooks/use-toast';
import { Trash2, Share2, Bookmark, MoreHorizontal } from 'lucide-react';
import { OverflowMenuSheet, type OverflowMenuItem } from '@/components/OverflowMenu';
import { useNavigate } from 'react-router-dom';
import { useFavorites } from '@/hooks/useFavorites';
import { useSpeciesFavorites } from '@/hooks/useSpeciesFavorites';
import { useSubscription } from '@/hooks/useSubscription';
import ExplorerPhotosStrip from '@/components/ExplorerPhotosStrip';
import ShareCaptureSheet from '@/components/ShareCaptureSheet';
import { useSpeciesFinders } from '@/hooks/useSpeciesFinders';
import { useSpeciesFacts, useSpeciesName } from '@/hooks/useSpeciesLocale';
import { PremiumAvatar } from '@/components/PremiumAvatar';
import { CaptureCorrectionDialog } from '@/components/CaptureCorrectionDialog';
import { ScanSearch, Crop as CropIcon } from 'lucide-react';
import CropPhotoDialog from '@/components/capture/CropPhotoDialog';
import { saveCroppedCaptureImage } from '@/lib/captureCrop';
import CaptureLikesSheet from '@/components/CaptureLikesSheet';
import CommentMentionInput from '@/components/CommentMentionInput';
import { Button } from '@/components/ui/button';
import SpeciesNaturalHistory from '@/components/SpeciesNaturalHistory';
import SpeciesCallRow from '@/components/SpeciesCallRow';
import HabitatMap from '@/components/species/HabitatMap';
import SeasonalityGraph from '@/components/species/SeasonalityGraph';
import { FieldSection, FieldStatStrip, IucnScale } from '@/components/species/FieldNotes';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { removeCatalogueEntry } from '@/lib/bestiaryCache';
import SpeciesReportActionDialog, { type ReportActionSource } from '@/components/SpeciesReportActionDialog';
import { Merge, Volume2, GitBranch, PencilLine, Microscope } from 'lucide-react';
import { callLabelKey } from '@/lib/speciesCall';
import { useCatalogueModeration, deleteBestiarySpecies } from '@/hooks/useCatalogueModeration';
import { adjacentCaptureIndex, captureSwipeStep, useCompactPhotoIndicator } from '@/lib/captureNavigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { subscribeCaptureImageUpdates } from '@/lib/captureImageUpdates';
import { useCardEffects } from '@/hooks/useCardEffects';
import EffectGallery from '@/components/cardEffects/EffectGallery';
import ShinyMark from '@/components/ShinyMark';
import { CardEffectLayers } from '@/components/cardEffects/CardEffectLayers';
import { cardFrameClass } from '@/lib/cardEffects';

interface Props {
  card: AnimalCard | null;
  open: boolean;
  onClose: () => void;
  /** Nombre de naturalistes ayant capturé l'espèce (fiche "non découverte" du bestiaire). */
  communityFinders?: number;
  /** Called after the user deleted their own capture, so the parent list can drop it. */
  onDeleted?: (captureId: string, replacement?: AnimalCard) => void;
  /** Mode feed : fiche allégée d'une capture d'explorateur — pas de description, ni d'infos. */
  feedView?: boolean;
  /** Set this own capture as the personal cover of the currently opened collection. */
  onUseCollectionCover?: () => Promise<void>;
  /** Auteur de la capture (mode feed) — en-tête avatar + nom. */
  author?: { id: string; name: string; avatarUrl?: string | null } | null;
  /** Navigation entre les photos d'une même espèce (fournie par le wrapper). */
  photoNav?: PhotoNav;
  /** Explorateur dont on regroupe les photos (par défaut, le compte connecté). */
  ownerId?: string;
  /** Captures visibles dans la grille, dans leur ordre de tri. */
}

interface PhotoNav {
  index: number;
  total: number;
  onSelect: (index: number) => void;
}

interface Comment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  profile?: {
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
  };
}

const rarityGradients: Record<Rarity, string> = {
  common: 'from-[hsl(220,9%,52%)] to-[hsl(220,9%,38%)]',
  uncommon: 'from-[hsl(222,12%,44%)] to-[hsl(222,12%,30%)]',
  rare: 'from-[hsl(225,16%,32%)] to-[hsl(225,16%,20%)]',
  very_rare: 'from-[hsl(230,20%,20%)] to-[hsl(230,22%,10%)]',
  ultra_rare: 'from-[hsl(220,20%,72%)] to-[hsl(220,14%,48%)]',
  illustration_rare: 'from-[hsl(43,90%,60%)] to-[hsl(40,80%,42%)]',
  special_rare: 'from-[hsl(40,95%,55%)] to-[hsl(36,85%,38%)]',
  hyper_rare: 'from-[hsl(42,100%,60%)] to-[hsl(30,95%,40%)]',
};

const rarityBg: Record<Rarity, string> = {
  common: 'bg-rarity-common/15',
  uncommon: 'bg-rarity-uncommon/15',
  rare: 'bg-rarity-rare/15',
  very_rare: 'bg-rarity-very-rare/15',
  ultra_rare: 'bg-rarity-silver/15',
  illustration_rare: 'bg-rarity-gold/15',
  special_rare: 'bg-rarity-gold/15',
  hyper_rare: 'bg-rarity-gold/15',
};

const rarityText: Record<Rarity, string> = {
  common: 'text-rarity-common',
  uncommon: 'text-rarity-uncommon',
  rare: 'text-rarity-rare',
  very_rare: 'text-rarity-very-rare',
  ultra_rare: 'text-rarity-silver',
  illustration_rare: 'text-rarity-gold',
  special_rare: 'text-rarity-gold',
  hyper_rare: 'text-rarity-gold',
};
const getCategoryIcon = categoryLineIcon;

const LockedField = ({ icon, label }: { icon: React.ReactNode; label: string }) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-3.5">
      <div className="text-muted-foreground/60">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-display font-bold uppercase tracking-wider text-muted-foreground/70">{label}</p>
        <p className="text-sm text-muted-foreground/50 italic truncate">{t('capture.detail.toDiscover')}</p>
      </div>
      <Lock className="w-3.5 h-3.5 text-muted-foreground/40" />
    </div>
  );
};


// Game-style sparkle burst positions for the delete animation (percent of card area)
const DELETE_SPARKLES = [
  { x: '18%', y: '22%', size: 14, delay: 100 },
  { x: '62%', y: '14%', size: 10, delay: 125 },
  { x: '82%', y: '38%', size: 16, delay: 115 },
  { x: '40%', y: '34%', size: 12, delay: 145 },
  { x: '10%', y: '55%', size: 12, delay: 130 },
  { x: '55%', y: '52%', size: 18, delay: 100 },
  { x: '78%', y: '70%', size: 12, delay: 150 },
  { x: '30%', y: '68%', size: 16, delay: 120 },
  { x: '66%', y: '86%', size: 14, delay: 135 },
  { x: '14%', y: '84%', size: 10, delay: 155 },
  { x: '48%', y: '78%', size: 10, delay: 165 },
  { x: '88%', y: '58%', size: 10, delay: 140 },
];

const CardDetailSheetInner = ({ card, open, onClose, communityFinders, onDeleted, feedView = false, author, onUseCollectionCover, photoNav }: Props) => {
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const swipeNav = photoNav;
  const detailScrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (detailScrollRef.current) detailScrollRef.current.scrollTop = 0;
  }, [card?.id]);
  const { t, i18n } = useTranslation();
  const { data: contestWinners } = useContestWinnerCaptures();
  const isContestWinner = !!card?.id && !!contestWinners?.has(card.id);
  const { session } = useAuth();
  const { canDeleteSpecies, canMergeSpecies } = useCatalogueModeration(session?.user.id, open);
  const [mergeSource, setMergeSource] = useState<ReportActionSource | null>(null);
  const [adminAction, setAdminAction] = useState<'merge' | 'vernacular' | 'scientific'>('merge');
  const openSpeciesMerge = async (nextAction: 'merge' | 'vernacular' | 'scientific' = 'merge') => {
    if (!card) return;
    // Certaines tuiles viennent de captures sans fiche catalogue : la fonction serveur
    // retrouve la fiche (casse/espaces ignorés) ou la crée avant renommage/fusion.
    const { data: rows, error } = await supabase.rpc('staff_ensure_bestiary_animal', { p_name: card.name, p_scientific: card.scientificName || undefined });
    const data = Array.isArray(rows) ? rows[0] : rows;
    if (error || !data) { toast({ title: t('species.reportsAdmin.errors.STALE_SPECIES'), variant: 'destructive' }); return; }
    setAdminAction(nextAction);
    setMergeSource({ id: data.id, name: data.name, scientific_name: data.scientific_name, reportIds: [] });
  };
  // La fiche (tiroir) et la fenêtre d'action se ferment en même temps : chacune
  // pose un verrou sur la page et l'un peut rester, rendant l'app insensible aux clics.
  const releasePageLock = () => {
    window.setTimeout(() => {
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      document.body.style.pointerEvents = '';
      document.body.style.removeProperty('overflow');
      document.body.removeAttribute('data-scroll-locked');
    }, 450);
  };
  const handleAdminSaved = () => {
    if (adminAction === 'merge' && card) removeCatalogueEntry(card.name);
    onClose();
    releasePageLock();
  };
  const [confirmSpeciesDelete, setConfirmSpeciesDelete] = useState(false);
  const [deletingSpecies, setDeletingSpecies] = useState(false);
  const speciesDeleteBusy = useRef(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const cosmeticState = useCardEffects(card?.id, open);
  const cardEffects = cosmeticState.data?.effects ?? {};
  const isShinyCard = !!card?.isShiny;
  // Le reflet shiny tient lieu de reflet par défaut ; un holographique choisi le remplace sans retirer le statut.
  const holoFx = cardEffects.holographic ?? (isShinyCard ? 'shiny' : undefined);
  const customHolo = !!holoFx;
  useEffect(() => {
    setConfirmSpeciesDelete(false);
    setActionsOpen(false);
    setEffectsOpen(false);
  }, [card?.id, open]);
  const handleSpeciesDelete = async () => {
    if (!card || !canDeleteSpecies || speciesDeleteBusy.current) return;
    speciesDeleteBusy.current = true;
    setDeletingSpecies(true);
    try {
      await deleteBestiarySpecies(card.name, card.scientificName || '');
      setConfirmSpeciesDelete(false);
      onClose();
      releasePageLock();
      toast({ title: t('species.adminDelete.success') });
    } catch {
      toast({ title: t('species.adminDelete.error'), variant: 'destructive' });
    } finally {
      speciesDeleteBusy.current = false;
      setDeletingSpecies(false);
    }
  };
  const speciesDeleteItems: { label: string; icon: JSX.Element; tone: 'default' | 'destructive'; onSelect: () => void }[] = canDeleteSpecies ? [{
    label: t('species.adminDelete.action'),
    icon: <Trash2 className="size-[22px] text-destructive" strokeWidth={1.75} />,
    tone: 'destructive' as const,
    onSelect: () => setConfirmSpeciesDelete(true),
  }] : [];
  if (canMergeSpecies) speciesDeleteItems.unshift({
    label: t('species.reportsAdmin.vernacular'),
    icon: <PencilLine className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
    tone: 'default' as const,
    onSelect: () => { void openSpeciesMerge('vernacular'); },
  }, {
    label: t('species.reportsAdmin.scientific'),
    icon: <Microscope className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
    tone: 'default' as const,
    onSelect: () => { void openSpeciesMerge('scientific'); },
  }, {
    label: t('species.reportsAdmin.merge'),
    icon: <Merge className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
    tone: 'default' as const,
    onSelect: () => { void openSpeciesMerge('merge'); },
  });
  // Nom commun localisé + fiche d'espèce localisée (traduite à la demande, puis cachée).
  const { speciesName } = useSpeciesName();
  const displayName = speciesName(card?.name);
  // En mode feed, la fiche est allégée : pas besoin de charger les infos d'espèce.
  const facts = useSpeciesFacts(
    open && card && !feedView
      ? {
          name: card.name,
          scientificName: card.scientificName,
          description: card.description,
          habitat: card.habitat,
          diet: card.diet,
          funFact: card.funFact,
        }
      : null,
  );

  const navigate = useNavigate();
  const { isFavorite, toggleFavorite } = useFavorites(session?.user?.id);
  const { isSpeciesFavorite, setSpeciesFavorite } = useSpeciesFavorites(session?.user?.id);
  const { isPremium } = useSubscription(session?.user?.id);
  const [savingCover, setSavingCover] = useState(false);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionTarget, setCorrectionTarget] = useState<{ id?: string; name: string; scientificName?: string; image?: string } | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [cropTarget, setCropTarget] = useState<{ id: string; image: string } | null>(null);
  const [imageOverride, setImageOverride] = useState<{ id: string; url: string } | null>(null);
  const cardImage = card && imageOverride?.id === card.id ? imageOverride.url : card?.image;
  const openPhotoCorrection = () => {
    if (!card) return;
    setCorrectionTarget({ id: isOwner ? card.id : undefined, name: card.name, scientificName: card.scientificName, image: isOwner ? cardImage : undefined });
    hapticTap();
    setCorrectionOpen(true);
  };
  const openPhotoCrop = () => {
    if (!card || !cardImage || !isOwner) return;
    hapticTap();
    setCropTarget({ id: card.id, image: cardImage });
  };
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteAnimating, setDeleteAnimating] = useState(false);
  // Snapshot de la carte pour l'animation de disparition : la fiche se ferme
  // (card devient null) avant que l'effet ne soit terminé.
  const [vanishCard, setVanishCard] = useState<{ id: string; image: string | null; rarity: string; name: string } | null>(null);
  const deleteInProgressRef = useRef(false);
  const deleteTimerRef = useRef<number | null>(null);
  const finishDeleteRef = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    if (deleteTimerRef.current !== null) window.clearTimeout(deleteTimerRef.current);
  }, []);
  const [note, setNote] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [location, setLocation] = useState<string | null>(null);
  const [editingLocation, setEditingLocation] = useState(false);
  const [takenAt, setTakenAt] = useState<string | null>(null);
  const [savingDate, setSavingDate] = useState(false);
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<{ label: string; sub: string; coords?: [number, number] }[]>([]);
  const [locLoading, setLocLoading] = useState(false);

  /* Nombre de naturalistes ayant capturé l'espèce : fourni par le parent, sinon chargé ici. */
  const fetchedFinders = useSpeciesFinders(card?.name, open && !feedView && communityFinders === undefined, card?.scientificName);
  const finders = communityFinders ?? fetchedFinders;





  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [likesOpen, setLikesOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentCount, setCommentCount] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [imageFullscreen, setImageFullscreen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // Pinch-to-zoom state for the fullscreen photo
  const [zoom, setZoom] = useState({ scale: 1, x: 0, y: 0 });
  const zoomRef = useRef({
    initialDistance: 0,
    initialScale: 1,
    initialPan: { x: 0, y: 0 },
    initialCenter: { x: 0, y: 0 },
    lastTouch: { x: 0, y: 0 },
    lastTapTime: 0,
    isPinching: false,
    isPanning: false,
  });
  const [zoomInteracting, setZoomInteracting] = useState(false);

  useEffect(() => {
    if (!imageFullscreen) setZoomInteracting(false);
  }, [imageFullscreen]);


  // Close sub-sheets when the detail sheet closes, so they never linger
  // over the next opened card.
  useEffect(() => {
    if (open) return;
    setShareOpen(false);
    setCorrectionOpen(false);
    setLikesOpen(false);
  }, [open]);

  // Reset transient UI state when a new card opens
  useEffect(() => {
    if (!card || !open) return;
    hapticTap();
    setShowComments(false);
    setShareOpen(false);
    setNewComment('');
    setImageFullscreen(false);
    setComments([]);
    setCommentCount(0);
    setLiked(false);
    setLikeCount(0);
    setLikesOpen(false);

    // Preload fullscreen image (usually already in browser cache from grid)
    if (cardImage) {
      const img = new Image();
      img.decoding = 'async';
      img.src = cardImage;
    }
  }, [card, open]);

  // Ownership check + personal note — only the author can edit or delete their capture
  useEffect(() => {
    setIsOwner(false);
    setConfirmDelete(false);
    // Ne pas interrompre l'effet de suppression lorsque la fiche vient de se fermer.
    if (!deleteInProgressRef.current) setDeleteAnimating(false);
    setNote('');
    setNoteDraft('');
    setEditingNote(false);
    setEditingLocation(false);
    setLocQuery('');
    setLocResults([]);
    setLocation(card?.location ?? null);
    setTakenAt(null);
    if (!card || !open || !session?.user) return;
    if (!cardImage || card.id.startsWith('uncaptured-')) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('captures')
        .select('user_id, note, location, taken_at')
        .eq('id', card.id)
        .maybeSingle();
      if (!cancelled && data) {
        setIsOwner((data as any).user_id === session.user.id);
        setNote((data as any).note || '');
        setNoteDraft((data as any).note || '');
        setLocation((data as any).location || null);
        setTakenAt((data as any).taken_at || null);
      }
    })();
    return () => { cancelled = true; };
  }, [card, open, session]);

  // Debounced location search: French communes (with postal code) + worldwide places
  useEffect(() => {
    if (!editingLocation) return;
    const q = locQuery.trim();
    if (q.length < 2) {
      setLocResults([]);
      return;
    }
    let cancelled = false;
    setLocLoading(true);
    const t = setTimeout(async () => {
      try {
        const [frRes, worldRes] = await Promise.allSettled([
          fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&fields=nom,centre,codesPostaux,codeDepartement&boost=population&limit=8`).then(r => r.json()),
          fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=8&accept-language=fr`).then(r => r.json()),
        ]);

        const results: { label: string; sub: string; coords?: [number, number] }[] = [];

        if (frRes.status === 'fulfilled' && Array.isArray(frRes.value)) {
          for (const c of frRes.value) {
            const cp = Array.isArray(c.codesPostaux) && c.codesPostaux.length ? c.codesPostaux[0] : '';
            results.push({
              label: cp ? `${c.nom} (${cp})` : c.nom,
              sub: 'France',
              coords: c.centre?.coordinates,
            });
          }
        }

        if (worldRes.status === 'fulfilled' && Array.isArray(worldRes.value)) {
          for (const p of worldRes.value) {
            const a = p.address || {};
            const city = a.city || a.town || a.village || a.municipality || a.county || p.name;
            if (!city) continue;
            const cp = a.postcode || '';
            const country = a.country || '';
            if (country === 'France' && results.some(r => r.label.startsWith(city))) continue;
            const label = cp ? `${city} (${cp})` : city;
            if (results.some(r => r.label === label && r.sub === country)) continue;
            results.push({
              label,
              sub: [a.state, country].filter(Boolean).join(', ') || country,
              coords: [parseFloat(p.lon), parseFloat(p.lat)],
            });
          }
        }

        if (!cancelled) setLocResults(results.slice(0, 12));
      } catch {
        if (!cancelled) setLocResults([]);
      } finally {
        if (!cancelled) setLocLoading(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [locQuery, editingLocation]);

  const saveLocation = useCallback(async (nom: string | null, coords?: [number, number]) => {
    if (!card || savingLocation) return;
    setSavingLocation(true);
    const payload: { location: string | null; longitude?: number | null; latitude?: number | null } = { location: nom };
    if (coords) {
      payload.longitude = coords[0];
      payload.latitude = coords[1];
    } else if (nom === null) {
      payload.longitude = null;
      payload.latitude = null;
    }
    const { error } = await writeCaptureRows(() => supabase.from('captures').update(payload).eq('id', card.id).select('id'));
    setSavingLocation(false);
    if (error) {
      toast({ title: t('capture.detail.toastLocationNotSaved'), description: t('capture.detail.toastRetry'), variant: 'destructive' });
      return;
    }
    setLocation(nom);
    if (coords) {
      (card as any).latitude = coords[1];
      (card as any).longitude = coords[0];
    } else if (nom === null) {
      (card as any).latitude = null;
      (card as any).longitude = null;
    }
    (card as any).location = nom;
    setEditingLocation(false);
    setLocQuery('');
    setLocResults([]);
    toast({ title: nom ? t('capture.detail.toastLocationUpdated') : t('capture.detail.toastLocationRemoved') });
  }, [card, savingLocation]);

  const saveDate = useCallback(async (value: string) => {
    if (!card || savingDate || !value) return;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d, 12, 0, 0);
    if (Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 86400000) return;
    setSavingDate(true);
    const iso = date.toISOString();
    const { error } = await writeCaptureRows(() => supabase.from('captures').update({ taken_at: iso }).eq('id', card.id).select('id'));
    setSavingDate(false);
    if (error) {
      toast({ title: t('capture.detail.toastDateNotSaved'), description: t('capture.detail.toastRetry'), variant: 'destructive' });
      return;
    }
    setTakenAt(iso);
    toast({ title: t('capture.detail.toastDateUpdated') });
  }, [card, savingDate]);

  const saveNote = useCallback(async () => {
    if (!card || savingNote) return;
    const clean = noteDraft.trim().slice(0, 500);
    setSavingNote(true);
    const { error } = await writeCaptureRows(() => supabase.from('captures').update({ note: clean || null }).eq('id', card.id).select('id'));
    setSavingNote(false);
    if (error) {
      toast({ title: t('capture.detail.toastNoteNotSaved'), description: t('capture.detail.toastRetry'), variant: 'destructive' });
      return;
    }
    setNote(clean);
    setNoteDraft(clean);
    setEditingNote(false);
    toast({ title: clean ? t('capture.detail.toastNoteSaved') : t('capture.detail.toastNoteDeleted') });
  }, [card, noteDraft, savingNote]);

  const handleDelete = useCallback(async () => {
    if (!card || deleteInProgressRef.current) return;
    deleteInProgressRef.current = true;
    setDeleting(true);
    setConfirmDelete(false);
    hapticTap();

    const snapshot = { id: card.id, image: cardImage, rarity: card.rarity, name: displayName };
    const { error } = await writeCaptureRows(() => supabase.from('captures').delete().eq('id', card.id).select('id'));
    setDeleting(false);
    if (error) {
      deleteInProgressRef.current = false;
      toast({ title: t('capture.detail.toastDeleteImpossible'), description: t('capture.detail.toastRetry'), variant: 'destructive' });
      return;
    }

    // Plusieurs photos : on reste sur la fiche, la photo suivante prend la place.
    if (photoNav && photoNav.total > 1) {
      onDeleted?.(snapshot.id);
      deleteInProgressRef.current = false;
      return;
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // La fiche se ferme d'abord, puis la carte disparaît avec des scintillements.
    onClose();
    if (reduceMotion) {
      onDeleted?.(snapshot.id);
      deleteInProgressRef.current = false;
      return;
    }
    setVanishCard(snapshot);
    setDeleteAnimating(true);
    // Retire immédiatement la vraie tuile sous l'overlay. L'animation garde son
    // snapshot visible, donc la grille est déjà dans son état final lorsqu'il
    // disparaît et ne peut pas réafficher la carte pendant une frame.
    onDeleted?.(snapshot.id);
    const finish = () => {
      if (!deleteInProgressRef.current) return;
      if (deleteTimerRef.current !== null) window.clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
      finishDeleteRef.current = null;
      setDeleteAnimating(false);
      setVanishCard(null);
      deleteInProgressRef.current = false;
    };
    finishDeleteRef.current = finish;
    // Fallback if animationend is unavailable (background tab or interrupted animation).
    deleteTimerRef.current = window.setTimeout(finish, 700);
  }, [card, displayName, onDeleted, onClose, photoNav]);

  // Escape closes the delete confirmation
  useEffect(() => {
    if (!confirmDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) setConfirmDelete(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmDelete, deleting]);




  // Reset pinch-zoom when entering/leaving fullscreen so the photo always starts at 1x.
  useEffect(() => {
    if (imageFullscreen) {
      setZoom({ scale: 1, x: 0, y: 0 });
      zoomRef.current.isPinching = false;
      zoomRef.current.isPanning = false;
      zoomRef.current.lastTapTime = 0;
    }
  }, [imageFullscreen]);

  // Likes and comment counts start with the sheet: waiting for idle time delayed them behind the opening animation
  useEffect(() => {
    if (!card || !open || !session?.user) return;
    let cancelled = false;
    void Promise.all([
      supabase.from('feed_likes').select('id').eq('user_id', session.user.id).eq('capture_id', card.id).limit(1),
      supabase.from('feed_likes').select('id', { count: 'exact', head: true }).eq('capture_id', card.id),
      supabase.from('feed_comments').select('id', { count: 'exact', head: true }).eq('capture_id', card.id),
    ]).then(([myLike, allLikes, commentsCount]) => {
      if (cancelled) return;
      setLiked(((myLike as any).data || []).length > 0);
      setLikeCount((allLikes as any).count || 0);
      setCommentCount((commentsCount as any).count || 0);
    });
    return () => { cancelled = true; };
  }, [card, open, session]);

  // Fetch full comments only when the comments panel is opened
  useEffect(() => {
    if (!card || !open || !showComments) return;
    let cancelled = false;
    void fetchCaptureComments(card.id).then(rows => {
      if (cancelled || !rows) return;
      setComments(rows);
      setCommentCount(rows.length);
    });
    return () => { cancelled = true; };
  }, [card, open, showComments]);

  const [likePop, setLikePop] = useState(false);
  const handleLike = useCallback(async () => {
    if (!session?.user || !card) return;
    const wasLiked = liked;
    hapticTap();
    if (!wasLiked) { playSfx('like'); setLikePop(true); }
    setLiked(!wasLiked);
    setLikeCount(prev => prev + (wasLiked ? -1 : 1));

    if (wasLiked) {
      await supabase.from('feed_likes').delete().eq('user_id', session.user.id).eq('capture_id', card.id);
    } else {
      await supabase.from('feed_likes').insert({ user_id: session.user.id, capture_id: card.id });
      notifyCaptureInteraction(card.id, session.user.id, 'like');
    }
  }, [session, card, liked]);

  const handleSubmitComment = useCallback(async () => {
    if (!session?.user || !card || !newComment.trim() || submitting) return;
    setSubmitting(true);
    const { data: savedComment, error } = await supabase.from('feed_comments').insert({
      user_id: session.user.id,
      capture_id: card.id,
      content: newComment.trim(),
    }).select('id').single();
    if (!error) {
      notifyCaptureInteraction(card.id, session.user.id, 'comment', savedComment?.id);
      markPermissionOpportunity();
      setNewComment('');
      const rows = await fetchCaptureComments(card.id);
      if (rows && rows.length > 0) {
        setComments(rows);
        setCommentCount(rows.length);
      }
    }
    setSubmitting(false);
  }, [session, card, newComment, submitting]);

  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t('capture.detail.timeAgoNow');
    if (mins < 60) return t('capture.detail.timeAgoMin', { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t('capture.detail.timeAgoHour', { count: hours });
    return t('capture.detail.timeAgoDay', { count: Math.floor(hours / 24) });
  };

  // Pinch-to-zoom helpers for the fullscreen photo
  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };
  const getTouchCenter = (touches: React.TouchList) => ({
    x: (touches[0].clientX + touches[1].clientX) / 2,
    y: (touches[0].clientY + touches[1].clientY) / 2,
  });
  const clampScale = (s: number) => Math.min(4, Math.max(1, s));
  const resetZoom = useCallback(() => {
    setZoom({ scale: 1, x: 0, y: 0 });
  }, []);

  const openFullscreenImage = useCallback(() => {
    setImageFullscreen(true);
  }, []);

  const handleFullscreenTouchStart = useCallback((e: React.TouchEvent) => {
    if (!card?.image) return;
    setZoomInteracting(true);

    const now = Date.now();
    const z = zoomRef.current;

    // Double-tap detection (single quick tap)
    if (e.touches.length === 1) {
      if (now - z.lastTapTime < 300) {
        e.preventDefault();
        if (zoom.scale > 1.05) {
          resetZoom();
        } else {
          // Zoom to 2.5x centered on tap point
          const rect = e.currentTarget.getBoundingClientRect();
          const tapX = e.touches[0].clientX - rect.left - rect.width / 2;
          const tapY = e.touches[0].clientY - rect.top - rect.height / 2;
          setZoom({ scale: 2.5, x: -tapX * 0.6, y: -tapY * 0.6 });
        }
        z.lastTapTime = 0;
        return;
      }
      z.lastTapTime = now;
    }

    if (e.touches.length === 2) {
      z.isPinching = true;
      z.initialDistance = getTouchDistance(e.touches);
      z.initialScale = zoom.scale;
      z.initialCenter = getTouchCenter(e.touches);
    } else if (e.touches.length === 1 && zoom.scale > 1.05) {
      z.isPanning = true;
      z.initialPan = { x: zoom.x, y: zoom.y };
      z.lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  }, [card?.image, zoom.scale, zoom.x, zoom.y, resetZoom]);

  const handleFullscreenTouchMove = useCallback((e: React.TouchEvent) => {

    const z = zoomRef.current;
    if (e.touches.length === 2 && z.isPinching) {
      e.preventDefault();
      const newDistance = getTouchDistance(e.touches);
      const ratio = newDistance / z.initialDistance;
      const newScale = clampScale(z.initialScale * ratio);
      setZoom(prev => ({ ...prev, scale: newScale }));
    } else if (e.touches.length === 1 && z.isPanning && zoom.scale > 1.05) {
      e.preventDefault();
      const touch = e.touches[0];
      const dx = touch.clientX - z.lastTouch.x;
      const dy = touch.clientY - z.lastTouch.y;
      z.lastTouch = { x: touch.clientX, y: touch.clientY };
      setZoom(prev => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
    }
  }, [zoom.scale]);

  const handleFullscreenTouchEnd = useCallback(() => {
    const z = zoomRef.current;
    z.isPinching = false;
    z.isPanning = false;
    setZoomInteracting(false);
    setZoom(prev => {
      if (prev.scale < 1.05) return { scale: 1, x: 0, y: 0 };
      return { ...prev, scale: clampScale(prev.scale) };
    });
  }, []);

  const handleShare = useCallback(() => {
    if (!card?.image) return;
    setShareOpen(true);
  }, [card]);

  // Effet de disparition : rendu même quand la fiche est fermée (card null),
  // pour que la carte scintille au-dessus de la grille avant de disparaître.
  const vanishOverlay = deleteAnimating && vanishCard ? createPortal((
    <div aria-hidden className="delete-vanish-stage">
      <div
        className={`delete-vanish-card holo-frame holo-frame--${normalizeRarity(vanishCard.rarity).replace(/_/g, '-')}`}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === 'delete-card-vanish') finishDeleteRef.current?.();
        }}
      >
        {vanishCard.image ? (
          <img src={vanishCard.image} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-muted" />
        )}
        <div className="delete-vanish-shade" />
        <span className="delete-vanish-name">{vanishCard.name}</span>
      </div>
      <div className="delete-sparkles">
        {DELETE_SPARKLES.map((s, i) => (
          <span
            key={i}
            className="delete-sparkle"
            style={{ left: s.x, top: s.y, ['--s' as any]: `${s.size}px`, ['--d' as any]: `${s.delay}ms` }}
          />
        ))}
      </div>
    </div>
  ), document.body) : null;

  if (!card) return vanishOverlay;


  const isUncaptured = !cardImage || card.id.startsWith('uncaptured-');
  // Favori : marque-page d'une capture, ou espèce mise en favori (même non capturée).
  const cardIsFavorite = isUncaptured
    ? isSpeciesFavorite(card.name)
    : isFavorite(card.id) || isSpeciesFavorite(card.name);
  const toggleCardFavorite = () => {
    if (isUncaptured) {
      void setSpeciesFavorite(card.name, !cardIsFavorite);
      return;
    }
    if (!cardIsFavorite) {
      void toggleFavorite(card.id);
      return;
    }
    if (isFavorite(card.id)) void toggleFavorite(card.id);
    if (isSpeciesFavorite(card.name)) void setSpeciesFavorite(card.name, false);
  };
  const normalizedRarity = normalizeRarity(card.rarity);
  const cardFx = RARITY_FX[normalizedRarity];
  const isGold = !isUncaptured && cardFx === 'gold';
  const isSilver = !isUncaptured && cardFx === 'silver';
  const effectiveDate = takenAt || card?.discoveredAt || null;
  const dateInputValue = effectiveDate ? (() => { const d = new Date(effectiveDate); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })() : '';
  const todayInput = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  const captureDate = effectiveDate
    ? new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(effectiveDate))
    : null;
  const isRare = !isUncaptured && cardFx === 'ink' && (normalizedRarity === 'rare' || normalizedRarity === 'very_rare');
  const heroFamily = normalizedRarity.replace(/_/g, '-');
  const heroClass = `detail-hero-${heroFamily}`;
  const photoBackdrop = !isUncaptured && Boolean(cardImage);
  const isShiny = isSilver || isGold;

  const detailAppearClass = isGold
    ? 'animate-card-appear-gold'
    : isSilver
    ? 'animate-card-appear-silver'
    : isRare
    ? 'animate-card-appear-rare'
    : '';

  const actionMenuItems: OverflowMenuItem[] = isUncaptured
    ? [
        {
          label: t('species.report.action'),
          icon: <ScanSearch className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
          onSelect: openPhotoCorrection,
        },
        ...speciesDeleteItems,
      ]
    : [
        ...(cardImage ? [{
          label: t('capture.detail.share'),
          icon: <Share2 className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
          onSelect: () => { hapticTap(); handleShare(); },
        }] : []),
        ...(isOwner && cardImage ? [{
          label: t('cardEffects.action'),
          icon: <Sparkles className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
          onSelect: () => { hapticTap(); setEffectsOpen(true); },
        }, {
          label: t('capture.crop.action'),
          icon: <CropIcon className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
          onSelect: openPhotoCrop,
        }] : []),
        ...(session ? [{
          label: t(isOwner ? 'capture.correction.title' : 'species.report.action'),
          icon: <ScanSearch className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
          onSelect: openPhotoCorrection,
        }] : []),
        ...(isOwner ? [
          {
            label: t('capture.detail.deleteCapture'),
            icon: <Trash2 className="size-[22px] text-muted-foreground" strokeWidth={1.75} />,
            onSelect: () => { hapticTap(); setConfirmDelete(true); },
          },
        ] : []),
        ...speciesDeleteItems,
      ];

  return (
    <>
      <Drawer.Root open={open && !correctionOpen && !effectsOpen} onOpenChange={(isOpen) => !isOpen && !effectsOpen && !actionsOpen && !correctionOpen && !mergeSource && !confirmSpeciesDelete && !deleteInProgressRef.current && onClose()}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-[1300] bg-black/80" />
          <Drawer.Content
            onPointerDownOutside={(event) => {
              // Les fenêtres admin (renommer/fusionner/supprimer) sont hors du tiroir : un clic dedans ne doit pas le fermer.
              if (effectsOpen || actionsOpen || confirmDelete || mergeSource || confirmSpeciesDelete || deleteInProgressRef.current) event.preventDefault();
            }}
            onInteractOutside={(event) => {
              if (effectsOpen || actionsOpen || confirmDelete || mergeSource || confirmSpeciesDelete || deleteInProgressRef.current) event.preventDefault();
            }}
            className={`fixed inset-x-0 bottom-0 z-[1300] rounded-t-3xl border-0 outline-none overflow-hidden bg-background ${feedView ? 'max-h-[92dvh] flex flex-col' : 'h-[92vh]'}`}
          >
            <Drawer.Title className="sr-only">{displayName}</Drawer.Title>
            {/* Handle + close: absolute over content */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1301] w-12 h-1.5 rounded-full bg-white/40" />
            <button
              onClick={onClose}
              className="absolute top-3 right-3 z-[1301] w-9 h-9 rounded-full bg-foreground/20 backdrop-blur-md flex items-center justify-center hover:bg-foreground/30 transition-colors"
            >
              <span className="text-white text-lg font-light leading-none">✕</span>
            </button>
            <div ref={detailScrollRef} className={`detail-sheet-scroll w-full min-w-0 overflow-x-hidden overflow-y-auto ${feedView ? 'flex-1 min-h-0' : 'h-full'}`}>
          <div className={`relative overflow-hidden ${photoBackdrop ? '' : heroClass}`} style={{ zIndex: 0 }}>
            {photoBackdrop && (
              <>
                <div
                  aria-hidden
                  className="detail-photo-backdrop"
                  style={{ backgroundImage: `url("${cardImage}")` }}
                />
                <div aria-hidden className={`detail-photo-veil ${isShinyCard ? 'detail-photo-veil--shiny' : heroClass}`} />
                {isShinyCard && <div aria-hidden className="detail-shiny-aura" />}
              </>
            )}
            
            
            <div
              className="relative z-10 pt-14 px-6 pb-0"
              onTouchStart={swipeNav && swipeNav.total > 1 ? (e) => {
                swiped.current = false;
                const touch = e.touches.length === 1 ? e.touches[0] : undefined;
                swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
              } : undefined}
              onTouchMove={swipeNav && swipeNav.total > 1 ? (e) => {
                if (e.touches.length !== 1) swipeStart.current = null;
                const start = swipeStart.current;
                const touch = e.touches[0];
                if (start && touch && captureSwipeStep(touch.clientX - start.x, touch.clientY - start.y)) swiped.current = true;
              } : undefined}
              onTouchCancel={() => { swipeStart.current = null; }}
              onTouchEnd={swipeNav && swipeNav.total > 1 ? (e) => {
                const start = swipeStart.current; swipeStart.current = null;
                if (!start) return;
                const t1 = e.changedTouches[0];
                if (!t1) return;
                const step = captureSwipeStep(t1.clientX - start.x, t1.clientY - start.y);
                if (!step) return;
                swiped.current = true;
                const next = adjacentCaptureIndex(swipeNav.index, swipeNav.total, step);
                if (next !== null) { hapticTap(); swipeNav.onSelect(next); }
              } : undefined}
            >
              <HolographicCard
                key={card.id}
                rarity={card.rarity}
                appearAnimation={cardEffects.appearance ? `fx-appear--${cardEffects.appearance}` : detailAppearClass}
                onTap={cardImage ? () => {
                  if (swiped.current) { swiped.current = false; return; }
                  openFullscreenImage();
                } : undefined}
                subjectBox={card.subjectBox}
                noHolo={isUncaptured}
                trackTouch={isContestWinner || customHolo}
                holoEffect={holoFx}
                className={`relative mx-auto max-w-[280px] aspect-[4/5] rounded-[1.25rem] ${cardImage ? 'cursor-pointer' : ''} ${isContestWinner && !customHolo ? 'holo-collector' : ''}`}
                style={{ ['--holo-radius' as any]: '1.25rem' }}

              >
                <div
                  className={`relative w-full h-full rounded-[1.25rem] overflow-hidden ${cardFrameClass(normalizeRarity(card.rarity).replace(/_/g, '-'), cardEffects.contour, isContestWinner, isShinyCard)} transition-[transform,opacity,filter] duration-[420ms] ease-in ${deleteAnimating ? 'scale-[0.72] opacity-0 blur-sm translate-y-5' : ''}`}
                  style={deleteAnimating ? { transitionDelay: '180ms' } : undefined}
                >
                  {/* Pastille de rareté sur la carte */}
                  <div className="absolute top-[14px] right-[14px] z-20 pointer-events-none">
                    <RarityBadge rarity={card.rarity} plain className="rarity-badge--card" />
                  </div>
                  {/* Numéro d'espèce en haut à gauche */}
                  <div className="absolute top-[14px] left-[14px] z-20 pointer-events-none">
                    <SpeciesNumberBadge speciesNumber={card.speciesNumber} category={card.category} />
                  </div>

                  <div className="relative w-full h-full rounded-[11px] overflow-hidden">

                    {cardImage ? (
                      <img src={cardImage} alt={displayName} loading="eager" decoding="async" fetchpriority="high" className={`w-full h-full object-cover pointer-events-none select-none`} draggable={false} />
                    ) : (
                      (() => {
                        const CatIcon = getCategoryIcon(card.category);
                        return (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-muted/40 via-muted/70 to-muted/90">
                            <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, hsl(var(--background)) 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
                            <div className="relative z-10 mb-6">
                              <CatIcon className="w-16 h-16 text-white drop-shadow-sm" strokeWidth={2} />
                            </div>
                            <div className="relative z-10 space-y-1.5 max-w-[240px]">
                              <p className="text-xl font-display font-bold text-white tracking-tight drop-shadow-md">
                                {t('capture.detail.undiscoveredTitle')}
                              </p>
                              <p className="text-sm font-body text-white/85 leading-relaxed drop-shadow-sm">
                                {t('capture.detail.undiscoveredBody')}
                              </p>
                            </div>
                          </div>
                        );
                      })()
                    )}
                    {/* Glass shimmer overlay on image */}
                    {cardImage && !isContestWinner && !customHolo && isGold && <div className="detail-gold-glass" />}
                    {cardImage && !isContestWinner && !customHolo && isSilver && <div className="detail-silver-glass" />}
                    {cardImage && !isContestWinner && !customHolo && isRare && <div className="detail-rare-glass" />}
                    {/* Édition collector : calques originaux du package fourni */}
                    {cardImage && <CardEffectLayers effects={cardEffects} />}
                    {isContestWinner && !customHolo && cardImage && <WinnerHoloEffect />}
                    {isShinyCard && cardImage && <div aria-hidden className="shiny-inner-line" />}
                    {/* Name overlay bottom-left */}
                    <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none p-3 pr-4 pt-10 bg-gradient-to-t from-black/75 via-black/35 to-transparent">
                      <h3 className="text-white font-display font-bold text-base leading-tight drop-shadow-md">
                        {displayName}
                        {isShinyCard && <ShinyMark className="ml-1.5 text-sm align-middle" />}
                        {isContestWinner && <CollectorEditionMark className="ml-1.5 text-sm align-middle" />}
                      </h3>
                      {card.scientificName && (
                        <p className="text-white/85 text-[11px] italic font-body leading-tight mt-0.5 drop-shadow">{card.scientificName}</p>
                      )}
                    </div>
                  </div>
                </div>
              </HolographicCard>
            </div>

            {photoNav && photoNav.total > 1 ? (
              <div className="relative z-10 flex flex-col items-center gap-1.5 px-6 pt-3 pb-10">
                {useCompactPhotoIndicator(photoNav.total) ? (
                  <div className="flex items-center gap-2" role="group" aria-label={t('capture.detail.photos', { count: photoNav.total })}>
                    <button
                      type="button"
                      disabled={photoNav.index === 0}
                      aria-label={t('capture.detail.prevPhoto')}
                      onClick={() => {
                        const prev = adjacentCaptureIndex(photoNav.index, photoNav.total, -1);
                        if (prev !== null) { hapticTap(); photoNav.onSelect(prev); }
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/10 disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span
                      className="min-w-[3.75rem] rounded-full bg-foreground/10 px-3 py-1 text-center text-xs font-display font-bold tabular-nums text-foreground"
                      aria-live="polite"
                    >
                      {photoNav.index + 1} / {photoNav.total}
                    </span>
                    <button
                      type="button"
                      disabled={photoNav.index >= photoNav.total - 1}
                      aria-label={t('capture.detail.nextPhoto')}
                      onClick={() => {
                        const next = adjacentCaptureIndex(photoNav.index, photoNav.total, 1);
                        if (next !== null) { hapticTap(); photoNav.onSelect(next); }
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/10 disabled:opacity-30"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5" role="tablist" aria-label={t('capture.detail.photos', { count: photoNav.total })}>
                      {Array.from({ length: photoNav.total }).map((_, i) => (
                        <button
                          key={i}
                          role="tab"
                          aria-selected={i === photoNav.index}
                          aria-label={t('capture.detail.photoN', { n: i + 1, total: photoNav.total })}
                          onClick={() => photoNav.onSelect(i)}
                          className={`h-2 rounded-full transition-all duration-300 ${i === photoNav.index ? 'w-5 bg-primary' : 'w-2 bg-foreground/25'}`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-display font-semibold text-muted-foreground">
                      {t('capture.detail.photoN', { n: photoNav.index + 1, total: photoNav.total })}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div className="relative z-10 text-center px-6 pt-2 pb-14" />
            )}

          </div>


          {/* Card Body */}
          <div className="relative -mt-8 bg-background rounded-t-3xl px-5 pb-10 pt-5 space-y-5">
            {isUncaptured && session && (
              <div className="flex items-center justify-center gap-5">
                <button
                  onClick={() => { hapticTap(); toggleCardFavorite(); }}
                  aria-pressed={cardIsFavorite}
                  aria-label={t('capture.detail.favorite')}
                  title={t('capture.detail.favorite')}
                  className="relative flex items-center py-2.5 before:absolute before:-inset-2.5 before:content-[''] group"
                >
                  <Bookmark className={`w-6 h-6 transition-all ${cardIsFavorite ? 'fill-chip-favorites text-chip-favorites scale-110' : 'text-muted-foreground group-hover:text-chip-favorites'}`} />
                </button>
                <button
                  type="button"
                  aria-label={t('common.moreActions')}
                  aria-haspopup="menu"
                  aria-expanded={actionsOpen}
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    hapticTap();
                    setActionsOpen(true);
                  }}
                  className="relative flex items-center py-2.5 before:absolute before:-inset-2.5 before:content-[''] group"
                >
                  <MoreHorizontal className="w-6 h-6 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Ligne auteur + actions : auteur à gauche, boutons à droite */}
            {!isUncaptured && (
              <div className={`flex items-center gap-3 ${feedView && author ? 'justify-between' : 'justify-center'}`}>
                {feedView && author && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      onClick={() => { onClose(); navigate(`/explorer/${author.id}/collection`); }}
                      aria-label={t('capture.detail.viewProfile', { defaultValue: author.name })}
                    >
                      <PremiumAvatar avatarUrl={author.avatarUrl ?? undefined} name={author.name} size="md" />
                    </button>
                    <button
                      onClick={() => { onClose(); navigate(`/explorer/${author.id}/collection`); }}
                      className="text-sm font-display font-semibold text-foreground truncate hover:underline"
                    >
                      {author.name}
                    </button>
                  </div>
                )}
                <div className={`flex items-center gap-3 flex-wrap ${feedView && author ? '' : 'flex-1'}`}>
                <div className="flex items-center">
                <Button variant="ghost"
                  onClick={handleLike}
                  aria-pressed={liked}
                  aria-label={t('capture.detail.like')}
                  title={t('capture.detail.like')}
                  className="group h-10 w-8 rounded-none p-0 hover:bg-transparent [&_svg]:size-6"
                >
                  <Heart onAnimationEnd={() => setLikePop(false)} className={`w-6 h-6 transition-all ${liked ? 'fill-destructive text-destructive scale-110' : 'text-muted-foreground group-hover:text-destructive'} ${liked && likePop ? 'heart-pop' : ''}`} />
                </Button>
                  {likeCount > 0 && (
                    <Button variant="ghost" onClick={() => { hapticTap(); setLikesOpen(true); }} aria-label={t('capture.detail.viewLikes', { count: likeCount })} className={`h-10 rounded-none px-1 text-sm font-display font-semibold hover:bg-transparent ${liked ? 'text-destructive' : 'text-muted-foreground'}`}>{likeCount}</Button>
                  )}
                </div>
                <button
                  onClick={() => setShowComments(!showComments)}
                  aria-expanded={showComments}
                  aria-label={t('capture.detail.comments')}
                  title={t('capture.detail.comments')}
                  className="relative flex items-center gap-2 py-2.5 before:absolute before:-inset-2.5 before:content-[''] group"
                >
                  <MessageCircle className={`w-6 h-6 transition-colors ${showComments ? 'text-primary fill-primary/20' : 'text-muted-foreground group-hover:text-primary'}`} />
                  {commentCount > 0 && (
                    <span className={`text-sm font-display font-semibold ${showComments ? 'text-primary' : 'text-muted-foreground'}`}>{commentCount}</span>
                  )}
                </button>
                {isOwner && (
                  <button
                    onClick={() => {
                      hapticTap();
                      toggleCardFavorite();
                    }}
                    aria-pressed={cardIsFavorite}
                    aria-label={t('capture.detail.favorite')}
                    title={t('capture.detail.favorite')}
                    className="relative flex items-center py-2.5 before:absolute before:-inset-2.5 before:content-[''] group"
                  >
                    <Bookmark className={`w-6 h-6 transition-all ${cardIsFavorite ? 'fill-chip-favorites text-chip-favorites scale-110' : 'text-muted-foreground group-hover:text-chip-favorites'}`} />
                  </button>
                )}
                {onUseCollectionCover && isOwner && cardImage && (
                  <button
                    onClick={async () => {
                      if (savingCover) return;
                      hapticTap();
                      setSavingCover(true);
                      try { await onUseCollectionCover(); }
                      finally { setSavingCover(false); }
                    }}
                    disabled={savingCover}
                    aria-label={t('bestiary.customCollections.useAsCover')}
                    title={t('bestiary.customCollections.useAsCover')}
                    className="relative flex items-center py-2.5 before:absolute before:-inset-2.5 before:content-[''] group"
                  >
                    <ImagePlus className={`w-6 h-6 transition-colors ${savingCover ? 'text-primary/50' : 'text-muted-foreground group-hover:text-primary'}`} />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t('common.moreActions')}
                  aria-haspopup="menu"
                  aria-expanded={actionsOpen}
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    hapticTap();
                    setActionsOpen(true);
                  }}
                  className="relative ml-auto flex items-center py-2.5 before:absolute before:-inset-2.5 before:content-[''] group"
                >
                  <MoreHorizontal className="w-6 h-6 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </button>
                </div>
              </div>
            )}

            {/* Comments section */}
            {showComments && (
              <div className="bg-muted/50 rounded-2xl p-4 space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-2">{t('capture.detail.noComments')}</p>
                ) : (
                  <div className="space-y-3 max-h-48 overflow-y-auto">
                    {comments.map(comment => (
                      <div key={comment.id} className="flex gap-2.5">
                        <div
                          style={avatarFallbackStyle(comment.profile?.display_name || comment.profile?.username)}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-display font-bold shrink-0 overflow-hidden"
                        >
                          {comment.profile?.avatar_url ? (
                            <img src={avatarThumbUrl(comment.profile.avatar_url)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                          ) : (
                            (comment.profile?.display_name || '?').charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-display font-semibold text-foreground">
                              {comment.profile?.display_name || comment.profile?.username || t('capture.detail.anonymous')}
                            </span>
                            <span className="text-[10px] text-muted-foreground">{timeAgo(comment.created_at)}</span>
                          </div>
                          <p className="text-sm text-foreground/80 leading-snug">{comment.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <CommentMentionInput
                    value={newComment}
                    onChange={setNewComment}
                    onSubmit={handleSubmitComment}
                    placeholder={t('capture.detail.commentPlaceholder')}
                    className="w-full min-w-0 bg-background rounded-full px-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-body"
                  />
                  <button
                    onClick={handleSubmitComment}
                    disabled={!newComment.trim() || submitting}
                    className="p-2 rounded-full bg-primary text-primary-foreground disabled:opacity-40 transition-opacity"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}



{isUncaptured ? (
              <div className="rounded-2xl border border-dashed border-primary/25 bg-primary/[0.04] p-4 text-center">
                <div className="mx-auto mb-2.5 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Camera className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm font-display font-semibold text-foreground mb-1">
                  {t('capture.detail.exploreTitle')}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t('capture.detail.exploreDesc')}
                </p>
              </div>

            ) : !feedView ? (
              <FieldSection title={t('capture.detail.sections.description')}><p className="text-sm text-foreground/85 leading-relaxed">{facts.description}</p></FieldSection>
            ) : null}

            {/* Infos — liste épurée façon iOS */}
            {feedView ? null : isUncaptured ? (
              <div className="space-y-4">
                <FieldStatStrip items={[
                  { label: t('capture.detail.rarityLabel'), value: <RarityBadge rarity={card.rarity} plain className="detail-rarity-line" /> },
                  { label: t('capture.detail.categoryLabel'), value: categoryLabel(card.category) },
                  ...(finders !== undefined && finders > 0 ? [{ label: t('capture.detail.capturedByLabel'), value: finders.toLocaleString() }] : []),
                ]} />


                <div className="grid grid-cols-2 gap-2.5">
                  <LockedField icon={<MapPin className="w-4 h-4" />} label={t('capture.detail.habitat')} />
                  <LockedField icon={<UtensilsCrossed className="w-4 h-4" />} label={t('capture.detail.diet')} />
                  <LockedField icon={<Volume2 className="w-4 h-4" />} label={t(`species.call.${callLabelKey(card.category)}`)} />
                  <LockedField icon={<GitBranch className="w-4 h-4" />} label={t('capture.detail.moreData')} />
                  <LockedField icon={<Shield className="w-4 h-4" />} label={t('capture.detail.conservation')} />
                  <LockedField icon={<Leaf className="w-4 h-4" />} label={t('capture.detail.location')} />
                </div>
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-3.5 text-muted-foreground/60">
                  <Lock className="w-3.5 h-3.5" />
                  <p className="text-sm italic">{t('capture.detail.hiddenFact')}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <FieldStatStrip items={[
                  { label: t('capture.detail.rarityLabel'), value: <RarityBadge rarity={card.rarity} plain className="detail-rarity-line" /> },
                  { label: t('capture.detail.categoryLabel'), value: categoryLabel(card.category) },
                  ...(finders !== undefined && finders > 0 ? [{ label: t('capture.detail.capturedByLabel'), value: finders.toLocaleString() }] : []),
                ]} />
                {facts.funFact && (
                  <FunFactCard title={t('capture.detail.didYouKnow')} text={facts.funFact} />
                )}

                {facts.habitat && (
                  <FieldSection title={t('capture.detail.habitat')}>
                    <p className="text-sm leading-relaxed text-foreground/85">{facts.habitat}</p>
                    <HabitatMap key={card.scientificName} scientificName={card.scientificName} />
                  </FieldSection>
                )}
                <SeasonalityGraph key={card.scientificName} scientificName={card.scientificName} />
                {facts.diet && (
                  <FieldSection title={t('capture.detail.diet')}>
                    <p className="text-sm leading-relaxed text-foreground/85">{facts.diet}</p>
                  </FieldSection>
                )}
                <SpeciesCallRow scientificName={card.scientificName} category={card.category} isPremium={isPremium} />
                <FieldSection title={t('capture.detail.sections.conservation')}>
                  <IucnScale status={card.conservation} />
                </FieldSection>
                {session && <SpeciesNaturalHistory name={card.name} scientificName={card.scientificName} />}
              <div className="space-y-4 border-t border-border/60 pt-4">
                {captureDate && (
                  <FieldSection
                    title={t('capture.detail.capturedOnLabel')}
                    action={isOwner && !editingLocation && !editingNote ? (
                      <span className="relative inline-flex">
                        <button
                          type="button"
                          onClick={() => { const el = dateInputRef.current; if (!el) return; try { el.showPicker(); } catch { el.focus(); el.click(); } }}
                          disabled={savingDate}
                          aria-label={t('capture.detail.editDate')}
                          className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-muted transition-colors disabled:opacity-60"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <input
                          ref={dateInputRef}
                          type="date"
                          aria-label={t('capture.detail.editDate')}
                          disabled={savingDate}
                          value={dateInputValue}
                          max={todayInput}
                          onChange={(e) => { if (e.target.value && e.target.value !== dateInputValue) void saveDate(e.target.value); }}
                          onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* iOS ouvre la roulette native */ } }}
                          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                        />
                      </span>
                    ) : undefined}
                  ><p className="text-sm text-foreground/85">{captureDate}</p></FieldSection>
                )}
                <FieldSection
                  title={t('capture.detail.locationLabel')}
                  action={isOwner && !editingLocation && !editingNote ? (
                    <button
                      onClick={() => { setEditingLocation(true); setLocQuery(''); }}
                      aria-label={location ? t('capture.detail.modify') : t('capture.detail.add')}
                      className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  ) : undefined}
                ><p className="text-sm text-foreground/85">{location || t('capture.detail.notSet')}</p></FieldSection>
            {/* Location editing (owner only) */}
            {editingLocation && (
              <div className="rounded-2xl border border-border bg-card p-4 space-y-2 my-2 scroll-mt-24">
                <input
                  type="text"
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  autoFocus
                  onFocus={(e) => { const el = e.currentTarget; window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300); }}
                  placeholder={t('capture.detail.locationSearchPlaceholder')}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                {locLoading && <p className="text-[11px] text-muted-foreground">{t('capture.detail.searching')}</p>}
                {locResults.length > 0 && (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-border divide-y divide-border">
                    {locResults.map((c, i) => (
                      <button
                        key={`${c.label}-${c.sub}-${i}`}
                        onClick={() => saveLocation(c.sub ? `${c.label}, ${c.sub}` : c.label, c.coords)}
                        disabled={savingLocation}
                        className="w-full text-left px-3 py-2 hover:bg-muted disabled:opacity-60"
                      >
                        <span className="block text-sm text-foreground">{c.label}</span>
                        {c.sub && <span className="block text-[11px] text-muted-foreground">{c.sub}</span>}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  {location ? (
                    <button
                      onClick={() => saveLocation(null)}
                      disabled={savingLocation}
                      className="text-xs font-display font-semibold text-destructive disabled:opacity-60"
                    >
                      {t('capture.detail.removeLocation')}
                    </button>
                  ) : <span />}
                  <button
                    onClick={() => { setEditingLocation(false); setLocQuery(''); setLocResults([]); }}
                    className="px-3 py-1.5 rounded-full text-xs font-display font-semibold bg-muted text-muted-foreground"
                  >
                    {t('capture.detail.cancel')}
                  </button>
                </div>
              </div>
            )}
                {isOwner && (
                  <FieldSection
                    title={t('capture.detail.myNote')}
                    action={!editingNote && !editingLocation ? (
                      <button
                        onClick={() => { setNoteDraft(note); setEditingNote(true); }}
                        aria-label={note ? t('capture.detail.modify') : t('capture.detail.add')}
                        className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    ) : undefined}
                  ><p className="text-sm text-foreground/85 leading-relaxed">{note ? (
                      <span className="whitespace-pre-wrap">{note}</span>
                    ) : (
                      <span className="text-muted-foreground">{t('capture.detail.noNoteYet')}</span>
                    )}</p></FieldSection>
                )}
            {/* Note editing (owner only) — même style que l'édition de localisation */}
            {isOwner && editingNote && (
              <div className="rounded-2xl border border-border bg-card p-4 space-y-2 my-2 scroll-mt-24">
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value.slice(0, 500))}
                  maxLength={500}
                  rows={4}
                  autoFocus
                  onFocus={(e) => { const el = e.currentTarget; window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300); }}
                  placeholder={t('capture.detail.notePlaceholder')}
                  className="w-full rounded-xl border border-border bg-background p-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-muted-foreground">{t('capture.manual.charCount', { count: noteDraft.length })}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setNoteDraft(note); setEditingNote(false); }}
                      className="px-3 py-1.5 rounded-full text-xs font-display font-semibold bg-muted text-muted-foreground"
                    >
                      {t('capture.detail.cancel')}
                    </button>
                    <button
                      onClick={saveNote}
                      disabled={savingNote}
                      className="px-3 py-1.5 rounded-full text-xs font-display font-semibold bg-primary text-primary-foreground disabled:opacity-60"
                    >
                      {savingNote ? t('capture.detail.saving') : t('capture.detail.saveNote')}
                    </button>
                  </div>
                </div>
              </div>
            )}
              </div>
              </div>
            )}



            {!feedView && (!isUncaptured || canMergeSpecies) && (
              <ExplorerPhotosStrip
                animalName={card.name}
                scientificName={card.scientificName}
                rarity={card.rarity}
                excludeUserId={session?.user?.id}
                isPremium={isPremium}
                staffView={canMergeSpecies}
              />
            )}





          </div>

          </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
      <OverflowMenuSheet
        open={actionsOpen}
        onOpenChange={setActionsOpen}
        label={t('common.moreActions')}
        items={actionMenuItems}
      />
      <CaptureLikesSheet key={card.id} captureId={card.id} open={likesOpen} onClose={() => setLikesOpen(false)} onViewProfile={userId => { setLikesOpen(false); onClose(); navigate(`/explorer/${userId}/collection`); }} />
      {effectsOpen && isOwner && cardImage && <EffectGallery key={`effects-${card.id}`} card={{ ...card, image: cardImage }} open={effectsOpen} onClose={() => setEffectsOpen(false)} current={cardEffects} winner={isContestWinner} />}
      <ShareCaptureSheet card={card} open={shareOpen} onClose={() => setShareOpen(false)} isOwner={isOwner} />

      {/* Fullscreen image - portalled to body so it stacks above the drawer */}
      {imageFullscreen && cardImage && createPortal((
        <div
          className={`detail-fullscreen fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden ${heroClass}`}
          style={photoBackdrop
            ? ({ ['--photo-blur' as any]: '50px', ['--photo-scale' as any]: '2.25', ['--photo-veil' as any]: '0.38' } as React.CSSProperties)
            : undefined}
          onClick={() => {
            if (zoom.scale > 1.05) {
              resetZoom();
            } else {
              setImageFullscreen(false);
            }
          }}
          onTouchStart={handleFullscreenTouchStart}
          onTouchMove={handleFullscreenTouchMove}
          onTouchEnd={handleFullscreenTouchEnd}
        >
          {photoBackdrop && (
            <>
              <div
                aria-hidden
                className="detail-photo-backdrop"
                style={{ backgroundImage: `url("${cardImage}")` }}
              />
              <div aria-hidden className={`detail-photo-veil ${isShinyCard ? 'detail-photo-veil--shiny' : heroClass}`} />
              {isShinyCard && <div aria-hidden className="detail-shiny-aura detail-shiny-aura--fullscreen" />}
            </>
          )}
          <div
            className="relative w-full h-full max-w-[min(100vw,100vh)] max-h-screen z-10 flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className={`pointer-events-auto ${zoomInteracting ? 'transition-none' : 'transition-transform duration-150 ease-out'}`}
              style={{
                // No transform at all while idle: an ancestor transform forces the
                // blended holo layers into a separate backdrop and makes them flicker.
                transform: zoom.scale > 1.001 || zoom.x || zoom.y
                  ? `scale(${zoom.scale}) translate(${zoom.x}px, ${zoom.y}px)`
                  : undefined,
                willChange: zoomInteracting ? 'transform' : undefined,
                touchAction: 'none',
              }}
            >

              <HolographicCard
                rarity={card.rarity}
                subjectBox={card.subjectBox}
                containInteraction
                trackTouch={isContestWinner || customHolo}
                holoEffect={holoFx}
                paused={zoomInteracting || zoom.scale > 1.01}
                className={`holo-fullscreen-photo relative rounded-[1.125rem] pointer-events-auto touch-none ${isContestWinner && !customHolo ? 'holo-collector' : ''}`}
                style={{ ['--holo-radius' as any]: '1.125rem' }}
                overlay={<>
                  <div className="holo-fullscreen-rarity"><RarityBadge rarity={card.rarity} plain /></div>
                  <div className="holo-fullscreen-species-number">
                    <SpeciesNumberBadge speciesNumber={card.speciesNumber} category={card.category} />
                  </div>
                </>}
              >
                <div className={`relative w-full h-full rounded-[1.125rem] overflow-hidden shadow-2xl ${cardFrameClass(normalizeRarity(card.rarity).replace(/_/g, '-'), cardEffects.contour, isContestWinner, isShinyCard)}${isContestWinner && !cardEffects.contour ? '' : ' holo-frame--fullscreen'}`}>
                  <div className="relative w-full h-full rounded-[9px] overflow-hidden bg-black/30">
                    <div className="absolute inset-0">

                      <img
                        src={cardImage}
                        alt={displayName}
                        loading="eager"
                        decoding="async"
                        fetchpriority="high"
                        className={`w-full h-full object-cover pointer-events-none select-none`}
                        draggable={false}
                      />
                      {!isContestWinner && !customHolo && isGold && <div className="detail-gold-glass detail-glass--fullscreen" />}
                      {!isContestWinner && !customHolo && isSilver && <div className="detail-silver-glass detail-glass--fullscreen" />}
                      {!isContestWinner && !customHolo && isRare && <div className="detail-rare-glass detail-glass--fullscreen" />}
                      {<CardEffectLayers effects={cardEffects} />}
                      {isContestWinner && !customHolo && <WinnerHoloEffect />}
                      {isShinyCard && <div aria-hidden className="shiny-inner-line shiny-inner-line--fullscreen" />}
                    </div>
                    {/* Name overlay bottom-left */}
                    <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none p-5 pr-6 pt-16 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                      <h3 className="text-white font-display font-bold text-2xl leading-tight drop-shadow-lg">
                        {displayName}
                        {isShinyCard && <ShinyMark className="ml-2 text-xl align-middle" />}
                        {isContestWinner && <CollectorEditionMark className="ml-2 text-xl align-middle" />}
                      </h3>
                      {card.scientificName && (
                        <p className="text-white/90 text-sm italic font-body leading-tight mt-1 drop-shadow">{card.scientificName}</p>
                      )}
                    </div>
                  </div>
                </div>
              </HolographicCard>
            </div>
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (zoom.scale > 1.05) {
                resetZoom();
              } else {
                setImageFullscreen(false);
              }
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="detail-fullscreen-close absolute right-3 z-[60] w-16 h-16 -m-1 p-1 rounded-full flex items-center justify-center text-white/90 active:text-white transition-colors"
            style={{ touchAction: 'manipulation' }}
            aria-label={t('capture.detail.closeImage')}
          >
            <span className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-2xl font-light leading-none pointer-events-none">✕</span>
          </button>

        </div>
      ), document.body)}

      <SpeciesReportActionDialog source={mergeSource} action={adminAction} elevation="z-[1310]" onClose={() => { setMergeSource(null); releasePageLock(); }} onSaved={handleAdminSaved} />

      {/* Delete confirmation — portalled so it floats above the drawer */}
      <ConfirmDialog
        open={confirmSpeciesDelete}
        title={t('species.adminDelete.title', { name: displayName })}
        description={t('species.adminDelete.description')}
        confirmLabel={t(deletingSpecies ? 'species.adminDelete.busy' : 'species.adminDelete.confirm')}
        busy={deletingSpecies}
        icon={<Trash2 className="h-5 w-5" />}
        onOpenChange={setConfirmSpeciesDelete}
        onConfirm={() => { void handleSpeciesDelete(); }}
      />
      {confirmDelete && createPortal((
        <div
          className="pointer-events-auto fixed inset-0 z-[10001] flex items-center justify-center px-6"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-capture-title"
          aria-describedby="delete-capture-desc"
        >
          <div className="delete-confirm-scrim" onClick={() => !deleting && setConfirmDelete(false)} />
          <div className="delete-confirm-card bg-background">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Trash2 className="h-5 w-5" />
            </div>
            <h4 id="delete-capture-title" className="font-display font-bold text-base leading-tight text-foreground">
              {t('capture.detail.deleteDialogTitle', { name: displayName })}
            </h4>
            <p id="delete-capture-desc" className="mt-1.5 text-sm leading-snug text-muted-foreground">
              {t(photoNav && photoNav.total > 1 ? 'capture.photoActions.releaseDescription' : 'capture.detail.deleteDialogDesc', { name: displayName })}
            </p>
            {photoNav && photoNav.total > 1 && cardImage && (
              <img src={cardImage} alt={displayName} className="mx-auto mt-3 h-24 w-20 rounded-lg object-cover" />
            )}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="py-3 rounded-2xl bg-muted text-foreground font-display font-semibold text-sm transition-colors hover:bg-muted/70 disabled:opacity-50"
              >
                {t('capture.detail.cancelDialog')}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="py-3 rounded-2xl bg-primary text-primary-foreground font-display font-semibold text-sm transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {deleting ? t('capture.detail.deleting') : t('capture.detail.deleteBtn')}
              </button>
            </div>
          </div>
        </div>
      ), document.body)}

      {vanishOverlay}
      {cropTarget && (
        <CropPhotoDialog
          photo={cropTarget.image}
          onCancel={() => setCropTarget(null)}
          onDone={async (cropped) => {
            const target = cropTarget;
            const ok = await saveCroppedCaptureImage(target.id, cropped);
            setCropTarget(null);
            if (ok) {
              setImageOverride({ id: target.id, url: ok });
              toast({ title: t('capture.crop.saved') });
            } else {
              toast({ title: t('capture.crop.saveError'), variant: 'destructive' });
            }
          }}
        />
      )}
      {correctionOpen && correctionTarget && <CaptureCorrectionDialog captureId={correctionTarget.id} photoUrl={correctionTarget.image} speciesName={correctionTarget.name} speciesScientific={correctionTarget.scientificName} open={correctionOpen} onClose={() => setCorrectionOpen(false)} onSubmitted={() => { setCorrectionOpen(false); if (correctionTarget.id) { onClose(); onDeleted?.(correctionTarget.id); } }} />}
    </>

  );
};

interface SpeciesPhoto {
  id: string;
  image_url: string;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  subject_bbox: unknown;
  is_shiny?: boolean;
}

/** Fiche d'espèce : regroupe toutes les photos validées de l'explorateur pour
 *  cette espèce et laisse naviguer entre elles ; date, lieu et note suivent la
 *  photo affichée car chaque capture garde son propre contexte. */
const CardDetailSheet = (props: Props) => {
  const { card, open, feedView, onDeleted } = props;
  const { session } = useAuth();
  const [photos, setPhotos] = useState<SpeciesPhoto[]>([]);
  const [loadedPhotoSource, setLoadedPhotoSource] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const userId = props.ownerId || session?.user?.id;
  const cardId = card?.id;
  const cardName = card?.name;
  const photoSource = JSON.stringify([userId, cardId, cardName]);
  useEffect(() => subscribeCaptureImageUpdates(update => {
    if (update.userId !== userId) return;
    setPhotos(current => current.map(photo => photo.id === update.captureId ? { ...photo, image_url: update.imageUrl, subject_bbox: null } : photo));
  }), [userId]);

  useEffect(() => {
    setPhotos([]);
    setLoadedPhotoSource(null);
    setIndex(0);
    if (!open || feedView || !userId || !cardId || !cardName || cardId.startsWith('uncaptured-') || !card?.image) return;
    let cancelled = false;
    supabase
      .from('captures')
      .select('id, image_url, location, latitude, longitude, created_at, subject_bbox, is_shiny')
      .eq('user_id', userId)
      .eq('status', 'approved')
      .ilike('animal_name', cardName.trim().replace(/[%_\\]/g, (m) => `\\${m}`))
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (cancelled || !data) return;
        const list = data as SpeciesPhoto[];
        const start = list.findIndex((p) => p.id === cardId);
        if (start < 0) return; // Pas la capture de l'explorateur : fiche simple.
        setPhotos(list);
        setLoadedPhotoSource(photoSource);
        setIndex(start);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, feedView, userId, cardId, cardName]);

  // Never attach the previous species' photo while the new list is loading.
  // The loaded list belongs to this sheet even after its opening photo is released.
  const active = open && !feedView && loadedPhotoSource === photoSource ? photos[index] : null;
  // Mémorisé : une nouvelle référence relancerait le chargement de la fiche à chaque rendu.
  const activeCard = useMemo(() => card && active
    ? {
        ...card,
        id: active.id,
        image: active.image_url,
        location: active.location || '',
        latitude: active.latitude,
        longitude: active.longitude,
        discoveredAt: active.created_at,
        subjectBox: (active.subject_bbox as AnimalCard['subjectBox']) ?? undefined,
        isShiny: !!active.is_shiny,
      }
    : card, [card, active]);

  const handleDeleted = (captureId: string) => {
    const next = photos.filter((p) => p.id !== captureId);
    // La tuile garde l'espèce : elle affiche la photo la plus récente restante.
    const latest = next[0];
    const replacement = card && latest ? {
      ...card,
      id: latest.id,
      image: latest.image_url,
      location: latest.location || '',
      latitude: latest.latitude,
      longitude: latest.longitude,
      discoveredAt: latest.created_at,
      subjectBox: (latest.subject_bbox as AnimalCard['subjectBox']) ?? undefined,
      isShiny: !!latest.is_shiny,
    } : undefined;
    onDeleted?.(captureId, replacement);
    setIndex((i) => Math.min(i, Math.max(0, next.length - 1)));
    setPhotos(next);
  };

  return (
    <CardDetailSheetInner
      {...props}
      card={activeCard}
      onDeleted={handleDeleted}
      photoNav={active && photos.length > 1 ? { index, total: photos.length, onSelect: setIndex } : undefined}
    />
  );
};

export default CardDetailSheet;
