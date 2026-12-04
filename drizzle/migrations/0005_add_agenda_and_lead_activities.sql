CREATE TABLE public.agenda_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  lead_id uuid NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('Tarefa', 'Visita')),
  titulo text NOT NULL CHECK (char_length(btrim(titulo)) BETWEEN 1 AND 200),
  descricao text NOT NULL DEFAULT '' CHECK (char_length(descricao) <= 2000),
  data_agenda date NOT NULL,
  hora time NULL,
  local text NULL CHECK (local IS NULL OR char_length(local) <= 200),
  status text NOT NULL DEFAULT 'Pendente' CHECK (status IN ('Pendente', 'Concluída', 'Cancelada')),
  concluido_em timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agenda_items_visita_requires_hora CHECK (tipo <> 'Visita' OR hora IS NOT NULL)
);

CREATE INDEX agenda_items_user_data_idx ON public.agenda_items (user_id, data_agenda);
CREATE INDEX agenda_items_lead_id_idx ON public.agenda_items (lead_id);

CREATE TRIGGER agenda_items_updated_at
  BEFORE UPDATE ON public.agenda_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_lead_updated_at();

REVOKE ALL ON public.agenda_items FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agenda_items TO authenticated;
GRANT ALL ON public.agenda_items TO service_role;

ALTER TABLE public.agenda_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY agenda_items_select_own
  ON public.agenda_items
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY agenda_items_insert_own
  ON public.agenda_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      lead_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.leads l
        WHERE l.id = agenda_items.lead_id
          AND l.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY agenda_items_update_own
  ON public.agenda_items
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      lead_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.leads l
        WHERE l.id = agenda_items.lead_id
          AND l.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY agenda_items_delete_own
  ON public.agenda_items
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.lead_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (
    tipo IN (
      'lead_criado',
      'mudanca_etapa',
      'mudanca_credito',
      'tarefa_criada',
      'tarefa_concluida',
      'visita_agendada',
      'visita_realizada',
      'visita_cancelada'
    )
  ),
  descricao text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX lead_activities_lead_created_idx ON public.lead_activities (lead_id, created_at DESC);
CREATE INDEX lead_activities_user_id_idx ON public.lead_activities (user_id);

REVOKE ALL ON public.lead_activities FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.lead_activities FROM authenticated;
GRANT SELECT ON public.lead_activities TO authenticated;
GRANT ALL ON public.lead_activities TO service_role;

ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY lead_activities_select_own
  ON public.lead_activities
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.log_lead_activity_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
  VALUES (
    NEW.user_id,
    NEW.id,
    'lead_criado',
    'Lead cadastrado (origem: ' || NEW.origem || ')'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_lead_activity_on_insert() FROM PUBLIC, anon;

CREATE TRIGGER leads_log_activity_insert
  AFTER INSERT ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.log_lead_activity_on_insert();

CREATE OR REPLACE FUNCTION public.log_lead_activity_on_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
    VALUES (
      NEW.user_id,
      NEW.id,
      'mudanca_etapa',
      'Etapa: ' || OLD.status || ' → ' || NEW.status
    );
  END IF;

  IF OLD.credito_status IS DISTINCT FROM NEW.credito_status THEN
    INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
    VALUES (
      NEW.user_id,
      NEW.id,
      'mudanca_credito',
      'Crédito: ' || OLD.credito_status || ' → ' || NEW.credito_status
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_lead_activity_on_update() FROM PUBLIC, anon;

CREATE TRIGGER leads_log_activity_update
  AFTER UPDATE ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.log_lead_activity_on_update();

CREATE OR REPLACE FUNCTION public.log_agenda_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_date text;
  v_time text;
BEGIN
  IF NEW.lead_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_date := to_char(NEW.data_agenda, 'DD/MM/YYYY');
  v_time := CASE WHEN NEW.hora IS NOT NULL THEN to_char(NEW.hora, 'HH24:MI') ELSE NULL END;

  IF TG_OP = 'INSERT' THEN
    IF NEW.tipo = 'Visita' THEN
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (
        NEW.user_id,
        NEW.lead_id,
        'visita_agendada',
        'Visita agendada: ' || NEW.titulo || ' (' || v_date || COALESCE(' às ' || v_time, '') || ')'
      );
    ELSE
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (
        NEW.user_id,
        NEW.lead_id,
        'tarefa_criada',
        'Tarefa criada: ' || NEW.titulo || ' (' || v_date || COALESCE(' às ' || v_time, '') || ')'
      );
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status = 'Concluída' THEN
      IF NEW.tipo = 'Visita' THEN
        INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
        VALUES (NEW.user_id, NEW.lead_id, 'visita_realizada', 'Visita realizada: ' || NEW.titulo);
      ELSE
        INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
        VALUES (NEW.user_id, NEW.lead_id, 'tarefa_concluida', 'Tarefa concluída: ' || NEW.titulo);
      END IF;
    ELSIF NEW.status = 'Cancelada' AND NEW.tipo = 'Visita' THEN
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (NEW.user_id, NEW.lead_id, 'visita_cancelada', 'Visita cancelada: ' || NEW.titulo);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_agenda_activity() FROM PUBLIC, anon;

CREATE TRIGGER agenda_items_log_activity
  AFTER INSERT OR UPDATE ON public.agenda_items
  FOR EACH ROW
  EXECUTE FUNCTION public.log_agenda_activity();