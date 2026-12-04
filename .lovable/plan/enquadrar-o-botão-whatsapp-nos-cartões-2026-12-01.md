# Enquadrar o botão WhatsApp nos cartões

## Problema
No rodapé do cartão do Funil, os quatro controles (Detalhes, Mover, Lixeira, WhatsApp) ficam numa única linha sem poder encolher. Em colunas estreitas (tablet e celular) o botão WhatsApp ultrapassa a borda do cartão, como mostra a captura.

## O que muda
- Rodapé do cartão em duas linhas:
  - Linha 1: Detalhes, Mover e Lixeira, distribuídos lado a lado.
  - Linha 2: botão WhatsApp verde ocupando toda a largura do cartão.
- Nada mais sai do cartão em nenhum tamanho de tela; botões mantêm altura mínima de toque de 44px.
- Revisar os demais lugares com botão WhatsApp (Agenda, Painel/Prioridades, ficha do lead) e aplicar o mesmo cuidado onde houver risco de vazar.

## Detalhes técnicos
- `src/components/LeadCard.tsx`: rodapé passa a `grid gap-1.5`; primeira linha `flex justify-between`, WhatsApp com `w-full justify-center`; adicionar `min-w-0`/`overflow-hidden` no `article`.
- Conferir `AgendaTab`, `DashboardTab` e ficha do lead por linhas `flex` sem `flex-wrap` contendo WhatsApp.
- Validar no navegador em 390, 820 e 1180px que nenhum botão ultrapassa a borda do cartão.
