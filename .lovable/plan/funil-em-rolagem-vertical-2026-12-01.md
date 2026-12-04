# Funil em rolagem vertical

## O que muda
- As etapas do Funil deixam de ficar lado a lado (rolagem horizontal) e passam a ficar uma embaixo da outra, ocupando a largura toda da tela.
- A página rola só para cima e para baixo, no celular, no tablet e no computador.
- Cada etapa vira uma faixa com o cabeçalho colorido (ponto, nome e contador) e a seta para recolher ou expandir. Recolhida, mostra apenas o cabeçalho numa linha fina.
- O botão "Recolher todas / Expandir todas" continua igual.
- Os cartões dentro de cada etapa aparecem em grade: 1 por linha no celular, 2 no tablet e 3 a 4 no computador.
- Arrastar e soltar entre etapas, o menu "Mover para", as cores das etapas, a busca, o "Importar lista" da etapa Lista e o "+ Novo lead" continuam funcionando.

## Detalhes técnicos
- `src/routes/_authenticated/index.tsx`: trocar o container `flex overflow-x-auto snap-x` por `flex flex-col gap-3` sem rolagem horizontal.
- `src/components/KanbanColumn.tsx`: estado recolhido vira uma barra horizontal de largura total (sem `w-14`); expandido usa largura total, sem altura máxima nem `overflow-y-auto` interno, com a lista de cartões em `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`. Remover classes `snap-start`/larguras fixas.
- A área de soltar do arrastar continua sendo a seção inteira da etapa.
- Verificar no navegador em 390px, 820px e 1180px que não há rolagem horizontal.
