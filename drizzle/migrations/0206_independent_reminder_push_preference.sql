ALTER TABLE public.profiles ADD COLUMN notify_push_reminders boolean NOT NULL DEFAULT true;
GRANT UPDATE (notify_push_reminders) ON public.profiles TO authenticated;
COMMENT ON COLUMN public.profiles.notify_push_reminders IS 'Independent opt-in for return reminders via web and native push; email reminders use marketing_emails.';