DO $migration$
DECLARE body text; original text;
BEGIN
 original := pg_get_functiondef('public.learning_answer(uuid,integer,integer)'::regprocedure);
 body := replace(original, 'IF a.question_started_at IS NOT NULL AND clock_timestamp()>=a.question_started_at+make_interval(secs=>seconds) THEN p_choice:=-1; END IF;', '-- Untimed play: preserve the submitted choice regardless of a legacy clock.');
 IF body=original THEN RAISE EXCEPTION 'Expected timing guard not found'; END IF;
 EXECUTE body;
 original := pg_get_functiondef('public.learning_notebook_questions(text[])'::regprocedure);
 body := replace(original, '''prompt'',''Cette espèce appartient à la famille des ''||statement||''.''', '''prompt'',r.animal_name||'' appartient-elle à la famille des ''||statement||'' ?''');
 body := replace(body, '''prompt_en'',''This species belongs to the family ''||statement||''.''', '''prompt_en'',''Does ''||coalesce(nullif(r.name_en,''''),r.scientific_name,r.animal_name)||'' belong to the family ''||statement||''?''');
 IF body=original OR position('Cette espèce appartient à la famille des' in body)>0 OR position('This species belongs to the family' in body)>0 THEN RAISE EXCEPTION 'Expected family question templates not found'; END IF;
 EXECUTE body;
END $migration$;