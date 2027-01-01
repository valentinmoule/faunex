import { fetchFinderCounts, peekFinderCounts } from '@/lib/finderCounts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAll';
import type { Rarity } from '@/data/mockData';
import { buildRegionalAnimalSet, type BestiaryAnimal, type ZoneSub } from '@/lib/bestiary';
import { readCatalogueCache, writeCatalogueCache, subscribeCatalogueDeletion, type CatalogueEntry } from '@/lib/bestiaryCache';
import type { AnimalCard } from '@/data/mockData';
import { peekPendingShelve } from '@/lib/shelveAnimation';
import { subscribeCaptureImageUpdates, updateCaptureImage } from '@/lib/captureImageUpdates';
import { removeCollectionPhoto } from '@/lib/capturePhotoState';
import { useUnreadNotifications } from '@/hooks/useHeaderData';

/** Loads the bestiary catalogue, the user's captures, notifications count and zone subscriptions.
 *  Pass `light: true` (e.g. on the leaderboard tab) to only load the notification count —
 *  the heavy catalogue/finders fetching is skipped. */
type SessionSnapshot = {
  userId: string;
  animals: BestiaryAnimal[];
  myCaptures: AnimalCard[];
  subscribedZones: ZoneSub[];
};
/** Cache mémoire de session : la navigation entre pages réaffiche instantanément
 *  les dernières données, la revalidation se fait en arrière-plan. */
let sessionSnapshot: SessionSnapshot | null = null;
/** Colonnes lues par la grille et la fiche : pas de `*`, qui rapatrie aussi notes, corrections, etc. */
const CAPTURE_COLUMNS = 'id, animal_name, scientific_name, image_url, rarity, category, description, habitat, diet, conservation, fun_fact, is_shiny, created_at, location, latitude, longitude';
export const invalidateBestiarySession = () => { sessionSnapshot = null; };

