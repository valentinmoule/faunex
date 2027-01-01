import { readCatalogueCache } from '@/lib/bestiaryCache';
import { RARITY_FX, RARITY_RANK, normalizeRarity } from '@/data/mockData';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAll';
import { getCategoryEmoji, normalizeCategory } from '@/lib/bestiary';
import { isThemeActive, themeSlots, type ThemedCollection } from '@/lib/themedCollections';
import {
  STATIC_BADGE_SEEDS,
  academyBadgeProgress,
  translateBadge,
  collectionBadge,
  rank1Badge,
  type BadgeDef,
} from '@/lib/badges';
import { COMMUNITY_BADGE_ID, COMMUNITY_BADGE_XP } from '@/lib/discordCommunity';
import { useTranslation } from 'react-i18next';
import { singleFlight } from '@/lib/singleFlight';

export interface BadgeProgress {
  badge: BadgeDef;
  progress: number;
  earned: boolean;
  claimed: boolean;
  /** Date à laquelle le badge a été réclamé (null tant qu'il n'est pas réclamé). */
  claimedAt?: string | null;
}

const communityBadge = (t: (key: string) => string): BadgeDef => ({
  id: COMMUNITY_BADGE_ID,
  name: t('profile.badges.communityBadge.name'),
  icon: '💬',
  description: t('profile.badges.communityBadge.description'),
  total: 1,
  group: 'social',
  xp: COMMUNITY_BADGE_XP,
});

const norm = (v: string) =>
  v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const catCount = (captures: { category?: string | null }[], needle: string) =>
  captures.filter((c) => norm(c.category || '').includes(needle)).length;

type CatalogueRow = { name: string; scientific_name: string | null; category: string };

/** Catalogue shared for the whole session (it barely changes) — pages fetched in parallel. */
let cataloguePromise: Promise<CatalogueRow[]> | null = null;
const fetchCatalogue = (): Promise<CatalogueRow[]> => {
  if (cataloguePromise) return cataloguePromise;
  const pageSize = 1000;
  cataloguePromise = (async () => {
    // Réutilise le catalogue local du Bestiaire, même de la veille : Mon Faunex le revalide à
    // chaque ouverture, inutile de le retélécharger ici pour la progression des collections.
    const local = readCatalogueCache();
    if (local) return local.entries.map(({ name, scientific_name, category }) => ({ name, scientific_name, category: category || '' }));
    const { count } = await supabase.from('animals').select('*', { count: 'exact', head: true });
    const pages = Math.max(1, Math.ceil((count || 0) / pageSize));
    const results = await Promise.all(
      Array.from({ length: pages }, (_, page) =>
        supabase
          .from('animals')
          .select('name, scientific_name, category')
          .order('name')
          .range(page * pageSize, (page + 1) * pageSize - 1),
      ),
    );
    return results.flatMap((r) => (r.data || []) as CatalogueRow[]);
  })().catch(() => {
    cataloguePromise = null;
    return [] as CatalogueRow[];
  });
  return cataloguePromise;
};

const STARTUP_WINDOW_MS = 6000;
const STARTUP_DELAY_MS = 1800;
/** Last computed list per user: shown instantly on revisit while refreshing in background. */
const badgesCache = new Map<string, BadgeProgress[]>();
const RANKS_TTL_MS = 5 * 60_000;
const ranksCache = new Map<string, { ts: number; ranks: Array<{ cat: string; rank: number | null }> }>();
const readProgress = singleFlight<any[]>();
const readRanks = singleFlight<Array<{ cat: string; rank: number | null }>>();

/**
 * Computes the full badge list of a user: static badges, one badge per
 * completed collection and one badge per category where the user is #1.
 */
