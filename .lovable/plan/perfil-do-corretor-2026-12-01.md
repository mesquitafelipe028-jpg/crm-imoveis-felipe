# Perfil do corretor

## O que o usuário verá
- No topo do app, ao lado do botão Sair, um botão "Meu perfil" que abre um painel para preencher: foto, nome e CRECI (opcional).
- No topo do Painel, um cartão de apresentação com a foto em tamanho médio (cerca de 96px no celular, 112px no tablet/computador, redonda, com borda dourada fina), o nome em destaque e, abaixo, "CRECI 12345" somente se preenchido.
- Sem foto: círculo com as iniciais do nome. Sem nome: cartão convidando a "Completar perfil".
- Trocar ou remover a foto, com aviso de carregamento e mensagens de erro em português.

## Detalhes técnicos
- Tabela `public.profiles` (id = usuário, referência a auth.users com cascade), colunas `nome`, `creci`, `foto_path`, `updated_at`; GRANT para authenticated, RLS com SELECT/INSERT/UPDATE apenas do próprio usuário, sem anon.
- Bucket privado `avatars` (imagens, até 5 MB); políticas em storage.objects permitindo ao usuário ler/gravar/excluir apenas na pasta `<user_id>/`. Exibição via URL assinada.
- Validação Zod: nome até 120 caracteres, CRECI até 30 caracteres.
- Componentes: `ProfileDialog.tsx`, `BrokerCard.tsx`; consulta com cache por usuário, limpa ao sair.
- Teste para a regra de exibição do CRECI (vazio não aparece) e iniciais; validar em 390/820/1180px.
