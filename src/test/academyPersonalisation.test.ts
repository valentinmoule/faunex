// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const user = '00000000-0000-4000-8000-000000000001';
const stranger = '00000000-0000-4000-8000-000000000002';
const path = '00000000-0000-4000-8000-000000000003';
const q = { type: 'mcq', prompt: 'Question', prompt_en: 'Question', options: ['A', 'B'], options_en: ['A', 'B'], correct: 0, explanation: 'Explication', explanation_en: 'Explanation' };
const lesson = { id: 'one', title: 'Oiseaux', title_en: 'Birds', intro: 'Introduction', intro_en: 'Introduction', questions: Array.from({ length: 5 }, () => q) };
const chapter = { title: 'Oiseaux du jardin', title_en: 'Garden birds', lessons: [lesson, { ...lesson, id: 'two' }, { ...lesson, id: 'cap-a' }, { ...lesson, id: 'cap-b' }] };
async function scalar<T = any>(sql: string, args: any[] = []): Promise<T> {
  const r = await db.query<{ v: T }>(sql, args); return r.rows[0].v;
}
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.is_premium(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE TABLE credits (user_id uuid,key text,amount int,unique(user_id,key));
    CREATE TABLE xp (user_id uuid,amount int);
    CREATE FUNCTION public.eclats_apply(u uuid,k text,t text,n bigint,s text,v integer) RETURNS bigint LANGUAGE plpgsql AS $$ BEGIN INSERT INTO credits VALUES(u,k,n) ON CONFLICT DO NOTHING; IF FOUND THEN RETURN n; END IF; RETURN 0; END $$;
    CREATE FUNCTION public.grant_xp(u uuid,n integer) RETURNS void LANGUAGE sql AS $$ INSERT INTO xp VALUES(u,n) $$;
    CREATE TABLE public.animals(id uuid PRIMARY KEY,name text,scientific_name text,name_en text,category text,rarity text,iucn_status text);
    CREATE TABLE public.captures(id uuid PRIMARY KEY,user_id uuid,animal_name text,scientific_name text,image_url text,status text,created_at timestamptz,taken_at timestamptz,subject_bbox jsonb);
    CREATE TABLE public.species_natural_history(animal_id uuid,family text);`);
  await db.exec(readFileSync('drizzle/migrations/0061_learning_paths_and_atomic_seed_rewards.sql', 'utf8'));
  await db.exec(readFileSync('scripts/academy/personalised-lessons.sql', 'utf8'));
  await db.exec(readFileSync('scripts/academy/notebook-quiz.sql', 'utf8'));
  await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
  await db.query('INSERT INTO learning_paths(id,title,title_en,published,content) VALUES($1,$2,$3,true,$4)', [path, 'Parcours', 'Path', { chapters: [chapter] }]);
  for (let i = 0; i < 9; i++) {
    const animal = `00000000-0000-4000-8000-${String(10 + i).padStart(12, '0')}`;
    await db.query('INSERT INTO animals VALUES($1,$2,$3,$4,$5,$6,$7)', [animal, `Oiseau ${i}`, `Genus species${i}`, `Bird ${i}`, 'Oiseaux', ['common', 'rare', 'uncommon', 'very_rare', 'common', 'rare', 'uncommon', 'common', 'rare'][i], 'LC']);
    await db.query('INSERT INTO species_natural_history VALUES($1,$2)', [animal, `Family${i}`]);
    if (i < 8) await db.query('INSERT INTO captures VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,now(),now(),$6)', [user, `Oiseau ${i}`, `Genus species${i}`, `https://example.test/own-${i}.jpg`, 'approved', { x: .2, y: .2, w: .3, h: .3 }]);
  }
  await db.query("INSERT INTO captures VALUES(gen_random_uuid(),$1,'Oiseau 8','Genus species8','https://example.test/STRANGER.jpg','approved',now(),now(),NULL)", [stranger]);
}, 30_000);
afterAll(() => db.close());

