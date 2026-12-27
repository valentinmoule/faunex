// @vitest-environment node
import { readFileSync } from 'node:fs';
import { Blob as NodeBlob } from 'node:buffer';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';

const owner = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const theme = '00000000-0000-4000-8000-000000000003';
let db: PGlite;
const reward = async () => (await db.query<{ xp: number | null }>(
  `SELECT reward_eligibility('collection_theme:${theme}', 'Europe/Paris') AS xp`,
)).rows[0].xp;

describe('themed rewards use the applied biological membership migration', () => {
  beforeAll(async () => {
    db = new PGlite({ fsBundle: new NodeBlob([readFileSync('node_modules/@electric-sql/pglite/dist/pglite.data')]) as unknown as Blob });
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${owner}'::uuid $$;
      CREATE TABLE animals(name text,scientific_name text);
      CREATE TABLE captures(user_id uuid,animal_name text,status text);
      CREATE TABLE profiles(user_id uuid,level integer);
      CREATE TABLE themed_collections(id uuid,published boolean,event_kind text,min_level integer,species_names text[]);
      CREATE TABLE user_department_subscriptions(id uuid,user_id uuid,kind text,department_code text);
      CREATE TABLE reward_security_rules(rule_key text,definition jsonb);
      CREATE FUNCTION normalize_animal_label(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
        SELECT nullif(regexp_replace(lower(translate(coalesce($1,''),
          'àáâãäåāçčèéêëēėęìíîïīįñòóôõöøōùúûüūýÿšž',
          'aaaaaaaccceeeeeeeiiiiiinoooooooouuuuuyysz')), '[^a-z0-9]+',' ','g'),'') $$;
    `);
    await db.exec(readFileSync('drizzle/migrations/0161_themed_collection_rewards_claimable.sql','utf8'));
    await db.exec(readFileSync('drizzle/migrations/0179_themed_collection_species_membership.sql','utf8'));
  }, 60_000);
  afterAll(async () => { await db?.close(); });
  beforeEach(async () => {
    await db.exec(`TRUNCATE animals,captures,profiles,themed_collections;
      INSERT INTO profiles VALUES('${owner}',30);
      INSERT INTO themed_collections VALUES('${theme}',true,'collection',1,ARRAY['Lion','Poisson rouge']);
      INSERT INTO animals VALUES('Lion','Panthera leo'),('Lion d''Afrique','Panthera leo leo'),
        ('Poisson rouge','Carassius auratus'),('Poisson rouge commun','Carassius auratus');
      INSERT INTO captures VALUES('${owner}','Lion d''Afrique','approved'),('${owner}','Poisson rouge commun','approved');`);
  });
  it('awards the same two-slot reward for African lion and common goldfish', async () => {
    expect(await reward()).toBe(140);
  });
  it('repeated photos and several breeds cannot multiply the reward', async () => {
    await db.exec(`INSERT INTO captures VALUES('${owner}','Lion','approved'),('${owner}','Poisson rouge commun','approved');`);
    expect(await reward()).toBe(140);
  });
  it('does not count another owner’s photo', async () => {
    await db.exec(`UPDATE captures SET user_id='${other}' WHERE animal_name='Poisson rouge commun'`);
    expect(await reward()).toBeNull();
  });
  it('does not count a pending photo', async () => {
    await db.exec(`UPDATE captures SET status='pending_review' WHERE animal_name='Poisson rouge commun'`);
    expect(await reward()).toBeNull();
  });
  it('still enforces the required level and publication', async () => {
    await db.exec(`UPDATE themed_collections SET min_level=31`);
    expect(await reward()).toBeNull();
    await db.exec(`UPDATE themed_collections SET min_level=1,published=false`);
    expect(await reward()).toBeNull();
  });
  it('a pig never fills the wild boar slot', async () => {
    await db.exec(`UPDATE themed_collections SET species_names=ARRAY['Sanglier','Poisson rouge'];
      INSERT INTO animals VALUES('Sanglier','Sus scrofa'),('Cochon Duroc','Sus scrofa');
      INSERT INTO captures VALUES('${owner}','Cochon Duroc','approved')`);
    expect(await reward()).toBeNull();
  });
  it('a domestic duck never fills the mallard slot', async () => {
    await db.exec(`UPDATE themed_collections SET species_names=ARRAY['Canard colvert','Poisson rouge'];
      INSERT INTO animals VALUES('Canard colvert','Anas platyrhynchos'),('Canard Cayuga','Anas platyrhynchos');
      INSERT INTO captures VALUES('${owner}','Canard Cayuga','approved')`);
    expect(await reward()).toBeNull();
  });
  it('recognises the dog synonym without accepting a wolf', async () => {
    await db.exec(`UPDATE themed_collections SET species_names=ARRAY['Chien domestique','Poisson rouge'];
      INSERT INTO animals VALUES('Chien domestique','Canis familiaris'),('Beagle','Canis lupus familiaris'),('Loup gris','Canis lupus');
      INSERT INTO captures VALUES('${owner}','Loup gris','approved')`);
    expect(await reward()).toBeNull();
    await db.exec(`INSERT INTO captures VALUES('${owner}','Beagle','approved')`);
    expect(await reward()).toBe(140);
  });
});
