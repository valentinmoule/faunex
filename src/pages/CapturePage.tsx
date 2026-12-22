import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Camera, Zap, MapPin, SwitchCamera, X, Loader2, Plus, RefreshCw, PenLine, ZoomIn, Focus, Crosshair, ArrowLeft, Clock, Info, Sparkles, ShieldQuestion, Users, Image as ImageIcon, Flower2, Lock, ScanEye, Crown, Aperture } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { captureXpForRarity, REOBSERVATION_XP, setPendingShelve } from '@/lib/shelveAnimation';
import { prepareSourceImage, prepareSourceFile } from '@/lib/imageProcessing';
import { isHeicFile, readExifCameraInfo, exifDateToIso } from '@/lib/exif';
import { IS_NATIVE_APP } from '@/lib/platform';
import { pickNativeGalleryPhoto, takeNativeCameraPhoto } from '@/lib/nativeGallery';
import { BLUR_THRESHOLD, sharpestIndex, sharpnessOfDataUrl } from '@/lib/photoSharpness';
import { useCamera } from '@/hooks/useCamera';
import { isPhotoTooDark } from '@/lib/photoBrightness';
import { useGeoTag } from '@/hooks/useGeoTag';
import { useAnimalIdentification, type RejectionKind } from '@/hooks/useAnimalIdentification';
import { useCaptureSave } from '@/hooks/useCaptureSave';
import { useCaptureReveal } from '@/hooks/useCaptureReveal';
import RevealStage from '@/components/capture/RevealStage';
import CropPhotoDialog from '@/components/capture/CropPhotoDialog';
import { Crop as CropIcon } from 'lucide-react';
import ManualSpeciesSuggestions from '@/components/capture/ManualSpeciesSuggestions';
import { supabase } from '@/integrations/supabase/client';
import { useSpeciesFinders } from '@/hooks/useSpeciesFinders';
import RarityBadge from '@/components/RarityBadge';
import SpeciesNumberBadge from '@/components/SpeciesNumberBadge';
import { useSpeciesNumber } from '@/hooks/useSpeciesNumber';
import HolographicCard from '@/components/HolographicCard';
import { normalizeRarity } from '@/data/mockData';
import { useCaptureQuota, DAILY_CAPTURE_LIMIT } from '@/hooks/useCaptureQuota';
import { useSubscription } from '@/hooks/useSubscription';

import type { AnimalResult } from '@/types/capture';
import { useSpeciesName, useSpeciesFacts } from '@/hooks/useSpeciesLocale';
import { isPlaceholderName, cleanScientificName } from '@/lib/placeholderNames';
import { moderationLocation } from '@/lib/moderationLocation';
import { ObservationContextField, type ObservationContext } from '@/components/capture/ObservationContextField';

/** Rangée d'information de l'écran de résultat — même design que la fiche espèce (DetailRow). */
const ResultInfoRow = ({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) => (
  <div className="flex items-start gap-3 px-4 py-3">
    <span className="mt-0.5 text-muted-foreground">{icon}</span>
    <div className="flex-1 min-w-0">
      <p className="text-[10px] font-display font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground/85 leading-snug mt-0.5">{value}</p>
    </div>
  </div>
);


const CapturePage = () => {
  const { t, i18n } = useTranslation();
  const { speciesName } = useSpeciesName();
  const { session } = useAuth();
  const navigate = useNavigate();

  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [animalResult, setAnimalResult] = useState<AnimalResult | null>(null);
  const localizedFacts = useSpeciesFacts(animalResult ? {
    name: animalResult.animal_name,
    scientificName: animalResult.scientific_name,
    description: animalResult.description,
    funFact: animalResult.fun_fact,
  } : null);
  const [saved, setSaved] = useState(false);
  const [preparingBestiary, setPreparingBestiary] = useState(false);
  /** Invitation Premium affichée après la dernière identification du jour. */
  const [premiumPrompt, setPremiumPrompt] = useState(false);
  /** Verrou synchrone contre les doubles taps sur « Ajouter ». */
  const savingRef = useRef(false);
  /** Envoi d'une demande de modération en cours (bouton désactivé dès le tap). */
  const [manualSubmitting, setManualSubmitting] = useState(false);
/** Verrou synchrone contre deux analyses IA simultanées. */
  const identifyingRef = useRef(false);
  /** Effet « prise de photo » : le déclencheur holographique pulse ~700 ms. */
  const [capturing, setCapturing] = useState(false);
  const captureTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
  }, []);


  const [duplicateCapture, setDuplicateCapture] = useState<{ id: string; image_url: string; animal_name: string } | null>(null);
  const duplicateRef = useRef<HTMLDivElement | null>(null);
  const resultActionsRef = useRef<HTMLDivElement | null>(null);
  const [resultActionsHeight, setResultActionsHeight] = useState(208);
  // Doublon détecté : amener le comparatif à l'écran sans attendre un scroll manuel.
  useEffect(() => {
    if (!duplicateCapture) return;
    const id = window.setTimeout(() => {
      duplicateRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 150);
    return () => window.clearTimeout(id);
  }, [duplicateCapture, resultActionsHeight]);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);
const [manualMode, setManualMode] = useState(false);
  /** Repli taxonomique honnête renvoyé par le serveur (genre / famille). */
  const [taxonHint, setTaxonHint] = useState<string | null>(null);
  /** true quand l'import galerie n'a pas de signature d'appareil (EXIF) :
   *  la photo part en vérification humaine, sans analyse IA. */
  const [exifFlagged, setExifFlagged] = useState(false);
  /** Date de prise de vue lue dans les EXIF d'une photo importée. */
  const [photoTakenAt, setPhotoTakenAt] = useState<string | null>(null);
  /** Non-null quand l'utilisateur contexte l'identification IA et demande une vérification humaine. */
  const [disputedResult, setDisputedResult] = useState<AnimalResult | null>(null);
  const disputedFromDetailsRef = useRef(false);
  const [identifyError, setIdentifyError] = useState<string | null>(null);
  /** Refus explicite de l'IA (représentation, image d'internet, humain) : l'utilisateur
   *  peut malgré tout demander une vérification humaine. */
  const [rejectedImage, setRejectedImage] = useState<{ kind: RejectionKind; title: string; message: string } | null>(null);



  const [manualName, setManualName] = useState('');
  const [manualSpecies, setManualSpecies] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualLocation, setManualLocation] = useState<string | null>(null);
  const [manualObservationContext, setManualObservationContext] = useState<ObservationContext>('wild');


  const camera = useCamera({
    paused: !!capturedPhoto,
    onTorchUnavailable: () => toast.info(t('capture.errors.flashUnavailable')),
  });
  const geo = useGeoTag();
  const { identifying, stage: identifyStage, identify } = useAnimalIdentification();
  /** Compteur de secondes pour rassurer l'utilisateur pendant l'analyse. */
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!identifying) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const t = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(t);
  }, [identifying]);

