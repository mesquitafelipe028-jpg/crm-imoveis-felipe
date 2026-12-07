import { getDateStringInFortaleza, type LeadStatus } from "./crm-types";

/**
 * Porta de entrada de leads de campanha (Meta Lead Ads via Make/Pabbly).
 *
 * Este módulo é puro de propósito: parsing do payload, normalização e a
 * regra de dedupe/status recebem um repositório injetado, para serem
 * testáveis sem banco. A parte que fala com o Supabase (service role) fica
 * em crm-campaign-lead.server.ts e nunca vai para o bundle do navegador.
 */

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
