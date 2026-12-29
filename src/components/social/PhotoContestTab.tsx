import { useCallback, useEffect, useState } from 'react';
import InlineLoader from '@/components/InlineLoader';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Camera, Check, ChevronRight, Vote } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { thumbUrl } from '@/lib/imageUrl';
import MascotScene from '@/components/MascotScene';
import { foxPhoto } from '@/assets/mascot';
import { rarityTileBorder } from '@/lib/bestiary';
import RewardBurst from '@/components/rewards/RewardBurst';
import CardDetailSheet from '@/components/CardDetailSheet';
import ContestTile from '@/components/social/ContestTile';
import ContestVoteView from '@/components/social/ContestVoteView';
import ContestParticipateView, { type EligibleWeekCapture, type MyContestEntry } from '@/components/social/ContestParticipateView';
import ContestWinnersView from '@/components/social/ContestWinnersView';
import {
  type BallotEntry,
  type ContestWinner,
  CONTEST_BALLOT_QUERY_KEY,
  contestErrorKey,
  currentContestWeekStart,
} from '@/hooks/usePhotoContest';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import type { AnimalCard, Rarity } from '@/data/mockData';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { primeGyroscopePermission } from '@/lib/gyroscope';
import { playSfx } from '@/lib/sfx';
import { notifyXpChanged } from '@/lib/xpEvents';

type ContestSubView = 'vote' | 'winners';

function parisVoteEnd(now = new Date()): Date {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(now).map((p) => [p.type, p.value]));
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
  const base = Date.UTC(+parts.year, +parts.month - 1, +parts.day + (7 - dow));
  for (const off of [1, 2]) {
    const d = new Date(base - off * 3600000);
    const h = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(d);
    if (h === '00') return d;
  }
  return new Date(base - 3600000);
}

function ContestCountdown() {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, parisVoteEnd(new Date(now)).getTime() - now);
  const units: [number, string][] = [
    [Math.floor(left / 86400000), t('social.contest.dayShort')],
    [Math.floor(left / 3600000) % 24, t('social.contest.unitHour')],
    [Math.floor(left / 60000) % 60, t('social.contest.unitMin')],
    [Math.floor(left / 1000) % 60, t('social.contest.unitSec')],
  ];
  return (
    <div className="contest-clock" role="timer">
      {units.map(([value, label], i) => (
        <span key={label} className="contest-clock-unit" data-live={i === 3 ? '' : undefined}>
          <b>{String(value).padStart(2, '0')}</b>
          <small>{label}</small>
        </span>
      ))}
    </div>
  );
}

