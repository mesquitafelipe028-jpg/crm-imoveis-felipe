# Cartões da coluna Lista aparecendo inteiros

## Problema
Na coluna Lista (e em qualquer etapa com muitos clientes), os cartões estão sendo "espremidos" para caber na altura da coluna: só aparece metade do nome, sem telefone nem botões.

## O que vai mudar
- Cada cartão passa a aparecer sempre no tamanho completo (nome, empreendimento, valor, badges e botões Detalhes, Mover, Excluir e WhatsApp).
- Quando houver mais cartões do que cabem na tela, a coluna ganha rolagem vertical própria para ver os demais — os cartões nunca são encolhidos.
- Vale para todas as etapas do funil, no celular, tablet e computador.
- Recolher/expandir colunas, arrastar e soltar e o funil na horizontal continuam iguais.

## Detalhes técnicos
- Em `KanbanColumn.tsx`, a lista de cartões é um `flex-col` com `overflow-y-auto`; os itens filhos estão encolhendo (`flex-shrink`). Adicionar `shrink-0` ao wrapper de cada cartão (e no item arrastável) para manter a altura natural e deixar o contêiner rolar.
- Conferir em 390, 820 e 1180px com uma coluna de muitos leads.
