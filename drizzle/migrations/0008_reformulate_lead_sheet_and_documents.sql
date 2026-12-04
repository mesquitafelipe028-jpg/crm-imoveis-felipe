ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS profissao text,
  ADD COLUMN IF NOT EXISTS cidade text,
  ADD COLUMN IF NOT EXISTS bairro text,
  ADD COLUMN IF NOT EXISTS composicao_renda text,
  ADD COLUMN IF NOT EXISTS tipo_renda text,
  ADD COLUMN IF NOT EXISTS tempo_trabalho text,
  ADD COLUMN IF NOT EXISTS possui_fgts boolean,
  ADD COLUMN IF NOT EXISTS possui_entrada boolean,
  ADD COLUMN IF NOT EXISTS possui_dependentes boolean,
  ADD COLUMN IF NOT EXISTS possui_imovel_nome boolean,
  ADD COLUMN IF NOT EXISTS tipos_imovel text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS bairros_desejados text,
  ADD COLUMN IF NOT EXISTS valor_minimo numeric(12,2) CHECK (valor_minimo IS NULL OR valor_minimo >= 0),
  ADD COLUMN IF NOT EXISTS situacao_imovel text,
  ADD COLUMN IF NOT EXISTS vaga_garagem text,
  ADD COLUMN IF NOT EXISTS caracteristicas_desejadas text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS empreendimentos_apresentados text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS valor_imovel numeric(12,2) CHECK (valor_imovel IS NULL OR valor_imovel >= 0),
  ADD COLUMN IF NOT EXISTS entrada_estimada numeric(12,2) CHECK (entrada_estimada IS NULL OR entrada_estimada >= 0),
  ADD COLUMN IF NOT EXISTS valor_financiado_estimado numeric(12,2) CHECK (valor_financiado_estimado IS NULL OR valor_financiado_estimado >= 0),
  ADD COLUMN IF NOT EXISTS temperatura text CHECK (temperatura IS NULL OR temperatura IN ('Frio', 'Morno', 'Quente')),
  ADD COLUMN IF NOT EXISTS documentacao_observacoes text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS credito_banco text,
  ADD COLUMN IF NOT EXISTS credito_resultado text,
  ADD COLUMN IF NOT EXISTS credito_valor_aprovado numeric(12,2) CHECK (credito_valor_aprovado IS NULL OR credito_valor_aprovado >= 0),
  ADD COLUMN IF NOT EXISTS credito_observacoes text NOT NULL DEFAULT '';

UPDATE public.leads
SET tipos_imovel = ARRAY[tipo_imovel]
WHERE tipo_imovel IS NOT NULL
  AND cardinality(tipos_imovel) = 0;

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_credito_status_check;

UPDATE public.leads
SET credito_status = CASE credito_status
  WHEN 'Não iniciado' THEN 'Não iniciada'
  WHEN 'Pendência' THEN 'Pendente'
  WHEN 'Aprovado' THEN 'Aprovada'
  WHEN 'Reprovado' THEN 'Reprovada'
  ELSE credito_status
END;

ALTER TABLE public.leads
  ALTER COLUMN credito_status SET DEFAULT 'Não iniciada';

ALTER TABLE public.leads
  ADD CONSTRAINT leads_credito_status_check
  CHECK (credito_status IN (
    'Não iniciada',
    'Aguardando documentos',
    'Enviada',
    'Em análise',
    'Aprovada',
    'Reprovada',
    'Pendente'
  ));

CREATE TABLE IF NOT EXISTS public.lead_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  doc_key text NOT NULL CHECK (doc_key IN (
    'rg_cnh',
    'cpf',
    'comprovante_endereco',
    'certidao_estado_civil',
    'comprovante_renda',
    'extrato_fgts',
    'carteira_trabalho',
    'imposto_renda',
    'documentos_conjuge'
  )),
  status text NOT NULL DEFAULT 'Pendente' CHECK (status IN ('Pendente', 'Recebido', 'Conferido')),
  recebido_em timestamptz NULL,
  conferido_em timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, doc_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_documents TO authenticated;
GRANT ALL ON public.lead_documents TO service_role;

