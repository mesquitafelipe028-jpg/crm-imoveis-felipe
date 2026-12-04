# Horários de hora em hora no agendamento

## O que muda
No formulário de agendamento (Nova tarefa / Agendar visita), logo abaixo do campo Hora, aparece uma lista de horários prontos, de hora em hora, das 08:00 às 20:00 (08:00, 09:00, 10:00 … 20:00).

- Tocar em um horário preenche o campo Hora na hora. O horário escolhido fica destacado.
- O campo Hora continua editável, então dá para colocar um horário quebrado (ex.: 14:30) quando precisar.
- Em Tarefa, tocar de novo no horário escolhido limpa a hora (continua opcional). Em Visita, a hora segue obrigatória.
- Os botões ficam numa faixa com rolagem lateral no celular, sem sair da tela, e em grade no tablet/computador.
- Vale para todos os lugares que abrem esse formulário: Agenda, ficha do cliente e atalhos rápidos.

Nada muda nos dados salvos nem nas regras da agenda.

## Detalhes técnicos
- `src/components/AgendaFormModal.tsx`: constante `HOURLY_SLOTS` (08–20h) e grupo de botões `type="button"` com `aria-pressed`, comparando `formatTimeBR(hora)`.
- Layout: `flex overflow-x-auto` no mobile, `sm:grid sm:grid-cols-7`, botões com altura mínima de toque.
- Se o diálogo de remarcar em `AgendaItemRow.tsx` tiver campo de hora, reutilizar o mesmo grupo extraído em um pequeno componente `HourSlotPicker`.
