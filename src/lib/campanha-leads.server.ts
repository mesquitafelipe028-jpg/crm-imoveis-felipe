/**
 * Porta de entrada de leads de campanha (Meta Lead Ads via Make/Pabbly).
 *
 * Cópia autocontida da rota server do Lovable: parsing do
 * payload, normalização e a regra de dedupe/status recebem um repositório
 * injetado. A lógica espelha src/lib/crm-campaign-lead.ts (testada no repo);
 * ao alterar uma, altere a outra.
 */

type LeadStatus = string;

function getDateStringInFortaleza(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export interface CampaignLeadData {
  nome: string;
  /** Telefone canônico: 55 + DDD + número, só dígitos. */
  telefone: string;
  email: string | null;
  cidade: string | null;
  ondeQuerMorar: string | null;
  rendaRaw: string | null;
  /** Só preenchido quando a renda vem como valor único interpretável. */
  rendaFamiliar: number | null;
  fgtsEntradaRaw: string | null;
  possuiFgts: boolean | null;
  possuiEntrada: boolean | null;
  fgtsValor: number | null;
  entradaValor: number | null;
  campanha: string | null;
  anuncio: string | null;
  formulario: string | null;
  externalLeadId: string | null;
}

export type CampaignLeadParseResult =
  { ok: true; data: CampaignLeadData } | { ok: false; error: string };

export interface ExistingCampaignLead {
  id: string;
  nome: string;
  telefone: string;
  status: string;
  observacoes: string;
  email: string | null;
  cidade: string | null;
  regiao_desejada: string | null;
  renda_familiar: number | null;
  possui_fgts: boolean | null;
  possui_entrada: boolean | null;
  fgts: number | null;
  entrada_disponivel: number | null;
}

export interface CampaignLeadRepository {
  listLeadsByOwner(ownerId: string): Promise<ExistingCampaignLead[]>;
  insertLead(row: Record<string, unknown>): Promise<{ id: string }>;
  updateLead(leadId: string, patch: Record<string, unknown>): Promise<void>;
  hasOpenFollowUp(ownerId: string, leadId: string): Promise<boolean>;
  insertFollowUp(row: Record<string, unknown>): Promise<void>;
}

export interface CampaignLeadResult {
  statusCode: number;
  body: Record<string, unknown>;
}

const MAX_FIELD_CHARS = 200;
const MAX_OBSERVACOES_CHARS = 2000;

function normalizeKey(key: string): string {
  return key
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function scalarToString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, MAX_FIELD_CHARS) : null;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = scalarToString(item);
      if (text) return text;
    }
    return null;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return scalarToString(record.value ?? record.values ?? record.answer ?? record.text);
  }
  return null;
}

/**
 * Achata payloads comuns de ponte: objeto plano, aninhado em lead/data e o
 * formato field_data do Meta ([{ name, values: [...] }]).
 */
function flattenPayload(payload: unknown): Map<string, unknown> {
  const fields = new Map<string, unknown>();
  const visit = (value: unknown, depth: number) => {
    if (!value || typeof value !== "object" || depth > 3) return;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === "object") {
          const record = item as Record<string, unknown>;
          const name = scalarToString(record.name ?? record.key ?? record.field);
          if (name) {
            const key = normalizeKey(name);
            if (!fields.has(key)) {
              fields.set(key, record.values ?? record.value ?? record.answer);
            }
          }
        }
      }
      return;
    }
    for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
      const key = normalizeKey(rawKey);
      if (key === "field_data" || key === "fields" || key === "answers") {
        visit(rawValue, depth + 1);
        continue;
      }
      if (
        (key === "lead" || key === "data" || key === "payload") &&
        rawValue &&
        typeof rawValue === "object" &&
        !Array.isArray(rawValue)
      ) {
        visit(rawValue, depth + 1);
        continue;
      }
      if (!fields.has(key)) fields.set(key, rawValue);
    }
  };
  visit(payload, 0);
  return fields;
}

function pick(fields: Map<string, unknown>, aliases: string[]): string | null {
  for (const alias of aliases) {
    const text = scalarToString(fields.get(alias));
    if (text) return text;
  }
  return null;
}

