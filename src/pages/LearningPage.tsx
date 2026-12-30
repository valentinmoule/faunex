import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Drawer } from 'vaul';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Binoculars, BookOpen, Check, Feather, Flag, Leaf, Loader2, PawPrint, Sprout, Star, X } from 'lucide-react';
import CaptureQuotaBadge from '@/components/CaptureQuotaBadge';
import { SubPageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { chapterChestState, claimChapterChest, learningStatus, startLesson, learningText, type LearningAttempt } from '@/lib/learning';
import RewardBurst from '@/components/rewards/RewardBurst';
import chestClosedArt from '@/assets/quests/chest-closed.webp';
import chestOpenArt from '@/assets/quests/chest-open.webp';
import LearningPlayer from '@/components/LearningPlayer';
import { notifyXpChanged } from '@/lib/xpEvents';
import sideForest from '@/assets/learning/side-forest.webp';
import sideGarden from '@/assets/learning/side-garden.webp';
import sidePond from '@/assets/learning/side-pond.webp';
import sideMountain from '@/assets/learning/side-mountain.webp';

const chapterWorlds = [sideGarden, sideForest, sidePond, sideMountain];
const stepIcons = [Star, Binoculars, Feather, BookOpen, PawPrint, Leaf];
/** Horizontal sway of the trail, indexed by the step's place in the whole path so the curve never breaks between chapters. */
const CURVE = [0, 40, 64, 40, 0, -40, -64, -40];
const ROW = 112;
/** Room kept above the current step for its floating « Commencer » bubble. */
const ACTIVE_EXTRA = 44;
const TRAIL_WIDTH = 320;
const PAD_TOP = 36;
const PAD_BOTTOM = 28;
const MID = TRAIL_WIDTH / 2;

function curve(ax: number, ay: number, bx: number, by: number) {
  const bend = (by - ay) / 2;
  return `M ${ax} ${ay} C ${ax} ${ay + bend}, ${bx} ${by - bend}, ${bx} ${by}`;
}

export default function LearningPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const client = useQueryClient();
  const { isPremium, loading: premiumLoading } = useSubscription(session?.user?.id);
  const status = useQuery({ queryKey: ['learning', session?.user.id], queryFn: learningStatus, staleTime: 0, refetchOnWindowFocus: true, refetchInterval: 60_000 });
  const [pathId, setPathId] = useState(() => session?.user.id ? localStorage.getItem(`learning-path:${session.user.id}`) ?? '' : '');
  const [claimedXp, setClaimedXp] = useState<number | null>(null);
  useEffect(() => {
    if (claimedXp === null) return;
    const timer = window.setTimeout(() => setClaimedXp(null), 1800);
    return () => window.clearTimeout(timer);
  }, [claimedXp]);
  const [attempt, setAttempt] = useState<LearningAttempt | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const data = status.data;
  const path = data?.paths.find(p => p.id === pathId) ?? data?.paths[0];
  const text = (item: object, key: string) => learningText(item as Record<string, unknown>, key, i18n.language.startsWith('en'));
  const lessons = useMemo(() => path?.chapters.flatMap(c => c.lessons) ?? [], [path]);
  const positions = useMemo(() => new Map(lessons.map((lesson, index) => [lesson.id, index])), [lessons]);
  const completed = new Set(data?.completed.filter(c => c.path_id === path?.id).map(c => c.lesson_id));
  const current = lessons.find(l => !completed.has(l.id));
  const openedChests = new Set(data?.chests?.filter(c => c.path_id === path?.id).map(c => c.chapter_id));
  const [chestBusy, setChestBusy] = useState<string | null>(null);
  const [chestXp, setChestXp] = useState<number | null>(null);
  useEffect(() => {
    if (chestXp === null) return;
    const timer = window.setTimeout(() => setChestXp(null), 1900);
    return () => window.clearTimeout(timer);
  }, [chestXp]);
  const quota = Boolean(data && data.used >= data.limit);
  const offerPremium = quota && data?.premium === false;
  const busy = busyId !== null;
  const [quotaOpen, setQuotaOpen] = useState(false);
  useEffect(() => {
    if (!attempt) setQuotaOpen(quota);
  }, [quota, attempt]);

  const world = useRef<HTMLElement>(null);
  const currentNode = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState<'up' | 'down' | null>(null);
  const arrivalId = current?.id ?? lessons[lessons.length - 1]?.id;

  // The chapter banner sticks right under the page header, whatever its real height (safe areas).
  useEffect(() => {
    const main = world.current;
    const header = main?.querySelector('header');
    if (!main || !header) return;
    const measure = () => main.style.setProperty('--learning-header-h', `${header.offsetHeight}px`);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, [attempt]);

  useEffect(() => {
    if (attempt || !arrivalId) return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let stopped = false;
    const stop = () => { stopped = true; };
    const snap = () => { if (!stopped) currentNode.current?.scrollIntoView({ block: 'center', behavior: 'instant' }); };
    const frame = requestAnimationFrame(snap);
    // Re-centre while the page transition and images settle, unless the user starts scrolling.
    const timers = [80, 200, 400, 700, 1100].map(ms => window.setTimeout(snap, ms));
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    return () => { cancelAnimationFrame(frame); timers.forEach(clearTimeout); window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop); };
  }, [path?.id, arrivalId, attempt]);

  useEffect(() => {
    const node = currentNode.current;
    if (attempt || !node) return;
    // The way back only shows once the current step leaves the useful part of the screen
    // (under the header and chapter banner, or below the fold).
    const observer = new IntersectionObserver(([entry]) => {
      setAway(entry.isIntersecting ? null : entry.boundingClientRect.top < window.innerHeight / 2 ? 'up' : 'down');
    }, { rootMargin: '-170px 0px -40px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [path?.id, arrivalId, attempt]);

  useEffect(() => {
    if (!openId) return;
    const outside = (event: PointerEvent) => { if (!(event.target as Element | null)?.closest?.('[data-learning-step]')) setOpenId(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpenId(null); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [openId]);

  async function open(id: string) {
    if (!path) return;
    if (quota && !completed.has(id)) { setQuotaOpen(true); return; }
    setBusyId(id); setError(''); setOpenId(null);
    try {
      setAttempt(await startLesson(path.id, id));
    } catch (e) {
      const message = String((e as { message?: string }).message);
      if (message.includes('DAILY_LIMIT')) { setQuotaOpen(true); refresh(); }
      else setError(t(message.includes('LESSON_LOCKED') ? 'learning.locked' : 'learning.error'));
    } finally { setBusyId(null); }
  }
  async function openChest(chapterId: string) {
    if (!path || chestBusy) return;
    setChestBusy(chapterId); setError(''); setOpenId(null);
    try {
      const { xp } = await claimChapterChest(path.id, chapterId);
      if (xp > 0) { setChestXp(xp); notifyXpChanged(); }
      refresh();
    } catch { setError(t('learning.error')); }
    finally { setChestBusy(null); }
  }
  function refresh() { void client.invalidateQueries({ queryKey: ['learning', session?.user.id] }); }

  if (attempt) return <LearningPlayer key={attempt.id} initial={attempt} dailyProgress={data && completed.has(attempt.lesson?.id) ? { used: data.used, limit: data.limit } : undefined} biome={Math.max(0, path?.chapters.findIndex(chapter => chapter.lessons.some(lesson => lesson.id === attempt.lesson?.id)) ?? 0)} onClose={() => { setAttempt(null); refresh(); }} onFinished={refresh} onClaim={xp => { setAttempt(null); setClaimedXp(xp > 0 ? xp : null); notifyXpChanged(); refresh(); }} onRetry={() => { const { id } = attempt.lesson; setAttempt(null); void open(id); }} />;

  return <main ref={world} className="learning-world min-h-screen bg-background pb-[40svh]">
    <SubPageHeader title={t('learning.title')} onBack={() => navigate('/defis')} backLabel={t('common.back')} className="bg-background" actions={<CaptureQuotaBadge userId={session?.user?.id} isPremium={isPremium} premiumLoading={premiumLoading} />} />
    <div className="mx-auto max-w-lg px-4">
      {status.isPending && <Loader2 className="mx-auto mt-6 h-6 w-6 animate-spin text-primary" />}
      {status.isError && <><p role="alert" className="mt-4 text-destructive">{t('learning.error')}</p><Button variant="ghost" onClick={() => void status.refetch()}>{t('learning.retry')}</Button></>}
      {path && data && <>
        {data.paths.length > 1 && <section className="pb-3 pt-5">
          <Select value={path.id} onValueChange={id => { setPathId(id); setOpenId(null); if (session?.user.id) localStorage.setItem(`learning-path:${session.user.id}`, id); }}>
            <SelectTrigger className="h-auto min-h-10 border-0 bg-transparent p-0 text-left font-display text-xl font-bold shadow-none [&>span]:whitespace-normal" aria-label={t('learning.choosePath')}><SelectValue /></SelectTrigger>
            <SelectContent>{data.paths.map(p => <SelectItem key={p.id} value={p.id}>{text(p, 'title')}</SelectItem>)}</SelectContent>
          </Select>
        </section>}
        {path.chapters.map((chapter, ci) => ({ chapter, ci })).reverse().map(({ chapter, ci }) => {
          const doneCount = chapter.lessons.filter(l => completed.has(l.id)).length;
          const chest = chapterChestState(chapter.lessons, completed, openedChests);
          const chestId = `chest:${chapter.lessons[0]?.id ?? ci}`;
          const chestOpened = openId === chestId;
          // The chest closes the chapter: it sits above the last step, where the path leaves for the next one.
          const chestHeight = ROW + (chest === 'ready' ? ACTIVE_EXTRA : 0);
          const chestY = chestHeight - ROW / 2;
          let y = chestHeight;
          // Latest step first: the path climbs from the bottom of the screen.
          const stops = [...chapter.lessons].reverse().map((lesson, li) => {
            const position = positions.get(lesson.id) ?? 0;
            const done = completed.has(lesson.id);
            const active = current?.id === lesson.id;
            const height = ROW + (active ? ACTIVE_EXTRA : 0);
            const stop = { lesson, position, done, active, locked: !done && !active, milestone: li === 0 || Boolean(lesson.special), x: CURVE[position % CURVE.length], cx: MID + CURVE[position % CURVE.length], cy: y + height - ROW / 2, height };
            y += height;
            return stop;
          });
          const first = stops[0]; const last = stops[stops.length - 1];
          const segments = [
            ...(first ? [{ d: curve(MID, -PAD_TOP - 24, MID, chestY), lit: chest !== 'locked' }, { d: curve(MID, chestY, first.cx, first.cy), lit: first.done }] : []),
            ...stops.slice(1).map((stop, i) => ({ d: curve(stops[i].cx, stops[i].cy, stop.cx, stop.cy), lit: stop.done })),
            ...(last && ci > 0 ? [{ d: curve(last.cx, last.cy, MID, y + PAD_BOTTOM + 24), lit: !last.locked }] : []),
          ];
          const side = chapterWorlds[ci % chapterWorlds.length];
          return <section key={ci} className={`learning-chapter learning-biome-${ci % 4}`}>
            <div className="learning-chapter-bar">
              <div className="learning-chapter-heading px-4 pb-3 pt-3">
                <div className="flex items-center gap-3">
                  <div className="learning-chapter-emblem flex h-10 w-10 shrink-0 items-center justify-center font-display text-lg font-extrabold">{ci + 1}</div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{t('learning.chapter', { number: ci + 1 })}</p>
                    <h2 className="truncate font-display text-base font-bold leading-tight">{text(chapter, 'title')}</h2>
                  </div>
                  <span className="ml-auto shrink-0 text-sm font-extrabold">{doneCount}/{chapter.lessons.length}</span>
                </div>
                <div className="learning-chapter-gauge mt-2.5" aria-hidden="true"><span style={{ width: `${chapter.lessons.length ? (doneCount / chapter.lessons.length) * 100 : 0}%` }} /></div>
              </div>
            </div>
            <div className="relative">
              <div aria-hidden="true" className="learning-side learning-side-left" style={{ backgroundImage: `url(${side})` }} />
              <div aria-hidden="true" className="learning-side learning-side-right" style={{ backgroundImage: `url(${side})` }} />
              <div className="learning-board relative mx-auto max-w-sm" style={{ paddingTop: PAD_TOP, paddingBottom: PAD_BOTTOM }}>
                <svg aria-hidden="true" className="learning-trail" width={TRAIL_WIDTH} height={y} viewBox={`0 0 ${TRAIL_WIDTH} ${y}`} style={{ top: PAD_TOP }}>
                  <g className="learning-trail-edges">{segments.map((s, i) => <path key={i} d={s.d} className={s.lit ? 'learning-trail-lit' : undefined} />)}</g>
                  <g className="learning-trail-fills">{segments.map((s, i) => <path key={i} d={s.d} className={s.lit ? 'learning-trail-lit' : undefined} />)}</g>
                </svg>
                {chapter.lessons.length > 0 && <div data-learning-step data-testid="chapter-chest" className={`learning-stop learning-chest-stop${chest === 'ready' ? '' : ' learning-stop-locked'}`} style={{ height: chestHeight }}>
                  <div className="learning-stop-slot">
                    {chest === 'ready' && <span aria-hidden="true" className="learning-start-bubble font-display">{t('learning.chestOpen')}</span>}
                    <button type="button" className="learning-chest" data-state={chest} disabled={chestBusy !== null} aria-expanded={chest === 'ready' ? undefined : chestOpened} aria-label={`${t('learning.chestLabel', { number: ci + 1 })} · ${t(chest === 'ready' ? 'learning.chestOpen' : chest === 'opened' ? 'learning.chestOpened' : 'learning.chestLocked')}`} onClick={() => { if (chest === 'ready') void openChest(chapter.lessons[0].id); else setOpenId(chestOpened ? null : chestId); }}>
                      <img src={chest === 'opened' ? chestOpenArt : chestClosedArt} alt="" width={84} height={84} draggable={false} />
                    </button>
                  </div>
                  {chestOpened && chest !== 'ready' && <div role="group" aria-label={t('learning.chestLabel', { number: ci + 1 })} className="learning-pop">
                    <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{t('learning.chapter', { number: ci + 1 })} · {text(chapter, 'title')}</p>
                    <p className="mt-1.5 text-sm font-semibold">{t(chest === 'opened' ? 'learning.chestOpened' : 'learning.chestLocked')}</p>
                  </div>}
                </div>}
                {stops.map(({ lesson, position, done, active, locked, milestone, x, height }) => {
                  const Icon = done ? Check : milestone ? Flag : stepIcons[position % stepIcons.length];
                  const state = done ? 'done' : active ? 'active' : 'locked';
                  const opened = openId === lesson.id;
                  const number = t('learning.lesson', { number: position + 1 });
                  return <div key={lesson.id} data-learning-step ref={lesson.id === arrivalId ? currentNode : undefined} className={`learning-stop learning-stop-${state}`} style={{ height, '--x': `${x}px` } as CSSProperties}>
                    <div className="learning-stop-slot">
                      {active && <span aria-hidden="true" className="learning-start-bubble font-display">{t('learning.start')}</span>}
                      <button type="button" disabled={busy} aria-expanded={opened} aria-label={`${number} · ${t(done ? 'learning.review' : locked ? 'learning.locked' : 'learning.current')}`} className={`learning-node${milestone ? ' learning-node-milestone' : ''}`} onClick={() => { if (active && quota) { setOpenId(null); setQuotaOpen(true); } else setOpenId(opened ? null : lesson.id); }}>
                        {busyId === lesson.id ? <Loader2 className="animate-spin" /> : <Icon strokeWidth={done ? 4 : 2.6} fill={!done && Icon === Star ? 'currentColor' : 'none'} />}
                      </button>
                    </div>
                    {opened && <div role="group" aria-label={number} className="learning-pop">
                      <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{t('learning.chapter', { number: ci + 1 })} · {text(chapter, 'title')}</p>
                      <p className="mt-0.5 font-display text-lg font-extrabold leading-tight">{number}</p>
                      {locked
                        ? <p className="mt-1.5 text-sm font-semibold">{t('learning.locked')}</p>
                        : <>
                          {done && <p className="mt-1 flex items-center gap-1.5 text-sm font-bold"><Check className="h-4 w-4" strokeWidth={4} />{t('learning.done')}</p>}
                          <button type="button" className="learning-pop-action font-display" disabled={busy} onClick={() => void open(lesson.id)}>{t(done ? 'learning.review' : 'learning.start')}</button>
                        </>}
                    </div>}
                  </div>;
                })}
              </div>
            </div>
          </section>;
        })}
      </>}
      {!status.isPending && !status.isError && !path && <div className="py-20 text-center"><Sprout className="mx-auto mb-5 h-16 w-16 text-primary" /><p className="text-muted-foreground">{t('learning.empty')}</p></div>}
      {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
    </div>
    {path && away && createPortal(<button type="button" className="learning-jump" aria-label={t('learning.backToStep')} onClick={() => currentNode.current?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
      {away === 'up' ? <ArrowUp className="h-6 w-6" strokeWidth={3} /> : <ArrowDown className="h-6 w-6" strokeWidth={3} />}
    </button>, document.body)}
    {chestXp !== null && <RewardBurst xp={chestXp} />}
    {claimedXp !== null && createPortal(<div className="shelve-xp-reward" role="status" aria-live="polite">
      <span className="shelve-xp-orb">XP</span><strong>+{claimedXp} XP</strong>
      <i aria-hidden="true" className="shelve-xp-spark shelve-xp-spark-one" /><i aria-hidden="true" className="shelve-xp-spark shelve-xp-spark-two" /><i aria-hidden="true" className="shelve-xp-spark shelve-xp-spark-three" />
    </div>, document.body)}
    <Drawer.Root open={quotaOpen} onOpenChange={setQuotaOpen}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[1400] bg-foreground/40 backdrop-blur-sm" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[1401] rounded-t-3xl bg-background px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 outline-none">
          <div className="mx-auto max-w-sm text-center">
            <div className="mx-auto mb-6 h-1.5 w-10 rounded-full bg-muted" />
            <Drawer.Close asChild><Button variant="ghost" size="icon" className="absolute right-3 top-3" aria-label={t('common.close')}><X className="h-5 w-5" /></Button></Drawer.Close>
            <Sprout className="mx-auto mb-4 h-12 w-12 text-primary" />
            <Drawer.Title className="font-display text-xl font-bold">{t('learning.resultDaily', { count: data?.used ?? 0 })}</Drawer.Title>
            <Drawer.Description className="mt-3 text-base text-muted-foreground">{t('learning.resultDailyLine')}</Drawer.Description>
            {offerPremium && <Button className="mt-6 w-full" onClick={() => navigate('/premium')}>{t('learning.premium')}</Button>}
            <Drawer.Close asChild><Button variant="ghost" className="mt-3 w-full">{t('learning.backPath')}</Button></Drawer.Close>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  </main>;
}
