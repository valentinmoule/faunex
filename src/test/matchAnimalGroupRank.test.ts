// @vitest-environment node
import { readFileSync } from 'node:fs';
import { Blob as NodeBlob } from 'node:buffer';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

let db: PGlite;
const match = (name: string, sci: string | null = null) =>
  db.query<{ name: string }>(`SELECT name FROM match_animal($1,$2)`, [name, sci]);

describe('rattachement par nom scientifique de groupe', () => {
  beforeAll(async () => {
    db = new PGlite({ fsBundle: new NodeBlob([readFileSync('node_modules/@electric-sql/pglite/dist/pglite.data')]) as unknown as Blob });
    await db.exec(`
      CREATE FUNCTION normalize_animal_label(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT nullif(btrim(regexp_replace(lower(translate(coalesce($1,''),'àâéèêëîïôöùûüçœ','aaeeeeiioouuuco')),'[^a-z0-9]+',' ','g')),'') $$;
      CREATE FUNCTION canonical_animal_name(text) RETURNS text LANGUAGE sql AS $$ SELECT $1 $$;
      CREATE FUNCTION binomial_key(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN $1 ~ '^[A-Za-z]+ [a-z]+' THEN lower(split_part($1,' ',1)||' '||split_part($1,' ',2)) END $$;
      CREATE TABLE animals(id uuid DEFAULT gen_random_uuid(), name text, scientific_name text, category text, rarity text, created_at timestamptz DEFAULT now());
    `);
    await db.exec(readFileSync('scripts/catalogue/match-animal-group-rank.sql', 'utf8'));
    await db.exec(`INSERT INTO animals(name,scientific_name,created_at) VALUES
      ('Sauterelle marron','Acrididae','2026-01-01'),('Criquet juvénile','Acrididae','2026-02-01'),
      ('Noctuelle','Noctuidae','2026-01-01'),('Criquet égyptien','Anacridium aegyptium','2026-01-01'),
      ('Paon bleu','Pavo cristatus','2026-01-01'),('Paon blanc','Pavo cristatus','2026-02-01')`);
  });
  afterAll(async () => { await db.close(); });

  it('ne range jamais « Criquet » dans une fiche au hasard quand la famille couvre plusieurs fiches', async () => {
    expect((await match('Criquet', 'Acrididae')).rows).toEqual([]);
  });
  it('garde le nom exact d’une fiche de groupe', async () => {
    expect((await match('Sauterelle marron', 'Acrididae')).rows).toEqual([{ name: 'Sauterelle marron' }]);
  });
  it('rattache encore un groupe porté par une seule fiche', async () => {
    expect((await match('Papillon de nuit brun', 'Noctuidae')).rows).toEqual([{ name: 'Noctuelle' }]);
  });
  it('ne change rien pour un nom d’espèce', async () => {
    expect((await match('Criquet d’Égypte', 'Anacridium aegyptium')).rows).toEqual([{ name: 'Criquet égyptien' }]);
    expect((await match('Paon', 'Pavo cristatus')).rows).toEqual([{ name: 'Paon bleu' }]);
  });
});
