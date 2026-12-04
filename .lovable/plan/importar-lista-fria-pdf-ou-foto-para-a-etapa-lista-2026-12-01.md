# Importar lista fria (PDF ou foto) para a etapa "Lista"

## O que você poderá fazer
- Na coluna "Lista" do Funil, um botão "Importar lista" abre a escolha de arquivo: PDF ou foto (câmera ou galeria do celular).
- O app lê o arquivo com IA e mostra uma prévia com cada cliente encontrado: nome, telefone (já com o botão WhatsApp) e empreendimento, quando aparecer na lista.
- Na prévia você pode corrigir nomes e telefones, desmarcar linhas e ver avisos de telefones já cadastrados (para não duplicar).
- Ao confirmar, todos os selecionados viram leads na etapa "Lista", com origem "Lista fria", prontos para mover pelo funil.

## Fluxo
```text
Lista → Importar lista → escolher PDF/foto → leitura por IA
      → prévia editável (nome, telefone, empreendimento, duplicados)
      → Confirmar → leads criados na etapa Lista
```

## Regras
- Telefone normalizado (só números, 55 quando faltar), mesma regra do WhatsApp atual.
- Linhas sem telefone válido ficam desmarcadas com aviso.
- Telefone já existente nos seus leads aparece marcado como duplicado e desmarcado por padrão.
- O arquivo não é guardado: só os dados confirmados são salvos.
- Limite: até 10 MB por arquivo; PDFs de várias páginas são aceitos.

## Detalhes técnicos
- Função de servidor (createServerFn) protegida por login recebe o arquivo em base64 e chama o Lovable AI Gateway (`@lovable.dev/ai-gateway`, modelo padrão de texto/visão, saída JSON estruturada `{ nome, telefone, empreendimento|null }[]`).
- Inserção em lote em `leads` pelo cliente do navegador (RLS continua sendo a barreira); `status='Lista'`, `origem='Lista fria'` (adicionada à lista de origens se necessário).
- Sem nova tabela e sem armazenamento de arquivos.
- Funções puras para normalização/duplicados com testes.
- Erros em português (arquivo ilegível, nenhum contato encontrado, créditos de IA esgotados).
