ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS work_area text;
COMMENT ON COLUMN public.profiles.work_area IS 'Professional area chosen in the Trabajo space (id from the static catalogue, e.g. auditoria-crr3).';
COMMENT ON COLUMN public.profiles.work_topics IS 'DEPRECATED: AI-generated work syllabus, replaced by the static catalogue chosen in work_area.';
COMMENT ON COLUMN public.profiles.job_description IS 'DEPRECATED: free-text job, replaced by work_area.';