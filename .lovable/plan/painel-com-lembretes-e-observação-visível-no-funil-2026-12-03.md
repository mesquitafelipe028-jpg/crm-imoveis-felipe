# Painel com lembretes e observação visível no funil

## 1. Painel: trocar "Prioridades de hoje" por "Lembretes"
- Remover a seção "Prioridades de hoje" (lista de "Sem próximo passo", "Reativar" etc.).
- No lugar, uma seção "Lembretes" que mostra só compromissos reais:
  - Itens da Agenda pendentes de hoje e atrasados (visitas e tarefas), com hora e nome do cliente.
  - Follow-ups ativos com data de hoje ou atrasados.
- Cada lembrete: nome do cliente, tipo (Visita / Tarefa / Follow-up), data e hora, selo "Atrasado" ou "Hoje", botões WhatsApp e Ficha.
- Sem nada agendado: mensagem "Nenhum compromisso para hoje".
- Os indicadores do topo e os gráficos continuam iguais.

## 2. Ficha do cliente: campo "Observação para o funil"
- Novo bloco "Observação" no topo da ficha (logo abaixo do cabeçalho, visível em qualquer aba), com um texto curto (até 200 caracteres), ex.: "Cliente precisa enviar documentos".
- Botões Salvar e Limpar.
- As "Observações gerais" da aba Negociação continuam como estão.

## 3. Cartão do funil
- Quando o cliente tiver essa observação, o cartão mostra uma faixa destacada (fundo dourado suave, ícone de lembrete) com o texto, em até 2 linhas.
- Sem observação, o cartão fica como hoje.

## Detalhes técnicos
- Migração: `ALTER TABLE public.leads ADD COLUMN lembrete text NOT NULL DEFAULT ''` com CHECK de até 200 caracteres. RLS atual de leads já cobre.
- `crm-types.ts` / `crm-store.ts`: incluir `lembrete` no tipo e no update.
- Novo `computeDashboardReminders(agendaItems, followUps, leads, today)` em `crm-dashboard.ts` usando datas de America/Fortaleza; `DashboardTab` passa a receber agenda e follow-ups (queries já existentes) e deixa de usar `computeTodayPriorities`.
- Testes: lembretes incluem atrasados/hoje, excluem futuros, concluídos/cancelados e follow-ups pausados/encerrados.
