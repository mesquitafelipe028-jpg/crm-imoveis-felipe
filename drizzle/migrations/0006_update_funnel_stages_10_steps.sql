ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_status_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_perdido_motivo_check;

ALTER TABLE public.leads DISABLE TRIGGER leads_log_activity_update;

UPDATE public.leads
SET status = CASE status
  WHEN 'Novo' THEN 'Novo cliente'
  WHEN 'Em contato' THEN '1 contato'
  WHEN 'Qualificado' THEN 'Em atendimento'
  WHEN 'Visita/Plantão' THEN 'Em atendimento'
  WHEN 'Documentação' THEN 'Em análise'
  WHEN 'Proposta/Contrato' THEN 'Aprovado'
  WHEN 'Vendido' THEN 'Venda realizada'
  WHEN 'Bolsão' THEN 'Remarketing'
  WHEN 'Perdido' THEN 'Sem interesse'
  ELSE status
END;

ALTER TABLE public.leads ENABLE TRIGGER leads_log_activity_update;

ALTER TABLE public.leads ALTER COLUMN status SET DEFAULT 'Novo cliente';

ALTER TABLE public.leads
  ADD CONSTRAINT leads_status_check CHECK (
    status = ANY (ARRAY[
      'Novo cliente'::text,
      '1 contato'::text,
      'Em atendimento'::text,
      'Em análise'::text,
      'Aprovado'::text,
      'Reprovado'::text,
      'Remarketing'::text,
      'Sem interesse'::text,
      'Venda realizada'::text,
      'Lista'::text
    ])
  );

ALTER TABLE public.leads
  ADD CONSTRAINT leads_sem_interesse_motivo_check CHECK (
    status <> 'Sem interesse'::text OR motivo_perda IS NOT NULL
  ) NOT VALID;

UPDATE public.lead_activities
SET descricao = 'Etapa: ' ||
  CASE split_part(substring(descricao from 8), ' → ', 1)
    WHEN 'Novo' THEN 'Novo cliente'
    WHEN 'Em contato' THEN '1 contato'
    WHEN 'Qualificado' THEN 'Em atendimento'
    WHEN 'Visita/Plantão' THEN 'Em atendimento'
    WHEN 'Documentação' THEN 'Em análise'
    WHEN 'Proposta/Contrato' THEN 'Aprovado'
    WHEN 'Vendido' THEN 'Venda realizada'
    WHEN 'Bolsão' THEN 'Remarketing'
    WHEN 'Perdido' THEN 'Sem interesse'
    ELSE split_part(substring(descricao from 8), ' → ', 1)
  END
  || ' → ' ||
  CASE split_part(substring(descricao from 8), ' → ', 2)
    WHEN 'Novo' THEN 'Novo cliente'
    WHEN 'Em contato' THEN '1 contato'
    WHEN 'Qualificado' THEN 'Em atendimento'
    WHEN 'Visita/Plantão' THEN 'Em atendimento'
    WHEN 'Documentação' THEN 'Em análise'
    WHEN 'Proposta/Contrato' THEN 'Aprovado'
    WHEN 'Vendido' THEN 'Venda realizada'
    WHEN 'Bolsão' THEN 'Remarketing'
    WHEN 'Perdido' THEN 'Sem interesse'
    ELSE split_part(substring(descricao from 8), ' → ', 2)
  END
WHERE tipo = 'mudanca_etapa' AND descricao LIKE 'Etapa: % → %';