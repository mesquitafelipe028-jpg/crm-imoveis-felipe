# Perfil no topo no lugar de "Meu CRM"

## O que muda
- No canto superior esquerdo, o título "Meu CRM" sai e entra a foto do corretor (redonda, tamanho médio-pequeno) com o nome ao lado e o CRECI abaixo do nome, somente quando preenchido.
- Essa área no topo só mostra os dados, sem botão "Editar perfil".
- O cartão grande com foto e nome no início do Painel é removido, para não repetir.
- As abas Painel, Funil e Agenda ficam logo abaixo da foto e do nome, como hoje.
- Busca, "Meu perfil" e "Sair" continuam no canto superior direito; "Meu perfil" continua sendo o único lugar para trocar foto, nome e CRECI.
- Sem perfil preenchido: aparece um ícone de pessoa no lugar da foto e o texto "Meu CRM" como nome.
- No celular, a foto e o nome ficam menores e o nome é cortado com reticências se for longo, sem sair da tela.

## Detalhes técnicos
- `src/routes/_authenticated/index.tsx`: trocar o `h1` "Meu CRM" (nas duas versões do cabeçalho, celular e computador) por um bloco com avatar e nome, aproveitando a aparência do `BrokerCard` sem o botão de editar.
- `src/components/DashboardTab.tsx`: remover `<BrokerCard>` e a prop `onEditProfile` se não for mais usada.
- Nada muda nos dados nem nas regras.
