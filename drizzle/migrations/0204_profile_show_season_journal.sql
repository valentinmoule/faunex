ALTER TABLE public.profiles ADD COLUMN show_season_journal boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.profiles.show_season_journal IS 'Préférence privée : afficher le Journal des saisons dans Mon Faunex (lue via get_my_profile).';
GRANT UPDATE (show_season_journal) ON public.profiles TO authenticated;