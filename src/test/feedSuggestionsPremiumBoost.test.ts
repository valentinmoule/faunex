// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const db = new PGlite();
const viewer = '00000000-0000-4000-8000-000000000001';
const internal = 'f7910e92-39a6-4703-b31d-bf1e245e2a4e';

const hex = (n: number) => n.toString(16).padStart(12, '0');
const author = (n: number) => `00000000-0000-4000-8000-${hex(n)}`;
const photo = (n: number) => `00000000-0000-4000-9000-${hex(n)}`;

type Row = { id: string; user_id: string };

async function suggestions(limit = 30): Promise<Row[]> {
  const r = await db.query<Row>('SELECT id, user_id FROM public.feed_suggestions($1::int, $2::int)', [limit, 0]);
  return r.rows;
}

const addCapture = (id: string, user: string, over: { rarity?: string; status?: string; shared?: boolean; age?: string } = {}) =>
  db.query(
    `INSERT INTO public.captures(id,user_id,status,shared,rarity,created_at,animal_name,image_url)
     VALUES($1,$2,$3,$4,$5,now()-$6::interval,$7,$8)`,
    [id, user, over.status ?? 'approved', over.shared ?? true, over.rarity ?? 'rare', over.age ?? '0 minutes', 'Guêpe', 'p.jpg'],
  );

const meanRank = (rows: Row[], ids: string[]) => {
  for (const id of ids) expect(rows.findIndex(r => r.user_id === id)).toBeGreaterThanOrEqual(0);
  return ids.reduce((sum, id) => sum + rows.findIndex(r => r.user_id === id), 0) / ids.length;
};

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    CREATE TABLE public.profiles(user_id uuid, is_private boolean DEFAULT false);
    CREATE TABLE public.explorer_follows(follower_id uuid, following_id uuid);
    CREATE TABLE public.feed_likes(capture_id uuid, user_id uuid, created_at timestamptz DEFAULT now());
    CREATE TABLE public.premium(user_id uuid);
    CREATE FUNCTION public.is_premium(u uuid) RETURNS boolean LANGUAGE sql AS $$SELECT EXISTS(SELECT 1 FROM public.premium WHERE user_id=u)$$;
    CREATE TABLE public.captures(
      id uuid PRIMARY KEY, user_id uuid, image_url text, subject_bbox jsonb,
      animal_name text, scientific_name text, category text, description text,
      habitat text, diet text, conservation text, fun_fact text, rarity text,
      caption text, created_at timestamptz DEFAULT now(), status text, shared boolean DEFAULT true);
  `);
  // On teste la migration réellement appliquée, pas une approximation de sa règle.
  await db.exec(readFileSync('drizzle/migrations/0221_feed_suggestions_premium_boost.sql', 'utf8'));
}, 60_000);

beforeEach(async () => {
  await db.exec('TRUNCATE public.profiles, public.explorer_follows, public.feed_likes, public.premium, public.captures CASCADE');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [viewer]);
});

afterAll(() => db.close());

describe('Priorité Premium dans les suggestions du fil', () => {
  it('remonte les explorateurs Premium sans jamais exclure les autres', async () => {
    const premium = [2, 3, 4, 5, 6, 7].map(author);
    const free = [8, 9, 10, 11, 12, 13].map(author);
    for (const [i, user] of [...premium, ...free].entries()) await addCapture(photo(100 + i), user);

    const before = await suggestions();
    expect(before).toHaveLength(12);
    const rankBefore = meanRank(before, premium);

    for (const user of premium) await db.query('INSERT INTO public.premium VALUES($1)', [user]);
    const after = await suggestions();

    expect(after).toHaveLength(12); // rien n'est retiré du fil
    expect(meanRank(after, premium)).toBeLessThan(rankBefore);
  });

  it('ne transforme jamais le fil en exclusivité Premium', async () => {
    const premium = [2, 3, 4, 5, 6, 7].map(author);
    const free = [8, 9, 10, 11, 12, 13].map(author);
    for (const [i, user] of [...premium, ...free].entries()) await addCapture(photo(100 + i), user);
    for (const user of premium) await db.query('INSERT INTO public.premium VALUES($1)', [user]);

    const top6 = (await suggestions(6)).map(r => r.user_id);
    expect(top6).toHaveLength(6);
    expect(top6.some(u => free.includes(u))).toBe(true);
  });

  it('garde les règles de sélection : à soi, suivis, privés, comptes internes, non validés, anciens', async () => {
    const followed = author(20);
    const privateAuthor = author(21);
    await db.query('INSERT INTO public.profiles(user_id,is_private) VALUES($1,true)', [privateAuthor]);
    await db.query('INSERT INTO public.explorer_follows VALUES($1,$2)', [viewer, followed]);

    await addCapture(photo(200), viewer);            // sa propre capture
    await addCapture(photo(201), followed);          // déjà suivi
    await addCapture(photo(202), privateAuthor);     // profil privé
    await addCapture(photo(203), internal);          // compte interne
    await addCapture(photo(204), author(22), { status: 'pending_review' });
    await addCapture(photo(205), author(23), { shared: false });
    await addCapture(photo(206), author(24), { age: '25 days' });
    await addCapture(photo(207), author(25));        // la seule éligible

    const rows = await suggestions();
    expect(rows.map(r => r.id)).toEqual([photo(207)]);
  });

  it('plafonne toujours à deux captures par explorateur', async () => {
    const user = author(30);
    await addCapture(photo(300), user);
    await addCapture(photo(301), user);
    await addCapture(photo(302), user);
    await db.query('INSERT INTO public.premium VALUES($1)', [user]);

    const rows = await suggestions();
    expect(rows).toHaveLength(2);
  });
});
