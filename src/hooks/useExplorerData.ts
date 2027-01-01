import { useCallback, useRef, useState, type SetStateAction } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { mixFeed, suggestionsWanted } from '@/lib/feedMix';

export interface FeedCapture {
  id: string; image_url: string; subject_bbox?: { x: number; y: number; w: number; h: number } | null;
  animal_name: string; scientific_name: string; category: string; description: string; habitat: string;
  diet: string; conservation: string; fun_fact: string; rarity: string; caption: string | null;
  created_at: string; user_id: string; likes_count: number; comments_count: number;
  profiles: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
}
export interface SearchUser {
  user_id: string; display_name: string | null; username: string | null; avatar_url: string | null;
  level: number; total_captures: number;
}
interface FollowProfile { user_id: string; profile?: SearchUser }
/** Où reprendre la lecture : les abonnements et les suggestions avancent chacun à leur rythme. */
interface FeedCursor { followOffset: number; sugOffset: number; followHasMore: boolean; sugHasMore: boolean }
interface FeedState extends FeedCursor {
  posts: FeedCapture[]; likedPosts: Set<string>; likeCounts: Record<string, number>;
  commentCounts: Record<string, number>; milestoneRanks: Record<string, number>; shinyIds: Set<string>;
  /** Captures d'explorateurs non suivis, affichées avec la mention « Suggéré ». */
  suggestedIds: Set<string>;
  followingIds: string[]; offset: number; hasMore: boolean;
}
type CaptureRow = { id: string; user_id: string } & Record<string, unknown>;
interface FollowsState {
  following: FollowProfile[]; followers: FollowProfile[]; pendingRequests: FollowProfile[];
  followingIds: Set<string>; pendingIds: Set<string>;
}
export const explorerFeedKey = (uid?: string) => ['explorer-feed', uid] as const;
export const explorerFollowsKey = (uid?: string) => ['explorer-follows', uid] as const;
const PAGE_SIZE = 25;
const firstCursor: FeedCursor = { followOffset: 0, sugOffset: 0, followHasMore: true, sugHasMore: true };
const emptyFeed: FeedState = { posts: [], likedPosts: new Set(), likeCounts: {}, commentCounts: {}, milestoneRanks: {}, shinyIds: new Set(), suggestedIds: new Set(), followingIds: [], offset: 0, hasMore: false, followOffset: 0, sugOffset: 0, followHasMore: false, sugHasMore: false };
const emptyFollows: FollowsState = { following: [], followers: [], pendingRequests: [], followingIds: new Set(), pendingIds: new Set() };

/** Colonnes affichées par le fil : les mêmes que celles renvoyées par les suggestions. */
const FEED_COLUMNS = 'id, user_id, image_url, subject_bbox, animal_name, scientific_name, category, description, habitat, diet, conservation, fun_fact, rarity, caption, created_at';
type RowsResult = { data: unknown; error: unknown };
/** Lance la requête tout de suite (les requêtes Supabase ne partent qu'au premier `then`). */
const start = (request: PromiseLike<RowsResult>): Promise<RowsResult> =>
  Promise.resolve(request).then(r => r, error => ({ data: null, error }));
/**
 * Les suggestions ne dépendent pas des abonnements : on les demande en même temps, au maximum
 * utile pour une page, et on n'en consomme ensuite que le nombre voulu (le reste sera redemandé).
 */
const startSuggestions = (cursor: FeedCursor): Promise<RowsResult> | null =>
  cursor.sugHasMore ? start(supabase.rpc('feed_suggestions', { p_limit: PAGE_SIZE, p_offset: cursor.sugOffset })) : null;

