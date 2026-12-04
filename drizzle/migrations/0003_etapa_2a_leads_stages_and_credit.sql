ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_status_check;

UPDATE public.leads SET status = 'Visita/Plantão' WHERE status = 'Visita/Proposta';
UPDATE public.leads SET status = 'Vendido' WHERE status = 'Fechado';

ALTER TABLE public.leads
  ADD CONSTRAINT leads_status_check CHECK (
    status IN (
      'Novo',
      'Em contato',
      'Qualificado',
      'Visita/Plantão',
      'Documentação',
      'Proposta/Contrato',
      'Vendido',
      'Bolsão',
      'Perdido'
    )
  );

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS empreendimento text NULL,
  ADD COLUMN IF NOT EXISTS renda_familiar numeric(12, 2) NULL,
  ADD COLUMN IF NOT EXISTS valor_oportunidade numeric(12, 2) NULL,
  ADD COLUMN IF NOT EXISTS previsao_fechamento date NULL,
  ADD COLUMN IF NOT EXISTS credito_status text NOT NULL DEFAULT 'Não iniciado',
  ADD COLUMN IF NOT EXISTS credito_data_envio date NULL,
  ADD COLUMN IF NOT EXISTS credito_pendencia text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS motivo_perda text NULL,
  ADD COLUMN IF NOT EXISTS data_reativacao date NULL;

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_credito_status_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_credito_status_check CHECK (
    credito_status IN ('Não iniciado', 'Em análise', 'Pendência', 'Aprovado', 'Reprovado')
  );

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_perdido_motivo_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_perdido_motivo_check CHECK (
    status <> 'Perdido' OR motivo_perda IS NOT NULL
  ) NOT VALID;