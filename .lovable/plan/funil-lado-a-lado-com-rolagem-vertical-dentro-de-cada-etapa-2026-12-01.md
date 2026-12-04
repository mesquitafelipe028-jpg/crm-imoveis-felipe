# Funil lado a lado, com rolagem vertical dentro de cada etapa

## O que muda
- As etapas voltam a ficar lado a lado (uma ao lado da outra), como um quadro Kanban.
- Para ver as outras etapas, desliza-se o quadro para o lado.
- Dentro de cada etapa, os cartões dos clientes rolam para cima e para baixo, com o título da etapa fixo no topo.
- A etapa recolhida fica estreita e em pé (título na vertical), sem virar uma faixa deitada.
- Continua o botão "Recolher todas / Expandir todas" e a seta em cada etapa.
- Vale para celular, tablet e computador; no celular aparece um pedaço da próxima etapa para indicar que há mais ao lado.

## Detalhes técnicos
- Página do Funil: contêiner das colunas volta para `flex` em linha com `overflow-x-auto` e snap horizontal; altura limitada à tela disponível.
- KanbanColumn: largura fixa (~280px, 300px no tablet+), lista de cartões com `overflow-y-auto` e `min-h-0`; cabeçalho `sticky`.
- Coluna recolhida: largura ~56px, título rotacionado (writing-mode vertical), contador visível.
- Arrastar e soltar e "Mover para" continuam iguais; nenhuma mudança em dados ou regras.
- Verificar em 390px, 820px e 1180px.
