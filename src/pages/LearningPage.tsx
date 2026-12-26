import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Drawer } from 'vaul';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Camera, Check, ChevronRight, Lock, Sprout, Loader2, Star, Play, RotateCcw, Target, X } from 'lucide-react';
import CaptureQuotaBadge from '@/components/CaptureQuotaBadge';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { learningStatus, startLesson, startNotebookQuiz, learningText, type LearningAttempt } from '@/lib/learning';
import LearningPlayer from '@/components/LearningPlayer';
import sideForest from '@/assets/learning/side-forest.webp';
import sideGarden from '@/assets/learning/side-garden.webp';
import sidePond from '@/assets/learning/side-pond.webp';
import sideMountain from '@/assets/learning/side-mountain.webp';

const chapterWorlds = [sideGarden, sideForest, sidePond, sideMountain];

export default function LearningPage() {
  const { t, i18n } = useTranslation(); const navigate = useNavigate(); const { session } = useAuth(); const client = useQueryClient(); const { isPremium, loading: premiumLoading } = useSubscription(session?.user?.id);
  const status = useQuery({ queryKey: ['learning', session?.user.id], queryFn: learningStatus, staleTime: 0, refetchOnWindowFocus: true, refetchInterval: 60_000 });
  const [pathId, setPathId] = useState(() => session?.user.id ? localStorage.getItem(`learning-path:${session.user.id}`) ?? '' : '');
  const [attempt, setAttempt] = useState<LearningAttempt | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const data = status.data; const path = data?.paths.find(p => p.id === pathId) ?? data?.paths[0];
  const text = (item: object, key: string) => learningText(item as Record<string, unknown>, key, i18n.language.startsWith('en'));
  const lessons = path?.chapters.flatMap(c => c.lessons) ?? [];
  const completed = new Set(data?.completed.filter(c => c.path_id === path?.id).map(c => c.lesson_id));
  const current = lessons.find(l => !completed.has(l.id)); const quota = Boolean(data && data.used >= data.limit);
  const [quotaOpen, setQuotaOpen] = useState(false);
  useEffect(() => {
    if (!attempt) setQuotaOpen(quota);
  }, [quota, attempt]);
  const target = current ?? lessons[lessons.length - 1]; const reviewing = Boolean(target && !current); const offerPremium = quota && data?.premium === false;
  const notebookMissing = data?.notebook ? Math.max(0, data.notebook.required - data.notebook.species) : 0; const [notebookBusy, setNotebookBusy] = useState(false);
  const currentNode = useRef<HTMLDivElement>(null);
  const [farFromStep, setFarFromStep] = useState(false);
  const arrivalId = current?.id ?? lessons[lessons.length - 1]?.id;
  useEffect(() => {
    if (attempt || !arrivalId) return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let stopped = false;
    const stop = () => { stopped = true; };
    const snap = () => { if (!stopped) currentNode.current?.scrollIntoView({ block: 'center', behavior: 'instant' }); };
    const frame = requestAnimationFrame(snap);
    // Re-centre while the page transition and images settle, unless the user starts scrolling.
    const timers = [80, 200, 400, 700, 1100].map(ms => window.setTimeout(snap, ms));
    window.addEventListener('wheel', stop, { passive: true }); window.addEventListener('touchstart', stop, { passive: true });
    return () => { cancelAnimationFrame(frame); timers.forEach(clearTimeout); window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop); };
  }, [path?.id, arrivalId, attempt]);
  useEffect(() => {
    const node = currentNode.current;
    if (attempt || !node) return;
    // Le bouton de retour n'apparaît que quand l'étape en cours sort de la zone utile
    // de l'écran (sous l'en-tête ou au-dessus du bandeau du bas).
    const observer = new IntersectionObserver(([entry]) => setFarFromStep(!entry.isIntersecting), { rootMargin: '-136px 0px -132px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [path?.id, arrivalId, attempt]);
  async function open(id: string) { if (!path) return; if (quota && !completed.has(id)) { setQuotaOpen(true); return; } setBusy(true); setError(''); try { setAttempt(await startLesson(path.id, id)); } catch (e) { const message = String((e as { message?: string }).message); if (message.includes('DAILY_LIMIT')) { setQuotaOpen(true); refresh(); } else setError(t(message.includes('LESSON_LOCKED') ? 'learning.locked' : 'learning.error')); } finally { setBusy(false); } }
  async function openNotebook() { if (busy || notebookBusy || notebookMissing > 0) return; setNotebookBusy(true); setError(''); try { setAttempt(await startNotebookQuiz()); } catch (e) { setError(t(String((e as { message?: string }).message).includes('NOTEBOOK_TOO_SMALL') ? 'learning.notebook.tooSmall' : 'learning.error')); } finally { setNotebookBusy(false); } }
  function refresh() { void client.invalidateQueries({ queryKey: ['learning', session?.user.id] }); }
  if (attempt) return <LearningPlayer key={attempt.id} initial={attempt} onClose={() => { setAttempt(null); refresh(); }} onFinished={refresh} onRetry={() => { const { id, notebook } = attempt.lesson; setAttempt(null); void (notebook ? openNotebook() : open(id)); }} />;
  return <main className="learning-world min-h-screen bg-background pb-[50svh]">
    <PageHeader sticky className="border-b border-border bg-background px-4 py-4"><div className="mx-auto max-w-lg"><div className="flex items-center gap-3"><Button variant="ghost" size="icon" onClick={() => navigate('/defis')} aria-label={t('common.back')}><ArrowLeft className="h-5 w-5" /></Button><h1 className="min-w-0 truncate font-display text-2xl font-bold">{t('learning.title')}</h1><div className="ml-auto flex items-center gap-4"><CaptureQuotaBadge userId={session?.user?.id} isPremium={isPremium} premiumLoading={premiumLoading} /></div></div>
      {data?.notebook && <button type="button" onClick={() => void openNotebook()} disabled={busy || notebookBusy} aria-disabled={notebookMissing > 0} className="mt-3 flex w-full items-center gap-3 border-t border-border pt-3 text-left">
        <Camera className={`h-5 w-5 shrink-0 ${notebookMissing > 0 ? 'text-muted-foreground' : 'text-primary'}`} />
        <span className="min-w-0 flex-1"><span className="block font-display text-sm font-bold">{t('learning.notebook.title')}</span><span className="block truncate text-xs text-muted-foreground">{notebookMissing > 0 ? t('learning.notebook.locked', { count: notebookMissing }) : t('learning.notebook.entry')}</span></span>
        {notebookBusy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /> : notebookMissing > 0 ? <Lock className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
      </button>}
    </div></PageHeader>
    <div className="mx-auto max-w-lg px-4 pt-4">
      {status.isPending && <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />}
      {status.isError && <><p role="alert" className="text-destructive">{t('learning.error')}</p><Button variant="ghost" onClick={() => void status.refetch()}>{t('learning.retry')}</Button></>}
      {path && data && <>
        {data.paths.length > 1 && <section className="pb-7 pt-5">
          {data.paths.length > 1 && <Select value={path.id} onValueChange={id => { setPathId(id); if (session?.user.id) localStorage.setItem(`learning-path:${session.user.id}`, id); }}><SelectTrigger className="h-auto min-h-10 border-0 bg-transparent p-0 text-left font-display text-xl font-bold shadow-none [&>span]:whitespace-normal" aria-label={t('learning.choosePath')}><SelectValue /></SelectTrigger><SelectContent>{data.paths.map(p => <SelectItem key={p.id} value={p.id}>{text(p, 'title')}</SelectItem>)}</SelectContent></Select>}
        </section>}
        {path.chapters.map((chapter, ci) => ({ chapter, ci })).reverse().map(({ chapter, ci }) => <section key={ci} className={`learning-chapter ${ci % 2 ? 'learning-chapter-sky' : ''}`}>
          <div className="learning-chapter-heading flex items-center gap-3 px-4 py-4"><div className="learning-chapter-emblem flex h-11 w-11 shrink-0 items-center justify-center font-display text-xl font-extrabold">{ci + 1}</div><div className="min-w-0"><p className="text-xs font-bold uppercase opacity-80">{t('learning.chapter', { number: ci + 1 })}</p><h2 className="mt-1 font-display text-base font-bold">{text(chapter, 'title')}</h2></div><span className="ml-auto shrink-0 text-sm font-extrabold">{chapter.lessons.filter(l => completed.has(l.id)).length}/{chapter.lessons.length}</span></div>
          <div className="relative"><div aria-hidden="true" className="learning-side learning-side-left" style={{ backgroundImage: `url(${chapterWorlds[ci % chapterWorlds.length]})` }} /><div aria-hidden="true" className="learning-side learning-side-right" style={{ backgroundImage: `url(${chapterWorlds[ci % chapterWorlds.length]})` }} /><div className="learning-board relative mx-auto max-w-sm pb-8 pt-14">{[...chapter.lessons].reverse().map((lesson, li) => {
            const position = lessons.findIndex(item => item.id === lesson.id); const done = completed.has(lesson.id); const active = current?.id === lesson.id; const locked = !done && !active;
            const offset = li % 2 ? 'translate-x-14' : '-translate-x-14';
            return <div key={lesson.id} ref={lesson.id === arrivalId ? currentNode : undefined} className="learning-stop relative flex h-56 flex-col items-center">
              {li < chapter.lessons.length - 1 && <svg aria-hidden="true" viewBox="0 0 300 224" preserveAspectRatio="none" className={`learning-trail pointer-events-none absolute left-1/2 top-12 h-56 w-[300px] max-w-none -translate-x-1/2 ${li % 2 ? '-scale-x-100' : ''}`}><path d="M 94 0 C 94 100, 206 100, 206 224" /></svg>}
              <div className={`relative z-10 flex w-40 flex-col items-center ${offset}`}>
                {active && !quota && <span className="learning-callout absolute -top-9 whitespace-nowrap px-3 py-1.5 text-xs font-extrabold">{t('learning.current')}</span>}
                <Button variant="ghost" size="icon" disabled={busy || locked} aria-label={`${text(lesson, 'title')} · ${t(done ? 'learning.review' : locked ? 'learning.locked' : 'learning.current')}`} onClick={() => void open(lesson.id)} className={`learning-node h-24 w-24 ${done ? 'learning-node-done' : active ? 'learning-node-active' : 'learning-node-locked'}`}>
                  <span className="learning-node-face">{busy && active ? <Loader2 className="h-9 w-9 animate-spin" /> : done ? <Check className="h-10 w-10" strokeWidth={4} /> : locked ? <Lock className="h-7 w-7" /> : <Star className="h-10 w-10" fill="currentColor" />}<span className="learning-step-number">{position + 1}</span></span>
                </Button>
                <p className={`learning-stop-title mt-6 px-2 text-center text-sm font-extrabold ${locked ? 'text-muted-foreground' : 'text-foreground'}`}>{text(lesson, 'title')}</p>
                {done && <span className="mt-1 text-xs font-bold text-primary">{t('learning.done')}</span>}
              </div>
            </div>;
          })}</div></div>
        </section>)}
      </>}
      {!status.isPending && !status.isError && !path && <div className="py-20 text-center"><Sprout className="mx-auto mb-5 h-16 w-16 text-primary" /><p className="text-muted-foreground">{t('learning.empty')}</p></div>}
      {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
    </div>
    {path && farFromStep && createPortal(<button type="button" className="learning-jump font-display" onClick={() => currentNode.current?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
      <Target className="h-4 w-4" /><span>{t('learning.backToStep')}</span>
    </button>, document.body)}
    {path && target && !reviewing && (offerPremium || !quota) && createPortal(<div className="learning-footer">
      <button type="button" className={`learning-cta${offerPremium ? ' learning-cta-premium' : ''}`} disabled={busy} onClick={() => (offerPremium ? navigate('/premium') : void open(target.id))}>
        <span className="learning-cta-icon">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : offerPremium ? <Star className="h-5 w-5" fill="currentColor" /> : reviewing ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" fill="currentColor" />}</span>
        <span className="min-w-0 flex-1"><span className="learning-cta-kicker">{offerPremium ? t('learning.quota') : reviewing ? t('learning.review') : t('learning.start')}</span><span className="learning-cta-title font-display text-base font-extrabold">{offerPremium ? t('learning.premium') : text(target, 'title')}</span></span>
      </button>
    </div>, document.body)}
    <Drawer.Root open={quotaOpen} onOpenChange={setQuotaOpen}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[1400] bg-foreground/40 backdrop-blur-sm" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[1401] rounded-t-3xl bg-background px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 outline-none">
          <div className="mx-auto max-w-sm text-center">
            <div className="mx-auto mb-6 h-1.5 w-10 rounded-full bg-muted" />
            <Drawer.Close asChild><Button variant="ghost" size="icon" className="absolute right-3 top-3" aria-label={t('common.close')}><X className="h-5 w-5" /></Button></Drawer.Close>
            <Sprout className="mx-auto mb-4 h-12 w-12 text-primary" />
            <Drawer.Title className="font-display text-xl font-bold">{t('learning.quota')}</Drawer.Title>
            <Drawer.Description className="mt-3 text-base text-muted-foreground">{t('learning.quotaMessage')}</Drawer.Description>
            {offerPremium && <Button className="mt-6 w-full" onClick={() => navigate('/premium')}>{t('learning.premium')}</Button>}
            <Drawer.Close asChild><Button variant="ghost" className="mt-3 w-full">{t('learning.backPath')}</Button></Drawer.Close>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  </main>;
}