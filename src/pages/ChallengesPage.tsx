import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ExplorersLeaderboard from '@/components/ExplorersLeaderboard';
import { hapticTap } from '@/lib/haptics';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronRight, Play, Sprout } from 'lucide-react';
import LeagueWeekRecap from '@/components/league/LeagueWeekRecap';
import { PageHeader } from '@/components/PageHeader';
import HeaderLevelPill from '@/components/HeaderLevelPill';
import QuestsInline, { QuestRow } from '@/components/QuestsInline';
import CaptureQuotaBadge from '@/components/CaptureQuotaBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { learningStatus, learningText } from '@/lib/learning';
import { usePendingQuestRewards } from '@/hooks/usePendingQuestRewards';
import { foxBinoculars as foxThink } from '@/assets/mascot';
import MascotScene from '@/components/MascotScene';
import StreakCard from '@/components/StreakCard';
import { useUnreadNotifications } from '@/hooks/useHeaderData';
import { challengesViewParams, parseChallengesView, type ChallengesTab, type LeaderboardBoard } from '@/lib/leaderboardBoard';
import { getBadgeArt } from '@/lib/badgeArt';


/** Onglet « Défis » : Académie mise en avant, puis les quêtes. */
export default function ChallengesPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { isPremium, loading: premiumLoading } = useSubscription(session?.user?.id);
  const unreadCount = useUnreadNotifications(session?.user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const { tab, board } = parseChallengesView(searchParams.get('tab'), searchParams.get('board'));
  const setView = (nextTab: ChallengesTab, nextBoard: LeaderboardBoard = 'league') => setSearchParams(challengesViewParams(nextTab, nextBoard), { replace: true });
  const [headerHidden, setHeaderHidden] = useState(false);
  const pendingRewards = usePendingQuestRewards();

  const status = useQuery({ queryKey: ['learning', session?.user.id], queryFn: learningStatus, enabled: !!session?.user, staleTime: 5 * 60_000 });
  const data = status.data;
  const pathId = session?.user.id ? localStorage.getItem(`learning-path:${session.user.id}`) : null;
  const path = data?.paths.find(p => p.id === pathId) ?? data?.paths[0];
  const en = i18n.language.startsWith('en');
  const done = new Set(data?.completed.filter(c => c.path_id === path?.id).map(c => c.lesson_id));
  const chapters = path?.chapters ?? [];
  const chapterIndex = Math.max(0, chapters.findIndex(c => c.lessons.some(l => !done.has(l.id))));
  const chapter = chapters[chapterIndex];
  const chapterDone = chapter ? chapter.lessons.filter(l => done.has(l.id)).length : 0;
  const total = chapter?.lessons.length ?? 0;
  const allDone = chapters.length > 0 && chapters.every(c => c.lessons.every(l => done.has(l.id)));
  const pct = total ? Math.round((chapterDone / total) * 100) : 0;
  const cta = allDone ? t('challenges.review') : done.size === 0 ? t('challenges.start') : t('challenges.continue');

  return (
    <main className="calm-screen min-h-screen bg-background pb-28">
      <PageHeader sticky autoHide onHiddenChange={setHeaderHidden} className="ds-bar px-4 py-4">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          {/* Accès au profil (avatar) à gauche ; compteurs et notifications à droite */}
          <div className="flex min-w-0 items-center gap-3"><HeaderLevelPill /></div>
          <div className="flex min-w-0 items-center gap-4">
            <CaptureQuotaBadge userId={session?.user?.id} isPremium={isPremium} premiumLoading={premiumLoading} />
            <button
              onClick={() => navigate('/notifications')}
              aria-label={t('social.notifications.title')}
              className="relative -mr-1 h-10 w-10 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
            >
              <span className="relative inline-flex">
                <Bell className="w-5 h-5 text-foreground" />
                {unreadCount > 0 && (
                  <span aria-hidden className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-destructive" />
                )}
              </span>
            </button>
          </div>
        </div>
      </PageHeader>
      <div className={`hub-tabbar sticky z-30 mx-auto max-w-lg px-4 pt-2 pb-2 hub-tabbar--veil ${headerHidden ? 'top-0 hub-tabbar--hidden' : 'top-[73px]'}`}>
        <div className="calm-seg w-full" role="tablist">
          {([
            { key: 'challenges' as const, label: t('nav.challenges') },
            { key: 'leaderboard' as const, label: t('challenges.tabRankings') },
          ]).map(({ key, label }) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => { if (tab !== key) hapticTap(); setView(key); }} className="calm-seg-item px-2">
              <span className="relative truncate">{label}</span>
              {key === 'challenges' && pendingRewards > 0 && <span aria-hidden className="ml-1.5 h-2 w-2 shrink-0 rounded-full bg-destructive" />}
            </button>
          ))}
        </div>
      </div>
      {tab === 'leaderboard' ? (
        <div className="ds-enter mx-auto max-w-lg">
          <ExplorersLeaderboard
            board={board}
            onBoardChange={(next) => setView('leaderboard', next)}
            renderLeague={(node) => <LeagueWeekRecap userId={session?.user?.id}>{node}</LeagueWeekRecap>}
          />
        </div>
      ) : (
      <div className="ds-enter mx-auto max-w-lg px-4 pt-2 space-y-3">
        <h1 className="sr-only">{t('nav.challenges')}</h1>

        <StreakCard userId={session?.user?.id} />

        <button
          type="button"
          onClick={() => navigate('/apprendre')}
          className="calm-card calm-press calm-enter block w-full overflow-hidden p-4 text-left"
          style={{ animationDelay: '60ms' }}
        >
          <QuestRow
            art={<MascotScene src={foxThink} className="fox-fur h-14 w-14" />}
            kicker={<span className="inline-flex min-w-0 items-center gap-1 text-primary"><Sprout className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{t('challenges.trainingEyebrow')}</span></span>}
            title={chapter ? learningText(chapter as unknown as Record<string, unknown>, 'title', en) : t('challenges.academyDesc')}
            percent={chapter ? pct : undefined}
            count={<><span className="mr-1.5 font-body font-medium text-muted-foreground">{t('challenges.chapter', { n: chapterIndex + 1 })}</span>{chapterDone}/{total}</>}
            xp={5}
          />
          <span className="calm-btn mt-4">
            <Play className="h-4 w-4 fill-current" />{cta}
          </span>
        </button>

        <QuestsInline />

        <button
          type="button"
          aria-label={t('profile.page.drawer.badgesSeeAll')}
          onClick={() => { hapticTap(); navigate('/home?tab=badges'); }}
          className="calm-card calm-press flex w-full items-center gap-4 p-4 text-left"
        >
          <img src={getBadgeArt('level_5')} alt="" aria-hidden loading="lazy" className="h-16 w-16 shrink-0 object-contain" />
          <span className="min-w-0 flex-1">
            <span className="block font-display font-bold text-foreground">{t('profile.badges.title')}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{t('profile.page.drawer.badgesSeeAll')}</span>
          </span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
        </button>
      </div>
      )}
    </main>
  );
}
