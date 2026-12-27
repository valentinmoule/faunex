import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Sprout } from 'lucide-react';
import { ArrowLeft, Check, X, Loader2, AlertTriangle, Sparkles, Lock, RefreshCw, ChevronDown, Maximize2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useStaffRole } from '@/hooks/useStaffRole';
import { toast } from 'sonner';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import HolographicCard from '@/components/HolographicCard';
import { type Rarity } from '@/data/mockData';
import RarityBadge from '@/components/RarityBadge';
import { isPlaceholderName } from '@/lib/placeholderNames';

import SpeciesReportsPanel from '@/components/SpeciesReportsPanel';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';

interface PendingCapture {
  id: string;
  animal_name: string;
  scientific_name: string | null;
  image_url: string;
  location: string | null;
  observation_context?: string | null;
  created_at: string;
  user_id: string;
  description: string | null;
  caption: string | null;
  correction_name?: string | null;
  correction_scientific_name?: string | null;
  correction_note?: string | null;

  user_display_name?: string;
}

interface EnrichedAnimal {
  animal_name: string;
  scientific_name: string | null;
  category: string | null;
  description: string | null;
  habitat: string | null;
  diet: string | null;
  conservation: string | null;
  fun_fact: string | null;
  rarity: Rarity;
  subject_bbox?: { x: number; y: number; w: number; h: number } | null;
}


interface PrepareFailure {
  code: string;
  message: string;
  detail?: string;
  canRetryHigh?: boolean;
  duplicate?: { id: string; animal_name: string; scientific_name?: string | null; created_at: string; match_via?: 'name' | 'scientific' } | null;
  identifiedAs?: { animal_name: string; scientific_name?: string | null } | null;
}

/** Récupère le corps JSON d'une erreur d'edge function (statut non-2xx). */
const readFunctionError = async (error: any): Promise<PrepareFailure> => {
  try {
    const ctx = error?.context;
    if (ctx && typeof ctx.json === 'function') {
      const body = await ctx.clone().json();
      return {
        code: body?.code || 'unknown',
        message: body?.error || 'Erreur inconnue',
        detail: body?.detail,
        canRetryHigh: body?.can_retry_high,
        duplicate: body?.duplicate ?? null,
        identifiedAs: body?.identified_as ?? null,
      };
    }
  } catch (e) {
    console.error('unreadable function error', e);
  }
  return { code: 'network', message: error?.message || 'Fonction injoignable (réseau ou timeout).' };
};

/**
 * Message unique pour le cas « l'explorateur possède déjà cette espèce ».
 * Toutes les origines (pré-vérification serveur, index unique en base, conflit
 * lors de l'application de la fiche) affichent exactement le même libellé.
 */
const duplicateMessage = (
  submittedName: string,
  duplicate?: PrepareFailure['duplicate'],
  identifiedAs?: PrepareFailure['identifiedAs'],
) => {
  const identifiedName = identifiedAs?.animal_name || submittedName;
  const wasReidentified = identifiedName.localeCompare(submittedName, 'fr', { sensitivity: 'base' }) !== 0;
  const existing = duplicate
    ? ` Capture existante : « ${duplicate.animal_name} »${duplicate.scientific_name ? ` (${duplicate.scientific_name})` : ''}${duplicate.match_via === 'scientific' ? ` — doublon détecté via le nom scientifique, vérifie qu'il s'agit bien de la même espèce` : ''}.`
    : '';
  if (wasReidentified) {
    const scientific = identifiedAs?.scientific_name ? ` (${identifiedAs.scientific_name})` : '';
    return `La capture proposée comme « ${submittedName} » a été identifiée par l'IA comme « ${identifiedName} »${scientific}, une espèce déjà présente dans le bestiaire.${existing} Vérifie l'identification ou force le nom proposé ; ne la rejette comme doublon que si cette identification est correcte.`;
  }
  return `${submittedName} : l'explorateur possède déjà cette espèce dans son bestiaire (1 capture par espèce).${existing} Renomme l'espèce ou rejette la capture en doublon.`;
};


/** État de la tâche planifiée d'auto-modération. */
type JobState = { status: string; paused_reason: string | null; last_run_at: string | null };


