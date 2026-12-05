ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS daily_context text NOT NULL DEFAULT 'mixed';

CREATE TABLE public.daily_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  level text NOT NULL,
  form_id text,
  version text NOT NULL DEFAULT 'pilot-1',
  status text NOT NULL DEFAULT 'in_progress',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  scores jsonb,
  passed boolean,
  result_level text,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz
);

GRANT SELECT ON public.daily_attempts TO authenticated;
GRANT ALL ON public.daily_attempts TO service_role;

ALTER TABLE public.daily_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own daily attempts select" ON public.daily_attempts
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE INDEX daily_attempts_user_idx ON public.daily_attempts (user_id, created_at DESC);
CREATE UNIQUE INDEX daily_attempts_one_open ON public.daily_attempts (user_id, kind) WHERE status <> 'graded';

CREATE OR REPLACE FUNCTION public.protect_daily_level()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (select auth.role()) = 'authenticated' AND NEW.level_daily IS DISTINCT FROM OLD.level_daily THEN
    NEW.level_daily := OLD.level_daily;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_protect_daily_level
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_daily_level();