/**
 * Normaliza telefone brasileiro para 55+DDD+número. Exige DDD: número sem
 * DDD é recusado em vez de adivinhado, porque lead com telefone errado é
 * pior do que lead recusado (a ponte pode corrigir e reenviar).
 */
export function normalizeCampaignPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const local =
    digits.startsWith("55") && (digits.length === 12 || digits.length === 13)
      ? digits.slice(2)
      : digits;
  if (local.length !== 10 && local.length !== 11) return null;
  const ddd = Number(local.slice(0, 2));
  if (!Number.isInteger(ddd) || ddd < 11 || ddd > 99) return null;
  if (local.length === 11 && local[2] !== "9") return null;
  return `55${local}`;
}

/** Chave de comparação para telefones já gravados em formatos variados. */
export function campaignPhoneKey(raw: string): string {
  return normalizeCampaignPhone(raw) ?? raw.replace(/\D/g, "");
}

/**
 * Interpreta um valor monetário único ("4500", "R$ 4.500,00", 4500).
 * Faixas ("R$ 3.000 a R$ 5.000", "até 3000") retornam null: o texto bruto
 * fica nas observações, sem inventar um número que o lead não informou.
 */
export function parseSingleMoneyValue(raw: string | null): number | null {
  if (!raw) return null;
  const text = raw.trim().toLowerCase();
  if (/\b(a|ate|até|entre|acima|abaixo|mais de|menos de)\b|[-–—]/.test(text.replace(/r\$/g, ""))) {
    // "4.500" não contém separador de faixa; hífen só aparece em faixa.
    if (!/^\d[\d.,]*$/.test(text.replace(/r\$\s*/g, ""))) return null;
  }
  const cleaned = text.replace(/r\$\s*/g, "").replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+\.\d{1,2}$/.test(cleaned)) return null;
  const normalized = cleaned.includes(",") ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0 || value > 10_000_000) return null;
  return Math.round(value * 100) / 100;
}

function parseYesNo(raw: string | null): boolean | null {
  if (!raw) return null;
  const text = normalizeKey(raw).replace(/_/g, " ");
  if (["sim", "s", "yes", "true", "1", "tenho", "possui"].includes(text)) return true;
  if (["nao", "n", "no", "false", "0", "nao tenho", "nenhum", "nenhuma"].includes(text)) {
    return false;
  }
  return null;
}

function interpretFgtsEntrada(
  raw: string | null,
  explicitFgts: string | null,
  explicitEntrada: string | null,
): { possuiFgts: boolean | null; possuiEntrada: boolean | null } {
  let possuiFgts = parseYesNo(explicitFgts);
  let possuiEntrada = parseYesNo(explicitEntrada);
  if (raw) {
    const text = ` ${normalizeKey(raw).replace(/_/g, " ")} `;
    const mentionsFgts = text.includes(" fgts ");
    const mentionsEntrada = text.includes(" entrada ");
    const negated = /\b(nao|nenhum|nenhuma|sem)\b/.test(text);
    if (possuiFgts === null && mentionsFgts) possuiFgts = !negated;
    if (possuiEntrada === null && mentionsEntrada) possuiEntrada = !negated;
    if (possuiFgts === null && possuiEntrada === null) {
      const yesNo = parseYesNo(raw);
      if (yesNo !== null) {
        // Resposta sim/não à pergunta combinada "tem FGTS/entrada?": marca os
        // dois só no "não"; no "sim" não dá para saber qual dos dois ele tem.
        if (yesNo === false) {
          possuiFgts = false;
          possuiEntrada = false;
        }
      }
    }
  }
  return { possuiFgts, possuiEntrada };
}

