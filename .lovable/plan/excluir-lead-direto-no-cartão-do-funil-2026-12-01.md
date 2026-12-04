# Excluir lead direto no cartão do Funil

## O que muda
- Cada cartão de lead no Funil ganha um botão "Excluir" (ícone de lixeira), ao lado de "Mover para", com área de toque confortável (44px) no celular.
- Ao tocar, abre uma confirmação: "Excluir {nome}? Essa ação apaga também anotações, agenda e histórico deste cliente e não pode ser desfeita." com botões "Cancelar" e "Excluir".
- Durante a exclusão o botão mostra carregamento; ao terminar, o cartão some e aparece o aviso "Lead excluído". Em caso de falha, mensagem de erro em português.
- O botão não dispara o arraste nem abre a ficha.
- A exclusão pela ficha do lead continua igual.

## Detalhes técnicos
- `LeadCard.tsx`: botão com `stopPropagation`/`onPointerDown` bloqueado para não iniciar drag; `AlertDialog` de confirmação.
- Reutilizar `deleteLead(userId, leadId)` de `crm-store.ts` numa mutation que atualiza o cache de leads do usuário (mesma chave usada no Funil) e invalida as consultas de agenda/painel.
- Sem mudanças no banco; o RLS de exclusão já restringe ao dono.
- Verificar no navegador em 390px e 1180px com lead temporário, removendo-o depois.
