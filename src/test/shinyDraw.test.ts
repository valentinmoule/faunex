// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const db = new PGlite();
const user = '00000000-0000-4000-8000-000000000001';
async function value<T = unknown>(sql: string, args: unknown[] = []): Promise<T> {
  const r = await db.query<{ v: T }>(sql, args);
  return r.rows[0].v;
}
/** The server issues an identification proof; returns its id and whether the draw came out shiny. */
const identify = async (name: string, scientific: string | null = null) =>
  (await db.query<{ id: string; shiny: boolean }>(
    "INSERT INTO capture_validations(user_id,animal_name,scientific_name,source) VALUES($1,$2,$3,'ai') RETURNING id,shiny",
    [user, name, scientific],
  )).rows[0];
/** The explorer shelves a capture from the app (authenticated session). */
const shelve = async (name: string, proof: string | null, extra = '') =>
  (await db.query<{ id: string; is_shiny: boolean; status: string }>(
    `INSERT INTO captures(user_id,animal_name,status,rarity,economy_validation_id${extra ? ',is_shiny' : ''})
     VALUES($1,$2,'approved','common',$3${extra ? ',true' : ''}) RETURNING id,is_shiny,status`,
    [user, name, proof],
  )).rows[0];
const dryDraws = (n: number) => db.query(
  "INSERT INTO shiny_draws(user_id,species_key,shiny,roll_index,created_at) SELECT $1,'dry-'||g,false,g,now()-interval '1 hour'+g*interval '1 second' FROM generate_series(1,$2) g",
  [user, n],
);

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.role',true),'')$$;
  CREATE TABLE captures(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,animal_name text,scientific_name text,status text,rarity text,
    economy_validation_id uuid,xp_awarded boolean DEFAULT false,created_at timestamptz DEFAULT now());
  CREATE TABLE capture_validations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,animal_name text,scientific_name text,source text,
    revoked_at timestamptz,consumed_at timestamptz,expires_at timestamptz DEFAULT now()+interval '1 day',capture_id uuid,created_at timestamptz DEFAULT now());
  CREATE FUNCTION capture_tile_for(p_name text,p_scientific text) RETURNS text LANGUAGE sql STABLE AS $$SELECT p_name$$;
  CREATE FUNCTION is_staff(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT false$$;
  CREATE TABLE xp_log(user_id uuid,amount int);
  CREATE FUNCTION grant_xp(p_user_id uuid,p_amount integer) RETURNS void LANGUAGE sql AS $$INSERT INTO xp_log VALUES(p_user_id,p_amount)$$;
  CREATE FUNCTION reward_eligibility(p_badge_id text,p_timezone text DEFAULT 'Europe/Paris') RETURNS integer LANGUAGE plpgsql STABLE AS $f$
  DECLARE u uuid:=auth.uid(); progress integer:=0;
  BEGIN
   CASE
   WHEN p_badge_id='photo_of_week' THEN progress:=0;
   ELSE progress:=0;
   END CASE;
   RETURN progress;
  END $f$;`);
  // Test the applied migrations, not a separate approximation of their rules.
  await db.exec(readFileSync('drizzle/migrations/0216_shiny_captures.sql', 'utf8'));
  await db.exec(readFileSync('drizzle/migrations/0217_shiny_capture_guard_recrop.sql', 'utf8'));
  await db.exec('CREATE TRIGGER zzz_capture_reward BEFORE INSERT OR UPDATE ON captures FOR EACH ROW EXECUTE FUNCTION xp_on_capture()');
}, 30_000);
beforeEach(async () => {
  await db.exec('TRUNCATE captures,capture_validations,shiny_draws,xp_log');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false),setseed(0.5)", [user]);
});
afterAll(() => db.close());

describe('Shiny draw', () => {
  it('is 1 in 200, then rises to a guarantee at the 250th draw without a shiny', async () => {
    expect(Number(await value('SELECT shiny_chance(1) v'))).toBe(0.005);
    expect(Number(await value('SELECT shiny_chance(200) v'))).toBe(0.005);
    const mid = Number(await value('SELECT shiny_chance(225) v'));
    expect(mid).toBeGreaterThan(0.005);
    expect(mid).toBeLessThan(1);
    expect(Number(await value('SELECT shiny_chance(250) v'))).toBe(1);
  });

  it('guarantees a shiny on the 250th first discovery, then starts the count again', async () => {
    await dryDraws(249);
    expect((await identify('Renard roux')).shiny).toBe(true);
    await identify('Blaireau');
    expect(await value("SELECT roll_index v FROM shiny_draws WHERE species_key='blaireau'")).toBe(1);
  });

  it('never draws for a species the explorer already owns', async () => {
    await shelve('Renard roux', null);
    await dryDraws(249);
    expect((await identify('Renard roux')).shiny).toBe(false);
    expect(await value("SELECT count(*)::int v FROM shiny_draws WHERE species_key='renard roux'")).toBe(0);
  });

  it('never re-rolls when the same species is identified again', async () => {
    expect((await identify('Renard roux')).shiny).toBe(false);
    await dryDraws(248);
    // Without the first draw, this identification would be the guaranteed 250th.
    expect((await identify('Renard roux')).shiny).toBe(false);
    expect(await value("SELECT count(*)::int v FROM shiny_draws WHERE species_key='renard roux'")).toBe(1);
  });

  it('makes the shelved capture shiny once, and only for the drawn species', async () => {
    await dryDraws(249);
    const proof = await identify('Renard roux');
    // Proposing another species with the shiny proof brings nothing.
    expect((await shelve('Blaireau', proof.id)).is_shiny).toBe(false);
    const capture = await shelve('Renard roux', proof.id);
    expect(capture.is_shiny).toBe(true);
    // A second photo of the species is never shiny again.
    const again = await identify('Renard roux');
    expect(again.shiny).toBe(false);
    expect((await shelve('Renard roux', again.id)).is_shiny).toBe(false);
  });

  it('keeps the shiny for a re-cropped photo shelved without its proof', async () => {
    await dryDraws(249);
    await identify('Renard roux');
    expect((await shelve('Renard roux', null)).is_shiny).toBe(true);
  });

  it('ignores a shiny flag sent by the app, and the app cannot remove one', async () => {
    expect((await shelve('Renard roux', null, 'forced')).is_shiny).toBe(false);
    await dryDraws(249);
    const proof = await identify('Blaireau');
    const capture = await shelve('Blaireau', proof.id);
    await db.query('UPDATE captures SET is_shiny=false WHERE id=$1', [capture.id]);
    expect(await value('SELECT is_shiny v FROM captures WHERE id=$1', [capture.id])).toBe(true);
  });

  it('adds 100 XP to the capture reward of a shiny', async () => {
    await dryDraws(249);
    const proof = await identify('Renard roux');
    await shelve('Renard roux', proof.id);
    expect(await value('SELECT sum(amount)::int v FROM xp_log')).toBe(150);
  });
});
