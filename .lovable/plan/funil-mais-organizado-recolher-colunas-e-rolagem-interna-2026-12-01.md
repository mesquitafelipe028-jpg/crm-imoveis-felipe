# Funil mais organizado: recolher colunas e rolagem interna

## O que muda para você
- Cada coluna do Funil ganha um botão (seta) no cabeçalho para **recolher/expandir**. Recolhida, a coluna vira uma faixa estreita mostrando só a cor da etapa, o nome na vertical e o contador de clientes.
- Colunas expandidas passam a ter **altura máxima com rolagem própria**: em vez de a página ficar enorme, os cartões rolam dentro da coluna. O cabeçalho da coluna fica fixo no topo enquanto rola.
- Botões no topo do Funil: **"Recolher todas"** e **"Expandir todas"**.
- Arrastar e soltar continua funcionando, inclusive soltar em coluna recolhida (o cliente vai para aquela etapa). Menu "Mover para", cores das etapas e "Importar lista" ficam iguais.
- A escolha de quais colunas estão recolhidas fica salva neste aparelho (só preferência visual, nenhum dado de cliente).

## Detalhes técnicos
- `KanbanColumn.tsx`: props `collapsed` e `onToggle`; versão recolhida com largura ~56px, `writing-mode: vertical-rl`, continua como área droppable. Lista de cards com `max-h-[calc(100dvh-...)] overflow-y-auto overscroll-contain`, cabeçalho `sticky top-0`.
- Estado no componente do Funil (`index.tsx`): `Set<LeadStatus>` de recolhidas, persistido em `localStorage` (chave `crm:kanban-collapsed`), lido apenas no cliente após montagem para evitar problema de SSR. Sem mudança no banco, regras ou etapas.
- Botões de toque com 44px mínimos; verificar em 390px, 820px e 1180px.
