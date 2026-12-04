CREATE TABLE public.leads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 nome text NOT NULL,
 telefone text NOT NULL,
 origem text NOT NULL,
 status text NOT NULL DEFAULT 'Novo' CHECK (status IN ('Novo', 'Em contato', 'Qualificado', 'Visita/Proposta', 'Fechado', 'Perdido')),
 observacoes text NOT NULL DEFAULT '',
 proximo_contato date NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leads TO authenticated;
GRANT ALL ON public.leads TO service_role;
REVOKE ALL ON public.leads FROM anon;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY leads_select_own ON public.leads FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY leads_insert_own ON public.leads FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY leads_update_own ON public.leads FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY leads_delete_own ON public.leads FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX leads_user_created_idx ON public.leads (user_id, created_at DESC);
CREATE FUNCTION public.set_lead_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.set_lead_updated_at();
COMMENT ON COLUMN public.leads.user_id IS 'Owner UUID managed by Auth and enforced through RLS; application tables do not directly reference auth.users.';