export const useBadges = (
  userId: string | undefined,
  level: number,
  regionsExplored: number,
  refreshKey = 0,
  includeRanks = true,
) => {
  const [badges, setBadges] = useState<BadgeProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      const fullKey = `${userId}:${i18n.language}:full`;
      const cacheKey = `${userId}:${i18n.language}:${includeRanks ? 'full' : 'lite'}`;
      const cached = badgesCache.get(fullKey) ?? badgesCache.get(cacheKey);
      if (cached) {
        setBadges(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }

      // Au lancement, la pastille du profil (fenêtre fermée) passe après l'écran demandé :
      // ses lectures ne doivent pas concurrencer celles de Mon Faunex ou du fil.
      if (!cached && !includeRanks && performance.now() < STARTUP_WINDOW_MS) {
        await new Promise((resolve) => setTimeout(resolve, STARTUP_DELAY_MS));
        if (cancelled) return;
      }

      const [capturesRes, claimedRes, followersRes, followingRes, catalogue, premiumRes, adventRes, contestWinsRes, learningRes, effectsRes, themedRes] = await readProgress(`${userId}:${refreshKey}`, () => Promise.all([
        fetchAllRows<any>((from, to) =>
          supabase
            .from('captures')
            .select('animal_name, scientific_name, category, rarity, latitude, created_at, is_shiny')
            .eq('user_id', userId)
            .eq('status', 'approved')
            .order('created_at', { ascending: false })
            .range(from, to),
        ),
        supabase.from('user_badges').select('badge_id, claimed_at').eq('user_id', userId),
        supabase.from('explorer_follows').select('*', { count: 'exact', head: true }).eq('following_id', userId),
        supabase.from('explorer_follows').select('*', { count: 'exact', head: true }).eq('follower_id', userId),
        fetchCatalogue(),
        supabase.rpc('my_premium_access'),
        supabase.rpc('advent_badge_progress', { p_user: userId }),
        supabase.from('photo_contest_winners').select('week_start', { count: 'exact', head: true }).eq('user_id', userId),
        supabase.from('learning_completions').select('lesson_id', { count: 'exact', head: true }).eq('user_id', userId),
        supabase
          .from('capture_card_effects')
          .select('capture_id, captures!inner(user_id, status)')
          .eq('captures.user_id', userId)
          .eq('captures.status', 'approved'),
        supabase
          .from('themed_collections')
          .select('*')
          .eq('published', true)
          .eq('event_kind', 'collection')
          .order('min_level', { ascending: true })
          .order('sort_order', { ascending: true }),
      ]));

      if (cancelled) return;

      const claimedSet = new Set((claimedRes.data || []).map((b: any) => b.badge_id));
      /** Date de réclamation de chaque badge, pour la fiche plein écran. */
      const claimedAtMap = new Map<string, string | null>(
        (claimedRes.data || []).map((b: any) => [b.badge_id, b.claimed_at ?? null]),
      );
      const followers = followersRes.count || 0;
      const following = followingRes.count || 0;

      // one entry per distinct species
      const seen = new Set<string>();
      const captures = (capturesRes.data || []).filter((c: any) => {
        const key = (c.animal_name || '').toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const total = captures.length;
      // Shiny belongs to one photo, so every approved capture counts (not one per species).
      const shinyCount = (capturesRes.data || []).filter((c: any) => c.is_shiny).length;
      const designerCount = new Set((effectsRes.data || []).map((e: any) => e.capture_id)).size;
      const rareCount = captures.filter((c: any) => (RARITY_RANK[normalizeRarity(c.rarity)] ?? 0) >= 2).length;
      const silverCount = captures.filter((c: any) => RARITY_FX[normalizeRarity(c.rarity)] === 'silver').length;
      const goldCount = captures.filter((c: any) => RARITY_FX[normalizeRarity(c.rarity)] === 'gold').length;
      const geoCount = captures.filter((c: any) => c.latitude != null).length;
      const hours = captures.map((c: any) => (c.created_at ? new Date(c.created_at).getHours() : -1));
      const nightOwl = hours.some((h) => h >= 21 || (h >= 0 && h < 5));
      const earlyBird = hours.some((h) => h >= 5 && h < 8);

      const myCategories = new Set<string>(
        captures.map((c: any) => normalizeCategory(c.category || '')).filter(Boolean),
      );

      // ---- Collection progress (published booster collections) ----
      const capturedNames = new Set(captures.map((c: any) => (c.animal_name || '').toLowerCase()));
      const catalogueWithCaptured = catalogue.map((a) => ({
        name: a.name,
        scientific_name: a.scientific_name,
        category: a.category,
        captured: capturedNames.has(a.name.toLowerCase()),
      }));
      const themedRows = ((themedRes.data || []) as unknown as ThemedCollection[]).filter((tc) => isThemeActive(tc));
      const isEn = i18n.language.startsWith('en');
      const collectionBadges: BadgeProgress[] = themedRows.flatMap((tc) => {
        const slots = themeSlots(tc, catalogueWithCaptured);
        const slotTotal = slots.length;
        if (slotTotal < 2) return [];
        const captured = slots.filter((s) => s.captured).length;
        const label = isEn && tc.title_en ? tc.title_en : tc.title;
        const def = collectionBadge(t, `theme:${tc.id}`, label, '📚', slotTotal);
        const unlockedByLevel = level >= (tc.min_level ?? 1);
        return [{
          badge: def,
          progress: captured,
          earned: (captured >= slotTotal && unlockedByLevel) || claimedSet.has(def.id),
          claimed: claimedSet.has(def.id),
          claimedAt: claimedSet.has(def.id) ? claimedAtMap.get(def.id) ?? null : null,
        }];
      });

      // ---- Leaderboard ranks ----
      const cats = Array.from(myCategories);
      const ranksKey = `${userId}:${JSON.stringify(cats)}`;
      const cachedRanks = ranksCache.get(ranksKey);
      const freshRanks = cachedRanks && Date.now() - cachedRanks.ts < RANKS_TTL_MS ? cachedRanks.ranks : null;
      let ranks: Array<{ cat: string; rank: number | null }> = freshRanks ?? [];
      if (includeRanks && !freshRanks && cats.length > 0) {
        ranks = await readRanks(`${userId}:${refreshKey}:${JSON.stringify(cats)}`, () => Promise.all(
          cats.map(async (cat) => {
            const { data } = await supabase.rpc('my_category_rank', { p_category: cat });
            const row: any = Array.isArray(data) ? data[0] : data;
            return { cat, rank: row?.rank ? Number(row.rank) : null };
          }),
        ));
        if (cancelled) return;
        ranksCache.set(ranksKey, { ts: Date.now(), ranks });
      }

      const bestRank = ranks.reduce<number | null>(
        (acc, r) => (r.rank != null && (acc == null || r.rank < acc) ? r.rank : acc),
        null,
      );

      const rankBadges: BadgeProgress[] = ranks
        .filter((r) => r.rank === 1 || claimedSet.has(`rank1_${r.cat.toLowerCase()}`))
        .map((r) => {
          const def = rank1Badge(t, r.cat, getCategoryEmoji(r.cat));
          return {
            badge: def,
            progress: r.rank === 1 ? 1 : claimedSet.has(def.id) ? 1 : 0,
            earned: r.rank === 1 || claimedSet.has(def.id),
            claimed: claimedSet.has(def.id),
            claimedAt: claimedSet.has(def.id) ? claimedAtMap.get(def.id) ?? null : null,
          };
        });

      const progressMap: Record<string, number> = {
        first_capture: Math.min(total, 1),
        explorer_10: Math.min(total, 10),
        explorer_25: Math.min(total, 25),
        explorer_50: Math.min(total, 50),
        explorer_100: Math.min(total, 100),
        level_5: Math.min(level, 5),
        level_10: Math.min(level, 10),
        regions_3: Math.min(regionsExplored, 3),
        regions_10: Math.min(regionsExplored, 10),
        geo_10: Math.min(geoCount, 10),
        night_owl: nightOwl ? 1 : 0,
        early_bird: earlyBird ? 1 : 0,
        ...academyBadgeProgress(learningRes.count || 0),
        designer_1: Math.min(designerCount, 1),
        designer_10: Math.min(designerCount, 10),
        birds_5: Math.min(catCount(captures, 'oiseau'), 5),
        mammals_5: Math.min(catCount(captures, 'mammif'), 5),
        insects_5: Math.min(catCount(captures, 'insecte'), 5),
        reptiles_3: Math.min(catCount(captures, 'reptile'), 3),
        amphibians_3: Math.min(catCount(captures, 'amphibien'), 3),
        fishes_3: Math.min(catCount(captures, 'poisson'), 3),
        arachnids_3: Math.min(catCount(captures, 'arachnide'), 3),
        molluscs_3: Math.min(catCount(captures, 'mollusque'), 3),
        crustaceans_3: Math.min(catCount(captures, 'crustace'), 3),
        categories_all: Math.min(myCategories.size, 9),
        rare_1: Math.min(rareCount, 1),
        rare_10: Math.min(rareCount, 10),
        legendary_1: Math.min(silverCount, 1),
        legendary_5: Math.min(silverCount, 5),
        mythic_1: Math.min(goldCount, 1),
        mythic_3: Math.min(goldCount, 3),
        shiny_1: Math.min(shinyCount, 1),
        shiny_5: Math.min(shinyCount, 5),
        podium_any: bestRank != null && bestRank <= 3 ? 1 : 0,
        top10_any: bestRank != null && bestRank <= 10 ? 1 : 0,
        social_3: Math.min(following, 3),
        social_10: Math.min(following, 10),
        followers_5: Math.min(followers, 5),
        followers_25: Math.min(followers, 25),
        // Rejoindre le Discord ne peut pas être vérifié : le badge reste réclamable
        // depuis la liste, même si l'invitation a été fermée ou rejointe ailleurs.
        [COMMUNITY_BADGE_ID]: 1,
        premium_member: premiumRes.data || claimedSet.has('premium_member') ? 1 : 0,
        photo_of_week: (contestWinsRes.count || 0) > 0 || claimedSet.has('photo_of_week') ? 1 : 0,
      };

      const allStaticBadges: BadgeDef[] = [
        ...STATIC_BADGE_SEEDS.map((seed) => translateBadge(t, seed)),
        communityBadge(t),
      ];
      const staticBadges: BadgeProgress[] = allStaticBadges.map((b) => ({
        badge: b,
        progress: progressMap[b.id] || 0,
        earned: (progressMap[b.id] || 0) >= b.total,
        claimed: claimedSet.has(b.id),
        claimedAt: claimedSet.has(b.id) ? claimedAtMap.get(b.id) ?? null : null,
      }));

      const adventBadges: BadgeProgress[] = ((adventRes.data || []) as unknown as { id: string; year: number; xp: number; progress: number }[]).map(c => ({
        badge: { id: c.id, name: t('advent.badge', { year: c.year }), description: t('advent.badgeDescription'), icon: '🎄', group: 'collections', xp: c.xp, total: 24 },
        progress: c.progress, earned: c.progress >= 24, claimed: claimedSet.has(c.id), claimedAt: claimedAtMap.get(c.id) ?? null,
      }));
      const next = [...staticBadges, ...collectionBadges, ...rankBadges, ...adventBadges];
      badgesCache.set(cacheKey, next);
      setBadges(next);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, level, regionsExplored, refreshKey, i18n.language, includeRanks]);

  const markClaimed = useCallback((badgeId: string) => {
    setBadges((prev) => prev.map((b) => (b.badge.id === badgeId ? { ...b, claimed: true } : b)));
    badgesCache.clear();
  }, []);

  return { badges, loading, markClaimed };
};