ALTER TABLE public.lead_documents ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS lead_documents_user_lead_idx ON public.lead_documents (user_id, lead_id);
CREATE INDEX IF NOT EXISTS lead_documents_lead_id_idx ON public.lead_documents (lead_id);

CREATE POLICY lead_documents_select_own
  ON public.lead_documents
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY lead_documents_insert_own
  ON public.lead_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_documents.lead_id
        AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_documents_update_own
  ON public.lead_documents
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_documents.lead_id
        AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY lead_documents_delete_own
  ON public.lead_documents
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

ALTER TABLE public.lead_activities DROP CONSTRAINT IF EXISTS lead_activities_tipo_check;

ALTER TABLE public.lead_activities
  ADD CONSTRAINT lead_activities_tipo_check
  CHECK (tipo IN (
    'lead_criado',
    'mudanca_etapa',
    'mudanca_credito',
    'tarefa_criada',
    'tarefa_concluida',
    'visita_agendada',
    'visita_realizada',
    'visita_cancelada',
    'documento_recebido',
    'documento_conferido',
    'imovel_apresentado'
  ));

CREATE OR REPLACE FUNCTION public.log_lead_document_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  doc_label text;
BEGIN
  doc_label := CASE NEW.doc_key
    WHEN 'rg_cnh' THEN 'RG ou CNH'
    WHEN 'cpf' THEN 'CPF'
    WHEN 'comprovante_endereco' THEN 'Comprovante de endereço'
    WHEN 'certidao_estado_civil' THEN 'Certidão de nascimento ou casamento'
    WHEN 'comprovante_renda' THEN 'Comprovante de renda'
    WHEN 'extrato_fgts' THEN 'Extrato do FGTS'
    WHEN 'carteira_trabalho' THEN 'Carteira de trabalho'
    WHEN 'imposto_renda' THEN 'Declaração de Imposto de Renda'
    WHEN 'documentos_conjuge' THEN 'Documentos do cônjuge'
    ELSE NEW.doc_key
  END;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'Recebido' THEN
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (NEW.user_id, NEW.lead_id, 'documento_recebido', 'Documento recebido: ' || doc_label);
    ELSIF NEW.status = 'Conferido' THEN
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (NEW.user_id, NEW.lead_id, 'documento_conferido', 'Documento conferido: ' || doc_label);
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status = 'Recebido' THEN
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (NEW.user_id, NEW.lead_id, 'documento_recebido', 'Documento recebido: ' || doc_label);
    ELSIF NEW.status = 'Conferido' THEN
      INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
      VALUES (NEW.user_id, NEW.lead_id, 'documento_conferido', 'Documento conferido: ' || doc_label);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_lead_document_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_lead_document_activity() TO authenticated, service_role;

DROP TRIGGER IF EXISTS trg_log_lead_document_activity ON public.lead_documents;
CREATE TRIGGER trg_log_lead_document_activity
  AFTER INSERT OR UPDATE ON public.lead_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.log_lead_document_activity();

CREATE OR REPLACE FUNCTION public.log_lead_activity_on_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  novo_empreendimento text;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
    VALUES (
      NEW.user_id,
      NEW.id,
      'mudanca_etapa',
      'Etapa alterada de ' || OLD.status || ' para ' || NEW.status
    );
  END IF;

  IF OLD.credito_status IS DISTINCT FROM NEW.credito_status THEN
    INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
    VALUES (
      NEW.user_id,
      NEW.id,
      'mudanca_credito',
      'Crédito alterado de ' || OLD.credito_status || ' para ' || NEW.credito_status
    );
  END IF;

  IF OLD.empreendimentos_apresentados IS DISTINCT FROM NEW.empreendimentos_apresentados THEN
    FOREACH novo_empreendimento IN ARRAY NEW.empreendimentos_apresentados LOOP
      IF NOT (novo_empreendimento = ANY (COALESCE(OLD.empreendimentos_apresentados, '{}'))) THEN
        INSERT INTO public.lead_activities (user_id, lead_id, tipo, descricao)
        VALUES (
          NEW.user_id,
          NEW.id,
          'imovel_apresentado',
          'Empreendimento apresentado: ' || novo_empreendimento
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;