export function parseCampaignLeadPayload(payload: unknown): CampaignLeadParseResult {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, error: "invalid_payload" };
  }
  const fields = flattenPayload(payload);

  const nome = pick(fields, ["nome", "name", "full_name", "nome_completo", "lead_name"]);
  if (!nome) return { ok: false, error: "missing_name" };

  const telefoneRaw = pick(fields, [
    "telefone",
    "phone",
    "phone_number",
    "whatsapp",
    "celular",
    "numero",
    "contact_phone",
  ]);
  if (!telefoneRaw) return { ok: false, error: "missing_phone" };
  const telefone = normalizeCampaignPhone(telefoneRaw);
  if (!telefone) return { ok: false, error: "invalid_phone" };

  const emailRaw = pick(fields, ["email", "e_mail", "mail"]);
  const email =
    emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw.toLowerCase() : null;

  const ondeQuerMorar = pick(fields, [
    "onde_quer_morar",
    "onde_voce_quer_morar",
    "bairro",
    "regiao",
    "regiao_desejada",
    "local",
    "localizacao",
  ]);
  let cidade = pick(fields, ["cidade", "city"]);
  if (!cidade && ondeQuerMorar) {
    const normalized = normalizeKey(ondeQuerMorar);
    if (normalized === "fortaleza") cidade = "Fortaleza";
    else if (normalized === "caucaia") cidade = "Caucaia";
  }

  const rendaRaw = pick(fields, [
    "renda",
    "renda_familiar",
    "faixa_renda",
    "faixa_de_renda",
    "renda_mensal",
    "income",
  ]);

  const fgtsEntradaRaw = pick(fields, [
    "fgts_entrada",
    "tem_fgts_entrada",
    "possui_fgts_ou_entrada",
    "fgts_ou_entrada",
  ]);
  const explicitFgts = pick(fields, ["possui_fgts", "tem_fgts"]);
  const explicitEntrada = pick(fields, ["possui_entrada", "tem_entrada"]);
  const fgtsField = pick(fields, ["fgts"]);
  const entradaField = pick(fields, ["entrada", "entrada_disponivel", "valor_entrada"]);
  const fgtsValor = parseSingleMoneyValue(fgtsField);
  const entradaValor = parseSingleMoneyValue(entradaField);
  const combinedRaw = fgtsEntradaRaw ?? fgtsField ?? entradaField;
  const { possuiFgts, possuiEntrada } = interpretFgtsEntrada(
    combinedRaw,
    explicitFgts ?? (fgtsValor !== null ? "sim" : null),
    explicitEntrada ?? (entradaValor !== null ? "sim" : null),
  );

  return {
    ok: true,
    data: {
      nome: nome.slice(0, 120),
      telefone,
      email,
      cidade,
      ondeQuerMorar,
      rendaRaw,
      rendaFamiliar: parseSingleMoneyValue(rendaRaw),
      fgtsEntradaRaw: combinedRaw,
      possuiFgts,
      possuiEntrada,
      fgtsValor,
      entradaValor,
      campanha: pick(fields, ["campanha", "campaign", "campaign_name", "nome_campanha"]),
      anuncio: pick(fields, ["anuncio", "ad_name", "ad", "nome_anuncio"]),
      formulario: pick(fields, ["formulario", "form_name", "form", "nome_formulario"]),
      externalLeadId: pick(fields, [
        "lead_id",
        "leadgen_id",
        "external_id",
        "external_lead_id",
        "id",
      ]),
    },
  };
}

export function externalLeadMarker(externalLeadId: string): string {
  return `[campanha:lead_id=${externalLeadId}]`;
}

export function buildCampaignNote(data: CampaignLeadData, todayYmd: string): string {
  const [year, month, day] = todayYmd.split("-");
  const lines = [`Lead de campanha em ${day}/${month}/${year}.`];
  if (data.campanha) lines.push(`Campanha: ${data.campanha}`);
  if (data.anuncio) lines.push(`Anúncio: ${data.anuncio}`);
  if (data.formulario) lines.push(`Formulário: ${data.formulario}`);
  if (data.ondeQuerMorar) lines.push(`Onde quer morar: ${data.ondeQuerMorar}`);
  if (data.rendaRaw) lines.push(`Renda familiar informada: ${data.rendaRaw}`);
  if (data.fgtsEntradaRaw) lines.push(`FGTS/entrada: ${data.fgtsEntradaRaw}`);
  if (data.externalLeadId) lines.push(externalLeadMarker(data.externalLeadId));
  return lines.join("\n").slice(0, 1000);
}

function appendNote(existing: string, note: string): string {
  const current = existing.trim();
  if (!current) return note.slice(0, MAX_OBSERVACOES_CHARS);
  const combined = `${note}\n\n${current}`;
  return combined.slice(0, MAX_OBSERVACOES_CHARS);
}

