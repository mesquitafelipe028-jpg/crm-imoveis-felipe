ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS lembrete text NOT NULL DEFAULT '';

ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_lembrete_length_check;

ALTER TABLE public.leads
  ADD CONSTRAINT leads_lembrete_length_check CHECK (char_length(lembrete) <= 200);