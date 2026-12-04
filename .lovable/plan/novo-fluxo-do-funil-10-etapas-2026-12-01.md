# Novo fluxo do funil (10 etapas)

## Ordem das etapas
1. Novo cliente
2. 1 contato
3. Em atendimento
4. Em análise
5. Aprovado
6. Reprovado
7. Remarketing
8. Sem interesse
9. Venda realizada
10. Lista

## Conversão dos leads atuais (nenhum lead é apagado)
| Etapa antiga | Etapa nova |
|---|---|
| Novo | Novo cliente |
| Em contato | 1 contato |
| Qualificado | Em atendimento |
| Visita/Plantão | Em atendimento |
| Documentação | Em análise |
| Proposta/Contrato | Aprovado |
| Vendido | Venda realizada |
| Bolsão | Remarketing |
| Perdido | Sem interesse |

"Lista" entra como etapa nova, sem leads convertidos para ela.

## Regras que mudam de nome
- Motivo da perda obrigatório: passa de "Perdido" para "Sem interesse".
- Data de reativação: passa de "Bolsão" para "Remarketing".
- Crédito reprovado oferece mover para "Remarketing" (antes Bolsão).
- Seção Crédito visível em: Em análise, Aprovado, Reprovado e Venda realizada (somente leitura nesta última).
- Leads "ativos" no Painel e na Agenda: todos exceto Sem interesse, Venda realizada e Lista.
- Agendar visita deixa de oferecer mover para "Visita/Plantão"; passa a oferecer "Em atendimento".

## Painel e gráficos
- Gráfico por etapa, contadores, conversão e "Remarketing vencido" (antes Bolsão vencido) usam apenas os novos nomes, na nova ordem e com cores próprias por etapa.
- Vendas contadas por "Venda realizada"; perdas por "Sem interesse".

## Detalhes técnicos
- Migração: remover CHECK de status, atualizar dados pelo mapa acima, novo CHECK com as 10 etapas, default 'Novo cliente', recriar o CHECK NOT VALID de motivo_perda para 'Sem interesse'; atualizar textos de etapa nas triggers de lead_activities e converter os registros antigos de histórico (de/para) para os novos nomes.
- Atualizar crm-types (lista, cores), crm-dashboard, crm-agenda, KanbanColumn, LeadTransitionDialogs, LeadAgendaSection, DashboardCharts, ficha do lead, index e CSV.
- Atualizar todos os testes com os novos nomes; build, testes e verificação no navegador em 390/820/1180px; confirmar RLS e contagem de leads antes/depois.