const CLOSED_STATUSES = new Set(["Venda realizada", "Sem interesse"]);

async function maybeCreateFirstContactFollowUp(
  repo: CampaignLeadRepository,
  ownerId: string,
  leadId: string,
  todayYmd: string,
  data: CampaignLeadData,
): Promise<boolean> {
  try {
    if (await repo.hasOpenFollowUp(ownerId, leadId)) return false;
    await repo.insertFollowUp({
      user_id: ownerId,
      lead_id: leadId,
      tipo: "Primeiro contato",
      data_inicio: todayYmd,
      frequencia_dias: 3,
      horario_preferencial: null,
      observacoes: data.campanha
        ? `Lead da campanha ${data.campanha}. Responder em até 5 minutos.`
        : "Lead de campanha. Responder em até 5 minutos.",
      proxima_data: todayYmd,
      status: "Ativo",
      encerrado_em: null,
      updated_at: new Date().toISOString(),
    });
    return true;
  } catch {
    // O lead já foi gravado; follow-up é reforço, não pode derrubar a
    // resposta e fazer a ponte reenviar o mesmo lead.
    return false;
  }
}

export async function processCampaignLead(input: {
  payload: unknown;
  ownerId: string;
  repo: CampaignLeadRepository;
  now?: Date;
}): Promise<CampaignLeadResult> {
  const parsed = parseCampaignLeadPayload(input.payload);
  if (!parsed.ok) {
    return { statusCode: 400, body: { ok: false, error: parsed.error } };
  }
  const data = parsed.data;
  const todayYmd = getDateStringInFortaleza(input.now ?? new Date());
  const nowIso = (input.now ?? new Date()).toISOString();
  const note = buildCampaignNote(data, todayYmd);

  const existingLeads = await input.repo.listLeadsByOwner(input.ownerId);
  const existing = existingLeads.find((lead) => campaignPhoneKey(lead.telefone) === data.telefone);

  if (!existing) {
    const inserted = await input.repo.insertLead({
      user_id: input.ownerId,
      nome: data.nome,
      telefone: data.telefone,
      email: data.email,
      cidade: data.cidade,
      regiao_desejada: data.ondeQuerMorar,
      origem: "Anúncio",
      status: "Novo cliente" satisfies LeadStatus,
      observacoes: note,
      lembrete: "Lead de campanha — responder em até 5 min",
      proximo_contato: todayYmd,
      renda_familiar: data.rendaFamiliar,
      possui_fgts: data.possuiFgts,
      possui_entrada: data.possuiEntrada,
      fgts: data.fgtsValor,
      entrada_disponivel: data.entradaValor,
      updated_at: nowIso,
    });
    const followUpCreated = await maybeCreateFirstContactFollowUp(
      input.repo,
      input.ownerId,
      inserted.id,
      todayYmd,
      data,
    );
    return {
      statusCode: 201,
      body: {
        ok: true,
        action: "created",
        lead_id: inserted.id,
        status: "Novo cliente",
        proximo_contato: todayYmd,
        follow_up_created: followUpCreated,
      },
    };
  }

  // Retry da ponte com o mesmo lead externo: nada muda de novo.
  if (
    data.externalLeadId &&
    existing.observacoes.includes(externalLeadMarker(data.externalLeadId))
  ) {
    return {
      statusCode: 200,
      body: {
        ok: true,
        action: "duplicate_retry",
        lead_id: existing.id,
        status: existing.status,
      },
    };
  }

  const isClosed = CLOSED_STATUSES.has(existing.status);
  const wasLista = existing.status === "Lista";
  const patch: Record<string, unknown> = {
    observacoes: appendNote(existing.observacoes, note),
    updated_at: nowIso,
  };
  // Não sobrescreve dado que o Felipe já trabalhou; só completa o que falta.
  if (!existing.email && data.email) patch.email = data.email;
  if (!existing.cidade && data.cidade) patch.cidade = data.cidade;
  if (!existing.regiao_desejada && data.ondeQuerMorar) {
    patch.regiao_desejada = data.ondeQuerMorar;
  }
  if (existing.renda_familiar === null && data.rendaFamiliar !== null) {
    patch.renda_familiar = data.rendaFamiliar;
  }
  if (existing.possui_fgts === null && data.possuiFgts !== null) {
    patch.possui_fgts = data.possuiFgts;
  }
  if (existing.possui_entrada === null && data.possuiEntrada !== null) {
    patch.possui_entrada = data.possuiEntrada;
  }
  if (existing.fgts === null && data.fgtsValor !== null) patch.fgts = data.fgtsValor;
  if (existing.entrada_disponivel === null && data.entradaValor !== null) {
    patch.entrada_disponivel = data.entradaValor;
  }

  let nextStatus = existing.status;
  if (wasLista) {
    nextStatus = "Novo cliente";
    patch.status = nextStatus;
    patch.origem = "Anúncio";
    patch.proximo_contato = todayYmd;
    patch.lembrete = "Lead de campanha — responder em até 5 min";
  } else if (!isClosed) {
    patch.proximo_contato = todayYmd;
  }
  // Venda realizada/Sem interesse: registra a nota, mas não ressuscita o
  // lead nem marca retorno; a resposta sinaliza para o Felipe decidir.

  await input.repo.updateLead(existing.id, patch);

  const followUpCreated = wasLista
    ? await maybeCreateFirstContactFollowUp(input.repo, input.ownerId, existing.id, todayYmd, data)
    : false;

  return {
    statusCode: 200,
    body: {
      ok: true,
      action: wasLista ? "reactivated_from_list" : "duplicate_updated",
      lead_id: existing.id,
      status: nextStatus,
      ...(isClosed
        ? { requires_attention: true, reason: "existing_closed_lead" }
        : { proximo_contato: todayYmd }),
      follow_up_created: followUpCreated,
    },
  };
}

