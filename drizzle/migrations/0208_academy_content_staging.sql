CREATE TABLE IF NOT EXISTS public.academy_content_staging (
  id text PRIMARY KEY,
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.academy_content_staging ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.academy_content_staging FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.academy_content_staging IS 'Import staging for authored Academy chapters; no app access. Rows are merged into learning_paths.content then removed.';