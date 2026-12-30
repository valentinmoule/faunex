// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const db = new PGlite();
const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const photo = '00000000-0000-4000-8000-000000000011';
const otherPhoto = '00000000-0000-4000-8000-000000000012';
async function value<T = unknown>(sql:string,args:unknown[]=[]):Promise<T> { const r=await db.query<{v:T}>(sql,args);return r.rows[0].v; }
const grant = (kind='style',category:string|null='appearance',key='test') => db.query("SELECT grant_card_effect($1,$2,$3,'test',$4)",[user,kind,category,key]);
const apply = (id=photo,category='appearance',effect:string|null='golden-bounce') => db.query('SELECT apply_card_effect($1,$2,$3)',[id,category,effect]);
const inventory = () => db.query("SELECT * FROM my_card_effect_inventory('Europe/Paris')");
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 CREATE TABLE profiles(user_id uuid PRIMARY KEY,level int);
 CREATE TABLE captures(id uuid PRIMARY KEY,user_id uuid,status text,created_at timestamptz DEFAULT now(),image_url text);
 CREATE TABLE premium(user_id uuid PRIMARY KEY);
 CREATE FUNCTION is_premium(u uuid) RETURNS boolean LANGUAGE sql AS $$SELECT EXISTS(SELECT 1 FROM premium WHERE user_id=u)$$;
 CREATE TABLE learning_completions(user_id uuid,completed_at timestamptz);
 CREATE TABLE learning_chapter_chests(user_id uuid,path_id uuid,chapter_id text,xp int);
 CREATE TABLE league_results(user_id uuid,week_start date,rank int,points int);
 CREATE TABLE photo_contest_winners(user_id uuid,week_start date);`);
 // Test the applied migration, not a separate approximation of its rules.
 await db.exec(readFileSync('drizzle/migrations/0209_card_effects_inventory_and_rewards.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0212_card_effects_premium_unlimited.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0214_card_effect_styles_independent_categories.sql','utf8')); 
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);
},30_000);
beforeEach(async()=>{
 await db.exec('RESET ROLE;TRUNCATE profiles,captures,premium,learning_completions,learning_chapter_chests,league_results,photo_contest_winners CASCADE');
 await db.query('INSERT INTO profiles VALUES($1,1),($2,1)',[user,other]);
 await db.query("INSERT INTO captures(id,user_id,status) VALUES($1,$2,'approved'),($3,$4,'approved')",[photo,user,otherPhoto,other]);
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);
});
afterAll(()=>db.close());
describe('Single-use card effects',()=>{
 it('converts unused legacy styles to pairs and preserves already applied effects',async()=>{
  await db.exec('ALTER TABLE card_effect_vouchers DROP CONSTRAINT card_effect_style_category_required');
  await db.query("INSERT INTO card_effect_vouchers(user_id,kind,source,source_key) VALUES($1,'style','manual','old')",[user]);
  await db.query("INSERT INTO card_effect_vouchers(user_id,kind,source,source_key,consumed_at,consumed_capture_id,effect_id) VALUES($1,'style','manual','used',now(),$2,'gold-thread')",[user,photo]);
  await db.exec(readFileSync('drizzle/migrations/0214_card_effect_styles_independent_categories.sql','utf8'));
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NULL")).toBe(2);
  expect(await value("SELECT category v FROM card_effect_vouchers WHERE source_key='used'")).toBe('contour');
  expect(await value("SELECT effect_id v FROM card_effect_vouchers WHERE source_key='used'")).toBe('gold-thread');
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source_key='used:contour'")).toBe(0);
 });
 it('grants a pair once and spending a contour leaves the appearance available',async()=>{
  await grant('style',null);await grant('style',null);
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers")).toBe(2);
  await apply(photo,'contour','gold-thread');
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE category='contour' AND consumed_at IS NULL")).toBe(0);
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE category='appearance' AND consumed_at IS NULL")).toBe(1);
  await apply();
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NOT NULL")).toBe(2);
 });
 it('spending an appearance leaves the contour available',async()=>{
  await grant('style',null);await apply();
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE category='contour' AND consumed_at IS NULL")).toBe(1);
 });

 it('consumes one voucher and makes same-photo reapplication free',async()=>{
  await grant();await apply();await apply();
  expect(await value('SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NOT NULL')).toBe(1);
  expect(await value('SELECT effect_id v FROM capture_card_effects')).toBe('golden-bounce');
 });
 it('does not spend anything when previewing or clearing an effect',async()=>{
  await grant();expect(await value('SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NULL')).toBe(1);
  await apply();await apply(photo,'appearance',null);
  expect(await value('SELECT count(*)::int v FROM capture_card_effects')).toBe(0);
  expect(await value('SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NULL')).toBe(0);
  await apply();expect(await value('SELECT count(*)::int v FROM capture_card_effects')).toBe(1);
 });
 it('never refunds a consumed effect when the photo is released',async()=>{
  await grant();await apply();await db.query('DELETE FROM captures WHERE id=$1',[photo]);
  expect(await value('SELECT consumed_capture_id v FROM card_effect_vouchers')).toBeNull();
  expect(await value('SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NULL')).toBe(0);
 });
 it('refuses another owner and pending photos without spending',async()=>{
  await grant();await expect(apply(otherPhoto)).rejects.toThrow(/NOT_OWNER/);
  await db.query("UPDATE captures SET status='pending_review' WHERE id=$1",[photo]);
  await expect(apply()).rejects.toThrow(/NOT_OWNER/);
  expect(await value('SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NULL')).toBe(1);
 });
 it('requires the right category and kind, never client-granted stock',async()=>{
  await expect(apply()).rejects.toThrow(/NO_EFFECT_AVAILABLE/);
  await grant('style','contour');
  await expect(apply()).rejects.toThrow(/NO_EFFECT_AVAILABLE/);
  await expect(apply(photo,'holographic','prism')).rejects.toThrow(/NO_EFFECT_AVAILABLE/);
  await expect(apply(photo,'contour','prism')).rejects.toThrow(/INVALID_EFFECT/);
  await db.exec('SET ROLE authenticated');
  await expect(grant()).rejects.toThrow(/permission denied/);
  await expect(db.query("INSERT INTO card_effect_vouchers(user_id,kind,source,source_key) VALUES($1,'style','fake','x')",[user])).rejects.toThrow(/permission denied/);
 });
 it('does not allow an acquired effect to move to a second photo',async()=>{
  await grant();await apply();await db.query('UPDATE captures SET user_id=$1 WHERE id=$2',[user,otherPhoto]);
  await expect(apply(otherPhoto)).rejects.toThrow(/NO_EFFECT_AVAILABLE/);
 });
});
describe('Trusted reward sources',()=>{
 it('grants levels 8,16,24 retroactively once with the proper categories',async()=>{
  await db.query('UPDATE profiles SET level=24 WHERE user_id=$1',[user]);await inventory();await inventory();
  const r=await db.query('SELECT source_key,kind,category FROM card_effect_vouchers ORDER BY source_key::int');
  expect(r.rows).toEqual([{source_key:'8',kind:'style',category:'appearance'},{source_key:'16',kind:'style',category:'contour'},{source_key:'24',kind:'holographic',category:null}]);
 });
 it('lets verified Premium apply any effect across photos without vouchers and stops monthly Premium vouchers',async()=>{
  await db.query('UPDATE captures SET user_id=$1 WHERE id=$2',[user,otherPhoto]);
  await grant('style','appearance','keep');
  await db.query('INSERT INTO premium VALUES($1)',[user]);
  await inventory();
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='premium'")).toBe(0);
  await apply(photo,'appearance','golden-bounce');
  await apply(photo,'holographic','prism');
  await apply(photo,'contour','gold-thread');
  await apply(otherPhoto,'holographic','aurora');
  expect(await value('SELECT count(*)::int v FROM capture_card_effects')).toBe(4);
  expect(await value('SELECT count(*)::int v FROM card_effect_vouchers WHERE consumed_at IS NULL')).toBe(1);
 });
 it('counts captures and Academy days together, with one reward at seven days',async()=>{
  await db.query('DELETE FROM captures WHERE id=$1',[photo]);
  for(let i=0;i<6;i++) await db.query("INSERT INTO learning_completions VALUES($1,now()-$2::int*interval '1 day')",[user,i]);
  await inventory();expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='streak'")).toBe(0);
  await db.query("INSERT INTO captures(id,user_id,status,created_at) VALUES($1,$2,'approved',now()-interval '6 days')",[photo,user]);
  await inventory();await inventory();
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='streak'")).toBe(2);
  await db.query("INSERT INTO learning_completions VALUES($1,now()-interval '7 days')",[user]);await inventory();
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='streak'")).toBe(2);
 });
 it('does not count repeated same-day activity as a seven-day streak',async()=>{
  for(let i=0;i<10;i++) await db.query('INSERT INTO learning_completions VALUES($1,now())',[user]);await inventory();
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='streak'")).toBe(0);
 });
 it('rewards only 10-step chapter chests and preserves their XP',async()=>{
  await db.query("INSERT INTO learning_chapter_chests VALUES($1,$2,'short',10),($1,$2,'long',50)",[user,photo]);
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='academy'")).toBe(2);
  expect(await value('SELECT sum(xp)::int v FROM learning_chapter_chests')).toBe(60);
 });
 it('gives a holographic to first, style to second/third, none to zero points or fourth',async()=>{
  await db.query("INSERT INTO league_results VALUES($1,'2026-12-07',1,50),($1,'2026-12-14',2,50),($1,'2026-12-21',3,50),($1,'2026-11-30',1,0),($1,'2026-11-23',4,50)",[user]);
  const r=await db.query("SELECT kind,count(*)::int n FROM card_effect_vouchers WHERE source='league' GROUP BY kind ORDER BY kind");
  expect(r.rows).toEqual([{kind:'holographic',n:1},{kind:'style',n:4}]);
 });
 it('grants the contest winner one holographic, never repeated for the same week',async()=>{
  await db.query("INSERT INTO photo_contest_winners VALUES($1,'2026-12-07'),($1,'2026-12-07')",[user]);
  expect(await value("SELECT count(*)::int v FROM card_effect_vouchers WHERE source='contest' AND kind='holographic'")).toBe(1);
 });
});