/**
 * Handler da Rota server campanha-leads (Lovable).
 *
 * Fail-closed: sem CRM_CAMPAIGN_WEBHOOK_SECRET, SUPABASE_URL ou
 * SUPABASE_SERVICE_ROLE_KEY no ambiente, recusa sem gravar. SUPABASE_URL e
 * SUPABASE_SERVICE_ROLE_KEY são injetados pelo Lovable Cloud; os valores
 * nunca são retornados, logados ou gravados em código.
 *
 * Dono dos leads: CRM_OWNER_USER_ID, ou CRM_OWNER_EMAIL resolvido via Auth
 * Admin, ou — só quando existe exatamente um usuário de Auth no projeto —
 * esse único usuário. Com mais de um usuário e sem secret de dono, recusa.
 */

export const CAMPAIGN_WEBHOOK_SECRET_HEADER = "x-crm-webhook-secret";
const MAX_BODY_BYTES = 64 * 1024;

export interface CampaignWebhookEnv {
  secret?: string | undefined;
  ownerId?: string | undefined;
  ownerEmail?: string | undefined;
  supabaseUrl?: string | undefined;
  supabaseServiceRoleKey?: string | undefined;
}

type FetchFn = typeof fetch;

function readEnv(): CampaignWebhookEnv {
  return {
    secret: process.env["CRM_CAMPAIGN_WEBHOOK_SECRET"],
    ownerId: process.env["CRM_OWNER_USER_ID"],
    ownerEmail: process.env["CRM_OWNER_EMAIL"],
    supabaseUrl: process.env["SUPABASE_URL"],
    supabaseServiceRoleKey: process.env["SUPABASE_SERVICE_ROLE_KEY"],
  };
}

