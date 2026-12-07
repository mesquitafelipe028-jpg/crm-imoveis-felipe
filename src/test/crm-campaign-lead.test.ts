import { describe, expect, it, vi } from "vitest";
import {
  normalizeCampaignPhone,
  parseCampaignLeadPayload,
  parseSingleMoneyValue,
  processCampaignLead,
  type CampaignLeadRepository,
  type ExistingCampaignLead,
} from "@/lib/crm-campaign-lead";
import { handleCampaignLeadRequest, resolveCampaignOwnerId } from "@/lib/campanha-leads.server";

const OWNER = "owner-1";
const NOW = new Date("2026-12-07T18:00:00Z"); // 07/12/2026 em Fortaleza

function makeExisting(overrides: Partial<ExistingCampaignLead> = {}): ExistingCampaignLead {
  return {
    id: "lead-1",
    nome: "Maria",
    telefone: "(85) 99999-0000",
    status: "Em atendimento",
    observacoes: "Nota antiga",
    email: null,
    cidade: null,
    regiao_desejada: null,
    renda_familiar: null,
    possui_fgts: null,
    possui_entrada: null,
    fgts: null,
    entrada_disponivel: null,
    ...overrides,
  };
}

function makeRepo(existing: ExistingCampaignLead[] = []) {
  const inserted: Record<string, unknown>[] = [];
  const updated: Array<{ id: string; patch: Record<string, unknown> }> = [];
  const followUps: Record<string, unknown>[] = [];
  const repo: CampaignLeadRepository = {
    listLeadsByOwner: vi.fn(async () => existing),
    insertLead: vi.fn(async (row) => {
      inserted.push(row);
      return { id: "lead-novo" };
    }),
    updateLead: vi.fn(async (id, patch) => {
      updated.push({ id, patch });
    }),
    hasOpenFollowUp: vi.fn(async () => false),
    insertFollowUp: vi.fn(async (row) => {
      followUps.push(row);
    }),
  };
  return { repo, inserted, updated, followUps };
}

const basePayload = {
  nome: "Maria Silva",
  telefone: "(85) 99999-0000",
  email: "MARIA@exemplo.com",
  onde_quer_morar: "Caucaia",
  faixa_renda: "R$ 3.000 a R$ 5.000",
  fgts_entrada: "Tenho FGTS",
  campanha: "MCMV Fortaleza/Caucaia",
  anuncio: "Vídeo simulação",
  formulario: "Formulário maior intenção",
  lead_id: "meta-123",
};

