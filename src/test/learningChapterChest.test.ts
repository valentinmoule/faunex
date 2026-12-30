// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { chapterChestState } from '@/lib/learning';

const db = new PGlite();
const user = '00000000-0000-4000-8000-000000000001';
const path = '00000000-0000-4000-8000-000000000003';
const q = { type: 'mcq', prompt: 'Question', prompt_en: 'Question', options: ['A', 'B'], options_en: ['A', 'B'], correct: 0, explanation: 'Explication', explanation_en: 'Explanation' };
const lesson = (id: string) => ({ id, title: 'Titre', title_en: 'Title', intro: 'Intro', intro_en: 'Intro', questions: Array.from({ length: 5 }, () => q) });
const ids = Array.from({ length: 10 }, (_, i) => `a-${i}`);
const content = { chapters: [{ title: 'Un', title_en: 'One', lessons: ids.map(lesson) }, { title: 'Deux', title_en: 'Two', lessons: [lesson('b-0'), lesson('b-1')] }] };
async function scalar<T = any>(sql: string, args: any[] = []): Promise<T> {
  const r = await db.query<{ v: T }>(sql, args); return r.rows[0].v;
}
const done = (id: string) => db.query('INSERT INTO learning_completions(user_id,path_id,lesson_id) VALUES($1,$2,$3)', [user, path, id]);
const claim = (chapter: string) => scalar('SELECT learning_claim_chapter_chest($1,$2) v', [path, chapter]);

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.is_premium(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE TABLE xp (user_id uuid,amount int);
    CREATE FUNCTION public.grant_xp(u uuid,n integer) RETURNS void LANGUAGE sql AS $$ INSERT INTO xp VALUES(u,n) $$;`);
  await db.exec(readFileSync('drizzle/migrations/0061_learning_paths_and_atomic_seed_rewards.sql', 'utf8'));
  // The very file the chest migration applied.
  await db.exec(readFileSync('scripts/academy/chapter-chest.sql', 'utf8'));
  await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
  await db.query('INSERT INTO learning_paths(id,title,title_en,published,content) VALUES($1,$2,$3,true,$4)', [path, 'Parcours', 'Path', content]);
}, 30_000);
afterAll(() => db.close());

describe('Academy chapter chest', () => {
  it('stays shut until every step of the chapter is finished', async () => {
    for (const id of ids.slice(0, 9)) await done(id);
    await expect(claim('a-0')).rejects.toThrow(/CHAPTER_INCOMPLETE/);
    expect(await scalar('SELECT count(*)::int v FROM xp')).toBe(0);
  });
  it('gives 50 XP for a ten-step chapter, once', async () => {
    await done('a-9');
    expect(await claim('a-0')).toEqual({ xp: 50, claimed: true });
    expect(await claim('a-0')).toEqual({ xp: 0, claimed: false });
    expect(await scalar('SELECT sum(amount)::int v FROM xp WHERE user_id=$1', [user])).toBe(50);
  });
  it('gives 5 XP per step for a shorter chapter and lists opened chests in the status', async () => {
    await done('b-0'); await done('b-1');
    expect(await claim('b-0')).toEqual({ xp: 10, claimed: true });
    const status = await scalar('SELECT learning_status() v');
    expect(status.chests.map((c: any) => c.chapter_id).sort()).toEqual(['a-0', 'b-0']);
  });
  it('refuses a chapter that does not exist and a signed-out caller', async () => {
    await expect(claim('a-3')).rejects.toThrow(/NOT_FOUND/);
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', '']);
    await expect(claim('a-0')).rejects.toThrow(/NOT_AUTHENTICATED/);
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
  });
});

describe('Chest shown on the path', () => {
  const lessons = [{ id: 'a' }, { id: 'b' }];
  it('is locked, then ready, then opened', () => {
    expect(chapterChestState(lessons, new Set(['a']), new Set())).toBe('locked');
    expect(chapterChestState(lessons, new Set(['a', 'b']), new Set())).toBe('ready');
    expect(chapterChestState(lessons, new Set(['a', 'b']), new Set(['a']))).toBe('opened');
    expect(chapterChestState([], new Set(), new Set())).toBe('locked');
  });
});
