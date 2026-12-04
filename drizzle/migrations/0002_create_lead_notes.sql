CREATE TABLE public.lead_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid(),
  texto TEXT NOT NULL CHECK (char_length(btrim(texto)) > 0 AND char_length(texto) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX lead_notes_lead_id_created_at_idx ON public.lead_notes (lead_id, created_at DESC);
CREATE INDEX lead_notes_user_id_created_at_idx ON public.lead_notes (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_notes TO authenticated;
GRANT ALL ON public.lead_notes TO service_role;

ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY lead_notes_select_own
  ON public.lead_notes
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY lead_notes_insert_own
  ON public.lead_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.leads l
      WHERE l.id = lead_id
        AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_notes_update_own
  ON public.lead_notes
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.leads l
      WHERE l.id = lead_id
        AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_notes_delete_own
  ON public.lead_notes
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));