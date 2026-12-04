CREATE TABLE public.lead_follow_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  data_inicio date NOT NULL,
  frequencia_dias integer NOT NULL CHECK (frequencia_dias >= 1 AND frequencia_dias <= 365),
  horario_preferencial time WITHOUT TIME ZONE NULL,
  observacoes text NOT NULL DEFAULT '',
  proxima_data date NOT NULL,
  status text NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Pausado', 'Encerrado')),
  ultima_interacao_em timestamptz NULL,
  ultimo_resultado text NULL,
  total_concluidos integer NOT NULL DEFAULT 0 CHECK (total_concluidos >= 0),
  encerrado_em timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_follow_ups TO authenticated;
GRANT ALL ON public.lead_follow_ups TO service_role;

ALTER TABLE public.lead_follow_ups ENABLE ROW LEVEL SECURITY;

CREATE POLICY lead_follow_ups_select_own
  ON public.lead_follow_ups
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY lead_follow_ups_insert_own
  ON public.lead_follow_ups
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_follow_ups.lead_id
        AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_follow_ups_update_own
  ON public.lead_follow_ups
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_follow_ups.lead_id
        AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_follow_ups_delete_own
  ON public.lead_follow_ups
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE INDEX lead_follow_ups_user_status_date_idx
  ON public.lead_follow_ups (user_id, status, proxima_data);

CREATE INDEX lead_follow_ups_lead_id_idx
  ON public.lead_follow_ups (lead_id);

CREATE UNIQUE INDEX lead_follow_ups_one_open_per_lead_idx
  ON public.lead_follow_ups (lead_id)
  WHERE status IN ('Ativo', 'Pausado');

CREATE TRIGGER set_lead_follow_ups_updated_at
  BEFORE UPDATE ON public.lead_follow_ups
  FOR EACH ROW
  EXECUTE FUNCTION public.set_lead_updated_at();

CREATE TABLE public.lead_follow_up_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  follow_up_id uuid NOT NULL REFERENCES public.lead_follow_ups(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  resultado text NOT NULL,
  observacoes text NOT NULL DEFAULT '',
  proxima_data_gerada date NULL,
  concluido_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.lead_follow_up_logs TO authenticated;
GRANT ALL ON public.lead_follow_up_logs TO service_role;

ALTER TABLE public.lead_follow_up_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY lead_follow_up_logs_select_own
  ON public.lead_follow_up_logs
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY lead_follow_up_logs_insert_own
  ON public.lead_follow_up_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.lead_follow_ups f
      WHERE f.id = lead_follow_up_logs.follow_up_id
        AND f.lead_id = lead_follow_up_logs.lead_id
        AND f.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_follow_up_logs_delete_own
  ON public.lead_follow_up_logs
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE INDEX lead_follow_up_logs_user_concluido_idx
  ON public.lead_follow_up_logs (user_id, concluido_em DESC);

CREATE INDEX lead_follow_up_logs_lead_id_idx
  ON public.lead_follow_up_logs (lead_id, concluido_em DESC);

CREATE OR REPLACE FUNCTION public.log_follow_up_completion_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_desc text;
BEGIN
  v_desc := 'Follow-up concluído: ' || NEW.resultado;
  IF NULLIF(BTRIM(NEW.observacoes), '') IS NOT NULL THEN
    v_desc := v_desc || ' — ' || LEFT(BTRIM(NEW.observacoes), 180);
  END IF;
  IF NEW.proxima_data_gerada IS NOT NULL THEN
    v_desc := v_desc || ' (próximo: ' || to_char(NEW.proxima_data_gerada, 'DD/MM/YYYY') || ')';
  END IF;

  INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
  VALUES (NEW.user_id, NEW.lead_id, 'tarefa_concluida', v_desc);

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_follow_up_completion_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_follow_up_completion_activity() TO authenticated, service_role;

CREATE TRIGGER trg_log_follow_up_completion_activity
  AFTER INSERT ON public.lead_follow_up_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.log_follow_up_completion_activity();