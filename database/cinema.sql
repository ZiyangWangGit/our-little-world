-- Adds optional photo galleries without changing existing records.
ALTER TABLE public.cinema
ADD COLUMN IF NOT EXISTS photos jsonb NOT NULL DEFAULT '[]'::jsonb;
