# Favicon próprio e melhor uso em tablet e celular

## 1. Favicon oficial
- Criar um ícone exclusivo do "Meu CRM": um símbolo simples de funil com as cores atuais do app, legível em tamanho pequeno (aba do navegador).
- Gerar 2 opções para você escolher antes de aplicar.
- Aplicar a escolhida na aba do navegador e como ícone ao salvar o app na tela inicial do celular/tablet (iPhone e Android), substituindo o ícone padrão atual.

## 2. Ajustes para celular
- Respeitar a área do entalhe/barra inferior do iPhone (botão "+ Novo lead" e cabeçalho não ficam cobertos).
- Evitar zoom automático ao tocar nos campos de texto no iPhone.
- Conferir formulário de novo lead, detalhe e Follow-ups em telas pequenas (360–430px) sem cortes ou rolagem lateral indevida.

## 3. Ajustes para tablet (768–1180px, retrato e paisagem)
- Funil: mostrar 2–3 colunas visíveis por vez em vez de colunas estreitas de celular, mantendo arrastar e soltar por toque.
- Follow-ups: seções lado a lado ou em duas colunas quando houver espaço.
- Detalhe do lead: conteúdo centralizado com largura confortável, dados e Histórico lado a lado em paisagem.
- Novo lead abre como janela centralizada no tablet (no celular continua como painel inferior).

## Verificação
- Testar no navegador em celular (390px), tablet retrato (820px) e paisagem (1180px): funil, arrastar card, follow-ups, detalhe e novo lead; capturas de tela de cada.
- Build sem erros. Nenhuma mudança em dados, login ou regras.

## Detalhes técnicos
- Ícones: favicon.png/svg, apple-touch-icon 180px, ícones 192/512 e manifest simples, links em `__root.tsx`.
- Viewport com `viewport-fit=cover`, `env(safe-area-inset-*)`, inputs com fonte ≥16px.
- Breakpoints Tailwind `md:`/`lg:` nos componentes do funil, follow-ups, detalhe e modal.
