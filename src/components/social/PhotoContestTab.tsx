import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Vote } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import TimeLeftBadge from '@/components/TimeLeftBadge';
import RewardBurst from '@/components/rewards/RewardBurst';
import CardDetailSheet from '@/components/CardDetailSheet';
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
import { thumbUrl } from '@/lib/imageUrl';
import { playSfx } from '@/lib/sfx';
import { notifyXpChanged } from '@/lib/xpEvents';

type ContestSubView = 'vote' | 'enter' | 'winners';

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

function VoteCountdown({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, parisVoteEnd(new Date(now)).getTime() - now);
  const d = Math.floor(left / 86400000), h = Math.floor(left / 3600000) % 24, m = Math.floor(left / 60000) % 60, sec = Math.floor(left / 1000) % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <TimeLeftBadge
      className={className}
      value={`${d > 0 ? `${d}${t('social.contest.dayShort')} ` : ''}${pad(h)}:${pad(m)}:${pad(sec)}`}
    />
  );
}

function readShortlist(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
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
  const [weekKey, setWeekKey] = useState<string>('current');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [weekCaptures, setWeekCaptures] = useState<EligibleWeekCapture[] | null>(null);
  const [changing, setChanging] = useState(false);

  const [shortlist, setShortlist] = useState<Set<string>>(() => new Set());
  const [onlyShortlist, setOnlyShortlist] = useState(false);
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
    const w = typeof weekRes.data === 'string' ? weekRes.data : 'current';
    setWeekKey(w);
    setShortlist(readShortlist(`faunex.contest.shortlist.${w}`));
    const row: any = entryRes.data?.[0];
    setMyEntry(row && row.week_start === weekRes.data && row.captures
      ? { capture_id: row.capture_id, image_url: row.captures.image_url, animal_name: row.captures.animal_name, rarity: row.captures.rarity }
      : null);
    setLoading(false);
    loadEligible();
    queryClient.invalidateQueries({ queryKey: ['photo-contest-winner-captures'] });
  }, [userId, queryClient, loadEligible]);

  useEffect(() => { load(); }, [load]);

  const toggleShortlist = (entryId: string) => {
    setShortlist((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      try { localStorage.setItem(`faunex.contest.shortlist.${weekKey}`, JSON.stringify([...next])); } catch { /* ignore */ }
      if (next.size === 0) setOnlyShortlist(false);
      return next;
    });
  };

  const submit = async (captureId: string) => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('submit_contest_photo', { p_capture_id: captureId });
    setBusy(false);
    if (error) { toast.error(t(contestErrorKey(error.message))); return; }
    toast.success(t('social.contest.submitted'));
    setChanging(false);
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
    setOnlyShortlist(false);
  };

  const hasVoted = ballot.some((e) => e.voted_for);

  if (loading) return <p className="py-16 text-center font-display text-muted-foreground">{t('social.common.loading')}</p>;

  const subTabs: { key: ContestSubView; label: string }[] = [
    { key: 'vote', label: t('social.contest.subTabVote') },
    { key: 'enter', label: t('social.contest.subTabEnter') },
    { key: 'winners', label: t('social.contest.subTabWinners') },
  ];

  return (
    <div className="space-y-5 pt-2 pb-10">
      <div className="flex items-center justify-between gap-2 px-4">
        <h2 className="min-w-0 truncate text-xl font-display font-extrabold tracking-tight text-foreground">
          {t('social.contest.voteTitle')}
        </h2>
        <VoteCountdown className="shrink-0" />
      </div>

      <div className="grid grid-cols-3 gap-2 px-4" role="tablist" aria-label={t('social.contest.voteTitle')}>
        {subTabs.map((tab) => {
          const active = subView === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              aria-pressed={active}
              onClick={() => { hapticTap(); setSubView(tab.key); }}
              className="game-chip h-10 truncate px-2 text-xs font-display"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {subView === 'vote' && (
        <ContestVoteView
          ballot={ballot}
          hasVoted={hasVoted}
          hasEntry={Boolean(myEntry)}
          busy={busy}
          shortlist={shortlist}
          onlyShortlist={onlyShortlist}
          onToggleShortlist={toggleShortlist}
          onToggleOnlyShortlist={setOnlyShortlist}
          onRequestVote={setConfirmEntry}
          onOpenCapture={openCapture}
          onGoToEnter={() => setSubView('enter')}
        />
      )}

      {subView === 'enter' && (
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
      )}

      {subView === 'winners' && (
        <ContestWinnersView winners={winners} onOpenCapture={openCapture} />
      )}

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
              <div className="mx-auto w-40 overflow-hidden rounded-2xl border border-border">
                <img
                  src={thumbUrl(confirmEntry.image_url, 600)}
                  alt={speciesName(confirmEntry.animal_name)}
                  className="aspect-[4/5] w-full object-cover"
                />
              </div>
              <DialogFooter className="flex-row gap-2 sm:justify-end">
                <Button variant="secondary" disabled={busy} onClick={() => setConfirmEntry(null)} className="flex-1">
                  {t('social.contest.cancel')}
                </Button>
                <Button disabled={busy} onClick={() => vote(confirmEntry.entry_id)} className="game-button flex-1 gap-1.5">
                  <Vote className="h-4 w-4" />
                  {t('social.contest.confirmVoteCta')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {xpPop && <RewardBurst xp={5} />}
      <CardDetailSheet card={detailCard} open={!!detailCard} onClose={() => setDetailCard(null)} />
    </div>
  );
}
