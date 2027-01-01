// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const existing = '00000000-0000-4000-8000-000000000001';
const newcomer = '00000000-0000-4000-8000-000000000002';
const photo = '00000000-0000-4000-8000-000000000011';
const migrations = [
  '0209_card_effects_inventory_and_rewards',
  '0212_card_effects_premium_unlimited',
  '0214_card_effect_styles_independent_categories',
];

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    CREATE TABLE profiles(user_id uuid PRIMARY KEY, level int);
    CREATE TABLE captures(id uuid PRIMARY KEY,user_id uuid,status text,created_at timestamptz DEFAULT now(),image_url text);
    CREATE FUNCTION is_premium(u uuid) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
    CREATE TABLE learning_completions(user_id uuid,completed_at timestamptz);
    CREATE TABLE learning_chapter_chests(user_id uuid,path_id uuid,chapter_id text,xp int);
    CREATE TABLE league_results(user_id uuid,week_start date,rank int,points int);
    CREATE TABLE photo_contest_winners(user_id uuid,week_start date);
  `);
  for (const migration of migrations) {
    await db.exec(readFileSync(`drizzle/migrations/${migration}.sql`, 'utf8'));
  }
  await db.query('INSERT INTO profiles VALUES($1,1)', [existing]);
  await db.exec(readFileSync('drizzle/migrations/0225_card_effect_welcome_gift.sql', 'utf8'));
}, 30_000);

beforeEach(async () => {
  await db.exec('RESET ROLE');
  await db.query('DELETE FROM captures WHERE user_id=$1', [newcomer]);
  await db.query('DELETE FROM profiles WHERE user_id=$1', [newcomer]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [newcomer]);
});
afterAll(() => db.close());

const signup = () => db.query('INSERT INTO profiles VALUES($1,1)', [newcomer]);
const stock = () => db.query<{ category: string; available: number }>(`
  SELECT coalesce(category,kind) AS category,
    count(*) FILTER (WHERE consumed_at IS NULL)::int AS available
  FROM card_effect_vouchers WHERE user_id=$1 GROUP BY coalesce(category,kind) ORDER BY 1
`, [newcomer]);

describe('New-user welcome effects', () => {
  it('automatically grants exactly one selectable voucher in each category', async () => {
    await signup();
    expect((await stock()).rows).toEqual([
      { category: 'appearance', available: 1 },
      { category: 'contour', available: 1 },
      { category: 'holographic', available: 1 },
    ]);
    expect((await db.query('SELECT effect_id FROM card_effect_vouchers WHERE user_id=$1', [newcomer])).rows)
      .toEqual([{ effect_id: null }, { effect_id: null }, { effect_id: null }]);
  });

  it('does not grant welcome effects to existing profiles', async () => {
    await db.query('UPDATE profiles SET level=2 WHERE user_id=$1', [existing]);
    expect((await db.query('SELECT * FROM card_effect_vouchers WHERE user_id=$1', [existing])).rows).toEqual([]);
  });

  it('does not repeat the gift on profile updates, retries or inventory reads', async () => {
    await signup();
    await db.query('INSERT INTO profiles VALUES($1,2) ON CONFLICT(user_id) DO UPDATE SET level=2', [newcomer]);
    await db.query("SELECT * FROM my_card_effect_inventory('Europe/Paris')");
    await db.query("SELECT * FROM my_card_effect_inventory('Europe/Paris')");
    for (const category of ['appearance', 'contour', 'holographic']) {
      await db.query("SELECT grant_card_effect($1,$2,$3,'welcome',$4)", [
        newcomer, category === 'holographic' ? 'holographic' : 'style',
        category === 'holographic' ? null : category, category,
      ]);
    }
    expect((await stock()).rows.map(row => row.available)).toEqual([1, 1, 1]);
  });

  it('allows one chosen effect per category without spending the other categories', async () => {
    await signup();
    await db.query("INSERT INTO captures(id,user_id,status) VALUES($1,$2,'approved')", [photo, newcomer]);
    await db.query("SELECT apply_card_effect($1,'appearance','morning-mist')", [photo]);
    expect((await stock()).rows.map(row => row.available)).toEqual([0, 1, 1]);
    await db.query("SELECT apply_card_effect($1,'contour','gold-thread')", [photo]);
    await db.query("SELECT apply_card_effect($1,'holographic','prism')", [photo]);
    expect((await stock()).rows.map(row => row.available)).toEqual([0, 0, 0]);
    await expect(db.query("SELECT apply_card_effect($1,'holographic','aurora')", [photo]))
      .rejects.toThrow(/NO_EFFECT_AVAILABLE/);
  });

  it('never lets an authenticated client issue a welcome gift', async () => {
    await signup();
    await db.exec('SET ROLE authenticated');
    await expect(db.query('SELECT card_effect_welcome_gift()')).rejects.toThrow(/permission denied/);
    await expect(db.query("SELECT grant_card_effect($1,'style','appearance','welcome','fake')", [newcomer]))
      .rejects.toThrow(/permission denied/);
  });
});