async function fetchFeedPage(uid: string, followingIds: string[], cursor: FeedCursor, early?: Promise<RowsResult> | null): Promise<FeedState> {
  const suggestions = early === undefined ? startSuggestions(cursor) : early;
  let followed: CaptureRow[] = [];
  let followHasMore = false;
  if (followingIds.length && cursor.followHasMore) {
    const { data, error } = await supabase.from('captures').select(FEED_COLUMNS).eq('status', 'approved').eq('shared', true)
      .in('user_id', followingIds).order('created_at', { ascending: false }).range(cursor.followOffset, cursor.followOffset + PAGE_SIZE - 1);
    if (error) throw error;
    followed = (data ?? []) as unknown as CaptureRow[];
    followHasMore = followed.length === PAGE_SIZE;
  }
  // Suggestions : intercalées parmi les abonnements, puis en relais quand ils sont épuisés.
  let suggested: CaptureRow[] = [];
  let sugHasMore = false;
  const wanted = suggestions ? suggestionsWanted(followed.length, followHasMore, PAGE_SIZE) : 0;
  if (wanted > 0 && suggestions) {
    const { data, error } = await suggestions;
    // Sans abonnements à montrer, l'échec doit se voir ; sinon le fil des abonnements reste lisible.
    if (error) { if (!followed.length) throw error; }
    else { suggested = ((data ?? []) as unknown as CaptureRow[]).slice(0, wanted); sugHasMore = suggested.length === wanted; }
  }
  const captures = mixFeed(followed, suggested);
  const followOffset = cursor.followOffset + followed.length;
  const sugOffset = cursor.sugOffset + suggested.length;
  const users = [...new Set(captures.map(c => c.user_id))];
  const ids = captures.map(c => c.id);
  const [profiles, stats, milestones] = await Promise.all([
    users.length ? supabase.from('profiles').select('user_id, display_name, username, avatar_url').in('user_id', users) : { data: [], error: null },
    // Likes, commentaires, « j'aime » du lecteur et shiny en une requête, comptés par la base.
    ids.length ? supabase.rpc('feed_capture_stats', { p_capture_ids: ids }) : { data: [], error: null },
    ids.length ? supabase.rpc('capture_milestones', { capture_ids: ids }) : { data: [], error: null },
  ]);
  for (const result of [profiles, stats]) if (result.error) throw result.error;
  const profilesById = new Map((profiles.data ?? []).map(p => [p.user_id, p]));
  const likedPosts = new Set<string>();
  const shinyIds = new Set<string>();
  const likeCounts: Record<string, number> = {};
  const commentCounts: Record<string, number> = {};
  for (const row of (stats.data ?? []) as { capture_id: string; likes: number; comments: number; liked: boolean; is_shiny: boolean }[]) {
    if (row.likes > 0) likeCounts[row.capture_id] = row.likes;
    if (row.comments > 0) commentCounts[row.capture_id] = row.comments;
    if (row.liked) likedPosts.add(row.capture_id);
    if (row.is_shiny) shinyIds.add(row.capture_id);
  }
  const milestoneRanks: Record<string, number> = {};
  for (const row of (milestones.data ?? []) as { capture_id: string; capture_rank: number }[]) milestoneRanks[row.capture_id] = row.capture_rank;
  return {
    posts: captures.map(c => ({ ...c, profiles: profilesById.get(c.user_id) ?? null })) as unknown as FeedCapture[],
    likedPosts, likeCounts, commentCounts, milestoneRanks, followingIds, shinyIds,
    suggestedIds: new Set(suggested.map(c => c.id)),
    followOffset, sugOffset, followHasMore, sugHasMore,
    offset: followOffset + sugOffset, hasMore: followHasMore || sugHasMore,
  };
}

