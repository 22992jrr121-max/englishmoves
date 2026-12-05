ALTER TABLE public.profiles ADD COLUMN level_daily text, ADD COLUMN level_work text;
UPDATE public.profiles SET level_daily = level, level_work = level;