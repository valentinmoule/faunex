// @vitest-environment node
import { readFileSync } from 'node:fs';
import { Blob as NodeBlob } from 'node:buffer';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let db: PGlite;
const mentions = async (target: string, text: string) =>
  (await db.query<{ rejected: boolean }>(
    'SELECT public.profile_mentions_other_species($1,$2) AS rejected', [target, text],
  )).rows[0].rejected;

describe('the deployed profile guard separates domestic breeds', () => {
  beforeAll(async () => {
    db = new PGlite({ fsBundle: new NodeBlob([readFileSync('node_modules/@electric-sql/pglite/dist/pglite.data')]) as unknown as Blob });
    await db.exec(`
      CREATE TABLE animals(name text,scientific_name text);
      CREATE TABLE animal_merge_map(old_name text,new_name text);
      CREATE FUNCTION normalize_animal_label(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
        SELECT lower(translate(coalesce($1,''),'éèêëàâîïôùûç','eeeeaaiiouuc')) $$;
      CREATE TABLE species_profiles(animal_name text,scientific_name text,description text,
        habitat text,diet text,fun_fact text,description_en text,habitat_en text,
        diet_en text,fun_fact_en text,translated_en_at timestamptz);
      INSERT INTO animals VALUES
        ('Montagne des Pyrénées','Canis lupus familiaris'),
        ('Welsh Corgi Pembroke','Canis lupus familiaris'),
        ('Welsh Corgi Cardigan','Canis lupus familiaris'),
        ('Labrador Retriever','Canis lupus familiaris'),
        ('Lapin bélier','Oryctolagus cuniculus'),
        ('Lapin domestique','Oryctolagus cuniculus domesticus'),
        ('Lapin Rex','Oryctolagus cuniculus'),
        ('Cheval domestique','Equus caballus'),
        ('Ancien nom du Labrador','Canis lupus familiaris'),
        ('Criquet égyptien','Anacridium aegyptium'),
        ('Anacridie égyptienne','Anacridium aegyptium'),
        ('Salamandre de Corse','Salamandra corsica'),
        ('Salamandre tachetée','Salamandra salamandra');
      INSERT INTO animal_merge_map VALUES('Ancien nom du Labrador','Labrador Retriever');
    `);
    await db.exec(readFileSync('drizzle/migrations/0112_shared_domestic_binomials_breeds.sql','utf8'));
    await db.exec(readFileSync('drizzle/migrations/0181_protect_species_profiles_distinct_domestic_breeds.sql','utf8'));
    await db.exec(readFileSync('drizzle/migrations/0215_allow_generic_domestic_mentions_in_breed_profiles.sql','utf8'));
    const guardMigration = readFileSync('drizzle/migrations/0032_protect_species_fact_identity.sql','utf8');
    await db.exec(guardMigration.slice(
      guardMigration.indexOf('CREATE OR REPLACE FUNCTION public.guard_species_profile_description()'),
      guardMigration.indexOf('CREATE OR REPLACE FUNCTION public.attach_canonical_capture_profile()'),
    ));
  }, 60_000);
  afterAll(async () => { await db?.close(); });

  it('rejects the reported Corgi description for Montagne des Pyrénées', async () => {
    expect(await mentions('Montagne des Pyrénées','Le Welsh Corgi Pembroke est un chien de berger de petite taille.')).toBe(true);
  });
  it('keeps a description of the requested breed', async () => {
    expect(await mentions('Montagne des Pyrénées','Le Montagne des Pyrénées est un grand chien robuste.')).toBe(false);
  });
  it('also separates other breeds sharing that scientific name', async () => {
    expect(await mentions('Welsh Corgi Pembroke','Le Welsh Corgi Cardigan est un chien de berger.')).toBe(true);
  });
  it('preserves true scientific synonyms outside domestic breeds', async () => {
    expect(await mentions('Criquet égyptien','L’Anacridie égyptienne est un criquet.')).toBe(false);
  });
  it('preserves an explicitly merged former breed name', async () => {
    expect(await mentions('Labrador Retriever','Ancien nom du Labrador désigne ce chien.')).toBe(false);
  });
  it('still rejects a different wild species', async () => {
    expect(await mentions('Salamandre de Corse','La Salamandre tachetée est un amphibien.')).toBe(true);
  });
  it('allows a breed description to mention its generic domestic parent', async () => {
    expect(await mentions('Lapin bélier','Ce lapin domestique se caractérise par ses longues oreilles tombantes.')).toBe(false);
  });
  it('does not allow another rabbit breed even with the same binomial', async () => {
    expect(await mentions('Lapin bélier','Le Lapin Rex possède un pelage velouté.')).toBe(true);
  });
  it('does not turn the generic parent exception into a reverse breed fallback', async () => {
    expect(await mentions('Lapin domestique','Le Lapin bélier possède des oreilles tombantes.')).toBe(true);
  });
  it('still refuses a generic domestic animal of a different species', async () => {
    expect(await mentions('Lapin bélier','Ce cheval domestique possède des sabots.')).toBe(true);
  });
  it('rejects a different breed even when the valid generic parent is also mentioned', async () => {
    expect(await mentions('Lapin bélier','Ce lapin domestique est un Lapin Rex au pelage velouté.')).toBe(true);
  });
  it('blocks storage through the existing profile trigger', async () => {
    await expect(db.query('INSERT INTO species_profiles(animal_name,scientific_name,description) VALUES($1,$2,$3)',[
      'Montagne des Pyrénées','Canis lupus familiaris','Le Welsh Corgi Pembroke est un chien de berger.',
    ])).rejects.toThrow('SPECIES_PROFILE_DESCRIPTION_MISMATCH');
    await db.query('INSERT INTO species_profiles(animal_name,scientific_name,description) VALUES($1,$2,$3)',[
      'Montagne des Pyrénées','Canis lupus familiaris','Le Montagne des Pyrénées est un grand chien robuste.',
    ]);
    expect((await db.query('SELECT * FROM species_profiles')).rows).toHaveLength(1);
  });
});