export function useExplorerData(uid?: string) {
  const qc = useQueryClient();
  const currentUser = useRef(uid);
  currentUser.current = uid;
  const [loadingMoreUser, setLoadingMoreUser] = useState<string | null>(null);
  const pendingPage = useRef<string | null>(null);
  const feedKey = explorerFeedKey(uid);
  const followsKey = explorerFollowsKey(uid);
  const feedQuery = useQuery({
    queryKey: feedKey, enabled: !!uid, staleTime: 5 * 60_000, refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!uid) return emptyFeed;
      // Les suggestions partent en même temps que la lecture des abonnements, pas après.
      const early = startSuggestions(firstCursor);
      const { data, error } = await supabase.from('explorer_follows').select('following_id').eq('follower_id', uid).eq('status', 'accepted');
      if (error) throw error;
      return fetchFeedPage(uid, (data ?? []).map(f => f.following_id), firstCursor, early);
    },
  });
  const followsQuery = useQuery({
    queryKey: followsKey, enabled: !!uid, staleTime: 5 * 60_000, refetchOnWindowFocus: true,
    queryFn: async (): Promise<FollowsState> => {
      if (!uid) return emptyFollows;
      const results = await Promise.all([
        supabase.from('explorer_follows').select('following_id').eq('follower_id', uid).eq('status', 'accepted'),
        supabase.from('explorer_follows').select('follower_id').eq('following_id', uid).eq('status', 'accepted'),
        supabase.from('explorer_follows').select('follower_id').eq('following_id', uid).eq('status', 'pending'),
        supabase.from('explorer_follows').select('following_id').eq('follower_id', uid).eq('status', 'pending'),
      ]);
      for (const result of results) if (result.error) throw result.error;
      const followingIds = (results[0].data ?? []).map(f => f.following_id);
      const followerIds = (results[1].data ?? []).map(f => f.follower_id);
      const pendingIds = (results[2].data ?? []).map(f => f.follower_id);
      const outgoingIds = (results[3].data ?? []).map(f => f.following_id);
      const ids = [...new Set([...followingIds, ...followerIds, ...pendingIds, ...outgoingIds])];
      const profiles = ids.length ? await supabase.from('profiles').select('user_id, display_name, username, avatar_url, level, total_captures').in('user_id', ids) : { data: [], error: null };
      if (profiles.error) throw profiles.error;
      const byId = new Map((profiles.data ?? []).map(p => [p.user_id, p]));
      const list = (userIds: string[]) => userIds.map(user_id => ({ user_id, profile: byId.get(user_id) }));
      return { following: list(followingIds), followers: list(followerIds), pendingRequests: list(pendingIds), followingIds: new Set(followingIds), pendingIds: new Set(outgoingIds) };
    },
  });
  const feed = feedQuery.data ?? emptyFeed;
  const follows = followsQuery.data ?? emptyFollows;
  const setFeedField = <K extends keyof FeedState>(key: K) => (action: SetStateAction<FeedState[K]>) => qc.setQueryData<FeedState>(feedKey, old => {
    if (!old) return old;
    return { ...old, [key]: typeof action === 'function' ? (action as (value: FeedState[K]) => FeedState[K])(old[key]) : action };
  });
  const setFollowsField = <K extends keyof FollowsState>(key: K) => (action: SetStateAction<FollowsState[K]>) => qc.setQueryData<FollowsState>(followsKey, old => {
    if (!old) return old;
    return { ...old, [key]: typeof action === 'function' ? (action as (value: FollowsState[K]) => FollowsState[K])(old[key]) : action };
  });
  const loadMore = useCallback(async (_followingIds: string[], offset: number) => {
    if (!uid || pendingPage.current || feedQuery.isFetching) return;
    const key = explorerFeedKey(uid);
    const snapshot = qc.getQueryData<FeedState>(key);
    if (!snapshot?.hasMore || snapshot.offset !== offset) return;
    pendingPage.current = uid;
    setLoadingMoreUser(uid);
    try {
      const page = await fetchFeedPage(uid, snapshot.followingIds, snapshot);
      if (currentUser.current !== uid) return;
      qc.setQueryData<FeedState>(key, old => {
        if (!old || old.offset !== offset || old.followingIds !== snapshot.followingIds) return old;
        const seen = new Set(old.posts.map(p => p.id));
        return { ...page, posts: [...old.posts, ...page.posts.filter(p => !seen.has(p.id))], suggestedIds: new Set([...old.suggestedIds, ...page.suggestedIds]), likedPosts: new Set([...old.likedPosts, ...page.likedPosts]), likeCounts: { ...old.likeCounts, ...page.likeCounts }, commentCounts: { ...old.commentCounts, ...page.commentCounts }, milestoneRanks: { ...old.milestoneRanks, ...page.milestoneRanks }, shinyIds: new Set([...old.shinyIds, ...page.shinyIds]) };
      });
    } catch { /* Keep the loaded pages; the sentinel can retry on the next visit. */ }
    finally { pendingPage.current = null; setLoadingMoreUser(null); }
  }, [uid, qc, feedQuery.isFetching]);
  const fetchFollows = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: followsKey }), qc.invalidateQueries({ queryKey: feedKey })]);
  };
  return {
    ...follows, posts: feed.posts, likedPosts: feed.likedPosts, likeCounts: feed.likeCounts, commentCounts: feed.commentCounts, milestoneRanks: feed.milestoneRanks, shinyIds: feed.shinyIds,
    feedFollowingIds: feedQuery.data ? feed.followingIds : null, feedOffset: feed.offset, feedHasMore: feed.hasMore,
    feedLoading: feedQuery.isPending, feedLoadingMore: loadingMoreUser === uid, followsLoading: followsQuery.isPending,
    feedError: feedQuery.isError && !feedQuery.data, retryFeed: feedQuery.refetch,
    suggestedIds: feed.suggestedIds,
    fetchFeedPage: loadMore, fetchFollows,
    /** Rafraîchit les abonnements sans recharger le fil : la capture suggérée reste en place après « S'abonner ». */
    refreshFollows: () => qc.invalidateQueries({ queryKey: followsKey }),
    setLikedPosts: setFeedField('likedPosts'), setLikeCounts: setFeedField('likeCounts'), setCommentCounts: setFeedField('commentCounts'),
    setFollowing: setFollowsField('following'), setFollowers: setFollowsField('followers'), setFollowingIds: setFollowsField('followingIds'), setPendingIds: setFollowsField('pendingIds'),
  };
}