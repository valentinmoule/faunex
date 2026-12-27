CREATE OR REPLACE FUNCTION public.has_active_subscription(user_uuid uuid, check_env text DEFAULT 'live'::text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT public.is_staff(user_uuid)
 OR EXISTS(SELECT 1 FROM public.subscriptions WHERE user_id=user_uuid AND environment=check_env AND ((status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end>now())) OR (status IN ('paused','past_due','canceled') AND current_period_end>now())))
 OR EXISTS(SELECT 1 FROM public.family_memberships m JOIN public.families f ON f.id=m.family_id WHERE m.user_id=user_uuid AND m.left_at IS NULL AND f.environment=check_env AND public.family_valid(f.id));
$function$;

CREATE OR REPLACE FUNCTION public.family_valid(p_family uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT EXISTS(SELECT 1 FROM public.families f JOIN public.subscriptions s ON s.id=f.subscription_id WHERE f.id=p_family AND f.closed_at IS NULL AND s.user_id=f.owner_id AND s.environment=f.environment AND (
 EXISTS(SELECT 1 FROM public.family_complimentary_grants g WHERE g.family_id=f.id AND g.revoked_at IS NULL AND (g.expires_at IS NULL OR g.expires_at>now()))
 OR (s.price_id IN ('faunex_premium_family_yearly','faunex_premium_family_monthly') AND ((s.status IN ('active','trialing') AND (s.current_period_end IS NULL OR s.current_period_end>now())) OR (s.status IN ('paused','past_due','canceled') AND s.current_period_end>now())))
 ));
$function$;

DROP TABLE public.referral_rewards;
DROP TABLE public.referrals;
DROP TABLE public.referral_codes;