# Leads de campanha no CRM

Endpoint que recebe lead de campanha (Meta Lead Ads via Make/Pabbly) e
cadastra no CRM como **Novo cliente**, origem **Anúncio**, retorno para hoje
(America/Fortaleza), com follow-up ativo de primeiro contato.

## Endpoint

```
POST https://crm-imoveis-felipe.vercel.app/api/leads/campanha
Content-Type: application/json
X-CRM-Webhook-Secret: <segredo configurado no Vercel e na ponte>
```

Sem o segredo correto, ou sem as variáveis abaixo configuradas, o endpoint
recusa e não grava nada (fail-closed).

## Variáveis de ambiente (Vercel, projeto crm-imoveis-felipe)

| Variável                      | Para quê                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CRM_CAMPAIGN_WEBHOOK_SECRET` | Segredo compartilhado com a ponte (Make/Pabbly). Crie um valor longo e aleatório e use o mesmo nos dois lados. Nunca coloque no código nem no chat. |
| `CRM_OWNER_USER_ID`           | `user_id` do dono do CRM (Supabase → Authentication → Users).                                                                                       |
| `SUPABASE_SERVICE_ROLE_KEY`   | Chave de serviço do Supabase (Project Settings → API). Só no servidor; nunca no navegador.                                                          |
| `SUPABASE_URL`                | Já existe no projeto.                                                                                                                               |

Depois de criar/alterar variáveis, faça um novo deploy para valerem.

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
inválido, `401` segredo errado/ausente, `503` webhook não configurado.
