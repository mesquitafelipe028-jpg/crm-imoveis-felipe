REVOKE ALL ON TABLE public.lead_notes FROM anon;
REVOKE ALL ON TABLE public.leads FROM anon;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS entrada_disponivel numeric(12,2),
  ADD COLUMN IF NOT EXISTS fgts numeric(12,2),
  ADD COLUMN IF NOT EXISTS interesse_mcmv boolean,
  ADD COLUMN IF NOT EXISTS regiao_desejada text,
  ADD COLUMN IF NOT EXISTS tipo_imovel text,
  ADD COLUMN IF NOT EXISTS quartos smallint,
  ADD COLUMN IF NOT EXISTS valor_maximo numeric(12,2);

ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_entrada_disponivel_check,
  ADD CONSTRAINT leads_entrada_disponivel_check CHECK (entrada_disponivel IS NULL OR entrada_disponivel >= 0),
  DROP CONSTRAINT IF EXISTS leads_fgts_check,
  ADD CONSTRAINT leads_fgts_check CHECK (fgts IS NULL OR fgts >= 0),
  DROP CONSTRAINT IF EXISTS leads_quartos_check,
  ADD CONSTRAINT leads_quartos_check CHECK (quartos IS NULL OR (quartos >= 1 AND quartos <= 10)),
  DROP CONSTRAINT IF EXISTS leads_valor_maximo_check,
  ADD CONSTRAINT leads_valor_maximo_check CHECK (valor_maximo IS NULL OR valor_maximo >= 0);