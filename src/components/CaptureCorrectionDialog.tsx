import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Drawer } from 'vaul';
import { Loader2, ScanSearch } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { requestCaptureCorrection } from '@/lib/captureCorrection';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { ObservationContextField, type ObservationContext } from '@/components/capture/ObservationContextField';

type ReportType = 'wrong_species' | 'does_not_exist' | 'internet_image';

/**
 * Fenêtre unique « Corriger l'espèce / Signaler une fiche erronée ».
 * - Avec captureId (propriétaire de la capture) : demande de correction en
 *   modération, qui consomme une analyse du quota.
 * - Sans captureId : signalement de la fiche, sans quota. L'utilisateur choisit
 *   un motif : espèce incorrecte (il propose alors le bon nom) ou fiche qui ne
 *   correspond à aucune espèce réelle.
 */
export function CaptureCorrectionDialog({ captureId, photoUrl, speciesName, speciesScientific, open, onClose, onSubmitted }: {
  captureId?: string;
  photoUrl?: string;
  speciesName: string;
  speciesScientific?: string | null;
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { t } = useTranslation();
  const isReport = !captureId;
  const [type, setType] = useState<ReportType>('wrong_species');
  const [name, setName] = useState('');
  const [scientific, setScientific] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [location, setLocation] = useState('');
  const [observationContext, setObservationContext] = useState<ObservationContext>('wild');
  const [originalContext, setOriginalContext] = useState<string | null>(null);
  const [contextTouched, setContextTouched] = useState(false);
  const [originalLocation, setOriginalLocation] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (!open || !captureId) return;
    let cancelled = false;
    setLocationLoading(true);
    setLocationError(false);
    setContextTouched(false);
    supabase.from('captures').select('location, observation_context').eq('id', captureId).single().then(({ data, error }) => {
      if (cancelled) return;
      setLocationError(Boolean(error));
      setOriginalLocation(data?.location ?? null);
      setLocation(data?.location ?? '');
      setOriginalContext(data?.observation_context ?? null);
      setObservationContext(data?.observation_context === 'captive' ? 'captive' : 'wild');
      setLocationLoading(false);
    });
    return () => { cancelled = true; };
  }, [open, captureId]);

  // Fiche signalée comme n'existant pas : aucun nom à proposer, seul le motif compte.
  const missing = isReport && type === 'does_not_exist';
  // Photo prise sur internet : seul le motif compte, aucun nom à proposer.
  const internet = isReport && type === 'internet_image';
  const noName = missing || internet;
  const needsName = !noName && name.trim().length < 2;

  async function submit() {
    if (lock.current || needsName || locationLoading || locationError) return;
    lock.current = true; setSending(true);
    try {
      if (isReport) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('unauthenticated');
        const reason = noName
          ? (note.trim() || t(internet ? 'species.report.typeInternetImage' : 'species.report.typeDoesNotExist'))
          : `${name.trim()}${scientific.trim() ? ` (${scientific.trim()})` : ''}${note.trim() ? ` — ${note.trim()}` : ''}`;
        const { error } = await supabase.from('species_reports').insert({
          user_id: session.user.id,
          species_name: speciesName,
          scientific_name: speciesScientific || null,
          reason,
          report_type: type,
        });
        // 23505 = signalement déjà envoyé pour cette fiche : on confirme quand même.
        if (error && error.code !== '23505') throw error;
        toast({ title: t('species.report.sent') });
        onSubmitted();
        return;
      }
      if (!captureId) return;
      const result = await requestCaptureCorrection(captureId, name, scientific, note,
        location.trim() !== (originalLocation ?? '').trim() ? location : undefined,
        contextTouched && observationContext !== originalContext ? observationContext : undefined);
      if (result.success || result.reason === 'already_pending') {
        toast({ title: t(result.success ? 'capture.toasts.verificationRequested' : 'capture.correction.alreadyPending') });
        onSubmitted();
      } else {
        toast({ title: t(result.reason === 'daily_limit' ? 'capture.errors.dailyAnalysisLimit' : 'capture.errors.submissionError'), variant: 'destructive' });
      }
    } catch {
      toast({ title: t(isReport ? 'species.report.error' : 'capture.errors.submissionError'), variant: 'destructive' });
    }
    finally { lock.current = false; setSending(false); }
  }

  const fieldClass =
    'h-12 rounded-2xl border-none bg-muted/60 px-4 text-sm shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-primary/40';

  return (
    <Drawer.Root open={open} onOpenChange={(o) => { if (!o && !sending) onClose(); }}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[1400] bg-foreground/40 backdrop-blur-sm" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[1401] flex max-h-[92dvh] flex-col rounded-t-3xl bg-background pb-[calc(1.5rem+env(safe-area-inset-bottom))] outline-none">
          <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-muted" />

          <div className="min-h-0 px-5 pt-4 space-y-5 overflow-y-auto">
            {captureId && photoUrl && <img src={photoUrl} alt={speciesName} className="mx-auto h-28 w-24 rounded-lg object-cover" />}
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <ScanSearch className="h-7 w-7 text-primary" />
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold">{t(isReport ? 'species.report.dialogTitle' : 'capture.correction.title')}</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t(isReport ? (internet ? 'species.report.dialogDescriptionInternet' : missing ? 'species.report.dialogDescriptionMissing' : 'species.report.dialogDescription') : 'capture.correction.description')}
                </p>
              </div>
            </div>

            {isReport && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('species.report.typeLabel')}</span>
                <div className="flex flex-wrap gap-2">
                  {(['wrong_species', 'does_not_exist', 'internet_image'] as const).map(k => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={type === k}
                      onClick={() => setType(k)}
                      className="game-chip inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                    >
                      {t(k === 'internet_image' ? 'species.report.typeInternetImage' : k === 'does_not_exist' ? 'species.report.typeDoesNotExist' : 'species.report.typeWrongSpecies')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-4">
              {!noName && (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('capture.correction.name')}</span>
                    <Input autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={120} placeholder={t('capture.manual.namePlaceholder')} className={fieldClass} />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('capture.manual.speciesPlaceholder')}</span>
                    <Input value={scientific} onChange={e => setScientific(e.target.value)} maxLength={160} placeholder="Ex. Lynx borealis" className={fieldClass} />
                  </label>
                </>
              )}
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('capture.correction.note')}</span>
                <Input
                  autoFocus={noName}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  maxLength={500}
                  placeholder={t(internet ? 'species.report.internetNotePlaceholder' : missing ? 'species.report.missingNotePlaceholder' : 'capture.manual.descriptionPlaceholder')}
                  className={fieldClass}
                />
              </label>
              {!isReport && (
                <>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('capture.observation.locationOptional')}</span>
                  <Input value={location} onChange={e => setLocation(e.target.value)} maxLength={200}
                    disabled={locationLoading || sending || locationError} placeholder={t('capture.detail.locationSearchPlaceholder')}
                    onFocus={e => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                    className={`${fieldClass} text-base`} />
                  {locationError && <span className="text-sm text-destructive">{t('capture.detail.toastRetry')}</span>}
                </label>
                <ObservationContextField value={observationContext} onChange={v => { setContextTouched(true); setObservationContext(v); }}
                  disabled={locationLoading || sending || locationError} />
                </>
              )}
            </div>

            <div className="space-y-2">
              <Button
                onClick={submit}
                disabled={sending || needsName || locationLoading || locationError}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-opacity disabled:opacity-50"
              >
                {sending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t(isReport ? 'species.report.send' : 'capture.actions.requestVerificationBtn')}
              </Button>
              <Button variant="ghost"
                onClick={onClose}
                disabled={sending}
                className="flex h-11 w-full items-center justify-center rounded-2xl text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 disabled:opacity-50"
              >
                {t('capture.detail.cancel')}
              </Button>
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