export const useBestiaryData = (userId: string | undefined, opts?: { light?: boolean }) => {
  const light = !!opts?.light;
  const cachedAtMount = useRef(readCatalogueCache());
  const shelveAtMount = useRef(peekPendingShelve());
  const snapAtMount = useRef(
    !shelveAtMount.current && userId && sessionSnapshot?.userId === userId && sessionSnapshot.animals.length
      ? sessionSnapshot : null,
  );
  const [animals, setAnimals] = useState<BestiaryAnimal[]>(() => {
    if (snapAtMount.current) return snapAtMount.current.animals;
    const pending = shelveAtMount.current;
    const pendingName = pending?.animalName.trim().toLocaleLowerCase('fr');
    const pendingScientific = pending?.scientificName?.trim().toLowerCase();
    const entries = cachedAtMount.current?.entries || [];
    const nameHit = entries.some(entry => entry.name.trim().toLocaleLowerCase('fr') === pendingName);
    const sciHits = !nameHit && pendingScientific
      ? entries.filter(entry => entry.scientific_name?.trim().toLowerCase() === pendingScientific) : [];
    const pendingTarget = nameHit ? pendingName : sciHits.length === 1 ? sciHits[0].name.trim().toLocaleLowerCase('fr') : null;
    return entries
      .map((entry) => {
        const isPending = !!pending && entry.name.trim().toLocaleLowerCase('fr') === pendingTarget;
        return {
        name: entry.name,
        scientific_name: entry.scientific_name || '',
        rarity: entry.rarity,
        category: entry.category || '',
        captured: isPending,
        captureData: isPending ? {
          id: `pending-${pending.ts}`,
          name: pending.animalName,
          scientificName: pending.scientificName || '',
          image: pending.imageUrl,
          rarity: pending.rarity,
          category: pending.category,
          description: '',
          habitat: '',
          diet: '',
          conservation: '',
          funFact: '',
          discoveredAt: new Date(pending.ts).toISOString(),
          location: '',
          speciesNumber: entry.species_number ?? null,
        } : undefined,
        species_number: entry.species_number ?? null,
        finders: 0,
      } as BestiaryAnimal;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  });
  const [loading, setLoading] = useState(() => !cachedAtMount.current && !snapAtMount.current);
  const [capturesLoaded, setCapturesLoaded] = useState(() => !!snapAtMount.current);
  const unreadCount = useUnreadNotifications(userId);
  const [subscribedZones, setSubscribedZones] = useState<ZoneSub[]>(() => snapAtMount.current?.subscribedZones || []);
  const [animalsByDept, setAnimalsByDept] = useState<Record<string, Set<string>>>({});
  /** Raw approved captures of the user — the single source of truth for "how many captures". */
  const [myCaptures, setMyCaptures] = useState<AnimalCard[]>(() => snapAtMount.current?.myCaptures || []);

  useEffect(() => subscribeCatalogueDeletion((name) => {
    if (sessionSnapshot) {
      sessionSnapshot = { ...sessionSnapshot, animals: sessionSnapshot.animals.filter((animal) => animal.name !== name) };
    }
    setAnimals((current) => current.filter((animal) => animal.name !== name));
    if (cachedAtMount.current) cachedAtMount.current = readCatalogueCache();
  }), []);

  useEffect(() => subscribeCaptureImageUpdates((update) => {
    if (update.userId !== userId) return;
    const updateAnimals = (current: BestiaryAnimal[]) => current.map((animal) => {
      if (animal.captureData?.id !== update.captureId) return animal;
      return { ...animal, captureData: updateCaptureImage(animal.captureData, update) };
    });
    // Update the navigation cache as well as every mounted grid, without refetching the catalogue.
    if (sessionSnapshot?.userId === userId) {
      sessionSnapshot = {
        ...sessionSnapshot,
        animals: updateAnimals(sessionSnapshot.animals),
        myCaptures: sessionSnapshot.myCaptures.map((card) => updateCaptureImage(card, update)),
      };
    }
    setMyCaptures((current) => current.map((card) => updateCaptureImage(card, update)));
    setAnimals(updateAnimals);
  }), [userId]);

  useEffect(() => {
    if (!userId || !capturesLoaded || light || animals.length === 0) return;
    sessionSnapshot = { userId, animals, myCaptures, subscribedZones };
  }, [userId, capturesLoaded, light, animals, myCaptures, subscribedZones]);

  const captureStateRef = useRef({ animals, myCaptures });
  captureStateRef.current = { animals, myCaptures };
  const removeCaptureLocally = useCallback((captureId: string, replacement?: AnimalCard) => {
    const current = captureStateRef.current;
    const next = removeCollectionPhoto(current.animals, current.myCaptures, captureId, replacement);
    captureStateRef.current = { animals: next.animals, myCaptures: next.captures };
    setMyCaptures(next.captures);
    setAnimals(next.animals);
    if (sessionSnapshot?.userId === userId) {
      sessionSnapshot = { ...sessionSnapshot, animals: next.animals, myCaptures: next.captures };
    }
  }, [userId]);

  const animalsRef = useRef<BestiaryAnimal[]>([]);
  animalsRef.current = animals;

  const loadDeptAnimals = useCallback(
    async (code: string, sourceAnimals?: BestiaryAnimal[], useFallback = true) => {
      const source = sourceAnimals ?? animalsRef.current;
      const { data } = await supabase
        .from('animal_departments')
        .select('animal_name')
        .eq('department_code', code);
      let set = new Set<string>((data || []).map((r: any) => r.animal_name.toLowerCase()));
      if (set.size === 0 && useFallback && source.length > 0) {
        set = buildRegionalAnimalSet(code, source);
      }
      setAnimalsByDept((prev) => ({ ...prev, [code]: set }));
      return set;
    },
    []
  );

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const toCard = (capture: any): AnimalCard => ({
      id: capture.id,
      name: capture.animal_name,
      scientificName: capture.scientific_name || '',
      image: capture.image_url,
      rarity: capture.rarity as Rarity,
      category: capture.category || '',
      description: capture.description || '',
      habitat: capture.habitat || '',
      diet: capture.diet || '',
      conservation: capture.conservation || '',
      funFact: capture.fun_fact || '', isShiny: !!(capture as any).is_shiny,
      discoveredAt: capture.created_at,
      location: capture.location || '',
      latitude: capture.latitude ?? null,
      longitude: capture.longitude ?? null,
    });

    /**
     * Attache à chaque carte le numéro d'espèce de sa fiche du catalogue.
     * Les captures ne portent pas de numéro : seule la fiche en a un,
     * retrouvé par nom commun exact (règle de la tuile unique).
     */
    const withSpeciesNumbers = (cards: AnimalCard[], entries: CatalogueEntry[]): AnimalCard[] => {
      const numbers = new Map<string, number>();
      entries.forEach((entry) => {
        const key = (entry.name || '').trim().toLocaleLowerCase('fr');
        if (key && typeof entry.species_number === 'number' && !numbers.has(key)) {
          numbers.set(key, entry.species_number);
        }
      });
      return cards.map((card) => {
        const number = numbers.get((card.name || '').trim().toLocaleLowerCase('fr'));
        return number ? { ...card, speciesNumber: number } : card;
      });
    };

const buildList = (
      catalogue: CatalogueEntry[],
      capturesByName: Map<string, any>,
      findersMap?: Map<string, number>,
    ): BestiaryAnimal[] => {
      const pending = shelveAtMount.current;
      const pendingName = pending?.animalName.trim().toLocaleLowerCase('fr');
      const pendingScientific = pending?.scientificName?.trim().toLowerCase();
      // Déduplication défensive : la pagination du catalogue peut renvoyer
      // deux fois la même espèce si l'ordre n'est pas strictement stable.
      const seen = new Set<string>();
      const unique = catalogue.filter((a) => {
        const key = (a.name || '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      // Une capture en attente ne doit marquer qu'UNE seule case : le nom exact
      // d'abord ; le nom scientifique seulement s'il désigne une case unique
      // (sinon toutes les races partageant un binôme recevaient la même photo).
      const nameHit = !!pendingName && unique.some((a) => a.name.trim().toLocaleLowerCase('fr') === pendingName);
      const sciHits = !nameHit && pendingScientific
        ? unique.filter((a) => a.scientific_name?.trim().toLowerCase() === pendingScientific)
        : [];
      const pendingTarget = nameHit ? null : sciHits.length === 1 ? sciHits[0].name : null;
      const list = unique
        .map((a) => {
        const capture = capturesByName.get(a.name.toLowerCase());
        const isPending = !capture && !!pending && (
          nameHit
            ? a.name.trim().toLocaleLowerCase('fr') === pendingName
            : a.name === pendingTarget
        );
        return {
          name: a.name,
          scientific_name: a.scientific_name || '',
          rarity: a.rarity,
          category: a.category || '',
          captured: !!capture || isPending,
          captureData: capture ? {
            ...toCard(capture),
            speciesNumber: a.species_number ?? null,
          } : isPending ? {
            id: `pending-${pending.ts}`,
            name: pending.animalName,
            scientificName: pending.scientificName || '',
            image: pending.imageUrl,
            rarity: pending.rarity,
            category: pending.category,
            description: '',
            habitat: '',
            diet: '',
            conservation: '',
            funFact: '',
            discoveredAt: new Date(pending.ts).toISOString(),
            location: '',
            speciesNumber: a.species_number ?? null,
          } : undefined,
          species_number: a.species_number ?? null,
          finders: findersMap?.get(a.name.toLowerCase()) || 0,
        } as BestiaryAnimal;
      });
      list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      return list;
    };

    const fetchData = async () => {
      const cached = cachedAtMount.current || readCatalogueCache();
      if (!cached && !snapAtMount.current) setLoading(true);

      // Nombre d'explorateurs ayant trouvé chaque espèce : une information secondaire
      // (tri par popularité, fiche), qui ne doit jamais retenir l'affichage des captures.
      // On part des derniers compteurs connus et on les rafraîchit en arrière-plan.
      const findersMap = new Map<string, number>();
      const fillFinders = (rows: Array<{ animal_key: string; finders: number }>) => {
        rows.forEach((r) => { if (typeof r.finders === 'number') findersMap.set(r.animal_key, r.finders); });
      };
      const knownFinders = peekFinderCounts();
      fillFinders(knownFinders.rows);
      if (!knownFinders.fresh) {
        void fetchFinderCounts().then((res) => {
          if (cancelled || !res.data.length) return;
          findersMap.clear();
          fillFinders(res.data);
          const withFinders = (current: BestiaryAnimal[]) => {
            let changed = false;
            const next = current.map((animal) => {
              const finders = findersMap.get(animal.name.toLowerCase()) || 0;
              if (finders === animal.finders) return animal;
              changed = true;
              return { ...animal, finders };
            });
            return changed ? next : current;
          };
          setAnimals(withFinders);
        });
      }

      const pageSize = 1000;
      const countSpecies = () => supabase.from('animals').select('*', { count: 'exact', head: true });
      const fetchPage = (p: number) =>
        supabase
          .from('animals')
          .select('name, scientific_name, rarity, category, species_number')
          .order('name')
          .order('scientific_name')
          .order('id')
          .range(p * pageSize, (p + 1) * pageSize - 1);
      // Sans catalogue local (première ouverture, mise à jour), l'écran attend sa première page :
      // elle part en même temps que les captures au lieu d'attendre leur retour.
      const earlyCatalogue = cached ? null : { count: Promise.resolve(countSpecies()), first: Promise.resolve(fetchPage(0)) };

// 1) Les captures de l'utilisateur (petit volume) : indispensables pour l'état "capturé".
      const capturesResult = await fetchAllRows<any>((from, to) =>
        supabase
          .from('captures')
          .select(CAPTURE_COLUMNS)
          .eq('user_id', userId)
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      );
      if (cancelled) return [];
      const userCaptures = capturesResult.data || [];


      // One card per distinct species (most recent capture wins)
      const sortedCaptures = userCaptures
        .slice()
        .sort((a: any, b: any) => (b.created_at || '').localeCompare(a.created_at || ''));
      const seenSpecies = new Set<string>();
      setMyCaptures(
        sortedCaptures
          .filter((c: any) => {
            const key = (c.animal_name || '').toLowerCase();
            if (seenSpecies.has(key)) return false;
            seenSpecies.add(key);
            return true;
          })
          .map(toCard),
      );
      setCapturesLoaded(true);

      const capturesByName = new Map<string, any>();
      userCaptures.forEach((c: any) => {
        capturesByName.set(c.animal_name.toLowerCase(), c);
      });

// 2) Affichage immédiat depuis le cache local du catalogue.
      let list: BestiaryAnimal[] = [];
      if (cached) {
        list = buildList(cached.entries, capturesByName, findersMap);
        setAnimals(list);
        setMyCaptures((current) => withSpeciesNumbers(current, cached.entries));
        setLoading(false);
      }

      // 3) Revalidation : on ne retélécharge le catalogue que si le cache est
      //    absent, périmé, ou si le nombre d'espèces a changé.
      // Cache frais (< 24 h) : aucune requête, le serveur n'est plus sollicité à chaque ouverture.
      if (cached && cached.fresh) return list;
      const { count } = await (earlyCatalogue?.count ?? countSpecies());
      if (cancelled) return list;

      if (cached && count === cached.count) { writeCatalogueCache(cached.entries, cached.count); return list; }

      const totalPages = count ? Math.ceil(count / pageSize) : 1;

// Première page : rendu rapide si on n'avait pas de cache.
      const first = await (earlyCatalogue?.first ?? fetchPage(0));
      if (cancelled) return list;
      let catalogue = (first.data || []) as CatalogueEntry[];
      if (!cached) {
        list = buildList(catalogue, capturesByName, findersMap);
        setAnimals(list);
        setLoading(false);
      }

      if (totalPages > 1) {
        // Deux pages à la fois au maximum pour ne pas saturer les connexions.
        const rest: Awaited<ReturnType<typeof fetchPage>>[] = [];
        for (let i = 1; i < totalPages; i += 2) {
          rest.push(...(await Promise.all([fetchPage(i), ...(i + 1 < totalPages ? [fetchPage(i + 1)] : [])])));
        }
        catalogue = catalogue.concat(rest.flatMap((r) => (r.data || []) as CatalogueEntry[]));
      }
      // Le catalogue ne dépend pas du compte : on le garde même si l'écran a changé entre-temps.
      writeCatalogueCache(catalogue, count || catalogue.length);
      if (cancelled) return list;

list = buildList(catalogue, capturesByName, findersMap);
      setAnimals(list);
      setMyCaptures((current) => withSpeciesNumbers(current, catalogue));
      setLoading(false);
      return list;
    };


    const fetchSubs = async (sourceAnimals: BestiaryAnimal[]) => {
      const { data } = await supabase
        .from('user_department_subscriptions')
        .select('id, department_code, kind, city_name, city_postcode, is_home')
        .eq('user_id', userId)
        .order('is_home', { ascending: false })
        .order('created_at', { ascending: true });
      const zones: ZoneSub[] = (data || []).map((r: any) => ({
        id: r.id,
        kind: (r.kind || 'department') as 'department' | 'city',
        departmentCode: r.department_code,
        cityName: r.city_name,
        cityPostcode: r.city_postcode,
        isHome: !!r.is_home,
      }));
      setSubscribedZones(zones);
      const uniqueDepts = Array.from(new Set(zones.map((z) => z.departmentCode)));
      for (const c of uniqueDepts) loadDeptAnimals(c, sourceAnimals);
    };

    if (light) {
      setLoading(false);
      return;
    }
    fetchData().then((list) => { if (!cancelled) void fetchSubs(list || []); });
    return () => { cancelled = true; };
  }, [userId, loadDeptAnimals, light]);

  // Backfill department fauna once the catalogue is available
  useEffect(() => {
    if (animals.length === 0 || subscribedZones.length === 0) return;
    const uniqueDepts = Array.from(new Set(subscribedZones.map((z) => z.departmentCode)));
    uniqueDepts.forEach((code) => {
      const existing = animalsByDept[code];
      if (!existing || existing.size === 0) {
        loadDeptAnimals(code, animals);
      }
    });
  }, [animals, subscribedZones, animalsByDept, loadDeptAnimals]);

  return {
    animals,
    myCaptures,
    setMyCaptures,
    removeCaptureLocally,
    loading,
    capturesLoaded,
    unreadCount,
    subscribedZones,
    setSubscribedZones,
    animalsByDept,
    loadDeptAnimals,
  };
};
