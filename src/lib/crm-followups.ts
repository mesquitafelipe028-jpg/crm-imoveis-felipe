import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { addDaysYmd, diffDaysYmd, getDateStringInFortaleza, type Lead } from "@/lib/crm-types";
import { formatTimeBR } from "@/lib/crm-agenda";
import { touchLead } from "@/lib/crm-store";

export const FOLLOW_UP_TYPES = [
  "Primeiro contato",
  "Retorno de conversa",
  "Apresentação de imóveis",
  "Envio de simulação",
  "Documentação pendente",
  "Análise de crédito",
  "Regularização de crédito",
  "Pós-visita",
  "Proposta",
  "Remarketing",
  "Pós-venda",
  "Outros",
] as const;
export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number];

export const FOLLOW_UP_FREQUENCIES = [
  { days: 1, label: "Todos os dias" },
  { days: 3, label: "A cada 3 dias" },
  { days: 5, label: "A cada 5 dias" },
  { days: 7, label: "A cada 7 dias" },
  { days: 10, label: "A cada 10 dias" },
  { days: 15, label: "A cada 15 dias" },
  { days: 30, label: "A cada 30 dias" },
] as const;

export const FOLLOW_UP_OUTCOMES = [
  "Conversou com o cliente",
  "Não respondeu",
  "Pediu para retornar depois",
  "Demonstrou interesse",
  "Não tem mais interesse",
  "Precisa de nova apresentação de imóveis",
] as const;
export type FollowUpOutcome = (typeof FOLLOW_UP_OUTCOMES)[number];

export const FOLLOW_UP_STATUSES = ["Ativo", "Pausado", "Encerrado"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export interface LeadFollowUp {
  id: string;
  user_id: string;
  lead_id: string;
  tipo: string;
  data_inicio: string;
  frequencia_dias: number;
  horario_preferencial: string | null;
  observacoes: string;
  proxima_data: string;
  status: FollowUpStatus;
  ultima_interacao_em: string | null;
  ultimo_resultado: string | null;
  total_concluidos: number;
  encerrado_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadFollowUpLog {
  id: string;
  user_id: string;
  follow_up_id: string;
  lead_id: string;
  resultado: string;
  observacoes: string;
  proxima_data_gerada: string | null;
  concluido_em: string;
}

export const followUpConfigSchema = z.object({
  ativo: z.boolean(),
  tipo: z.enum(FOLLOW_UP_TYPES),
  data_inicio: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data do primeiro contato."),
  frequencia_dias: z
    .number()
    .int("Informe um número inteiro de dias.")
    .min(1, "A frequência mínima é de 1 dia.")
    .max(365, "A frequência máxima é de 365 dias."),
  horario_preferencial: z
    .string()
    .trim()
    .regex(/^(\d{2}:\d{2}(:\d{2})?)?$/, "Informe um horário válido.")
    .nullable()
    .optional(),
  observacoes: z.string().trim().max(2000, "Observações muito longas.").default(""),
  proxima_data: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a próxima data de retorno."),
});

export type FollowUpConfigInput = z.infer<typeof followUpConfigSchema>;

export const followUpCompleteSchema = z.object({
  resultado: z.enum(FOLLOW_UP_OUTCOMES),
  observacoes: z.string().trim().max(2000, "Observações muito longas.").default(""),
});

export type FollowUpCompleteInput = z.infer<typeof followUpCompleteSchema>;

export function formatFrequencyLabel(days: number): string {
  if (days === 1) return "Todos os dias";
  return `A cada ${days} dias`;
}

export function computeNextFollowUpDate(baseDateYmd: string, frequencyDays: number): string {
  const safeDays = Math.max(1, Math.min(365, Math.round(frequencyDays)));
  return addDaysYmd(baseDateYmd, safeDays);
}

export interface SmartFollowUpItem {
  followUp: LeadFollowUp;
  lead: Lead;
}

export interface SmartFollowUpBuckets {
  hoje: SmartFollowUpItem[];
  atrasados: SmartFollowUpItem[];
  proximos: SmartFollowUpItem[];
  ativos: SmartFollowUpItem[];
  pausados: SmartFollowUpItem[];
  encerrados: SmartFollowUpItem[];
  overdueCount: number;
}

function compareByDateAndTime(a: SmartFollowUpItem, b: SmartFollowUpItem): number {
  if (a.followUp.proxima_data !== b.followUp.proxima_data) {
    return a.followUp.proxima_data.localeCompare(b.followUp.proxima_data);
  }
  const aTime = a.followUp.horario_preferencial
    ? formatTimeBR(a.followUp.horario_preferencial)
    : "99:99";
  const bTime = b.followUp.horario_preferencial
    ? formatTimeBR(b.followUp.horario_preferencial)
    : "99:99";
  if (aTime !== bTime) return aTime.localeCompare(bTime);
  return a.lead.nome.localeCompare(b.lead.nome, "pt-BR");
}

export function classifySmartFollowUps(
  followUps: LeadFollowUp[],
  leads: Lead[],
  todayRef?: Date,
): SmartFollowUpBuckets {
  const today = getDateStringInFortaleza(todayRef);
  const leadById = new Map(leads.map((l) => [l.id, l]));

  const hoje: SmartFollowUpItem[] = [];
  const atrasados: SmartFollowUpItem[] = [];
  const proximos: SmartFollowUpItem[] = [];
  const ativos: SmartFollowUpItem[] = [];
  const pausados: SmartFollowUpItem[] = [];
  const encerrados: SmartFollowUpItem[] = [];

  for (const followUp of followUps) {
    const lead = leadById.get(followUp.lead_id);
    if (!lead) continue;
    const entry: SmartFollowUpItem = { followUp, lead };

    if (followUp.status === "Pausado") {
      pausados.push(entry);
      continue;
    }
    if (followUp.status === "Encerrado") {
      encerrados.push(entry);
      continue;
    }

    ativos.push(entry);
    const diff = diffDaysYmd(today, followUp.proxima_data);
    if (diff === null) continue;
    if (diff < 0) atrasados.push(entry);
    else if (diff === 0) hoje.push(entry);
    else if (diff <= 7) proximos.push(entry);
  }

  hoje.sort(compareByDateAndTime);
  atrasados.sort(compareByDateAndTime);
  proximos.sort(compareByDateAndTime);
  ativos.sort(compareByDateAndTime);
  pausados.sort(compareByDateAndTime);
  encerrados.sort((a, b) =>
    (b.followUp.encerrado_em ?? b.followUp.updated_at).localeCompare(
      a.followUp.encerrado_em ?? a.followUp.updated_at,
    ),
  );

  return {
    hoje,
    atrasados,
    proximos,
    ativos,
    pausados,
    encerrados,
    overdueCount: atrasados.length,
  };
}

export function followUpsQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["lead-follow-ups", userId] as const,
    queryFn: async (): Promise<LeadFollowUp[]> => {
      const { data, error } = await supabase
        .from("lead_follow_ups")
        .select("*")
        .eq("user_id", userId)
        .order("proxima_data", { ascending: true });
      if (error) throw new Error("Não foi possível carregar os follow-ups.");
      return (data ?? []) as LeadFollowUp[];
    },
  });
}