export default function PhotoContestTab() {
  const { t } = useTranslation();
  const { speciesName } = useSpeciesName();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const queryClient = useQueryClient();

  const [subView, setSubView] = useState<ContestSubView>('vote');
  const [ballot, setBallot] = useState<BallotEntry[]>([]);
  const [winners, setWinners] = useState<ContestWinner[]>([]);
  const [myEntry, setMyEntry] = useState<MyContestEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [weekCaptures, setWeekCaptures] = useState<EligibleWeekCapture[] | null>(null);
  const [changing, setChanging] = useState(false);
  const [enterOpen, setEnterOpen] = useState(false);

  const [confirmEntry, setConfirmEntry] = useState<BallotEntry | null>(null);
  const [xpPop, setXpPop] = useState(false);
  const [detailCard, setDetailCard] = useState<AnimalCard | null>(null);
  const openCapture = async (preview: { id: string; name: string; image: string; rarity: string }) => {
    primeGyroscopePermission();
    setDetailCard({
      id: preview.id, name: preview.name, scientificName: '', image: preview.image,
      rarity: preview.rarity as Rarity, category: '', description: '',
      habitat: '', diet: '', conservation: '', funFact: '', discoveredAt: '', location: '',
    });
    const { data: c } = await supabase.from('captures').select('id, animal_name, scientific_name, image_url, subject_bbox, rarity, category, description, habitat, diet, conservation, fun_fact, created_at').eq('id', preview.id).maybeSingle();
    if (!c) return;
    setDetailCard((prev) => (prev && prev.id === c.id ? {
      id: c.id, name: c.animal_name, scientificName: c.scientific_name || '', image: c.image_url,
      subjectBox: c.subject_bbox as any, rarity: c.rarity as Rarity, category: c.category || '', description: c.description || '',
      habitat: c.habitat || '', diet: c.diet || '', conservation: c.conservation || '',
      funFact: c.fun_fact || '', discoveredAt: c.created_at, location: '',
    } : prev));
  };

  const loadEligible = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from('captures')
      .select('id, image_url, animal_name, rarity')
      .eq('user_id', userId)
      .eq('status', 'approved')
      .gte('created_at', currentContestWeekStart().toISOString())
      .order('created_at', { ascending: false });
    const ids = (data ?? []).map((c: any) => c.id);
    const { data: entered } = ids.length
      ? await supabase.from('photo_contest_entries').select('capture_id').in('capture_id', ids)
      : { data: [] as { capture_id: string }[] };
    const taken = new Set((entered ?? []).map((e: any) => e.capture_id));
    setWeekCaptures(((data as EligibleWeekCapture[]) ?? []).filter((c) => !taken.has(c.id)));
  }, [userId]);

  const load = useCallback(async () => {
    if (!userId) return;
    const [ballotRes, winnersRes, weekRes, entryRes] = await Promise.all([
      supabase.rpc('contest_ballot'),
      supabase.rpc('contest_recent_winners', { p_limit: 20 }),
      supabase.rpc('contest_week'),
      supabase.from('photo_contest_entries').select('week_start, capture_id, captures(image_url, animal_name, rarity)').eq('user_id', userId).order('week_start', { ascending: false }).limit(1),
    ]);
    setBallot((ballotRes.data as BallotEntry[]) ?? []);
    setWinners((winnersRes.data as ContestWinner[]) ?? []);
    const row: any = entryRes.data?.[0];
    setMyEntry(row && row.week_start === weekRes.data && row.captures
      ? { capture_id: row.capture_id, image_url: row.captures.image_url, animal_name: row.captures.animal_name, rarity: row.captures.rarity }
      : null);
    setLoading(false);
    loadEligible();
    queryClient.invalidateQueries({ queryKey: ['photo-contest-winner-captures'] });
  }, [userId, queryClient, loadEligible]);

  useEffect(() => { load(); }, [load]);

  const submit = async (captureId: string) => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('submit_contest_photo', { p_capture_id: captureId });
    setBusy(false);
    if (error) { toast.error(t(contestErrorKey(error.message))); return; }
    toast.success(t('social.contest.submitted'));
    setChanging(false);
    setEnterOpen(false);
    load();
  };

  const replaceWith = async (captureId: string) => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('withdraw_contest_photo');
    setBusy(false);
    if (error) { toast.error(t(contestErrorKey(error.message))); return; }
    await submit(captureId);
  };

  const withdraw = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('withdraw_contest_photo');
    setBusy(false);
    if (error) { toast.error(t(contestErrorKey(error.message))); return; }
    load();
  };

  const vote = async (entryId: string) => {
    if (busy) return;
    hapticTap();
    setBusy(true);
    const { error } = await supabase.rpc('cast_contest_vote', { p_entry_id: entryId });
    setBusy(false);
    setConfirmEntry(null);
    if (error) {
      toast.error(t(contestErrorKey(error.message)));
      if (/already_voted|voting_closed/.test(error.message)) load();
      return;
    }
    hapticSuccess();
    playSfx('claim');
    setXpPop(true);
    setTimeout(() => setXpPop(false), 1900);
    notifyXpChanged();
    queryClient.invalidateQueries({ queryKey: ['profile'] });
    queryClient.invalidateQueries({ queryKey: CONTEST_BALLOT_QUERY_KEY });
    setBallot((prev) => prev.map((e) => (e.entry_id === entryId ? { ...e, voted_for: true } : e)));
  };

  const hasVoted = ballot.some((e) => e.voted_for);

  if (loading) return <InlineLoader label={t('social.common.loading')} className="py-16" />;

  const subTabs: { key: ContestSubView; label: string }[] = [
    { key: 'vote', label: t('social.contest.subTabVote') },
    { key: 'winners', label: t('social.contest.subTabWinners') },
  ];

  return (
    <div className="space-y-5 pt-2 pb-10">
      <div className="px-4">
        <div className="contest-navigation relative grid grid-cols-2 border-b border-border" role="tablist" aria-label={t('social.contest.voteTitle')}>
          {subTabs.map((tab) => {
            const active = subView === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { hapticTap(); setSubView(tab.key); }}
                className={`relative flex h-12 items-center justify-center gap-1.5 rounded-t-lg px-1 text-sm font-display font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {tab.label}
              </button>
            );
          })}
          <span aria-hidden="true" className="contest-navigation-indicator pointer-events-none absolute -bottom-px left-0 h-[3px] w-1/2 px-10"
            style={{ transform: `translateX(${subTabs.findIndex((tab) => tab.key === subView) * 100}%)` }}>
            <span className="block h-full rounded-full bg-primary" />
          </span>
        </div>
      </div>

      <div key={subView} className="ds-enter space-y-5">
        {subView === 'vote' && (
          <div className="px-4">
            <div className="calm-card contest-hero">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="calm-kicker">{t('social.contest.endsIn')}</p>
                  <ContestCountdown />
                </div>
                <MascotScene src={foxPhoto} className="contest-hero-fox fox-fur" />
              </div>
              {myEntry ? (
                <button type="button" onClick={() => { hapticTap(); setEnterOpen(true); }}
                  className="calm-press contest-hero-entry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className={`notif-card game-tile shrink-0 overflow-hidden border-[3px] ${rarityTileBorder[myEntry.rarity] || 'tile-border-plain'}`}>
                    <img src={thumbUrl(myEntry.image_url, 160)} alt="" className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-xs font-display font-bold text-primary">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />{t('social.contest.entryRegistered')}
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-display font-bold text-foreground">{speciesName(myEntry.animal_name)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-muted-foreground">
                    {t('social.contest.change')}<ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              ) : (
                <button type="button" onClick={() => { hapticTap(); setEnterOpen(true); }} className="calm-btn mt-4">
                  <Camera className="h-[18px] w-[18px]" />{t('social.contest.enterNextShort')}
                </button>
              )}
            </div>
          </div>
        )}

        {subView === 'vote' && (
          <div className="flex items-center justify-between gap-3 px-4">
            <h2 className="ds-section">{t('social.contest.ballotTitle')}</h2>
            <span className="ds-meta shrink-0">{t('social.contest.voteCountLabel', { count: ballot.length })}</span>
          </div>
        )}

        {subView === 'vote' && (
          <ContestVoteView
            ballot={ballot}
            hasVoted={hasVoted}
            busy={busy}
            onRequestVote={setConfirmEntry}
            onOpenCapture={openCapture}
          />
        )}

        {subView === 'winners' && (
          <ContestWinnersView winners={winners} onOpenCapture={openCapture} />
        )}
      </div>

      <Dialog open={Boolean(confirmEntry)} onOpenChange={(open) => { if (!open && !busy) setConfirmEntry(null); }}>
        <DialogContent className="max-w-sm rounded-3xl">
          {confirmEntry && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display">{t('social.contest.confirmVoteTitle')}</DialogTitle>
                <DialogDescription>
                  {t('social.contest.confirmVoteDesc', {
                    species: speciesName(confirmEntry.animal_name),
                    author: confirmEntry.display_name || confirmEntry.username || t('social.common.anonymous'),
                  })}
                </DialogDescription>
              </DialogHeader>
              <div className="mx-auto w-52 max-w-full">
                <ContestTile image={confirmEntry.image_url} rarity={confirmEntry.rarity} name={speciesName(confirmEntry.animal_name)} />
              </div>
              <DialogFooter>
                <Button variant="secondary" disabled={busy} onClick={() => setConfirmEntry(null)} className="h-12 w-full sm:w-auto">
                  {t('social.contest.cancel')}
                </Button>
                <Button disabled={busy} onClick={() => vote(confirmEntry.entry_id)} className="h-12 w-full gap-1.5 sm:w-auto">
                  <Vote className="h-4 w-4" />
                  {t('social.contest.confirmVoteCta')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Sheet open={enterOpen} onOpenChange={(open) => { if (!busy) { setEnterOpen(open); if (!open) setChanging(false); } }}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-[28px] px-0 pb-8">
          <SheetHeader className="px-4 pb-4 text-left">
            <SheetTitle className="font-display">{t('social.contest.nextWeekTitle')}</SheetTitle>
          </SheetHeader>
          <ContestParticipateView
            myEntry={myEntry}
            latestWinnerImage={winners[0]?.image_url}
            weekCaptures={weekCaptures}
            changing={changing}
            busy={busy}
            onToggleChanging={() => setChanging((v) => !v)}
            onSubmit={submit}
            onReplace={replaceWith}
            onWithdraw={withdraw}
            onOpenCapture={openCapture}
          />
        </SheetContent>
      </Sheet>

      {xpPop && <RewardBurst xp={5} />}
      <CardDetailSheet card={detailCard} open={!!detailCard} onClose={() => setDetailCard(null)} />
    </div>
  );
}
