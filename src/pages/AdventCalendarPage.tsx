import { notifyXpChanged } from '@/lib/xpEvents';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Camera, Check, Gift, HelpCircle, Lock, Loader2, Snowflake } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import BadgeRewardSheet from '@/components/BadgeRewardSheet';
import BadgeMedallion from '@/components/BadgeMedallion';
import { useAdventCalendars } from '@/hooks/useAdventCalendars';
import { adventCountdown, adventKind, adventState, adventToday, adventUnlockIn, canOpenAdvent, type AdventKind } from '@/lib/advent';
import RewardBurst from '@/components/rewards/RewardBurst';

const KIND_ICON: Record<AdventKind, typeof Gift> = { photo: Camera, gift: Gift, quiz: HelpCircle, badge: Award };
import cover from '@/assets/collections/advent-2026-v2.jpg';

export default function AdventCalendarPage() {
  const { id } = useParams(); const navigate = useNavigate(); const { t, i18n } = useTranslation();
  const { collections, submissions, loaded, now, reload } = useAdventCalendars();
  const calendar = collections.find(c => c.id === id);
  const own = submissions.filter(s => s.collection_id === id);
  const [selected, setSelected] = useState<number | null>(null); const panelRef = useRef<HTMLElement>(null);
  const [burst, setBurst] = useState<number | null>(null); const [wrong, setWrong] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false); const [reward, setReward] = useState(false); const [badgeClaimed, setBadgeClaimed] = useState(false);
  useEffect(() => { if (!id) return; void supabase.from('user_badges').select('badge_id').eq('badge_id', `advent_${id}`).then(({ data }) => setBadgeClaimed(Boolean(data?.length))); }, [id]);
  if (!loaded) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>;
  if (!calendar) return <main className="p-6"><Button variant="ghost" onClick={() => navigate(-1)}><ArrowLeft />{t('bestiary.common.back')}</Button><p>{t('advent.notFound')}</p></main>;
  if (!canOpenAdvent(calendar.calendar_year, now)) {
    const cd = adventCountdown(calendar.calendar_year, now);
    const units = [{ v: cd.days, l: t('advent.countdownDays') }, { v: cd.hours, l: t('advent.countdownHours') }, { v: cd.minutes, l: t('advent.countdownMinutes') }];
    return <main className="min-h-screen bg-background pb-28">
      <PageHeader sticky className="bg-background/90 px-5 pb-3 backdrop-blur-xl"><div className="mx-auto flex max-w-lg items-center gap-3"><Button variant="ghost" size="icon" aria-label={t('bestiary.common.back')} onClick={() => navigate('/home?tab=collections')}><ArrowLeft /></Button><span className="font-display text-sm font-bold">{t('advent.title')}</span></div></PageHeader>
      <div className="mx-auto max-w-lg px-5">
        <div className="relative mt-2 h-64 overflow-hidden rounded-lg"><img src={cover} width={1024} height={1536} alt="" className="h-full w-full object-cover object-center" /><div className="absolute inset-x-0 bottom-0 bg-background/90 px-4 py-3"><h1 className="font-display text-xl font-bold">{i18n.language.startsWith('en') ? calendar.title_en || calendar.title : calendar.title}</h1><p className="mt-1 text-xs text-muted-foreground">{t('advent.period', { year: calendar.calendar_year })}</p></div></div>
        <section className="py-6 text-center">
          <h2 className="font-display text-lg font-bold">{t('advent.teaserTitle')}</h2>
          <div className="mt-4 flex justify-center gap-2">{units.map(u => <div key={u.l} className="flex w-20 flex-col items-center rounded-lg border border-primary/30 bg-primary/10 py-3"><span className="font-display text-2xl font-bold text-primary">{u.v}</span><span className="text-[11px] text-muted-foreground">{u.l}</span></div>)}</div>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">{t('advent.teaserMessage')}</p>
        </section>
        <div className="flex items-center justify-between py-2"><p className="font-display text-sm font-semibold">{t('advent.teaserDoors')}</p><Snowflake className="size-5 text-primary" /></div>
        <div className="grid grid-cols-4 gap-2 pt-3">
          {calendar.calendar_days.map(d => <div key={d.day} aria-label={t('advent.day', { day: d.day })} className="relative flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card px-1"><span className="font-display text-xl font-bold">{d.day}</span><Gift className="text-muted-foreground/50" /></div>)}
        </div>
        <section className="flex flex-col items-center py-8 text-center"><BadgeMedallion badgeId={`advent_${calendar.id}`} group="collections" state="locked" size={120} /><h2 className="mt-3 font-display font-bold">{t('advent.badge', { year: calendar.calendar_year })}</h2><p className="mt-1 text-xs text-muted-foreground">{t('advent.teaserBadge')}</p></section>
      </div>
    </main>;
  }
  const count = new Set(own.filter(s => s.approved_at).map(s => s.day)).size;
  const today = adventToday(calendar.calendar_year, now);
  const tomorrow = today && today < 24 ? today + 1 : null;
  const current = selected ?? today ?? calendar.calendar_days.find(d => adventState(calendar.calendar_year, d.day, now, own) === 'catchup')?.day ?? null;
  const pick = (day: number) => { setSelected(day); requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })); };
  const challenge = calendar.calendar_days.find(d => d.day === current);
  const state = challenge ? adventState(calendar.calendar_year, challenge.day, now, own) : null;
  const claim = async (answer?: number) => {
    if (!challenge || claiming) return; setClaiming(true); setWrong(null);
    const { data, error } = await supabase.rpc('claim_advent_day', { p_collection: calendar.id, p_day: challenge.day, ...(answer !== undefined ? { p_answer: answer } : {}) });
    setClaiming(false);
    if (data === -1) { setWrong(answer ?? null); toast.error(t('advent.quizWrong')); return; }
    if (error || data === null) { toast.error(t('advent.error')); return; }
    await reload();
    notifyXpChanged();
    if (adventKind(challenge) === 'badge') setReward(true);
    else if (data > 0) { setBurst(data); window.setTimeout(() => setBurst(null), 1900); }
  };
  const badge = { id: `advent_${calendar.id}`, name: t('advent.badge', { year: calendar.calendar_year }), description: t('advent.badgeDescription'), group: 'collections' as const, icon: '🎄', xp: calendar.final_badge_xp, total: 24 };
  return <main className="min-h-screen bg-background pb-28">
    <PageHeader sticky className="bg-background/90 px-5 pb-3 backdrop-blur-xl"><div className="mx-auto flex max-w-lg items-center gap-3"><Button variant="ghost" size="icon" aria-label={t('bestiary.common.back')} onClick={() => navigate(-1)}><ArrowLeft /></Button><span className="font-display text-sm font-bold">{t('advent.title')}</span>{!calendar.published && <span className="ml-auto text-xs text-muted-foreground">{t('advent.draft')}</span>}</div></PageHeader>
    <div className="mx-auto max-w-lg px-5">
      <div className="relative mt-2 h-52 overflow-hidden rounded-lg"><img src={cover} width={1024} height={1536} alt="" className="h-full w-full object-cover object-center" /><div className="absolute inset-x-0 bottom-0 bg-background/90 px-4 py-3"><h1 className="font-display text-xl font-bold">{i18n.language.startsWith('en') ? calendar.title_en || calendar.title : calendar.title}</h1><p className="mt-1 text-xs text-muted-foreground">{t('advent.period', { year: calendar.calendar_year })}</p></div></div>
      <div className="flex items-center justify-between py-5"><p className="font-display text-sm font-semibold">{t('advent.progress', { count })}</p><Snowflake className="size-5 text-primary" /></div>
      {challenge && (() => {
        const kind = adventKind(challenge); const en = i18n.language.startsWith('en');
        const open = state === 'today' || state === 'catchup';
        const options = (en ? challenge.options_en : challenge.options) ?? challenge.options ?? [];
        const canBadge = new Set(own.filter(s => s.approved_at && s.day !== challenge.day).map(s => s.day)).size >= 23;
        return <section ref={panelRef} className="mb-5 rounded-lg border border-primary/30 bg-primary/5 px-4 py-5 text-center animate-in fade-in slide-in-from-bottom-2" aria-live="polite" key={challenge.day}>
          <p className="text-xs font-semibold text-primary">{t('advent.day', { day: challenge.day })} · {t(`advent.${state}`, { day: challenge.day })}</p>
          <h2 className="mt-2 font-display text-lg font-bold">{state === 'locked' && challenge.day !== tomorrow ? t('advent.locked', { day: challenge.day }) : en ? challenge.title_en || challenge.title : challenge.title}</h2>
          {state === 'locked' && challenge.day === tomorrow && (() => { const u = adventUnlockIn(calendar.calendar_year, challenge.day, now); return <p className="mt-2 text-sm text-muted-foreground"><Lock className="mr-1 inline size-3.5" />{t('advent.unlockIn', { hours: u.hours, minutes: u.minutes })} · +{challenge.xp} XP</p>; })()}
          {(open || (state === 'locked' && challenge.day === tomorrow)) && kind === 'photo' && <p className="mt-3 inline-flex rounded-full bg-background px-3 py-1 text-xs font-semibold">{challenge.categories.length ? t('advent.photoCategories', { list: challenge.categories.join(', ') }) : t('advent.photoAny')}</p>}
          {open && kind === 'photo' && <><p className="mt-1 text-xs text-muted-foreground">{state === 'catchup' ? t('advent.catchupHint') : t('advent.photoHint')}</p><Button className="mt-4" onClick={() => navigate('/capture')}><Camera />{t('advent.capture')}</Button></>}
          {open && kind === 'gift' && <Button className="mt-4" disabled={claiming} onClick={() => claim()}>{claiming ? <Loader2 className="animate-spin" /> : <Gift />}{t('advent.openGift', { xp: challenge.xp })}</Button>}
          {open && kind === 'quiz' && <div className="mt-4 grid gap-2 text-left">{options.map((o, i) => <Button key={i} variant="outline" disabled={claiming} onClick={() => claim(i)} className={`h-auto justify-start whitespace-normal py-3 text-left ${wrong === i ? 'border-destructive text-destructive' : ''}`}>{o}</Button>)}<p className="text-center text-xs text-muted-foreground">{t('advent.quizHint', { xp: challenge.xp })}</p></div>}
          {open && kind === 'badge' && (canBadge ? <Button className="mt-4" disabled={claiming} onClick={() => claim()}>{claiming ? <Loader2 className="animate-spin" /> : <Award />}{t('advent.unlockBadge')}</Button> : <p className="mt-2 text-sm text-muted-foreground">{t('advent.badgeNeeds', { count: Math.max(0, 23 - new Set(own.filter(s => s.approved_at && s.day !== challenge.day).map(s => s.day)).size) })}</p>)}
          {state === 'complete' && <Button className="mt-4" disabled={claiming} onClick={() => claim()}>{claiming ? <Loader2 className="animate-spin" /> : <Gift />}{t('advent.claim', { xp: challenge.xp })}</Button>}
        </section>;
      })()}
      <div className="grid grid-cols-4 gap-2">
        {calendar.calendar_days.map(d => { const s = adventState(calendar.calendar_year, d.day, now, own); const done = s === 'complete' || s === 'claimed'; return <Button key={d.day} variant="outline" aria-label={t('advent.day', { day: d.day })} onClick={() => pick(d.day)} className={`relative h-auto aspect-[4/5] min-w-0 flex-col gap-2 rounded-lg px-1 ${d.day === current ? 'ring-2 ring-primary ring-offset-2 ring-offset-background ' : ''}${s === 'today' ? 'border-primary bg-primary/10 animate-pulse' : s === 'catchup' ? 'border-primary/50 border-dashed' : done ? 'border-primary/40 bg-secondary' : 'bg-card'}`}>{d.day === tomorrow && s === 'locked' && <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-primary px-1.5 py-px text-[9px] font-bold text-primary-foreground">{t('advent.tomorrowTag')}</span>}<span className="font-display text-xl font-bold">{d.day}</span>{(() => { const Icon = KIND_ICON[adventKind(d)]; return done ? <Check className="text-primary" /> : s === 'locked' ? <Lock className="text-muted-foreground/50" /> : s === 'pending' ? <Loader2 className="text-muted-foreground" /> : <Icon className={s === 'today' || s === 'catchup' ? 'text-primary' : 'text-muted-foreground/50'} />; })()}</Button>; })}
      </div>
      <section className="flex flex-col items-center py-8 text-center"><BadgeMedallion badgeId={badge.id} group="collections" state={badgeClaimed ? 'claimed' : count === 24 ? 'claimable' : 'locked'} size={120} /><h2 className="mt-3 font-display font-bold">{badge.name}</h2><p className="mt-1 text-xs text-muted-foreground">{t('advent.badgeDescription')}</p>{count === 24 && !badgeClaimed && <Button className="mt-4" onClick={() => setReward(true)}><Gift />{t('advent.claim', { xp: badge.xp })}</Button>}</section>
    </div>
    {burst !== null && <RewardBurst xp={burst} />}
    {reward && <BadgeRewardSheet entry={{ badge, progress: count, earned: count === 24, claimed: badgeClaimed }} onClose={() => setReward(false)} onClaimed={() => setBadgeClaimed(true)} />}
  </main>;
}