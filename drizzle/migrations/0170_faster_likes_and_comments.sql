CREATE INDEX IF NOT EXISTS feed_comments_capture_created_idx ON public.feed_comments (capture_id, created_at, id);
CREATE INDEX IF NOT EXISTS feed_likes_capture_created_idx ON public.feed_likes (capture_id, created_at DESC, id);

CREATE OR REPLACE FUNCTION public.capture_comments(p_capture_id uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  capture_id uuid,
  content text,
  created_at timestamptz,
  display_name text,
  username text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT c.id, c.user_id, c.capture_id, c.content, c.created_at,
         p.display_name, p.username, p.avatar_url
  FROM public.feed_comments c
  LEFT JOIN public.profiles p ON p.user_id = c.user_id
  WHERE c.capture_id = p_capture_id
  ORDER BY c.created_at, c.id;
$$;

REVOKE EXECUTE ON FUNCTION public.capture_comments(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.capture_comments(uuid) TO authenticated, service_role;