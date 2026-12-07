import { createHash, timingSafeEqual } from "node:crypto";
import {
  processCampaignLead,
  type CampaignLeadRepository,
  type ExistingCampaignLead,
} from "./crm-campaign-lead";

/**
 * Handler server-side do webhook de leads de campanha.
 *
 * Fail-closed: sem CRM_CAMPAIGN_WEBHOOK_SECRET, CRM_OWNER_USER_ID,
 * SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY no ambiente, recusa sem gravar.
 * O segredo nunca é registrado em log, código ou resposta.
 */

export const CAMPAIGN_WEBHOOK_SECRET_HEADER = "x-crm-webhook-secret";
const MAX_BODY_BYTES = 64 * 1024;

export interface CampaignWebhookEnv {
  secret?: string;
  ownerId?: string;
  supabaseUrl?: string;
  supabaseServiceRoleKey?: string;
}

function readEnv(): CampaignWebhookEnv {
  return {
    secret: process.env["CRM_CAMPAIGN_WEBHOOK_SECRET"],
    ownerId: process.env["CRM_OWNER_USER_ID"],
    supabaseUrl: process.env["SUPABASE_URL"],
    supabaseServiceRoleKey: process.env["SUPABASE_SERVICE_ROLE_KEY"],
  };
}

function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash);
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function createSupabaseRepository(): Promise<CampaignLeadRepository> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return {
    async listLeadsByOwner(ownerId) {
      const { data, error } = await supabaseAdmin
        .from("leads")
        .select(
          "id,nome,telefone,status,observacoes,email,cidade,regiao_desejada,renda_familiar,possui_fgts,possui_entrada,fgts,entrada_disponivel",
        )
        .eq("user_id", ownerId);
      if (error) throw new Error("campaign_lead_list_failed");
      return (data ?? []) as ExistingCampaignLead[];
    },
    async insertLead(row) {
      const { data, error } = await supabaseAdmin
        .from("leads")
        .insert(row as never)
        .select("id")
        .single();
      if (error || !data) throw new Error("campaign_lead_insert_failed");
      return { id: data.id };
    },
    async updateLead(leadId, patch) {
      const { error } = await supabaseAdmin
        .from("leads")
        .update(patch as never)
        .eq("id", leadId);
      if (error) throw new Error("campaign_lead_update_failed");
    },
    async hasOpenFollowUp(ownerId, leadId) {
      const { data, error } = await supabaseAdmin
        .from("lead_follow_ups")
        .select("id")
        .eq("user_id", ownerId)
        .eq("lead_id", leadId)
        .in("status", ["Ativo", "Pausado"])
        .limit(1);
      if (error) throw new Error("campaign_follow_up_lookup_failed");
      return (data ?? []).length > 0;
    },
    async insertFollowUp(row) {
      const { error } = await supabaseAdmin.from("lead_follow_ups").insert(row as never);
      if (error) throw new Error("campaign_follow_up_insert_failed");
    },
  };
}

export async function handleCampaignLeadRequest(
  request: Request,
  deps: {
    env?: CampaignWebhookEnv;
    repo?: CampaignLeadRepository;
    now?: Date;
  } = {},
): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse(405, { ok: false, error: "method_not_allowed" });
  }

  const env = deps.env ?? readEnv();
  if (!env.secret || !env.ownerId || !env.supabaseUrl || !env.supabaseServiceRoleKey) {
    return jsonResponse(503, { ok: false, error: "webhook_not_configured" });
  }
  if (!secretMatches(request.headers.get(CAMPAIGN_WEBHOOK_SECRET_HEADER), env.secret)) {
    return jsonResponse(401, { ok: false, error: "unauthorized" });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse(413, { ok: false, error: "payload_too_large" });
  }
  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse(413, { ok: false, error: "payload_too_large" });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { ok: false, error: "invalid_json" });
  }

  try {
    const repo = deps.repo ?? (await createSupabaseRepository());
    const result = await processCampaignLead({
      payload,
      ownerId: env.ownerId,
      repo,
      ...(deps.now ? { now: deps.now } : {}),
    });
    return jsonResponse(result.statusCode, result.body);
  } catch {
    // Sem detalhe interno na resposta; a ponte pode tentar de novo e o
    // dedupe por telefone/lead externo evita duplicar.
    return jsonResponse(500, { ok: false, error: "internal_error" });
  }
}