export function followUpLogsQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["lead-follow-up-logs", userId] as const,
    queryFn: async (): Promise<LeadFollowUpLog[]> => {
      const { data, error } = await supabase
        .from("lead_follow_up_logs")
        .select("*")
        .eq("user_id", userId)
        .order("concluido_em", { ascending: false })
        .limit(100);
      if (error) throw new Error("Não foi possível carregar o histórico de follow-ups.");
      return (data ?? []) as LeadFollowUpLog[];
    },
  });
}

export async function saveLeadFollowUp(
  userId: string,
  leadId: string,
  existingId: string | null,
  input: FollowUpConfigInput,
): Promise<LeadFollowUp> {
  const parsed = followUpConfigSchema.parse(input);
  const payload = {
    tipo: parsed.tipo,
    data_inicio: parsed.data_inicio,
    frequencia_dias: parsed.frequencia_dias,
    horario_preferencial: parsed.horario_preferencial?.trim() || null,
    observacoes: parsed.observacoes,
    proxima_data: parsed.proxima_data,
    status: (parsed.ativo ? "Ativo" : "Pausado") as FollowUpStatus,
    encerrado_em: null,
  };

  if (existingId) {
    const { data, error } = await supabase
      .from("lead_follow_ups")
      .update(payload)
      .eq("id", existingId)
      .eq("user_id", userId)
      .select("*")
      .single();
    if (error) throw new Error("Não foi possível atualizar o follow-up.");
    return data as LeadFollowUp;
  }

  const { data, error } = await supabase
    .from("lead_follow_ups")
    .insert({
      user_id: userId,
      lead_id: leadId,
      ...payload,
    })
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível salvar o follow-up.");
  return data as LeadFollowUp;
}

export async function completeLeadFollowUp(
  userId: string,
  followUp: LeadFollowUp,
  input: FollowUpCompleteInput,
): Promise<LeadFollowUp> {
  const parsed = followUpCompleteSchema.parse(input);
  const today = getDateStringInFortaleza();
  const nextDate =
    followUp.status === "Ativo" ? computeNextFollowUpDate(today, followUp.frequencia_dias) : null;

  const { error: logError } = await supabase.from("lead_follow_up_logs").insert({
    user_id: userId,
    follow_up_id: followUp.id,
    lead_id: followUp.lead_id,
    resultado: parsed.resultado,
    observacoes: parsed.observacoes,
    proxima_data_gerada: nextDate,
  });
  if (logError) throw new Error("Não foi possível registrar o contato.");

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("lead_follow_ups")
    .update({
      proxima_data: nextDate ?? followUp.proxima_data,
      ultima_interacao_em: nowIso,
      ultimo_resultado: parsed.resultado,
      total_concluidos: followUp.total_concluidos + 1,
    })
    .eq("id", followUp.id)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível programar o próximo lembrete.");
  // Registrar o contato atualiza o lead: ele sobe para o topo da coluna.
  await touchLead(followUp.lead_id);
  return data as LeadFollowUp;
}

export async function postponeLeadFollowUp(
  userId: string,
  followUpId: string,
  nextDateYmd: string,
): Promise<LeadFollowUp> {
  const { data, error } = await supabase
    .from("lead_follow_ups")
    .update({ proxima_data: nextDateYmd })
    .eq("id", followUpId)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível adiar o follow-up.");
  return data as LeadFollowUp;
}

export async function setLeadFollowUpStatus(
  userId: string,
  followUpId: string,
  status: FollowUpStatus,
): Promise<LeadFollowUp> {
  const { data, error } = await supabase
    .from("lead_follow_ups")
    .update({
      status,
      encerrado_em: status === "Encerrado" ? new Date().toISOString() : null,
    })
    .eq("id", followUpId)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível alterar o status do follow-up.");
  return data as LeadFollowUp;
}

export async function closeActiveLeadFollowUps(userId: string, leadId: string): Promise<void> {
  const { error } = await supabase
    .from("lead_follow_ups")
    .update({
      status: "Encerrado",
      encerrado_em: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("lead_id", leadId)
    .in("status", ["Ativo", "Pausado"]);
  if (error) throw new Error("Não foi possível encerrar o acompanhamento.");
}
