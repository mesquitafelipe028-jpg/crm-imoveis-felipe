# Leads de campanha no CRM

Porta de entrada que recebe lead de campanha (Meta Lead Ads via Make/Pabbly)
e cadastra no CRM como **Novo cliente**, origem **Anúncio**, retorno para hoje
(America/Fortaleza), com follow-up ativo de primeiro contato.

A porta principal é a **rota server `/api/public/campanha-leads` dentro do
projeto Lovable** (`src/routes/api/public/campanha-leads.ts` +
`src/lib/campanha-leads.server.ts` no Lovable; este repo guarda a cópia
versionada do handler em `src/lib/campanha-leads.server.ts`, sem a rota, para
o Vercel não expor uma segunda porta). O Lovable não permitiu Edge Function
neste stack e indicou a rota server. Como o banco do CRM é o backend
embutido do Lovable, não há painel do Supabase nem service role key
acessível ao dono; dentro da rota, `SUPABASE_URL` e
`SUPABASE_SERVICE_ROLE_KEY` já vêm injetados pelo Lovable e nunca são
expostos. A antiga rota do Vercel (`/api/leads/campanha`) foi removida.

## Endpoint

```
POST https://crmimoveisfelipe.lovable.app/api/public/campanha-leads
Content-Type: application/json
X-CRM-Webhook-Secret: <segredo criado no Lovable e na ponte>
```

A rota é pública no caminho (a ponte não tem login do CRM) e faz a própria
autenticação pelo header acima, comparado em tempo constante.
Sem o segredo correto, ou sem o segredo configurado, recusa e não grava nada
(fail-closed).

## Secrets (Lovable → projeto Crmimoveisfelipe → More → Secrets)

| Secret                        | Para quê                                                                                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CRM_CAMPAIGN_WEBHOOK_SECRET` | Segredo compartilhado com a ponte (Make/Pabbly). Crie um valor longo e aleatório e use o mesmo nos dois lados. Nunca coloque no código nem no chat.      |
| `CRM_OWNER_EMAIL`             | Opcional. E-mail de login do dono do CRM. Só é necessário se houver mais de um usuário de Auth no projeto; com um único usuário, a rota resolve sozinha. |
| `CRM_OWNER_USER_ID`           | Opcional, alternativa ao e-mail acima.                                                                                                                   |

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são reservados do Lovable e já
existem no ambiente server-side da rota — não crie nem copie esses valores.

## Payload aceito

```json
{
  "nome": "Maria Silva",
  "telefone": "(85) 99999-0000",
  "email": "maria@exemplo.com",
  "onde_quer_morar": "Caucaia",
  "faixa_renda": "R$ 3.000 a R$ 5.000",
  "fgts_entrada": "Tenho FGTS",
  "campanha": "MCMV Fortaleza/Caucaia",
  "anuncio": "Vídeo simulação",
  "formulario": "Formulário maior intenção",
  "lead_id": "id-do-lead-no-meta"
}
```

Aliases aceitos: `name`/`full_name`, `phone`/`phone_number`/`whatsapp`,
`cidade`/`city`, `bairro`/`regiao`, `renda`/`renda_familiar`,
`campaign`/`campaign_name`, `ad_name`, `form_name`,
`leadgen_id`/`external_id`/`id`, além do formato `field_data` do Meta.

Regras:

- Nome e telefone com DDD são obrigatórios; telefone é normalizado para
  `55 + DDD + número`.
- Renda em faixa fica só nas observações; número estruturado só quando vem
  valor único (ex.: `4500`, `R$ 4.500,00`).
- Telefone já cadastrado não duplica: atualiza retorno para hoje e soma a
  nota da campanha. Lead em **Lista** volta para **Novo cliente**. Lead em
  **Venda realizada**/**Sem interesse** não é reaberto — só registra a nota
  e a resposta traz `requires_attention: true`.
- Reenvio com o mesmo `lead_id` externo é reconhecido e não grava de novo.

Respostas: `201` criado, `200` duplicado/reativado/retry, `400` payload
inválido, `401` segredo errado/ausente, `503` webhook não configurado
(segredo ausente ou dono não resolvido).

## Ponte Make/Pabbly

1. Gatilho **Facebook Lead Ads → Watch Leads** (ou equivalente), com a
   Página e o formulário.
2. Ação HTTP POST para a URL acima, header `X-CRM-Webhook-Secret` com o
   mesmo segredo do Lovable, corpo JSON mapeando `nome`, `telefone`,
   `email`, `onde_quer_morar`, `faixa_renda`, `fgts_entrada`, `campanha`,
   `anuncio`, `formulario` e `lead_id` (ID do lead no Meta).
3. Ação extra de alerta (e-mail/Telegram) logo depois do POST, com nome e
   telefone, para responder em até 5 minutos — o CRM marca retorno para
   hoje, mas não envia push sozinho.
4. Antes de veicular: envie um lead de teste pela ferramenta de teste do
   Meta/ponte, confira se caiu no funil como **Novo cliente** e apague o
   cadastro de teste.