async function secretMatches(provided: string | null, expected: string): Promise<boolean> {
  if (!provided) return false;
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const a = new Uint8Array(providedHash);
  const b = new Uint8Array(expectedHash);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function serviceHeaders(env: CampaignWebhookEnv): Record<string, string> {
  return {
    apikey: env.supabaseServiceRoleKey ?? "",
    authorization: `Bearer ${env.supabaseServiceRoleKey ?? ""}`,
    "content-type": "application/json",
  };
}

async function restJson(
  fetchFn: FetchFn,
  env: CampaignWebhookEnv,
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const base = (env.supabaseUrl ?? "").replace(/\/+$/, "");
  const response = await fetchFn(`${base}${path}`, {
    ...init,
    headers: { ...serviceHeaders(env), ...(init.headers as Record<string, string> | undefined) },
  });
  if (!response.ok) throw new Error("campaign_lead_backend_failed");
  const text = await response.text();
  return text ? (JSON.parse(text) as unknown) : null;
}

export async function resolveCampaignOwnerId(
  env: CampaignWebhookEnv,
  fetchFn: FetchFn = fetch,
): Promise<string | null> {
  if (env.ownerId?.trim()) return env.ownerId.trim();
  const data = (await restJson(fetchFn, env, "/auth/v1/admin/users?page=1&per_page=1000")) as {
    users?: Array<{ id?: unknown; email?: unknown }>;
  } | null;
  const users = Array.isArray(data?.users) ? data.users : [];
  if (env.ownerEmail?.trim()) {
    const wanted = env.ownerEmail.trim().toLowerCase();
    const match = users.find(
      (user) => typeof user.email === "string" && user.email.toLowerCase() === wanted,
    );
    return typeof match?.id === "string" ? match.id : null;
  }
  // CRM pessoal: só resolve sozinho quando há um único usuário de Auth.
  if (users.length === 1 && typeof users[0]?.id === "string") return users[0].id;
  return null;
}

function createRestRepository(env: CampaignWebhookEnv, fetchFn: FetchFn): CampaignLeadRepository {
  return {
    async listLeadsByOwner(ownerId) {
      const select =
        "id,nome,telefone,status,observacoes,email,cidade,regiao_desejada,renda_familiar,possui_fgts,possui_entrada,fgts,entrada_disponivel";
      const data = await restJson(
        fetchFn,
        env,
        `/rest/v1/leads?select=${encodeURIComponent(select)}&user_id=eq.${encodeURIComponent(ownerId)}`,
      );
      return (Array.isArray(data) ? data : []) as ExistingCampaignLead[];
    },
    async insertLead(row) {
      const data = await restJson(fetchFn, env, "/rest/v1/leads", {
        method: "POST",
        headers: { prefer: "return=representation" },
        body: JSON.stringify(row),
      });
      const inserted = Array.isArray(data) ? (data[0] as { id?: unknown } | undefined) : undefined;
      if (typeof inserted?.id !== "string") throw new Error("campaign_lead_insert_failed");
      return { id: inserted.id };
    },
    async updateLead(leadId, patch) {
      await restJson(fetchFn, env, `/rest/v1/leads?id=eq.${encodeURIComponent(leadId)}`, {
        method: "PATCH",
        headers: { prefer: "return=minimal" },
        body: JSON.stringify(patch),
      });
    },
    async hasOpenFollowUp(ownerId, leadId) {
      const params = new URLSearchParams({
        select: "id",
        user_id: `eq.${ownerId}`,
        lead_id: `eq.${leadId}`,
        status: "in.(Ativo,Pausado)",
        limit: "1",
      });
      const data = await restJson(fetchFn, env, `/rest/v1/lead_follow_ups?${params.toString()}`);
      return Array.isArray(data) && data.length > 0;
    },
    async insertFollowUp(row) {
      await restJson(fetchFn, env, "/rest/v1/lead_follow_ups", {
        method: "POST",
        headers: { prefer: "return=minimal" },
        body: JSON.stringify(row),
      });
    },
  };
}

export async function handleCampaignLeadRequest(
  request: Request,
  deps: {
    env?: CampaignWebhookEnv;
    repo?: CampaignLeadRepository;
    fetchFn?: FetchFn;
    now?: Date;
  } = {},
): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse(405, { ok: false, error: "method_not_allowed" });
  }

  const env = deps.env ?? readEnv();
  if (!env.secret || !env.supabaseUrl || !env.supabaseServiceRoleKey) {
    return jsonResponse(503, { ok: false, error: "webhook_not_configured" });
  }
  if (!(await secretMatches(request.headers.get(CAMPAIGN_WEBHOOK_SECRET_HEADER), env.secret))) {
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
    const fetchFn = deps.fetchFn ?? fetch;
    const ownerId =
      deps.repo && env.ownerId ? env.ownerId : await resolveCampaignOwnerId(env, fetchFn);
    if (!ownerId) return jsonResponse(503, { ok: false, error: "webhook_not_configured" });
    const repo = deps.repo ?? createRestRepository(env, fetchFn);
    const result = await processCampaignLead({
      payload,
      ownerId,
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