const ModerationPage = () => {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { isAdmin } = useStaffRole(session?.user?.id);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'moderation';
  const activeFilter = searchParams.get('filter') || 'all';
  const updateParam = (key: string, value: string) => setSearchParams(prev => {
    const next = new URLSearchParams(prev);
    next.set(key, value);
    return next;
  });
  const [reportCount, setReportCount] = useState<number | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [fullPhoto, setFullPhoto] = useState<PendingCapture | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [captures, setCaptures] = useState<PendingCapture[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ capture: PendingCapture; animal: EnrichedAnimal; forceName?: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  /** État de la tâche de fond d'auto-modération (serveur). */
  const [jobState, setJobState] = useState<JobState | null>(null);


  /** Diagnostic d'échec de la prévisualisation, par capture. */
  const [failures, setFailures] = useState<Record<string, PrepareFailure>>({});
  /** Nom d'animal proposé par le modérateur, par capture. */
  const [nameOverrides, setNameOverrides] = useState<Record<string, string>>({});
  /** Nom scientifique proposé par le modérateur, par capture. */
  const [scientificOverrides, setScientificOverrides] = useState<Record<string, string>>({});
  const [moderatorNotes, setModeratorNotes] = useState<Record<string, string>>({});


  useEffect(() => {
    if (!session?.user) return;
    fetchPending();
  }, [session]);


  const fetchPending = async () => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await supabase
      .from('captures')
      .select('id, animal_name, scientific_name, image_url, location, observation_context, created_at, user_id, description, caption, correction_name, correction_scientific_name, correction_note')
      .eq('status', 'pending_review')
      .order('created_at', { ascending: true });

    if (!error && data) {
      // Fetch user names
      const userIds = [...new Set(data.map(c => c.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, display_name, username')
        .in('user_id', userIds);

      const profileMap = new Map(
        (profiles || []).map(p => [p.user_id, p.display_name || p.username || 'Inconnu'])
      );

      setCaptures(data.map(c => ({
        ...c,
        user_display_name: profileMap.get(c.user_id) || 'Inconnu',
      })));
    }
    if (error) setLoadError(true);
    setLoading(false);
  };

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    void supabase.from('species_reports').select('id', { count: 'exact', head: true })
      .eq('status', 'pending').then(({ count, error }) => {
        if (active && !error) setReportCount(count ?? 0);
      });
    return () => { active = false; };
  }, [session?.user?.id, refreshVersion]);

  /**
   * Step 1 — generate the enriched sheet and open the preview (no approval yet).
   * `forceName` : le nom de l'explorateur fait autorité, l'IA ne fait aucune
   * reconnaissance d'image et complète uniquement la fiche documentaire.
   */
  const prepareApprove = async (
    capture: PendingCapture,
    quality: 'standard' | 'high' = 'standard',
    forceName = false,
    /** Nom saisi par le modérateur : remplace celui de l'explorateur. */
    nameOverride?: string,
    /** Nom scientifique saisi par le modérateur. */
    scientificOverride?: string,
    /** Reprise automatique après un échec de vérification de fiche. */
    isRetry = false,
  ) => {
    const candidateName = nameOverride?.trim() || capture.correction_name || capture.animal_name;
    if (isPlaceholderName(candidateName) && !(forceName && scientificOverride?.trim() && !nameOverride?.trim())) {
      toast.error('Ce nom est trop incertain pour créer une espèce.');
      return;
    }

    setProcessing(capture.id);
    setFailures(prev => {
      const next = { ...prev };
      delete next[capture.id];
      return next;
    });
    // Filet de sécurité : si la fonction ne répond jamais (gateway bloqué), on
    // libère l'UI au lieu de laisser un loader infini.
    const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
      Promise.race([
        p,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error('client_timeout')), ms)),
      ]);

    let enriched: any = null;
    let enrichError: any = null;
    try {
      const call = (q: typeof quality) => withTimeout(
        supabase.functions.invoke('enrich-capture', {
          body: {
            capture_id: capture.id,
            animal_name: candidateName,
            scientific_name: (scientificOverride?.trim() || capture.correction_scientific_name || undefined),
            quality: q,
            force_name: forceName,
            common_name_supplied: Boolean(nameOverride?.trim() || (!scientificOverride?.trim() && capture.correction_name)),
            moderator_notes: moderatorNotes[capture.id]?.trim() || undefined,
          },
        }),
        75_000,
      );
      // Une réponse vide (coupure réseau / fonction arrêtée en cours de route)
      // ou non décodée ne doit pas bloquer : on décode, puis on relance une fois.
      const parse = (d: any) => {
        if (typeof d === 'string') { try { return JSON.parse(d); } catch { return null; } }
        return d ?? null;
      };
      let res = await call(quality);
      enriched = parse(res.data);
      enrichError = res.error;
      if (!enrichError && !enriched?.animal && !enriched?.code) {
        console.warn('enrich-capture empty response, retrying', res.data);
        res = await call('high' as typeof quality);
        enriched = parse(res.data);
        enrichError = res.error;
      }
    } catch {
      enrichError = null;
      enriched = null;
      setProcessing(null);
      const failure = { code: 'client_timeout', message: "La génération a dépassé 75 s. Réessaye ou utilise le modèle avancé." };
      setFailures(prev => ({ ...prev, [capture.id]: failure }));
      toast.error(failure.message);
      return;
    }
    setProcessing(null);

    if (enrichError || !enriched?.animal) {
      // Le doublon arrive en 200 avec code 'duplicate' (cas métier, pas une panne).
      const failure: PrepareFailure = enrichError
        ? await readFunctionError(enrichError)
        : enriched?.code === 'duplicate'
          ? {
              code: 'duplicate',
              message: enriched.error || 'Doublon',
              duplicate: enriched.duplicate ?? null,
              identifiedAs: enriched.identified_as ?? null,
            }
          : enriched?.code
            ? { code: enriched.code, message: enriched.error || 'La prévisualisation ne peut pas être créée.', canRetryHigh: enriched.can_retry_high }
            : { code: 'empty_response', message: "Aucune fiche reçue (même après une 2e tentative avec le modèle avancé). Réessaye, ou renseigne toi-même le nom de l'espèce." };
      if (failure.code === 'duplicate') {
        failure.message = duplicateMessage(
          nameOverride?.trim() || capture.correction_name || capture.animal_name,
          failure.duplicate,
          failure.identifiedAs,
        );
      }
      console.error('enrich-capture failed', failure);
      if (failure.code === 'catalogue_lookup_failed' && !isRetry) {
        // Saturation passagère des connexions en base : on retente
        // automatiquement une fois au lieu de renvoyer le modérateur.
        await new Promise(r => setTimeout(r, 1500));
        return prepareApprove(capture, quality, forceName, nameOverride, scientificOverride, true);
      }
      setFailures(prev => ({ ...prev, [capture.id]: failure }));
      // Doublon : pas de toast, l'encart d'avertissement suffit (et reste lisible).
      if (failure.code !== 'duplicate') toast.error(failure.message);
      return;

    }

    setPreview({ capture, animal: enriched.animal as EnrichedAnimal, forceName: Boolean(forceName) });
  };

  /** Step 2 — the moderator validated the preview: publish the capture. */
  const confirmApprove = async () => {
    if (!preview) return;
    const { capture, animal } = preview;
    const finalName = animal.animal_name || capture.animal_name;
    setConfirming(true);

    /** Même traitement quelle que soit l'origine du conflit de doublon. */
    const showDuplicate = (
      duplicate?: PrepareFailure['duplicate'],
      identifiedAs?: PrepareFailure['identifiedAs'],
    ) => {
      const failure: PrepareFailure = {
        code: 'duplicate',
        message: duplicateMessage(finalName, duplicate ?? null, identifiedAs ?? animal),
        duplicate: duplicate ?? null,
        identifiedAs: identifiedAs ?? animal,
      };
      setFailures(prev => ({ ...prev, [capture.id]: failure }));
      setPreview(null);
      // Aucun toast pour un doublon : seul l'encart d'avertissement détaillé s'affiche.
    };


    // La prévisualisation n'écrit rien : on applique la fiche enrichie maintenant.
    const { data: applyData, error: applyError } = await supabase.functions.invoke('enrich-capture', {
      body: { capture_id: capture.id, apply: true, animal, force_name: Boolean(preview.forceName) },
    });
    // Doublon renvoyé en 200 (cas métier) : même traitement que l'ancien 409.
    if (applyData?.code === 'duplicate') {
      showDuplicate(applyData.duplicate ?? null, applyData.identified_as ?? null);
      setConfirming(false);
      return;
    }
    if (applyData?.code) {
      toast.error(applyData.error || 'La fiche ne peut pas être enregistrée.');
      setConfirming(false);
      return;
    }
    if (applyError) {
      const failure = await readFunctionError(applyError);
      if (failure.code === 'duplicate') showDuplicate(failure.duplicate, failure.identifiedAs);
      else toast.error(failure.message);
      setConfirming(false);
      return;
    }

    const { error } = await supabase
      .from('captures')
      .update({ status: 'approved', correction_name: null, correction_scientific_name: null, correction_note: null, correction_requested_at: null })
      .eq('id', capture.id);

    if (error) {
      // Index unique (user_id, animal_name) sur les captures approuvées :
      // l'explorateur possède déjà cette espèce, l'approbation est impossible.
      const isDuplicate =
        (error as any).code === '23505' ||
        /captures_unique_species_per_user|duplicate key/i.test(error.message || '');
      if (isDuplicate) showDuplicate(null);
      else toast.error(`Erreur lors de l'approbation : ${error.message}`);
    } else {
      // Notify the user that their capture was approved
      if (session?.user) {
        const { error: notifError } = await supabase.from('notifications').insert({
          user_id: capture.user_id,
          type: 'capture_approved',
          actor_id: session.user.id,
          capture_id: capture.id,
          // Marqueur « correction:… » : l'app affiche que la demande de
          // correction d'espèce a été acceptée, pas une simple validation.
          comment_text: capture.correction_name ? `correction:${finalName}` : null,
        });
        if (notifError) {
          console.error('notification approve failed', notifError);
          toast.warning('Capture approuvée, mais la notification n\'a pas pu être envoyée');
        }
        supabase.functions
          .invoke('notify-moderation-decision', {
            body: {
              user_id: capture.user_id,
              decision: 'approved',
              animal_name: finalName,
              capture_id: capture.id,
              correction: !!capture.correction_name,
            },
          })
          .then(({ error: fnError }) => {
            if (fnError) console.error('notify-moderation-decision failed', fnError);
          });
      }

      toast.success(`${finalName} approuvé !`);

      setCaptures(prev => prev.filter(c => c.id !== capture.id));
      setPreview(null);
    }
    setConfirming(false);
  };


  type RejectReason = 'not_identifiable' | 'duplicate' | 'dead_animal' | 'internet_image' | 'captured_animal' | 'human' | 'development_stage' | 'custom';

  const REJECT_REASONS: { value: RejectReason; label: string }[] = [
    { value: 'not_identifiable', label: 'Espèce non identifiable' },
    { value: 'duplicate', label: 'Doublon avec une espèce que l’utilisateur a déjà' },
    { value: 'dead_animal', label: 'Animal mort ou cadavre' },
    { value: 'internet_image', label: 'Image provenant d’Internet' },
    { value: 'captured_animal', label: 'Animal capturé ou pêché par l’humain' },
    { value: 'human', label: 'Humain sur la photo' },
    { value: 'development_stage', label: 'Stade de développement non accepté (œuf, larve, cocon, chrysalide…)' },
  ];

  const [rejectMenuFor, setRejectMenuFor] = useState<string | null>(null);
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [correctionNoteFor, setCorrectionNoteFor] = useState<string | null>(null);

  const reject = async (capture: PendingCapture, reason: RejectReason = 'not_identifiable', note?: string) => {
    setRejectMenuFor(null);
    setCorrectionNoteFor(null);
    const customNote = (note ?? '').replace(/\|\|/g, '|').trim().slice(0, 500);
    const noteSuffix = customNote ? `||${customNote}` : '';
    setProcessing(capture.id);
    if (capture.correction_name) {
      // Correction refusée : la capture garde sa photo et son nom d'origine.
      // On notifie l'explorateur AVANT de repasser la capture en « approved »,
      // pour que la fonction serveur valide encore l'état « pending_review ».
      if (session?.user) {
        const { error: notifError } = await supabase.from('notifications').insert({
          user_id: capture.user_id,
          type: 'capture_rejected',
          actor_id: session.user.id,
          capture_id: capture.id,
          comment_text: `correction_declined:${capture.animal_name}${noteSuffix}`,
        });
        if (notifError) console.error('notification correction declined failed', notifError);
        await supabase.functions
          .invoke('notify-moderation-decision', {
            body: {
              user_id: capture.user_id,
              decision: 'rejected',
              animal_name: capture.animal_name,
              capture_id: capture.id,
              reason: 'correction_declined',
              correction: true,
              custom_note: customNote || undefined,
            },
          })
          .then(({ error: fnError }) => {
            if (fnError) console.error('notify-moderation-decision failed', fnError);
          });
      }
      const { error } = await supabase.from('captures').update({ status: 'approved', correction_name: null, correction_scientific_name: null, correction_note: null, correction_requested_at: null }).eq('id', capture.id);
      if (error) toast.error(t('capture.errors.submissionError'));
      else { toast.success(t('capture.correction.declined')); setCaptures(prev => prev.filter(c => c.id !== capture.id)); }
      setProcessing(null);
      return;
    }
    // Notify the user BEFORE deleting (the capture row disappears afterwards)
    if (session?.user) {
      const { error: notifError } = await supabase.from('notifications').insert({
        user_id: capture.user_id,
        type: 'capture_rejected',
        actor_id: session.user.id,
        comment_text: capture.animal_name,
      });
      if (notifError) {
        console.error('notification reject failed', notifError);
        toast.warning('La notification de rejet n\'a pas pu être envoyée');
      }
      await supabase.functions
        .invoke('notify-moderation-decision', {
          body: {
            user_id: capture.user_id,
            decision: 'rejected',
            animal_name: capture.animal_name,
            capture_id: capture.id,
            reason,
            custom_note: customNote || undefined,
            // Précise dans la notification quelle espèce déjà possédée fait doublon.
            duplicate_name: failures[capture.id]?.duplicate?.animal_name ?? null,
            duplicate_scientific: failures[capture.id]?.duplicate?.scientific_name ?? null,
          },
        })
        .then(({ error: fnError }) => {
          if (fnError) console.error('notify-moderation-decision failed', fnError);
        });
    }

    const { error } = await supabase
      .from('captures')
      .delete()
      .eq('id', capture.id);

    if (error) {
      toast.error('Erreur lors du rejet');
    } else {
      toast.success(
        reason === 'duplicate'
          ? `${capture.animal_name} rejeté (doublon) — l'explorateur est prévenu`
          : `${capture.animal_name} rejeté et supprimé`
      );
      setCaptures(prev => prev.filter(c => c.id !== capture.id));
    }
    setProcessing(null);
  };

  /**
   * La pré-modération IA ne tourne plus depuis le backoffice : elle s'exécute
   * côté serveur au fil de l'eau (dès l'enregistrement d'une capture) et par
   * petits lots planifiés toutes les 2 heures. Ici on affiche seulement l'état
   * de cette tâche de fond.
   */
  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    const load = async () => {
      const { data } = await supabase
        .from('background_jobs')
        .select('status, paused_reason, last_run_at')
        .eq('job_key', 'auto_moderate_captures')
        .maybeSingle();
      if (active && data) setJobState(data as JobState);
    };
    void load();
    const interval = setInterval(load, 60_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [session]);


  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}j`;
  };

  const filteredCaptures = captures.filter(capture =>
    activeFilter === 'corrections' ? !!capture.correction_name :
    activeFilter === 'new' ? !capture.correction_name :
    activeFilter === 'errors' ? !!failures[capture.id] : true);
  const filterCounts = {
    all: captures.length,
    corrections: captures.filter(c => !!c.correction_name).length,
    new: captures.filter(c => !c.correction_name).length,
    errors: captures.filter(c => !!failures[c.id]).length,
  };
  const rejectCapture = captures.find(c => c.id === rejectMenuFor);

  return (
    <main className="min-h-screen bg-background pb-8">
      <PageHeader sticky className="bg-background/80 backdrop-blur-xl border-b border-border px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 max-w-5xl mx-auto">
          <button onClick={() => navigate(-1)} className="p-1.5 rounded-full hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-display font-bold text-foreground">{t('social.moderation.title')}</h1>
            <p className="text-[10px] sm:text-xs text-muted-foreground">{t('social.moderation.pendingCount', { count: captures.length })}</p>
          </div>
          <Button variant="ghost" size="icon" aria-label={t('social.moderation.refresh')}
            disabled={loading || !!processing || confirming}
            onClick={() => { void fetchPending(); setRefreshVersion(v => v + 1); }}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          {jobState?.status === 'paused' && (
            <div
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-display font-bold bg-destructive/10 text-destructive"
              title={jobState?.paused_reason ?? undefined}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-validation en pause
            </div>
          )}
          {isAdmin && <button
            onClick={() => navigate('/admin/collections')}
            className="rounded-full px-3 py-1.5 text-xs font-display font-bold text-primary hover:bg-primary/10 transition"
          >
            Collections
          </button>}
          {isAdmin && <Button variant="ghost" size="icon" aria-label={t('learning.admin')} onClick={() => navigate('/admin/apprendre')}><Sprout className="h-5 w-5 text-primary" /></Button>}
        </div>
      </PageHeader>


      <div className="max-w-5xl mx-auto px-4 pt-4">
        <Tabs value={activeTab} onValueChange={value => updateParam('tab', value)} className="w-full">
          <TabsList className="flex w-full mb-4 gap-0.5">
            <TabsTrigger value="moderation" className="min-w-0 px-2 sm:px-3 text-xs sm:text-sm flex-1">{t('social.moderation.queue')} <span className="ml-1 text-[10px] tabular-nums opacity-75">{captures.length}</span></TabsTrigger>
            <TabsTrigger value="reports" className="min-w-0 px-2 sm:px-3 text-xs sm:text-sm flex-1">{t('social.moderation.reports')} <span className="ml-1 text-[10px] tabular-nums opacity-75">{reportCount ?? '—'}</span></TabsTrigger>
            {isAdmin && <TabsTrigger value="analytics" className="min-w-0 px-2 sm:px-3 text-xs sm:text-sm flex-1">Analytics</TabsTrigger>}
          </TabsList>

          <TabsContent value="moderation">
            <div className="flex gap-1 overflow-x-auto pb-3 mb-2" aria-label={t('social.moderation.filters')}>
              {(['all', 'corrections', 'new', 'errors'] as const).map(filter => (
                <Button key={filter} variant={activeFilter === filter ? 'chip' : 'ghost'} size="sm"
                  aria-pressed={activeFilter === filter} onClick={() => updateParam('filter', filter)}
                  className={`shrink-0 px-2 text-[11px] sm:text-xs ${activeFilter === filter ? 'text-primary' : 'text-muted-foreground'}`}>
                  {t(`social.moderation.filtersLabel.${filter}`)} <span className="tabular-nums">{filterCounts[filter]}</span>
                </Button>
              ))}
            </div>


            {loading ? (
              <div className="text-center py-16">
                <Loader2 className="w-6 h-6 text-primary animate-spin mx-auto mb-2" />
                <p className="text-muted-foreground font-display text-sm">Chargement…</p>
              </div>
            ) : loadError ? (
              <div className="text-center py-12 space-y-3">
                <p className="text-sm text-muted-foreground">{t('social.moderation.loadError')}</p>
                <Button variant="outline" onClick={() => void fetchPending()}>{t('species.reportsAdmin.retry')}</Button>
              </div>
            ) : filteredCaptures.length === 0 ? (
              <div className="text-center py-16">
                <ShieldCheck className="w-10 h-10 text-primary mx-auto mb-3" />
                <p className="text-muted-foreground font-display">{t(captures.length === 0 ? 'social.moderation.empty' : 'social.moderation.emptyFilter')}</p>
              </div>
            ) : (
              <div className="space-y-6">
                {filteredCaptures.map(capture => (
                  <div key={capture.id} className="bg-card rounded-2xl border border-border overflow-hidden md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="relative w-full min-w-0 bg-muted/40 md:self-start md:sticky md:top-24">
                      <button className="block w-full relative" onClick={() => setFullPhoto(capture)} aria-label={t('social.moderation.enlargePhoto', { name: capture.animal_name })}>
                        <img src={capture.image_url} alt={capture.animal_name} className="w-full h-[240px] sm:h-[320px] md:h-auto md:max-h-[65vh] object-contain" loading="lazy" />
                        <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs text-foreground"><Maximize2 className="h-3.5 w-3.5" />{t('social.moderation.enlarge')}</span>
                      </button>

                      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1 bg-background/95 text-foreground rounded-full px-2.5 py-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span className="text-[10px] font-display font-bold uppercase">{t(capture.correction_name ? 'social.moderation.correction' : 'social.moderation.pending')}</span>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-3 min-w-0">
                      <div>
                        <h3 className="text-base font-display font-bold text-foreground">{capture.animal_name}</h3>

                        {capture.scientific_name && (
                          <p className="text-xs text-muted-foreground italic">{capture.scientific_name}</p>
                        )}
                      </div>

                      {capture.correction_name && (
                        <div className="border-l-2 border-primary pl-3 py-1 space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-primary">{t('social.moderation.correction')}</p>
                          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted-foreground">{capture.animal_name}</span><ArrowRight className="h-3.5 w-3.5 text-primary" /><span className="font-semibold text-foreground">{capture.correction_name}</span></div>
                          {capture.correction_scientific_name && <p className="text-xs italic text-muted-foreground">{capture.correction_scientific_name}</p>}
                          {capture.correction_note && <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">{capture.correction_note}</p>}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>Par {capture.user_display_name}</span>
                        <span>·</span>
                        <span>Il y a {timeAgo(capture.created_at)}</span>
                        {capture.location && (
                          <>
                            <span>·</span>
                            <span>{capture.location}</span>
                          </>
                        )}
                      </div>

                      <p className="text-xs font-semibold text-muted-foreground">
                        {t('capture.observation.label')} : {t(capture.observation_context === 'captive' ? 'capture.observation.captive' : capture.observation_context === 'wild' ? 'capture.observation.wild' : 'capture.observation.notProvided')}
                      </p>

                      {(capture.description || capture.caption) && (
                        <details className="border-t border-border pt-2">
                          <summary className="cursor-pointer text-xs font-display font-semibold text-muted-foreground">{t('social.moderation.explorerDescription')}</summary>
                          <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                            {capture.description || capture.caption}
                          </p>
                        </details>
                      )}


                      {failures[capture.id] && (
                        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 space-y-2">
                          <p className="text-[10px] font-display font-bold uppercase tracking-wide text-destructive">
                            {failures[capture.id].code === 'duplicate'
                              ? 'Espèce déjà collectionnée'
                              : failures[capture.id].code === 'ai_no_result' || failures[capture.id].code === 'ai_error'
                                ? 'Échec du modèle IA'
                                : 'Échec de la prévisualisation'}
                          </p>
                          <p className="text-xs text-foreground">{failures[capture.id].message}</p>
                          {failures[capture.id].duplicate && (
                            <p className="text-[11px] text-muted-foreground">
                              Capture existante : <span className="font-semibold text-foreground">{failures[capture.id].duplicate!.animal_name}</span>
                              {failures[capture.id].duplicate!.scientific_name && (
                                <span className="italic"> ({failures[capture.id].duplicate!.scientific_name})</span>
                              )}
                              {' '}— {new Date(failures[capture.id].duplicate!.created_at).toLocaleDateString('fr-FR')}
                              {failures[capture.id].duplicate!.match_via === 'scientific' && (
                                <span className="block mt-0.5 text-amber-600 dark:text-amber-400">
                                  Doublon détecté via le nom scientifique uniquement — vérifie qu'il s'agit bien de la même espèce avant de rejeter.
                                </span>
                              )}
                            </p>
                          )}
                          {failures[capture.id].code === 'duplicate' && failures[capture.id].identifiedAs && (
                            <p className="text-[11px] text-muted-foreground">
                              Espèce détectée : <span className="font-semibold text-foreground">{failures[capture.id].identifiedAs!.animal_name}</span>
                              {failures[capture.id].identifiedAs!.scientific_name && (
                                <span className="italic"> ({failures[capture.id].identifiedAs!.scientific_name})</span>
                              )}
                            </p>
                          )}

                          {failures[capture.id].detail && (
                            <p className="text-[10px] text-muted-foreground break-words">
                              Détail technique : {failures[capture.id].detail}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2 pt-1">
                            {failures[capture.id].code === 'duplicate' ? (
                              <button
                                onClick={() => reject(capture, 'duplicate')}
                                disabled={processing === capture.id}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-destructive text-destructive-foreground text-xs font-display font-semibold disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" /> Rejeter (doublon)
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => prepareApprove(capture, 'high')}
                                  disabled={processing === capture.id}
                                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-display font-semibold disabled:opacity-50"
                                >
                                  <Sparkles className="w-3.5 h-3.5" /> Réessayer (modèle avancé)
                                </button>
                                <button
                                  onClick={() => prepareApprove(capture, 'standard', true)}
                                  disabled={processing === capture.id}
                                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-muted text-foreground text-xs font-display font-semibold disabled:opacity-50"
                                >
                                  <Lock className="w-3.5 h-3.5" /> Forcer « {capture.animal_name} »
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 pt-1">
                        {capture.correction_name && correctionNoteFor === capture.id && (
                          <textarea
                            value={customNotes[capture.id] ?? ''}
                            onChange={e => setCustomNotes(prev => ({ ...prev, [capture.id]: e.target.value.slice(0, 500) }))}
                            placeholder="Motif du refus (facultatif) : écris-le toi-même…"
                            rows={2}
                            autoFocus
                            className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs resize-none"
                          />
                        )}
                        {capture.correction_name && correctionNoteFor !== capture.id && (
                          <button
                            onClick={() => setCorrectionNoteFor(capture.id)}
                            disabled={processing === capture.id}
                            className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-muted text-foreground text-xs font-display font-semibold disabled:opacity-50 hover:bg-muted/80 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            Refuser la correction — garder « {capture.animal_name} »
                          </button>
                        )}
                        {capture.correction_name && correctionNoteFor === capture.id && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => setCorrectionNoteFor(null)}
                              disabled={processing === capture.id}
                              className="flex-1 px-4 py-2.5 rounded-xl bg-muted text-foreground text-xs font-display font-semibold disabled:opacity-50"
                            >
                              {t('social.moderation.cancel')}
                            </button>
                            <button
                              onClick={() => { reject(capture, 'not_identifiable', customNotes[capture.id]); setCorrectionNoteFor(null); }}
                              disabled={processing === capture.id}
                              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-destructive/10 text-destructive text-xs font-display font-semibold disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" /> Confirmer le refus
                            </button>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <button
                            onClick={() => setRejectMenuFor(rejectMenuFor === capture.id ? null : capture.id)}
                            disabled={processing === capture.id}
                            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-destructive/10 text-destructive text-xs font-display font-semibold disabled:opacity-50 hover:bg-destructive/20 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" /> {t('social.moderation.reject')}
                          </button>
                          <button
                            onClick={() => prepareApprove(capture)}
                            disabled={processing === capture.id}
                            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-display font-semibold disabled:opacity-50"
                          >
                            {processing === capture.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            {processing === capture.id ? t('social.moderation.generating') : t('social.moderation.preview')}
                          </button>
                        </div>
                        <details className="group border-t border-border pt-3">
                          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-display font-semibold text-muted-foreground py-1">
                            {t('social.moderation.advanced')}<ChevronDown className="h-4 w-4 group-open:rotate-180 transition-transform" />
                          </summary>
                          <div className="pt-3">
                        <button
                          onClick={() => prepareApprove(capture, 'standard', true)}
                          disabled={processing === capture.id}
                          className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-muted text-foreground text-xs font-display font-semibold disabled:opacity-50 hover:bg-muted/80 transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Forcer le nom de l'explorateur (fiche seule)
                        </button>

                        {/* Nom proposé par le modérateur */}
                        <div className="border-t border-border pt-3 mt-3 space-y-2">
                          <p className="text-[10px] font-display font-bold uppercase tracking-wide text-muted-foreground">
                            Mon identification
                          </p>
                          <input
                            aria-label={t('social.moderation.commonName')}
                            value={nameOverrides[capture.id] ?? ''}
                            onChange={e =>
                              setNameOverrides(prev => ({ ...prev, [capture.id]: e.target.value }))
                            }
                            placeholder="Nom commun — ex. Épagneul picard"
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                          <input
                            aria-label={t('social.moderation.scientificName')}
                            value={scientificOverrides[capture.id] ?? ''}
                            onChange={e =>
                              setScientificOverrides(prev => ({ ...prev, [capture.id]: e.target.value }))
                            }
                            placeholder="Nom scientifique — ex. Canis lupus familiaris"
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs italic text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                          <label htmlFor={`moderator-notes-${capture.id}`} className="block text-xs font-medium text-foreground">
                            {t('social.moderationObservations')}
                          </label>
                          <Textarea
                            id={`moderator-notes-${capture.id}`}
                            value={moderatorNotes[capture.id] ?? ''}
                            onChange={e => setModeratorNotes(prev => ({ ...prev, [capture.id]: e.target.value }))}
                            maxLength={1500}
                            rows={4}
                            className="text-xs resize-y"
                          />
                          <p className="text-[10px] text-muted-foreground">
                            « Forcer » impose le nom (et le binôme s'il est saisi) sans reconnaissance d'image.
                            « Vérifier avec l'IA » les utilise comme indices.
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={() =>
                                prepareApprove(
                                  capture, 'standard', true,
                                  nameOverrides[capture.id], scientificOverrides[capture.id],
                                )
                              }
                              disabled={
                                processing === capture.id ||
                                !((nameOverrides[capture.id] || '').trim() ||
                                  (scientificOverrides[capture.id] || '').trim())
                              }
                              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-display font-semibold disabled:opacity-50"
                            >
                              <Lock className="w-3.5 h-3.5" /> Forcer ce nom
                            </button>
                            <button
                              onClick={() =>
                                prepareApprove(
                                  capture, 'standard', false,
                                  nameOverrides[capture.id], scientificOverrides[capture.id],
                                )
                              }
                              disabled={
                                processing === capture.id ||
                                !((nameOverrides[capture.id] || '').trim() ||
                                  (scientificOverrides[capture.id] || '').trim() ||
                                  (moderatorNotes[capture.id] || '').trim())
                              }
                              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-muted text-foreground text-xs font-display font-semibold disabled:opacity-50 hover:bg-muted/80 transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5" /> Vérifier avec l'IA
                            </button>
                          </div>
                        </div>
                          </div>
                        </details>
                      </div>

                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Populate bestiary section */}
            <details className="mt-8 border-t border-border pt-4" hidden={!isAdmin}>
              <summary className="cursor-pointer font-display font-semibold text-muted-foreground mb-2">{t('social.moderation.catalogueTools')}</summary>
              <p className="text-xs text-muted-foreground mb-3">Peuple le bestiaire avec des milliers d'espèces via l'IA. Chaque clic traite une catégorie.</p>
              {isAdmin && <BestiaryPopulator />}
            </details>
          </TabsContent>

          <TabsContent value="reports"><SpeciesReportsPanel refreshVersion={refreshVersion} onPendingCountChange={setReportCount} /></TabsContent>

          <TabsContent value="analytics">
            {isAdmin && <AnalyticsDashboard />}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!rejectCapture} onOpenChange={open => { if (!open) setRejectMenuFor(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto w-full max-w-lg rounded-t-2xl sm:rounded-2xl top-auto bottom-0 translate-y-0 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <DialogHeader className="text-left pr-6">
            <DialogTitle>{t('social.moderation.rejectTitle')}</DialogTitle>
            <DialogDescription>{rejectCapture?.animal_name}</DialogDescription>
          </DialogHeader>
          {rejectCapture && (
                          <div className="divide-y divide-border/60">
                            <p className="px-1 pb-1.5 text-[10px] font-display font-bold uppercase tracking-wide text-muted-foreground">
                              {t('social.moderation.rejectHint')}
                            </p>
                            {REJECT_REASONS.map(r => (
                              <button
                                key={r.value}
                                onClick={() => reject(rejectCapture, r.value)}
                                disabled={processing === rejectCapture.id}
                                className="w-full flex items-center gap-2 px-1 py-2.5 text-left text-xs font-display font-semibold text-destructive disabled:opacity-50 hover:bg-destructive/5 transition-colors"
                              >
                                <X className="w-3.5 h-3.5 shrink-0" /> {t(`social.moderation.reasons.${r.value}`)}
                              </button>
                            ))}
                            <div className="px-1 py-2.5 space-y-2">
                              <textarea
                                value={customNotes[rejectCapture.id] ?? ''}
                                onChange={e => setCustomNotes(prev => ({ ...prev, [rejectCapture.id]: e.target.value.slice(0, 500) }))}
                                aria-label={t('social.moderation.customReason')} placeholder={t('social.moderation.customReason')}
                                rows={2}
                                className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs resize-none"
                              />
                              <button
                                onClick={() => reject(rejectCapture, 'custom', customNotes[rejectCapture.id])}
                                disabled={processing === rejectCapture.id || !(customNotes[rejectCapture.id] ?? '').trim()}
                                className="w-full flex items-center gap-2 text-left text-xs font-display font-semibold text-destructive disabled:opacity-40"
                              >
                                <X className="w-3.5 h-3.5 shrink-0" /> {t('social.moderation.rejectCustom')}
                              </button>
                            </div>
                            <button
                              onClick={() => setRejectMenuFor(null)}
                              className="w-full px-1 py-2.5 text-left text-xs font-display font-semibold text-muted-foreground hover:bg-muted/40 transition-colors"
                            >
                              {t('social.moderation.cancel')}
                            </button>
                          </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!fullPhoto} onOpenChange={open => { if (!open) setFullPhoto(null); }}>
        <DialogContent className="max-w-4xl w-[calc(100%-2rem)] p-3 sm:rounded-2xl" aria-describedby={undefined}>
          <DialogTitle className="text-sm pr-8">{fullPhoto?.animal_name}</DialogTitle>
          {fullPhoto && <img src={fullPhoto.image_url} alt={fullPhoto.animal_name} className="w-full max-h-[78dvh] object-contain" />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview} onOpenChange={(open) => { if (!open && !confirming) setPreview(null); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="font-display">Aperçu de la carte enrichie</DialogTitle>
          </DialogHeader>

          {preview && (
            <div className="space-y-4">
              <HolographicCard
                rarity={preview.animal.rarity}
                subjectBox={preview.animal.subject_bbox ?? null}
                className="w-full aspect-[4/5] rounded-2xl overflow-hidden"
              >
                <img
                  src={preview.capture.image_url}
                  alt={preview.animal.animal_name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
                  <p className="text-sm font-display font-bold text-white">{preview.animal.animal_name}</p>
                  {preview.animal.scientific_name && (
                    <p className="text-[11px] italic text-white/80">{preview.animal.scientific_name}</p>
                  )}
                </div>
              </HolographicCard>

              <div className="flex items-center gap-2">
                <RarityBadge rarity={preview.animal.rarity} showLabel />
              </div>


              <div className="flex flex-wrap items-center gap-2">
                {preview.animal.category && (
                  <span className="text-[10px] font-display uppercase tracking-wide px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                    {preview.animal.category}
                  </span>
                )}
                {preview.animal.conservation && (
                  <span className="text-[10px] font-display uppercase tracking-wide px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                    UICN {preview.animal.conservation}
                  </span>
                )}
              </div>


              <div className="space-y-3 text-sm">
                {preview.animal.description && (
                  <p className="text-foreground">{preview.animal.description}</p>
                )}
                {preview.animal.habitat && (
                  <p className="text-muted-foreground"><span className="font-display font-semibold text-foreground">Habitat · </span>{preview.animal.habitat}</p>
                )}
                {preview.animal.diet && (
                  <p className="text-muted-foreground"><span className="font-display font-semibold text-foreground">Régime · </span>{preview.animal.diet}</p>
                )}
                {preview.animal.fun_fact && (
                  <p className="text-muted-foreground"><span className="font-display font-semibold text-foreground">Le saviez-vous · </span>{preview.animal.fun_fact}</p>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setPreview(null)}
                  disabled={confirming}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-muted text-foreground text-xs font-display font-semibold disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  onClick={confirmApprove}
                  disabled={confirming}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-display font-semibold disabled:opacity-50"
                >
                  {confirming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Approuver
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
};

const BestiaryPopulator = () => {
  const [populating, setPopulating] = useState(false);
  const [progress, setProgress] = useState('');
  const [nextIndex, setNextIndex] = useState(0);
  const [totalInDb, setTotalInDb] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const populate = async () => {
    setPopulating(true);
    setProgress('Génération en cours…');
    try {
      const { data, error } = await supabase.functions.invoke('populate-bestiary', {
        body: { startIndex: nextIndex },
      });
      if (error) throw error;
      setProgress(`✅ ${data.processed} — ${data.results?.[0]?.inserted || 0} espèces ajoutées`);
      setTotalInDb(data.totalInDb);
      if (data.done) {
        setDone(true);
        toast.success('Bestiaire complet !');
      } else {
        setNextIndex(data.nextIndex);
      }
    } catch (err: any) {
      console.error(err);
      setProgress(`❌ Erreur: ${err.message}`);
      toast.error('Erreur lors de la génération');
    } finally {
      setPopulating(false);
    }
  };

  return (
    <div className="space-y-2">
      {totalInDb !== null && (
        <p className="text-sm font-display text-foreground">{totalInDb} espèces en base</p>
      )}
      {progress && <p className="text-xs text-muted-foreground">{progress}</p>}
      <button
        onClick={populate}
        disabled={populating || done}
        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-display font-semibold disabled:opacity-50"
      >
        {populating ? (
          <span className="flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Génération…</span>
        ) : done ? (
          'Terminé ✅'
        ) : (
          `Générer la catégorie ${nextIndex + 1}/15`
        )}
      </button>
    </div>
  );
};

export default ModerationPage;