describe('Lessons stay faithful and the notebook quiz carries the personal games', () => {
  it('never injects a personal photo into a lesson, even for an explorer with captures', async () => {
    for (let i = 0; i < 10; i++) {
      const generated = await scalar('SELECT learning_lesson_snapshot($1,$2) v', [lesson, chapter]);
      expect(generated.questions).toHaveLength(5);
      expect(generated.questions.some((q: any) => q.personal || q.image || q.images)).toBe(false);
    }
  });
  it('draws five notebook questions from the owner’s photos only, covering the four games', async () => {
    await db.exec('SELECT setseed(0.123)');
    const games = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const questions = await scalar('SELECT learning_notebook_questions() v');
      expect(questions).toHaveLength(5);
      const captureIds = questions.flatMap((q: any) => q.capture_ids ?? [q.capture_id]);
      expect(new Set(captureIds).size).toBe(captureIds.length);
      for (const q of questions) {
        games.add(q.game); expect(q.personal).toBe(true);
        expect(q.options).toHaveLength(q.options_en.length);
        expect(q.correct).toBeGreaterThanOrEqual(0); expect(q.correct).toBeLessThan(q.options.length);
        for (const url of q.images ?? [q.image]) expect(url).toMatch(/own-/);
      }
    }
    expect([...games].sort()).toEqual(['duel', 'fact', 'memory', 'zoom']);
  });
  it('replays the notebook quiz at will without XP, completion or daily slot', async () => {
    const before = await scalar('SELECT learning_status() v');
    expect(before.premium).toBe(false); expect(before.notebook).toEqual({ species: 8, required: 5 });
    const first = await scalar('SELECT learning_notebook_start() v');
    expect(first.lesson.notebook).toBe(true);
    expect(first.lesson.questions.every((q: any) => q.correct === undefined)).toBe(true);
    expect((await scalar('SELECT learning_notebook_start() v')).id).toBe(first.id);
    for (let i = 0; i < 5; i++) {
      const correct = await scalar<number>("SELECT (snapshot->'questions'->($2::int)->>'correct')::int v FROM learning_attempts WHERE id=$1", [first.id, i]);
      await scalar('SELECT learning_answer($1,$2,$3) v', [first.id, i, correct]);
    }
    const finished = await scalar('SELECT learning_finish($1) v', [first.id]);
    expect(finished.result).toMatchObject({ score: 5, total: 5, reward: 0 });
    expect(await scalar('SELECT count(*)::int v FROM xp')).toBe(0);
    expect(await scalar('SELECT count(*)::int v FROM learning_completions WHERE user_id=$1', [user])).toBe(0);
    expect((await scalar('SELECT learning_status() v')).used).toBe(before.used);
    const again = await scalar('SELECT learning_notebook_start() v');
    expect(again.id).not.toBe(first.id);
    await db.query('DELETE FROM learning_attempts WHERE id=$1', [again.id]);
  });
  it('refuses the notebook quiz to an explorer without enough captures', async () => {
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', '00000000-0000-4000-8000-000000000099']);
    await expect(scalar('SELECT learning_notebook_start() v')).rejects.toThrow('NOTEBOOK_TOO_SMALL');
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
  });
  it('still replaces externally sourced photographs with chapter text', async () => {
    const visual = { ...lesson, questions: [{ ...q, type: 'visual', image: 'https://example.test/external.jpg', credit: 'Author' }, ...lesson.questions.slice(1)] };
    const generated = await scalar('SELECT learning_lesson_snapshot($1,$2) v', [visual, { ...chapter, lessons: [visual] }]);
    expect(generated.questions).toHaveLength(5);
    expect(JSON.stringify(generated)).not.toContain('external.jpg');
  });
  it('resumes the same attempt and hides correct answers before submitting', async () => {
    const first = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    const second = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    expect(second).toEqual(first);
    expect(first.lesson.questions.every((q: any) => q.correct === undefined && q.explanation === undefined)).toBe(true);
  });
  it('enforces owner access, prerequisites and internal helper privileges', async () => {
    const attempt = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    await expect(scalar('SELECT learning_start($1,$2) v', [path, 'two'])).rejects.toThrow('LESSON_LOCKED');
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', stranger]);
    await expect(scalar('SELECT learning_question_start($1,0) v', [attempt.id])).rejects.toThrow('NOT_FOUND');
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
    expect(await scalar("SELECT has_function_privilege('authenticated','learning_lesson_snapshot(jsonb,jsonb)','EXECUTE') v")).toBe(false);
    expect(await scalar("SELECT has_function_privilege('authenticated','learning_notebook_questions()','EXECUTE') v")).toBe(false);
    expect(await scalar("SELECT has_function_privilege('anon','learning_notebook_start()','EXECUTE') v")).toBe(false);
    expect(await scalar("SELECT has_function_privilege('anon','learning_question_start(uuid,integer)','EXECUTE') v")).toBe(false);
  });
  it('allows timed-out answers without blocking completion; retries cannot multiply answers', async () => {
    const a = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    const clock = await scalar('SELECT learning_question_start($1,0) v', [a.id]);
    expect(clock.duration).toBe(20); expect(clock.remaining_ms).toBeGreaterThan(0);
    await db.query("UPDATE learning_attempts SET question_started_at=now()-interval '40 seconds' WHERE id=$1", [a.id]);
    const late = await scalar('SELECT learning_answer($1,0,0) v', [a.id]);
    expect(late.answers).toEqual([-1]);
    expect((await scalar('SELECT learning_answer($1,0,1) v', [a.id])).answers).toEqual([-1]);
    for (let i = 1; i < 5; i++) await scalar('SELECT learning_answer($1,$2,-1) v', [a.id, i]);
    const finished = await scalar('SELECT learning_finish($1) v', [a.id]);
    expect(finished.result).toMatchObject({ score: 0, total: 5, passed: true, reward: 0 });
  });
  it('lets a completed account review at the cap without any extra XP, including after a zero score', async () => {
    await db.query("INSERT INTO learning_completions(user_id,path_id,lesson_id) VALUES($1,$2,'cap-a'),($1,$2,'cap-b')", [user, path]);
    const a = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    expect(a.lesson.review).toBe(true);
    for (let i = 0; i < 5; i++) {
      const correct = await scalar<number>("SELECT (snapshot->'questions'->($2::int)->>'correct')::int v FROM learning_attempts WHERE id=$1", [a.id, i]);
      await scalar('SELECT learning_answer($1,$2,$3) v', [a.id, i, correct]);
    }
    const finished = await scalar('SELECT learning_finish($1) v', [a.id]);
    expect(finished.result).toMatchObject({ score: 5, reward: 0, passed: true });
    expect(await scalar('SELECT count(*)::int v FROM xp')).toBe(0);
  });
  it('provides thirty seconds for an audio question and keeps its existing deadline on resume', async () => {
    const id = await scalar<string>("INSERT INTO learning_attempts(user_id,path_id,lesson_id,snapshot) VALUES($1,$2,'audio',$3) RETURNING id v", [user, path, { ...lesson, questions: [{ ...q, type: 'audio', audio: 'https://example.test/audio.mp3' }, ...lesson.questions.slice(1)] }]);
    const clock = await scalar('SELECT learning_question_start($1,0) v', [id]);
    await db.query("UPDATE learning_attempts SET question_started_at=question_started_at-interval '10 seconds' WHERE id=$1", [id]);
    const resumed = await scalar('SELECT learning_question_start($1,0) v', [id]);
    expect(clock.duration).toBe(30); expect(resumed.remaining_ms).toBeLessThanOrEqual(20000); expect(resumed.remaining_ms).toBeGreaterThan(19000);
    await expect(scalar('SELECT learning_answer($1,0,-2) v', [id])).rejects.toThrow('INVALID_CHOICE');
  });
  it('preserves legacy unfinished snapshots without replacing their questions', async () => {
    const legacyUser = '00000000-0000-4000-8000-000000000088';
    const snapshot = { ...lesson, questions: [{ ...q, prompt: 'Ancienne question conservée' }, ...lesson.questions.slice(1)] };
    const id = await scalar<string>("INSERT INTO learning_attempts(user_id,path_id,lesson_id,snapshot,answers) VALUES($1,$2,'one',$3,'[0]') RETURNING id v", [legacyUser, path, snapshot]);
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', legacyUser]);
    const resumed = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    expect(resumed.id).toBe(id); expect(resumed.lesson.questions[0].prompt).toBe('Ancienne question conservée'); expect(resumed.answers).toEqual([0]);
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
  });
  it('keeps five XP per correct first-completion answer and makes finishing idempotent', async () => {
    const freshUser = '00000000-0000-4000-8000-000000000077';
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', freshUser]);
    const a = await scalar('SELECT learning_start($1,$2) v', [path, 'one']);
    for (let i=0;i<5;i++) await scalar('SELECT learning_answer($1,$2,0) v', [a.id,i]);
    const result = await scalar('SELECT learning_finish($1) v', [a.id]);
    expect(result.result).toMatchObject({score:5,reward:25,passed:true});
    expect(await scalar('SELECT learning_finish($1) v', [a.id])).toEqual(result);
    expect(await scalar('SELECT sum(amount)::int v FROM xp WHERE user_id=$1',[freshUser])).toBe(25);
    await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user]);
  });
  it('publishes a zoom format with five questions without renaming completed lesson IDs', async () => {
    const published = { ...chapter, lessons: [{ ...lesson, questions: [{ ...q, type: 'zoom', image: 'https://example.test/zoom.jpg', credit: 'Credit' }, ...lesson.questions.slice(1)] }, { ...lesson, id: 'two' }, { ...lesson, id: 'cap-a' }, { ...lesson, id: 'cap-b' }] };
    await db.query('UPDATE learning_paths SET content=$1 WHERE id=$2', [{ chapters: [published] }, path]);
    await expect(db.query('UPDATE learning_paths SET content=$1 WHERE id=$2', [{ chapters: [{ ...published, lessons: [{ ...lesson, id: 'renamed' }] }] }, path])).rejects.toThrow('COMPLETED_LESSON_CANNOT_BE_REMOVED');
  });
});