describe("parse de lead de campanha", () => {
  it("aceita aliases e o formato field_data do Meta", () => {
    const parsed = parseCampaignLeadPayload({
      leadgen_id: "abc",
      campaign_name: "Campanha X",
      field_data: [
        { name: "full_name", values: ["João"] },
        { name: "phone_number", values: ["+55 85 98888-7777"] },
        { name: "onde_voce_quer_morar", values: ["Fortaleza"] },
        { name: "renda_familiar", values: ["R$ 4.500,00"] },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.nome).toBe("João");
    expect(parsed.data.telefone).toBe("5585988887777");
    expect(parsed.data.cidade).toBe("Fortaleza");
    expect(parsed.data.rendaFamiliar).toBe(4500);
    expect(parsed.data.campanha).toBe("Campanha X");
    expect(parsed.data.externalLeadId).toBe("abc");
  });

  it("normaliza telefone com/sem +55 e recusa sem DDD ou inválido", () => {
    expect(normalizeCampaignPhone("85999990000")).toBe("5585999990000");
    expect(normalizeCampaignPhone("+55 (85) 99999-0000")).toBe("5585999990000");
    expect(normalizeCampaignPhone("99999-0000")).toBeNull();
    expect(normalizeCampaignPhone("(05) 99999-0000")).toBeNull();
    expect(normalizeCampaignPhone("(85) 89999-0000")).toBeNull();
  });

  it("renda em faixa não vira número inventado", () => {
    expect(parseSingleMoneyValue("R$ 3.000 a R$ 5.000")).toBeNull();
    expect(parseSingleMoneyValue("até 3000")).toBeNull();
    expect(parseSingleMoneyValue("4500")).toBe(4500);
    expect(parseSingleMoneyValue("R$ 4.500,00")).toBe(4500);
  });

  it("recusa payload sem nome ou telefone válido", () => {
    expect(parseCampaignLeadPayload({ telefone: "85999990000" })).toEqual({
      ok: false,
      error: "missing_name",
    });
    expect(parseCampaignLeadPayload({ nome: "Maria", telefone: "123" })).toEqual({
      ok: false,
      error: "invalid_phone",
    });
  });
});

describe("processamento de lead de campanha", () => {
  it("lead novo entra como Novo cliente, origem Anúncio, retorno hoje e follow-up", async () => {
    const { repo, inserted, followUps } = makeRepo();
    const result = await processCampaignLead({
      payload: basePayload,
      ownerId: OWNER,
      repo,
      now: NOW,
    });
    expect(result.statusCode).toBe(201);
    expect(result.body.action).toBe("created");
    expect(inserted[0]).toMatchObject({
      user_id: OWNER,
      nome: "Maria Silva",
      telefone: "5585999990000",
      email: "maria@exemplo.com",
      cidade: "Caucaia",
      origem: "Anúncio",
      status: "Novo cliente",
      proximo_contato: "2026-12-07",
      renda_familiar: null,
      possui_fgts: true,
    });
    expect(String(inserted[0]?.observacoes)).toContain("Campanha: MCMV Fortaleza/Caucaia");
    expect(String(inserted[0]?.observacoes)).toContain("[campanha:lead_id=meta-123]");
    expect(followUps[0]).toMatchObject({
      tipo: "Primeiro contato",
      proxima_data: "2026-12-07",
      status: "Ativo",
    });
  });

  it("duplicado por telefone atualiza retorno e nota sem criar outro lead", async () => {
    const { repo, inserted, updated } = makeRepo([makeExisting()]);
    const result = await processCampaignLead({
      payload: basePayload,
      ownerId: OWNER,
      repo,
      now: NOW,
    });
    expect(result.body.action).toBe("duplicate_updated");
    expect(inserted).toHaveLength(0);
    expect(updated[0]?.patch).toMatchObject({ proximo_contato: "2026-12-07" });
    expect(updated[0]?.patch.status).toBeUndefined();
    expect(String(updated[0]?.patch.observacoes)).toContain("Nota antiga");
  });

  it("lead em Lista volta para Novo cliente com follow-up", async () => {
    const { repo, updated, followUps } = makeRepo([makeExisting({ status: "Lista" })]);
    const result = await processCampaignLead({
      payload: basePayload,
      ownerId: OWNER,
      repo,
      now: NOW,
    });
    expect(result.body.action).toBe("reactivated_from_list");
    expect(updated[0]?.patch).toMatchObject({
      status: "Novo cliente",
      origem: "Anúncio",
      proximo_contato: "2026-12-07",
    });
    expect(followUps).toHaveLength(1);
  });

  it.each(["Venda realizada", "Sem interesse"])(
    "lead %s não é ressuscitado, só registra nota e sinaliza",
    async (status) => {
      const { repo, updated, followUps } = makeRepo([makeExisting({ status })]);
      const result = await processCampaignLead({
        payload: basePayload,
        ownerId: OWNER,
        repo,
        now: NOW,
      });
      expect(result.body).toMatchObject({
        action: "duplicate_updated",
        status,
        requires_attention: true,
        reason: "existing_closed_lead",
      });
      expect(updated[0]?.patch.status).toBeUndefined();
      expect(updated[0]?.patch.proximo_contato).toBeUndefined();
      expect(followUps).toHaveLength(0);
    },
  );

  it("retry com o mesmo lead_id externo não grava nada de novo", async () => {
    const { repo, inserted, updated } = makeRepo([
      makeExisting({ observacoes: "Lead de campanha\n[campanha:lead_id=meta-123]" }),
    ]);
    const result = await processCampaignLead({
      payload: basePayload,
      ownerId: OWNER,
      repo,
      now: NOW,
    });
    expect(result.body.action).toBe("duplicate_retry");
    expect(inserted).toHaveLength(0);
    expect(updated).toHaveLength(0);
  });
});

describe("webhook de campanha (segredo e configuração)", () => {
  const env = {
    secret: "segredo-de-teste",
    ownerId: OWNER,
    supabaseUrl: "https://exemplo.supabase.co",
    supabaseServiceRoleKey: "chave-de-teste",
  };

  function request(headers: Record<string, string> = {}) {
    return new Request("https://crmimoveisfelipe.lovable.app/api/public/campanha-leads", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(basePayload),
    });
  }

  it("sem variáveis de ambiente, recusa sem gravar (fail-closed)", async () => {
    const { repo, inserted } = makeRepo();
    const response = await handleCampaignLeadRequest(request(), { env: {}, repo, now: NOW });
    expect(response.status).toBe(503);
    expect(inserted).toHaveLength(0);
  });

  it("segredo ausente ou errado recusa sem gravar", async () => {
    const { repo, inserted } = makeRepo();
    const semSegredo = await handleCampaignLeadRequest(request(), { env, repo, now: NOW });
    expect(semSegredo.status).toBe(401);
    const errado = await handleCampaignLeadRequest(request({ "x-crm-webhook-secret": "errado" }), {
      env,
      repo,
      now: NOW,
    });
    expect(errado.status).toBe(401);
    expect(inserted).toHaveLength(0);
  });

  it("segredo certo processa o lead", async () => {
    const { repo, inserted } = makeRepo();
    const response = await handleCampaignLeadRequest(
      request({ "x-crm-webhook-secret": "segredo-de-teste" }),
      { env, repo, now: NOW },
    );
    expect(response.status).toBe(201);
    expect(inserted).toHaveLength(1);
  });

  it("resolve o dono pelo único usuário de Auth quando não há secret de dono", async () => {
    const fetchFn = vi.fn(async () =>
      Response.json({ users: [{ id: "dono-unico", email: "dono@exemplo.com" }] }),
    );
    await expect(
      resolveCampaignOwnerId(
        { supabaseUrl: env.supabaseUrl, supabaseServiceRoleKey: env.supabaseServiceRoleKey },
        fetchFn as typeof fetch,
      ),
    ).resolves.toBe("dono-unico");
  });

  it("com vários usuários e sem secret de dono, não resolve (fail-closed)", async () => {
    const fetchFn = vi.fn(async () =>
      Response.json({
        users: [
          { id: "u1", email: "a@exemplo.com" },
          { id: "u2", email: "b@exemplo.com" },
        ],
      }),
    );
    await expect(
      resolveCampaignOwnerId(
        { supabaseUrl: env.supabaseUrl, supabaseServiceRoleKey: env.supabaseServiceRoleKey },
        fetchFn as typeof fetch,
      ),
    ).resolves.toBeNull();
    await expect(
      resolveCampaignOwnerId(
        {
          supabaseUrl: env.supabaseUrl,
          supabaseServiceRoleKey: env.supabaseServiceRoleKey,
          ownerEmail: "B@exemplo.com",
        },
        fetchFn as typeof fetch,
      ),
    ).resolves.toBe("u2");
  });
});