const quota = useCaptureQuota(session?.user?.id);

  /** Accroche aléatoire, re-tirée à chaque ouverture de la caméra. */
  const motivation = useMemo(() => {
    const messages = t('capture.motivations', { returnObjects: true }) as string[];
    return messages[Math.floor(Math.random() * messages.length)];
  }, [t]);

  const { revealPhase, revealRarity, revealAnimal, triggerReveal, reset: resetReveal, skip: skipReveal, showDetails: showRevealDetails, resume: resumeReveal } =
    useCaptureReveal(setAnimalResult);
  // Doublon détecté au rangement : la fiche détaillée prend le relais pour comparer les photos.
  useEffect(() => {
    if (duplicateCapture && revealPhase === 'burst') showRevealDetails();
  }, [duplicateCapture, revealPhase, showRevealDetails]);
  // Le pied grandit en mode doublon et avec les zones sûres du téléphone.
  useEffect(() => {
    const actions = resultActionsRef.current;
    if (!actions) return;
    const measure = () => setResultActionsHeight(Math.ceil(actions.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(actions);
    return () => observer.disconnect();
  }, [animalResult, revealPhase, duplicateCapture, cropOpen]);
  /* Popularité de l'espèce identifiée : combien de naturalistes l'ont déjà capturée. */
  const speciesFinders = useSpeciesFinders(animalResult?.animal_name, !!animalResult, animalResult?.scientific_name);
  /** Numéro d'espèce de la fiche du catalogue, pour la pastille de la carte. */
  const revealSpeciesNumber = useSpeciesNumber(
    animalResult?.animal_name,
    animalResult?.scientific_name,
  );
  const { saving, findDuplicate, insertCapture, replaceCapture, submitManualEntry } = useCaptureSave({
    userId: session?.user?.id,
    photo: capturedPhoto,
    geo: manualMode ? moderationLocation({ coords: geo.coords, name: geo.name }, manualLocation) : { coords: geo.coords, name: geo.name },
    takenAt: photoTakenAt,
  });

  /** Premium : pause temporaire puis protection quotidienne, sans seuil visible. */
  const { isPremium, loading: premiumLoading } = useSubscription(session?.user?.id);
  const premiumPause = quota.reason === 'premium_pause';
  const resumeTime = quota.retryAt
    ? new Date(quota.retryAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })
    : '';
  const quotaMessage = isPremium
    ? premiumPause
      ? t('capture.quota.premiumPauseToast', { time: resumeTime })
      : t('capture.quota.premiumCapToast')
    : t('capture.quota.limitReached', { limit: DAILY_CAPTURE_LIMIT });


  const {
    videoRef, canvasRef, cameraActive, facingMode, switchCamera,
    flash, supportsTorch, toggleFlash, zoomLevel, maxZoom, supportsNativeZoom, applyZoom,
    focusMode, focusPoint, focusAnimating, toggleFocusMode,
    handleTouchStart, handleTouchMove, handleTouchEnd, handleTapToFocus,
    grabFrame, captureStill, macro, toggleMacro, exposureLocked, toggleExposureLock, resumePreview,
  } = camera;
  /** Mode « Netteté+ » (Premium) : rafale de 3 photos, la plus nette est gardée. */
  const [sharpMode, setSharpMode] = useState(false);
  /** Invitation Premium ouverte depuis un réglage nature verrouillé. */
  const [natureUpsell, setNatureUpsell] = useState(false);
  /** Réglages nature : visibles par tous, actifs seulement en Premium. */
  const premiumTool = (action: () => void) => () => {
    if (premiumLoading) return;
    if (!isPremium) {
      setNatureUpsell(true);
      return;
    }
    action();
  };

  /** Shared pipeline for both the camera shot and the gallery import.
   *  `exifWarning` signale une photo importée sans signature d'appareil : elle
   *  est tout de même analysée par l'IA, le message n'est affiché que si
   *  l'identification n'aboutit pas (repli en saisie manuelle).
   *  `exifCoords` : coordonnées GPS lues dans les EXIF d'une photo importée ;
   *  elles priment alors sur la position actuelle de l'appareil. */
  const processPhoto = useCallback(async (
    rawDataUrl: string,
    exifWarning?: string,
    exifCoords?: { lat: number; lng: number } | null,
    exifTakenAt?: string | null,
  ) => {
    // L'identification débite l'analyse ; le rangement reste toujours autorisé.
    if (quota.exhausted) {
      toast.error(quotaMessage);
      return;
    }
    // Une analyse déjà en cours ne doit pas être écrasée par une seconde.
    if (identifyingRef.current) return;
    identifyingRef.current = true;

    // Toute photo est normalisée (max 1600px / JPEG 0.82) avant d'être affichée,
    // analysée ou envoyée au stockage : évite les uploads interminables et les
    // pics mémoire sur les imports galerie très lourds (12 Mpx / 15 Mo).
    const dataUrl = await prepareSourceImage(rawDataUrl);
    if (!dataUrl) {
      identifyingRef.current = false;
      toast.error(t('capture.errors.imageUnreadable'));
      return;
    }
    // Photo noire (objectif masqué, aucune lumière) : rien à identifier, et
    // l'analyse ne doit pas être débitée.
    if (await isPhotoTooDark(dataUrl)) {
      identifyingRef.current = false;
      toast.error(t('capture.errors.photoTooDark'));
      return;
    }
    setCapturedPhoto(dataUrl);
    setPhotoTakenAt(exifTakenAt ?? null);
    setManualLocation(null);
    setManualObservationContext('wild');

setAnimalResult(null);
    setSaved(false);
    setIdentifyError(null);
    setRejectedImage(null);
    setManualMode(false);
    setTaxonHint(null);
    setExifFlagged(false);
    setDisputedResult(null);
    // Photo importée avec GPS EXIF : on géolocalise la capture à l'endroit
    // où la photo a réellement été prise, sinon position actuelle.
    if (exifCoords) {
      void geo.apply(exifCoords);
    } else {
      geo.capture();
    }

// Photo importée sans signature d'appareil : l'analyse IA a quand même lieu.
    // Le message n'est utilisé qu'en repli, si l'espèce n'est pas reconnue.
    if (exifWarning) setExifFlagged(true);

    try {
      const outcome = await identify(dataUrl);

      if (outcome.status === 'identified') {
        if (outcome.animal.analyzed_image) setCapturedPhoto(outcome.animal.analyzed_image);
        triggerReveal(outcome.animal);
      } else if (outcome.status === 'error') {
        setIdentifyError(outcome.message);
      } else if (outcome.status === 'rejected') {
        setRejectedImage({ kind: outcome.kind, title: outcome.title, message: outcome.message });

      } else {
        setTaxonHint(outcome.hint ?? exifWarning ?? null);
        setManualMode(true);
      }
    } finally {
      identifyingRef.current = false;
      // Le compteur affiché suit exactement les analyses réellement débitées.
      void quota.refresh();
    }
  }, [geo, identify, triggerReveal, quota, t]);

  /** Relance l'analyse IA sur la photo déjà prise (sans reprendre la photo). */
  const retryIdentify = useCallback(async () => {
    if (!capturedPhoto || identifyingRef.current) return;
    identifyingRef.current = true;
    setIdentifyError(null);
    setRejectedImage(null);
    try {
      const outcome = await identify(capturedPhoto);
      if (outcome.status === 'identified') {
        if (outcome.animal.analyzed_image) setCapturedPhoto(outcome.animal.analyzed_image);
        triggerReveal(outcome.animal);
      } else if (outcome.status === 'error') {
        setIdentifyError(outcome.message);
      } else if (outcome.status === 'rejected') {
        setRejectedImage({ kind: outcome.kind, title: outcome.title, message: outcome.message });

      } else {
        setTaxonHint(outcome.hint ?? null);
        setManualMode(true);
      }
    } finally {
      identifyingRef.current = false;
      void quota.refresh();
    }
  }, [capturedPhoto, identify, triggerReveal, quota]);





const takePhoto = async () => {
    // Un appui pendant une analyse en cours ne doit rien déclencher.
    if (identifyingRef.current) return;
    setCapturing(true);
    if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
    captureTimerRef.current = window.setTimeout(() => setCapturing(false), 700);
    // Le flux vidéo peut ne pas encore avoir décodé d'image (démarrage caméra,
    // retour d'arrière-plan). On patiente au lieu d'obliger l'utilisateur à
    // appuyer plusieurs fois sur le déclencheur.
    let dataUrl: string | null = null;
    for (let attempt = 0; attempt < 8 && !dataUrl; attempt++) {
      dataUrl = await captureStill();
      if (!dataUrl) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!dataUrl) {
      toast.error(t('capture.errors.cameraReset'));
      return;
    }
    if (isPremium && sharpMode) {
      // Rafale : deux images de plus, on garde la plus nette.
      const shots = [dataUrl];
      for (let i = 0; i < 2; i++) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        const extra = grabFrame();
        if (extra) shots.push(extra);
      }
      const scores = await Promise.all(shots.map(sharpnessOfDataUrl));
      const best = sharpestIndex(scores);
      dataUrl = shots[best];
      if (scores[best] < BLUR_THRESHOLD) toast.warning(t('capture.nature.blurWarning'));
    }
    await processPhoto(dataUrl);
  };


  /** Import galerie : le même pipeline que la photo caméra (normalisation,
   *  conversion HEIC iPhone, analyse IA). Un simple <input type="file"> est
   *  utilisé : il fonctionne aussi bien en web app que dans les WebViews
   *  Capacitor iOS/Android, sans plugin natif supplémentaire.
   *
   *  Les EXIF sont lus pour la géolocalisation et comme simple indice : une
   *  photo sans signature d'appareil (messageries qui effacent les EXIF) est
   *  quand même identifiée par l'IA, le message d'explication ne sert qu'en
   *  repli si l'espèce n'est pas reconnue. */
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  /** Appareil photo natif du téléphone (app installée) : pleine qualité. */
  const takeNativeHdPhoto = async () => {
    if (identifyingRef.current) return;
    try {
      const shot = await takeNativeCameraPhoto();
      if (!shot) return;
      await processPhoto(shot.dataUrl, undefined, shot.gps, shot.takenAt ?? null);
    } catch (err) {
      console.error(err);
      toast.error(t('capture.errors.cameraReset'));
    }
  };

  /** Ouvre le sélecteur natif dans l'app installée (photos iCloud téléchargées
   *  automatiquement), et le sélecteur de fichiers du navigateur sinon. */
  const openGalleryPicker = async () => {
    if (IS_NATIVE_APP) {
      try {
        const picked = await pickNativeGalleryPhoto();
        if (!picked) return;
        const reason = picked.looksLikeCameraPhoto === false
          ? t('capture.exif.suspiciousReason')
          : undefined;
        await processPhoto(picked.dataUrl, reason, picked.gps, picked.takenAt ?? null);
        return;
      } catch (err) {
        console.error(err);
        toast.error(t('capture.errors.galleryUnreadable'));
        return;
      }
    }
    galleryInputRef.current?.click();
  };

  const importFromGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Permet de réimporter deux fois de suite le même fichier.
    e.target.value = '';
    if (!file) return;
    // Photo iCloud pas encore téléchargée sur l'appareil : le fichier arrive vide.
    if (file.size === 0) {
      toast.error(t('capture.errors.galleryNotDownloaded'));
      return;
    }
    try {
      // La lecture EXIF est un simple indice : elle ne doit jamais faire
      // échouer l'import (fichiers volumineux, métadonnées exotiques…).
      let exif: Awaited<ReturnType<typeof readExifCameraInfo>> | null = null;
      if (!isHeicFile(file)) {
        try {
          exif = await readExifCameraInfo(file);
        } catch {
          exif = null;
        }
      }
      const suspicious = exif !== null && !exif.looksLikeCameraPhoto;
      const reason = suspicious
        ? t('capture.exif.suspiciousReason')
        : undefined;
      const prepared = await prepareSourceFile(file);
      if (!prepared) {
        toast.error(t('capture.errors.galleryUnreadable'));
        return;
      }
      await processPhoto(prepared, reason, exif?.gps ?? null, exifDateToIso(exif?.dateTimeOriginal));
    } catch (err) {
      console.error(err);
      toast.error(t('capture.errors.galleryUnreadable'));
    }


  };






  const resetCapture = () => {
    setCapturedPhoto(null);
    setAnimalResult(null);
    setSaved(false);
    setDuplicateCapture(null);
setManualMode(false);
    setDisputedResult(null);
    setIdentifyError(null);
    setRejectedImage(null);
    setTaxonHint(null);
    setExifFlagged(false);


    setManualName('');
    setManualSpecies('');
    setManualDescription('');
    geo.reset();
    setManualLocation(null);
    setManualObservationContext('wild');
    resetReveal();
    resumePreview();
  };

  const isDailyLimitError = (err: unknown) =>
    JSON.stringify((err as any)?.message ?? err ?? '').includes('DAILY_CAPTURE_LIMIT_REACHED');

  /** Consumes a daily slot right before persisting a capture. */
  const consumeSlot = async () => {
    const allowed = await quota.consume();
    if (!allowed) {
      toast.error(quotaMessage);
    }
    return allowed;
  };

  /** L'utilisateur estime que l'identification IA est fausse : bascule sur le formulaire de vérification. */
  const requestVerification = () => {
    if (!animalResult) return;
    setDisputedResult(animalResult);
    setManualName('');
    setManualSpecies('');
    setManualDescription('');
    disputedFromDetailsRef.current = revealPhase === 'done';
    setAnimalResult(null);
    resetReveal();
    setManualMode(true);
  };

  /** Retour depuis « autre espèce » : on retrouve la capture identifiée telle qu'on l'a quittée, comme après un recadrage annulé. */
  const cancelVerification = () => {
    if (!disputedResult) return;
    setAnimalResult(disputedResult);
    setDisputedResult(null);
    setManualMode(false);
    setManualName('');
    setManualSpecies('');
    setManualDescription('');
    if (disputedFromDetailsRef.current) showRevealDetails();
    else resumeReveal();
  };

  const submitManualRequest = async () => {
    const trimmedName = manualName.trim();
    const trimmedSpecies = cleanScientificName(manualSpecies) || '';
    const trimmedDesc = manualDescription.trim();
    if (!trimmedName || !trimmedDesc) {
      toast.error(t('capture.errors.fillNameAndDescription'));
      return;
    }
    if (isPlaceholderName(trimmedName)) {
      toast.error(t('capture.errors.invalidName'));
      return;
    }
    // L'espèce est peut-être déjà dans le Faunex de l'utilisateur (ou déjà en
    // attente de modération) : inutile d'envoyer un doublon aux modérateurs.
    const alreadyOwned = await findDuplicate(trimmedName, trimmedSpecies || null);
    if (alreadyOwned && alreadyOwned.status === 'pending_review') {
      toast.error(t(
        alreadyOwned.status === 'pending_review' ? 'capture.errors.speciesAwaitingReview' : 'capture.errors.alreadyHaveSpecies',
        { name: alreadyOwned.animal_name },
      ));
      return;
    }


    // Toute demande de modération (vérification d'une identification IA comme
    // soumission d'un animal non reconnu) consomme un slot quotidien : elle
    // aboutit à une capture ajoutée au Faunex après validation.
    if (!(await consumeSlot())) return;
    const consumed = true;
    try {
      // Le modérateur doit voir ce que l'IA proposait pour arbitrer.
      const aiNote = disputedResult
        ? t('capture.manual.aiNote', {
            name: disputedResult.animal_name,
            scientific: disputedResult.scientific_name ? t('capture.manual.aiNoteScientific', { scientific: disputedResult.scientific_name }) : '',
            confidence: typeof disputedResult.confidence === 'number' ? t('capture.manual.aiNoteConfidence', { confidence: disputedResult.confidence }) : '',
          })
        : '';
      const ok = await submitManualEntry({
        name: trimmedName,
        species: trimmedSpecies,
        description: `${trimmedDesc}${aiNote}`,
        observationContext: manualObservationContext,
      });
      if (!ok) {
        // Rien n'a été enregistré : le slot débité est rendu.
        if (consumed) await quota.refund();
        return;
      }
      setSaved(true);
      toast.success(
        disputedResult
          ? t('capture.toasts.verificationRequested')
          : t('capture.toasts.submittedForValidation')
      );
      leaveAfterCapture(1500);
    } catch (err) {
      console.error(err);
      if (consumed) await quota.refund();
      const msg = String((err as { message?: string })?.message ?? err);
      if (msg.includes('SESSION_EXPIRED')) {
        toast.error(t('capture.errors.sessionExpired'));
        return;
      }
      if (msg.includes('captures_unique_pending_per_user') || msg.includes('duplicate key')) {
        // Une demande identique attend déjà la modération : ce n'est pas encore
        // dans le Faunex, dire « Tu as déjà cette espèce » laisserait croire à un bug.
        toast.error(t('capture.errors.speciesAwaitingReview', { name: trimmedName }));
        return;
      }
      toast.error(isDailyLimitError(err) ? quotaMessage : t('capture.errors.submissionError'));
    }
  };

  /** Verrou synchrone : les taps rapides envoyaient plusieurs fois la même demande. */
  const saveManualEntry = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setManualSubmitting(true);
    try {
      await submitManualRequest();
    } finally {
      savingRef.current = false;
      setManualSubmitting(false);
    }
  };


  /**
   * Sortie de l'écran capture. Si c'était la dernière identification du jour,
   * on affiche d'abord l'invitation Premium (tous les parcours : IA validée,
   * soumission manuelle, demande de vérification).
   */
  const leaveAfterCapture = (delay: number) => {
    window.setTimeout(async () => {
      const left = await quota.fetchRemaining();
      if (!isPremium && left !== null && left <= 0) {
        setPremiumPrompt(true);
        return;
      }
      // La carte se range dans Mon Faunex (grille de mes captures) : on y va
      // directement pour que l'animation de rangement s'y joue.
      if (window.sessionStorage.getItem('faunex:pending-shelve')) window.dispatchEvent(new Event('faunex:shelve-pending'));
      navigate('/home');
    }, delay);
  };

  const finishSave = (animal: AnimalResult, imageUrl: string, xpGained: number) => {
    setSaved(true);
    setPreparingBestiary(true);
    setDuplicateCapture(null);
    setPendingShelve({
      animalName: animal.animal_name,
      scientificName: animal.scientific_name ?? null,
      category: animal.category,
      rarity: animal.rarity,
      imageUrl,
      xpGained,
    });
    // Préchargement de la page et décodage de la photo pendant que le bouton
    // tourne : l'animation démarre ensuite sans aucun écran intermédiaire.
    const decode = new Promise<void>((resolve) => {
      const img = new Image();
      const done = () => resolve();
      window.setTimeout(done, 800);
      img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => undefined).finally(done); };
      img.onerror = done;
      img.src = imageUrl;
    });
    void Promise.all([import('./BestiairePage').catch(() => undefined), decode]).then(() => leaveAfterCapture(0));
  };


  const saveToCollection = async () => {
    if (!animalResult) return;
    // Verrou synchrone : plusieurs taps rapides déclenchaient autant d'insertions.
    if (savingRef.current) return;
    savingRef.current = true;
    // Un seul chargement plein écran dès le clic (plus de spinner sur le bouton
    // puis écran intermédiaire) + préchargement du Bestiaire pour éviter
    // l'écran logo à la navigation.
    setPreparingBestiary(true);
    void import('./BestiairePage');
    const cancelPrepare = () => setPreparingBestiary(false);
    let consumed = false;
    try {
      const existing = await findDuplicate(animalResult.animal_name, animalResult.scientific_name);
      if (existing?.status === 'pending_review') {
        cancelPrepare();
        // Une photo en attente de modération n'est pas encore dans le Faunex :
        // proposer de la « remplacer » laisserait croire qu'elle y est déjà.
        if (existing.status === 'pending_review') {
          toast.error(t('capture.errors.speciesAwaitingReview', { name: existing.animal_name }));
          return;
        }
      }
      // Espèce déjà possédée : la photo s'ajoute à sa fiche sans gagner d'XP.
      const isReobservation = Boolean(existing);
      if (!(await consumeSlot())) { cancelPrepare(); return; }
      consumed = true;
      const imageUrl = await insertCapture(animalResult);
      if (!imageUrl) {
        // Upload ou insertion refusée : on rend le slot.
        await quota.refund();
        consumed = false;
        cancelPrepare();
        return;
      }
      consumed = false;
      finishSave(animalResult, imageUrl, isReobservation ? REOBSERVATION_XP : captureXpForRarity(animalResult.rarity));
    } catch (err) {
      cancelPrepare();
      console.error(err);
      if (consumed) await quota.refund();
      const msg = String((err as { message?: string })?.message ?? err);
      if (msg.includes('SESSION_EXPIRED')) {
        toast.error(t('capture.errors.sessionExpired'));
        return;
      }
      if (msg.includes('unique_species_per_user') || msg.includes('duplicate key')) {
        // Sécurité serveur : l'espèce existe déjà. On propose quand même le
        // remplacement de la photo plutôt qu'un simple message bloquant.
        const existing = await findDuplicate(animalResult.animal_name, animalResult.scientific_name).catch(() => null);
        if (existing) {
          setDuplicateCapture(existing);
          return;
        }
        toast.error(t('capture.errors.alreadyHaveSpecies', { name: animalResult.animal_name }));
        return;
      }
      toast.error(isDailyLimitError(err) ? quotaMessage : t('capture.errors.saveError'));
    } finally {
      savingRef.current = false;
    }

  };


  const doReplaceExisting = async () => {
    if (!animalResult || !duplicateCapture) return;
    if (savingRef.current) return;
    savingRef.current = true;
    setPreparingBestiary(true);
    void import('./BestiairePage');
    const cancelPrepare = () => setPreparingBestiary(false);
    let consumed = false;
    try {
      if (!(await consumeSlot())) { cancelPrepare(); return; }
      consumed = true;
      const imageUrl = await replaceCapture(animalResult, duplicateCapture.id);
      if (!imageUrl) {
        await quota.refund();
        consumed = false;
        cancelPrepare();
        return;
      }
      consumed = false;
      finishSave(animalResult, imageUrl, 0);
    } catch (err) {
      cancelPrepare();
      console.error(err);
      if (consumed) await quota.refund();
      toast.error(t('capture.errors.updateError'));
    } finally {
      savingRef.current = false;
    }
  };




  const keepExisting = () => {
    setDuplicateCapture(null);
    toast.info(t('capture.errors.existingPhotoKept'));
    resetCapture();
  };



  return (
    <main className={`bg-foreground flex flex-col ${animalResult && revealPhase === 'done' ? 'h-dvh min-h-0 overflow-hidden' : 'min-h-screen pb-24'}`}>
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,.heic,.heif,.dng,.tif,.tiff"
        className="hidden"
        onChange={importFromGallery}
      />


      

      

      {/* Camera / photo / result */}
      <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
        {/* Camera or captured photo background */}
        <div
          className="absolute inset-0 touch-none"

          onTouchStart={!capturedPhoto ? handleTouchStart : undefined}
          onTouchMove={!capturedPhoto ? handleTouchMove : undefined}
          onTouchEnd={!capturedPhoto ? handleTouchEnd : undefined}
          onClick={!capturedPhoto ? handleTapToFocus : undefined}
        >
          {/* Video is always mounted so the stream stays attached when retaking a photo */}
          <video
            ref={videoRef}
            autoPlay playsInline muted
            className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''} ${capturedPhoto ? 'invisible' : ''}`}
            style={!supportsNativeZoom && zoomLevel > 1 && !capturedPhoto ? { transform: `${facingMode === 'user' ? 'scaleX(-1) ' : ''}scale(${zoomLevel})`, transformOrigin: 'center center' } : undefined}
          />
          {capturedPhoto && (
            <img src={capturedPhoto} alt="Captured" className="absolute inset-0 w-full h-full object-cover" />
          )}
          {!capturedPhoto && !cameraActive && (
            <div className="absolute inset-0 bg-foreground flex items-center justify-center">
              <div className="text-center">
                <Camera className="w-12 h-12 text-primary-foreground/70 mx-auto mb-3" />
                <p className="text-primary-foreground/70 text-sm font-display">{t('capture.camera.activating')}</p>
              </div>
            </div>
          )}

          {/* Focus point indicator */}
          {focusPoint && (
            <div
              className={`absolute pointer-events-none z-30 transition-all duration-300 ${focusAnimating ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}
              style={{ left: focusPoint.x - 28, top: focusPoint.y - 28 }}
            >
              <div className="w-14 h-14 border-2 border-amber rounded-lg flex items-center justify-center">
                <Crosshair className="w-5 h-5 text-amber" />
              </div>
            </div>
          )}
        </div>

        {/* Slight dark veil over the photo so the top controls (back) stay visible on light photos */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/15" />
        {/* Top scrim behind the back button / quota pills */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-black/12 to-transparent"
        />

        {/* Overlay gradient for readability */}
        {(animalResult || identifying || manualMode || identifyError || rejectedImage || revealPhase === 'charging') && (
          <div className={`absolute inset-0 transition-opacity duration-300 ${
            revealPhase === 'charging' ? 'bg-black/60' :
            'bg-gradient-to-t from-foreground via-foreground/70 to-transparent'
          }`} />
        )}

        {/* Zoom indicator + slider */}
        {!capturedPhoto && cameraActive && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
            <div className="flex items-center gap-2 bg-foreground/60 backdrop-blur-sm rounded-full px-4 py-2">
              <ZoomIn className="w-4 h-4 text-primary-foreground/70" />
              <input
                type="range"
                min={1}
                max={maxZoom}
                step={0.1}
                value={zoomLevel}
                onChange={(e) => applyZoom(parseFloat(e.target.value))}
                className="w-32 h-1 accent-primary cursor-pointer"
              />
              <span className="text-primary-foreground text-xs font-display min-w-[2.5rem] text-center">{zoomLevel.toFixed(1)}x</span>
            </div>
          </div>
        )}

        {/* Réglages nature : visibles par tous, réservés au Premium */}
        {!capturedPhoto && cameraActive && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-3">
            {IS_NATIVE_APP && (
              <button
                type="button"
                onClick={takeNativeHdPhoto}
                disabled={quota.exhausted}
                aria-label={t('capture.nature.nativeHd')}
                className="relative w-12 h-12 rounded-full bg-primary-foreground/10 backdrop-blur-sm flex flex-col items-center justify-center text-primary-foreground/80 disabled:opacity-40"
              >
                <Aperture className="w-5 h-5" />
                <span className="text-[9px] font-display font-bold leading-none mt-0.5">HD</span>
              </button>
            )}
            {([
              { key: 'macro', icon: Flower2, active: macro, onClick: toggleMacro },
              { key: 'lock', icon: Lock, active: exposureLocked, onClick: toggleExposureLock },
              { key: 'sharp', icon: ScanEye, active: sharpMode, onClick: () => setSharpMode((v) => !v) },
            ] as const).map(({ key, icon: Icon, active, onClick }) => (
              <button
                key={key}
                type="button"
                onClick={premiumTool(() => {
                  onClick();
                  toast.info(t(`capture.nature.${key}.${active ? 'off' : 'on'}`));
                })}
                aria-label={t(`capture.nature.${key}.label`)}
                aria-pressed={isPremium && active}
                className={`relative w-12 h-12 rounded-full backdrop-blur-sm flex items-center justify-center transition-colors ${isPremium && active ? 'bg-amber text-amber-dark' : 'bg-primary-foreground/10 text-primary-foreground/80'}`}
              >
                <Icon className="w-5 h-5" />
                {!isPremium && !premiumLoading && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-amber flex items-center justify-center">
                    <Crown className="w-2.5 h-2.5 text-amber-dark" />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Viewfinder (only when camera live) */}
        {!capturedPhoto && cameraActive && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-72 h-72 border-2 border-primary-foreground/30 rounded-3xl">
              <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-primary rounded-tl-2xl -translate-x-px -translate-y-px" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-primary rounded-tr-2xl translate-x-px -translate-y-px" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-primary rounded-bl-2xl -translate-x-px translate-y-px" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-primary rounded-br-2xl translate-x-px translate-y-px" />
            </div>
          </div>
        )}

        {/* Top controls */}
        {/* Masqué pendant la révélation : la croix occupe ce coin, les pastilles apparaîtraient dessous. */}
        <div className={`relative z-20 flex items-center justify-between px-6 pt-6 ${revealPhase === 'burst' ? 'invisible' : ''}`}>
          <div className="flex items-center gap-2">
            <button
              onClick={() => (manualMode && disputedResult && !saving && !manualSubmitting ? cancelVerification() : navigate('/'))}
              aria-label={t('common.back')}
              className="p-3 rounded-full bg-primary-foreground/10 text-primary-foreground/70"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            {!capturedPhoto && (
              <>
                <button
                  onClick={toggleFlash}
                  aria-label={t('capture.flash')}
                  aria-pressed={flash}
                  className={`p-3 rounded-full transition-colors ${flash ? 'bg-amber text-amber-dark' : 'bg-primary-foreground/10 text-primary-foreground/70'} ${supportsTorch ? '' : 'opacity-40'}`}
                >
                  <Zap className="w-5 h-5" />
                </button>
                <button
                  onClick={toggleFocusMode}
                  className={`p-3 rounded-full transition-colors ${focusMode === 'manual' ? 'bg-amber text-amber-dark' : 'bg-primary-foreground/10 text-primary-foreground/70'}`}
                >
                  <Focus className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {quota.remaining !== null && !premiumLoading && !isPremium && !quota.unlimited && (
              <div className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 ${quota.exhausted ? 'bg-destructive/25' : 'bg-primary-foreground/10'}`}>
                <Camera className={`w-3.5 h-3.5 ${quota.exhausted ? 'text-destructive' : 'text-primary'}`} />
                <span className="text-primary-foreground/80 text-xs font-display">
                  {quota.remaining}/{DAILY_CAPTURE_LIMIT}
                </span>
              </div>
            )}
          </div>

        </div>

        {/* Quota exhausted banner — above the camera viewfinder */}
        {!capturedPhoto && quota.exhausted && (
          <div className="relative z-20 mx-6 mt-4">
            <div className="rounded-2xl border border-amber/30 bg-amber/15 backdrop-blur-md p-4 shadow-lg">
              <div className="flex items-start gap-3">
                <div className="shrink-0 w-10 h-10 rounded-full bg-amber/25 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-amber-light" />
                </div>
                <div>
                  <p className="text-primary-foreground font-display font-bold text-sm">
                    {isPremium ? t('capture.quota.premiumCapTitle') : t('capture.quota.bannerTitle')}
                  </p>
                  <p className="text-primary-foreground/80 text-xs mt-1 leading-relaxed">
                    {isPremium
                      ? premiumPause
                        ? t('capture.quota.premiumPauseBody', { time: resumeTime })
                        : t('capture.quota.premiumCapBody')
                      : t('capture.quota.bannerBody')}
                  </p>
                  {!isPremium && (
                    <button
                      onClick={() => navigate('/premium')}
                      className="mt-2 rounded-full bg-primary-foreground/90 px-3 py-1.5 text-xs font-display font-semibold text-primary"
                    >
                      {t('capture.quota.premiumCta')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AI Result overlay */}
        {identifying && (
          <div className="relative z-20 flex-1 flex items-center justify-center px-8">
            <div className="text-center max-w-xs">
              <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-3" />
              <p className="text-primary-foreground font-display text-sm">
                {identifyStage === 'compressing'
                  ? t('capture.identify.preparing')
                  : identifyStage === 'retrying'
                    ? t('capture.identify.retrying')
                    : t('capture.identify.analyzing')}
              </p>
              <p className="text-primary-foreground/60 text-xs mt-2">
                {elapsed < 6
                  ? t('capture.identify.hintShort')
                  : elapsed < 15
                    ? t('capture.identify.hintMedium', { elapsed })
                    : t('capture.identify.hintLong', { elapsed })}
              </p>
            </div>
          </div>
        )}


        <RevealStage
          phase={revealPhase}
          rarity={revealRarity}
          animal={revealAnimal}
          funFact={localizedFacts.funFact || revealAnimal?.fun_fact}
          photo={capturedPhoto}
          speciesNumber={revealSpeciesNumber}
          category={animalResult?.category}
          onSkip={skipReveal}
          onPhotoClick={animalResult && !identifying && !saving && !preparingBestiary ? () => setCropOpen(true) : undefined}
          onClose={animalResult && !identifying && !saving && !preparingBestiary ? () => navigate('/home') : undefined}
          stats={animalResult && (typeof animalResult.confidence === 'number' || speciesFinders !== undefined) ? (
            <>
              {typeof animalResult.confidence === 'number' && (
                <span className="inline-flex items-center gap-1.5">
                  <Info aria-hidden />
                  {t('capture.confidence.sure', { confidence: animalResult.confidence })}
                </span>
              )}
              {speciesFinders !== undefined && (
                <span className="inline-flex items-center gap-1.5">
                  <Users aria-hidden />
                  {t('capture.detail.capturedByLabel')} {t('capture.finders.people', { count: speciesFinders })}
                </span>
              )}
            </>
          ) : null}
          actions={animalResult && !identifying ? (
            <>
              <Button variant="default"
                onClick={saveToCollection}
                disabled={saving || preparingBestiary}
                className="w-full h-12 text-sm"
              >
                {saving || preparingBestiary ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {saving || preparingBestiary ? t('capture.actions.saving') : t('capture.reveal.shelve')}
              </Button>
              <Button
                variant="outline"
                onClick={requestVerification}
                disabled={saving || preparingBestiary}
                className="rv-other-species w-full h-12 text-sm"
              >
                <PenLine className="w-4 h-4" />
                {t('capture.requestVerification')}
              </Button>
            </>
          ) : null}
        />

        {animalResult && !identifying && revealPhase === 'done' && (
          <div className="relative z-20 flex-1 flex flex-col justify-end min-h-0">
            {/* Feuille claire — même design que le corps de la fiche espèce */}
            <div
              className="bg-background rounded-t-3xl px-5 pt-5 space-y-4 animate-fade-in min-h-0 max-h-[88dvh] overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y shadow-[0_-10px_30px_hsl(var(--foreground)/0.3)]"
              style={{ paddingBottom: resultActionsHeight + 24, scrollPaddingBottom: resultActionsHeight + 24 }}
            >
              {/* Carte holographique — même rendu que la fiche espèce */}
              {capturedPhoto && (
                <HolographicCard
                  rarity={normalizeRarity(animalResult.rarity)}
                  containInteraction
                  className="relative mx-auto max-w-[220px] aspect-[4/5] rounded-[1.75rem]"
                  style={{ ['--holo-radius' as any]: '1.75rem' }}
                >
                  <div className={`relative w-full h-full rounded-[1.75rem] overflow-hidden holo-frame holo-frame--${normalizeRarity(animalResult.rarity).replace(/_/g, '-')}`}>
                    <div className="absolute top-[14px] right-[14px] z-20 pointer-events-none">
                      <RarityBadge rarity={animalResult.rarity} plain className="rarity-badge--card" />
                    </div>
                    {/* Numéro d'espèce en haut à gauche */}
                    <div className="absolute top-[14px] left-[14px] z-20 pointer-events-none">
                      <SpeciesNumberBadge speciesNumber={revealSpeciesNumber} category={animalResult.category} />
                    </div>
                    <div className="relative w-full h-full rounded-[1.25rem] overflow-hidden">
                      <img src={capturedPhoto} alt={animalResult.animal_name} className="w-full h-full object-cover pointer-events-none select-none" draggable={false} />
                    </div>
                  </div>
                </HolographicCard>
              )}
              {/* Nom + nom scientifique */}
              <div className="text-center">
                <h2 className="text-2xl font-display font-bold text-foreground">{speciesName(animalResult.animal_name)}</h2>
                <p className="text-muted-foreground text-sm italic">{animalResult.scientific_name}</p>
              </div>

              {/* Description — texte simple centré, comme la fiche espèce (sans boîte) */}
              {localizedFacts.description && <p className="text-sm text-foreground/80 leading-relaxed text-center max-w-sm mx-auto">{localizedFacts.description}</p>}

              {/* Infos — liste épurée façon iOS, lignes séparées comme la fiche espèce */}
              <div className="rounded-2xl border border-border bg-card divide-y divide-border/60">
                <ResultInfoRow
                  icon={<Sparkles className="w-4 h-4" />}
                  label={t('capture.detail.rarityLabel')}
                  value={<RarityBadge rarity={animalResult.rarity} plain showLabel className="detail-rarity-line" />}
                />
                {typeof animalResult.confidence === 'number' && (
                  <ResultInfoRow
                    icon={<Info className="w-4 h-4" />}
                    label={t('capture.result.confidenceLabel')}
                    value={t('capture.confidence.sure', { confidence: animalResult.confidence })}
                  />
                )}
                {speciesFinders !== undefined && (
                  <ResultInfoRow
                    icon={<Users className="w-4 h-4" />}
                    label={t('capture.detail.capturedByLabel')}
                    value={t('capture.finders.people', { count: speciesFinders })}
                  />
                )}
              </div>

              {/* Doublon : l'espèce est déjà dans le Faunex — comparatif des photos
                  (cliquables pour les voir en grand). Les boutons sont dans le pied fixe. */}
              {duplicateCapture && (
                <div ref={duplicateRef} className="space-y-3 pt-1 scroll-mt-6">
                  <p className="text-foreground font-display font-semibold text-sm text-center">
                    {t('capture.duplicate.warning', { name: duplicateCapture.animal_name })}
                  </p>
                  <div className="flex gap-3 items-center justify-center">
                    <button type="button" onClick={() => setFullscreenPhoto(duplicateCapture.image_url)} className="text-center">
                      <p className="text-[10px] text-muted-foreground font-display mb-1">{t('capture.duplicate.current')}</p>
                      <img src={duplicateCapture.image_url} alt="" className="w-24 h-24 rounded-xl object-cover border border-border" />
                    </button>
                    <div className="text-muted-foreground text-lg">→</div>
                    <button type="button" onClick={() => capturedPhoto && setFullscreenPhoto(capturedPhoto)} className="text-center">
                      <p className="text-[10px] text-muted-foreground font-display mb-1">{t('capture.duplicate.newPhoto')}</p>
                      {capturedPhoto && <img src={capturedPhoto} alt="" className="w-24 h-24 rounded-xl object-cover border-2 border-primary" />}
                    </button>
                  </div>
                </div>
              )}


            </div>
          </div>
        )}

        {/* Portail hors de la page animée : l'ancrage est réellement celui du viewport. */}
        {animalResult && !identifying && revealPhase === 'done' && createPortal(
          <div ref={resultActionsRef} className="fixed inset-x-0 bottom-0 z-[100] border-t border-border/60 bg-background px-5 pt-3 pb-[max(22px,calc(env(safe-area-inset-bottom)+16px))] shadow-[0_-8px_24px_hsl(var(--foreground)/0.12)] space-y-4">
            {duplicateCapture ? (
              <>
                <Button variant="default"
                  onClick={doReplaceExisting}
                  disabled={saving || preparingBestiary}
                  className="w-full h-12 text-sm"
                >
                  {saving || preparingBestiary ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  {t('capture.duplicate.replacePhoto')}
                </Button>
                <button
                  onClick={keepExisting}
                  className="w-full py-3.5 rounded-full font-display text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  {t('capture.duplicate.keepCurrent')}
                </button>
              </>
            ) : (
              <Button variant="default"
                onClick={saveToCollection}
                disabled={saving || preparingBestiary}
                className="w-full h-12 text-sm"
              >
                {saving || preparingBestiary ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {saving || preparingBestiary ? t('capture.actions.saving') : t('capture.actions.add')}
              </Button>
            )}
            <Button variant="outline"
              onClick={() => setCropOpen(true)}
              disabled={saving || preparingBestiary}
              className="w-full h-12 text-sm"
            >
              <CropIcon className="w-4 h-4" />
              {t('capture.crop.action')}
            </Button>
            <button
              onClick={requestVerification}
              className="mx-auto flex items-center gap-1 text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
            >
              {t('capture.requestVerification')}
            </button>
          </div>,
          // Never anchor into the crop screen: it is removed on close and would take the buttons with it.
          document.querySelector<HTMLElement>('[role="dialog"]:not([data-crop])') ?? document.body,
        )}

        {cropOpen && capturedPhoto && (
          <CropPhotoDialog
            photo={capturedPhoto}
            onCancel={() => setCropOpen(false)}
            onDone={(cropped, area) => {
              setCapturedPhoto(cropped);
              // L'ancien cadrage du sujet ne correspond plus à la photo recadrée.
              setAnimalResult((r) => (r ? { ...r, subject_bbox: null, economy_crop: r.economy_crop ? undefined : area, economy_validation_id: r.economy_crop ? undefined : r.economy_validation_id } : r));
              setCropOpen(false);
            }}
          />
        )}

        {/* Technical failure (network / AI) — not a real "unknown animal" */}
        {identifyError && !identifying && !animalResult && (
          <div className="relative z-20 flex-1 flex flex-col justify-end px-5 pb-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-amber" />
                <h2 className="text-lg font-display font-bold text-primary-foreground">{t('capture.technicalFailure.title')}</h2>
              </div>
              <p className="text-primary-foreground/90 text-sm">{identifyError}</p>
              <div className="flex gap-3">
                <button
                  onClick={retryIdentify}
                  className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-display font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> {t('capture.technicalFailure.retry')}
                </button>
                <button
                  onClick={() => { setIdentifyError(null); setManualMode(true); }}
                  className="flex-1 py-3 rounded-xl bg-primary-foreground/10 text-primary-foreground font-display font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <PenLine className="w-4 h-4" /> {t('capture.technicalFailure.manualEntry')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Refus explicite (représentation d'animal, image issue d'internet, humain).
            L'utilisateur peut tout de même demander une vérification humaine. */}
        {rejectedImage && !manualMode && !identifying && !animalResult && (
          <div className="relative z-20 flex-1 flex flex-col justify-end px-5 pb-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldQuestion className="w-5 h-5 text-amber" />
                <h2 className="text-lg font-display font-bold text-primary-foreground">{rejectedImage.title}</h2>
              </div>
              <p className="text-primary-foreground/90 text-sm leading-relaxed">{rejectedImage.message}</p>
              <div className="flex gap-3">
                <button
                  onClick={resetCapture}
                  className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-display font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> {t('capture.rejected.resumeCapture')}
                </button>
                <button
                  onClick={() => setManualMode(true)}
                  className="flex-1 py-3 rounded-xl bg-primary-foreground/10 text-primary-foreground font-display font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <ShieldQuestion className="w-4 h-4" /> {t('capture.rejected.requestCheck')}
                </button>
              </div>
              <p className="text-primary-foreground/60 text-[11px] text-center">
                {t('capture.rejected.hint')}
              </p>
            </div>
          </div>
        )}



        {/* Manual entry form when AI can't identify */}

        {manualMode && !identifying && !animalResult && (
          <div className="relative z-20 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
{exifFlagged ? (
                  <Info className="w-5 h-5 text-amber" />
                ) : disputedResult || rejectedImage ? (
                  <ShieldQuestion className="w-5 h-5 text-amber" />
                ) : (
                  <PenLine className="w-5 h-5 text-amber" />
                )}
                <h2 className="text-lg font-display font-bold text-primary-foreground">
                  {exifFlagged
                    ? t('capture.manual.humanVerification')
                    : disputedResult || rejectedImage
                      ? t('capture.manual.requestVerificationTitle')
                      : t('capture.manual.unrecognizedAnimal')}
                </h2>
              </div>
              {disputedResult && (
                <div className="rounded-xl border border-primary-foreground/20 bg-primary-foreground/5 px-3 py-2">
                  <p className="text-[10px] font-display uppercase tracking-wide text-primary-foreground/60">
                    {t('capture.manual.aiProposal')}
                  </p>
                  <p className="text-sm text-primary-foreground/90 font-display">
                    {typeof disputedResult.confidence === 'number'
                      ? t('capture.manual.aiProposalConfidence', { name: disputedResult.animal_name, confidence: disputedResult.confidence })
                      : disputedResult.animal_name}
                  </p>
                </div>
              )}
              {!disputedResult && rejectedImage && (
                <div className="rounded-xl border border-amber/30 bg-amber/10 px-3 py-2">
                  <p className="text-[10px] font-display uppercase tracking-wide text-primary-foreground/60">
                    {t('capture.manual.aiRejection')}
                  </p>
                  <p className="text-sm text-primary-foreground/90">{rejectedImage.title}</p>
                </div>
              )}
{!disputedResult && !rejectedImage && taxonHint && (
                <div className="rounded-xl border border-amber/30 bg-amber/10 px-3 py-2.5">
                  {exifFlagged && (
                    <p className="mb-1 flex items-center gap-1.5 text-[10px] font-display font-semibold uppercase tracking-wide text-amber">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      {t('capture.manual.whyModeration')}
                    </p>
                  )}
                  <p className="text-sm text-primary-foreground/90">{taxonHint}</p>
                </div>
              )}
              <p className="text-primary-foreground/90 text-sm">
                {disputedResult
                  ? t('capture.manual.descDisputed')
                  : rejectedImage
                    ? t('capture.manual.descRejected')
                    : t('capture.manual.descDefault')}
              </p>


              <input
                type="text"
                placeholder={t('capture.manual.namePlaceholder')}
                value={manualName}
                onChange={e => setManualName(e.target.value)}
                maxLength={100}
                className="w-full px-4 py-2.5 bg-primary-foreground/10 rounded-xl text-sm text-primary-foreground placeholder:text-primary-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/30 font-body"
              />
              <ManualSpeciesSuggestions
                query={manualName}
                onPick={s => { setManualName(s.name); setManualSpecies(s.scientific_name ?? ''); }}
              />

              <input
                type="text"
                placeholder={t('capture.manual.speciesPlaceholder')}
                value={manualSpecies}
                onChange={e => setManualSpecies(e.target.value)}
                maxLength={100}
                className="w-full px-4 py-2.5 bg-primary-foreground/10 rounded-xl text-sm text-primary-foreground placeholder:text-primary-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/30 font-body italic"
              />
              <textarea
                placeholder={t('capture.manual.descriptionPlaceholder')}
                value={manualDescription}
                onChange={e => setManualDescription(e.target.value)}
                maxLength={500}
                rows={3}
                className="w-full px-4 py-2.5 bg-primary-foreground/10 rounded-xl text-sm text-primary-foreground placeholder:text-primary-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/30 font-body resize-none"
              />
              <p className="text-primary-foreground/70 text-[10px] text-right">{t('capture.manual.charCount', { count: manualDescription.length })}</p>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-2 text-sm text-primary-foreground"><MapPin className="size-4" />{t('capture.observation.locationOptional')}</span>
                <input type="text" value={manualLocation ?? geo.name ?? ''}
                  onChange={e => setManualLocation(e.target.value)} maxLength={200} disabled={manualSubmitting || saving}
                  placeholder={t('capture.detail.locationSearchPlaceholder')}
                  onFocus={e => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                  className="w-full rounded-xl bg-primary-foreground/10 px-4 py-3 text-base text-primary-foreground placeholder:text-primary-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </label>
              <ObservationContextField value={manualObservationContext} onChange={setManualObservationContext}
                disabled={manualSubmitting || saving} onPhoto />
            </div>
          </div>
        )}
      </div>

      {/* Visionneuse plein écran pour comparer l'ancienne et la nouvelle photo */}
      {fullscreenPhoto && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-foreground/95 flex items-center justify-center p-4"
          onClick={() => setFullscreenPhoto(null)}
        >
          <button
            type="button"
            aria-label={t('common.close', { defaultValue: 'Fermer' })}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-primary-foreground/10 flex items-center justify-center"
            onClick={() => setFullscreenPhoto(null)}
          >
            <X className="w-5 h-5 text-primary-foreground" />
          </button>
          <img src={fullscreenPhoto} alt="" className="max-w-full max-h-full object-contain rounded-2xl" />
        </div>,
        document.body,
      )}

      {/* Bottom controls — masqués quand la feuille de résultat est affichée */}
      {!(animalResult && !identifying && revealPhase === 'done') && (
      <div className="relative z-10 flex items-center justify-center gap-6 py-6 px-6">
        {saved ? (
          <button onClick={resetCapture} className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-primary text-primary-foreground font-display text-sm">
            <Camera className="w-4 h-4" />
            {t('capture.actions.newCapture')}
          </button>
        ) : duplicateCapture ? null : manualMode ? (
          <button
            onClick={saveManualEntry}
            disabled={saving || manualSubmitting || !manualName.trim() || !manualDescription.trim()}
            className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-amber text-foreground font-display text-sm disabled:opacity-50"
          >
            {saving || manualSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : disputedResult ? <ShieldQuestion className="w-4 h-4" /> : <PenLine className="w-4 h-4" />}
            {saving || manualSubmitting ? t('capture.actions.sending') : disputedResult ? t('capture.actions.requestVerificationBtn') : t('capture.actions.submitForValidation')}
          </button>
        ) : identifying ? null : capturedPhoto ? null : (
          <>
            {/* Import depuis la bibliothèque photo (web app + apps natives). */}
            <button
              onClick={openGalleryPicker}
              disabled={quota.exhausted}
              aria-label={t('capture.camera.importFromGallery')}
              className="w-12 h-12 rounded-xl bg-primary-foreground/10 flex items-center justify-center disabled:opacity-40"
            >
              <ImageIcon className="w-5 h-5 text-primary-foreground/70" />
            </button>


            <div className="flex flex-col items-center gap-2">
<button
                onClick={takePhoto}
                disabled={quota.exhausted}
                aria-label={quota.exhausted ? t('capture.quota.quotaLabel') : t('capture.camera.takePhoto')}
                className={`shutter-holo w-20 h-20 rounded-full flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed ${capturing ? 'shutter-capturing' : ''}`}
              >
                <span className="shutter-ripple" aria-hidden />
                <span className="shutter-ripple" aria-hidden />
                <span className="shutter-holo-ring" aria-hidden />
                <span className="shutter-inner relative w-16 h-16 rounded-full bg-primary flex items-center justify-center">
                  <Camera className="w-7 h-7 text-primary-foreground relative z-10" />
                </span>
              </button>
{quota.remaining !== null && !quota.exhausted && (
                <p className="text-primary-foreground/85 text-xs font-display text-center max-w-[230px] leading-snug italic">
                  {motivation}
                </p>
              )}
            </div>
            <button onClick={switchCamera} className="w-12 h-12 rounded-xl bg-primary-foreground/10 flex items-center justify-center">
              <SwitchCamera className="w-5 h-5 text-primary-foreground/70" />

            </button>
          </>
        )}
      </div>
      )}

      {/* Invitation Premium — réglages nature du viseur */}
      {natureUpsell && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/50 backdrop-blur-sm p-4 animate-in fade-in" onClick={() => setNatureUpsell(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl animate-in slide-in-from-bottom" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 w-14 h-14 rounded-2xl bg-amber/20 flex items-center justify-center">
              <Crown className="w-7 h-7 text-amber" />
            </div>
            <h2 className="text-center font-display text-lg font-bold text-foreground">{t('capture.nature.upsellTitle')}</h2>
            <p className="mt-2 text-center text-sm text-muted-foreground leading-relaxed">{t('capture.nature.upsellBody')}</p>
            <button
              onClick={() => navigate('/premium')}
              className="mt-5 w-full rounded-full bg-primary px-4 py-3 font-display text-sm font-semibold text-primary-foreground"
            >
              {t('capture.quota.premiumCta')}
            </button>
            <button onClick={() => setNatureUpsell(false)} className="mt-2 w-full py-2 text-sm text-muted-foreground">
              {t('capture.nature.later')}
            </button>
          </div>
        </div>
      )}

      {/* Invitation Premium — dernière identification du jour consommée */}
      {premiumPrompt && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/50 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl animate-in slide-in-from-bottom">
            <div className="mx-auto mb-4 w-14 h-14 rounded-2xl bg-amber/20 flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-amber" />
            </div>
            <h2 className="text-center font-display text-lg font-bold text-foreground">
              {t('capture.quota.bannerTitle')}
            </h2>
            <p className="mt-2 text-center text-sm text-muted-foreground leading-relaxed">
              {t('capture.quota.bannerBody')}
            </p>
            <button
              onClick={() => navigate('/premium')}
              className="mt-5 w-full rounded-full bg-primary px-4 py-3 font-display text-sm font-semibold text-primary-foreground"
            >
              {t('capture.quota.premiumCta')}
            </button>
            <button
              onClick={() => {
                setPremiumPrompt(false);
                window.dispatchEvent(new Event('faunex:shelve-pending'));
                navigate('/home');
              }}
              className="mt-2 w-full rounded-full px-4 py-3 font-display text-sm font-semibold text-muted-foreground"
            >
              {t('capture.quota.premiumLater')}
            </button>
          </div>
        </div>
      )}
    </main>
  );

};

export default CapturePage;
