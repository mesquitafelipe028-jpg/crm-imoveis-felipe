import {
  LEAD_STATUSES,
  addDaysYmd,
  diffDaysYmd,
  getDateStringInFortaleza,
  type Lead,
  type LeadStatus,
} from "./crm-types";
import { formatTimeBR, type AgendaItem } from "./crm-agenda";
import type { LeadFollowUp } from "./crm-followups";

export const ANALISE_PARADA_DIAS = 5;

export const ACTIVE_LEAD_STATUSES: readonly LeadStatus[] = [
  "Novo cliente",
  "1 contato",
  "Em atendimento",
  "Em análise",
  "Aprovado",
  "Reprovado",
  "Remarketing",
] as const;

export const IN_PROGRESS_LEAD_STATUSES: readonly LeadStatus[] = [
  "1 contato",
  "Em atendimento",
  "Em análise",
  "Aprovado",
  "Reprovado",
] as const;

export function isActiveLeadStatus(status: LeadStatus): boolean {
  return ACTIVE_LEAD_STATUSES.includes(status);
}

export function isActiveLead(lead: Pick<Lead, "status">): boolean {
  return isActiveLeadStatus(lead.status);
}

export interface DashboardMetrics {
  totalClientes: number;
  novosLeads: number;
  emAtendimento: number;
  retornosPendentes: number;
  analisesCredito: number;
  propostas: number;
  vendasConcluidas: number;
}

export function computeDashboardMetrics(leads: Lead[], todayRef?: Date): DashboardMetrics {
  const today = getDateStringInFortaleza(todayRef);
  let novosLeads = 0;
  let emAtendimento = 0;
  let retornosPendentes = 0;
  let analisesCredito = 0;
  let propostas = 0;
  let vendasConcluidas = 0;

  for (const lead of leads) {
    if (lead.status === "Novo cliente") novosLeads++;
    if (IN_PROGRESS_LEAD_STATUSES.includes(lead.status)) emAtendimento++;
    if (lead.status === "Aprovado") propostas++;
    if (lead.status === "Venda realizada") vendasConcluidas++;

    if (isActiveLead(lead)) {
      if (lead.proximo_contato) {
        const diff = diffDaysYmd(today, lead.proximo_contato);
        if (diff !== null && diff <= 0) {
          retornosPendentes++;
        }
      }
      if (
        lead.credito_status === "Em análise" ||
        lead.credito_status === "Pendente" ||
        lead.credito_status === "Enviada"
      ) {
        analisesCredito++;
      }
    }
  }

  return {
    totalClientes: leads.length,
    novosLeads,
    emAtendimento,
    retornosPendentes,
    analisesCredito,
    propostas,
    vendasConcluidas,
  };
}

export interface StageChartPoint {
  status: LeadStatus;
  count: number;
}

export function computeLeadsByStage(leads: Lead[]): StageChartPoint[] {
  const counts = new Map<LeadStatus, number>();
  for (const status of LEAD_STATUSES) counts.set(status, 0);
  for (const lead of leads) {
    counts.set(lead.status, (counts.get(lead.status) ?? 0) + 1);
  }
  return LEAD_STATUSES.map((status) => ({ status, count: counts.get(status) ?? 0 }));
}

export interface OriginChartPoint {
  origem: string;
  count: number;
}

export function computeLeadsByOrigin(leads: Lead[]): OriginChartPoint[] {
  const counts = new Map<string, number>();
  for (const lead of leads) {
    const key = lead.origem.trim() || "Outro";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([origem, count]) => ({ origem, count }))
    .sort((a, b) => b.count - a.count || a.origem.localeCompare(b.origem, "pt-BR"));
}

export interface WeeklyLeadsPoint {
  weekStart: string; // YYYY-MM-DD (Monday)
  label: string; // dd/mm
  count: number;
}

export function getMondayYmd(ymd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return ymd;
  const utcDay = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
  // Sunday = 0 -> offset 6; Monday = 1 -> offset 0; ... Saturday = 6 -> offset 5
  const offsetToMonday = (utcDay + 6) % 7;
  return addDaysYmd(ymd, -offsetToMonday);
}

export function computeNewLeadsByWeek(
  leads: Lead[],
  weeks = 8,
  todayRef?: Date,
): WeeklyLeadsPoint[] {
  const todayYmd = getDateStringInFortaleza(todayRef);
  const currentMonday = getMondayYmd(todayYmd);
  const buckets: WeeklyLeadsPoint[] = [];
  const indexByWeek = new Map<string, number>();

  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = addDaysYmd(currentMonday, -i * 7);
    const label = `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)}`;
    indexByWeek.set(weekStart, buckets.length);
    buckets.push({ weekStart, label, count: 0 });
  }

  for (const lead of leads) {
    const createdDate = new Date(lead.created_at);
    if (Number.isNaN(createdDate.getTime())) continue;
    const createdYmd = getDateStringInFortaleza(createdDate);
    const weekStart = getMondayYmd(createdYmd);
    const idx = indexByWeek.get(weekStart);
    if (idx !== undefined) {
      buckets[idx]!.count += 1;
    }
  }

  return buckets;
}

export type PriorityReason =
  | "atrasado"
  | "hoje"
  | "analise_parada"
  | "sem_proximo_passo"
  | "reativar";

export interface PriorityItem {
  lead: Lead;
  reason: PriorityReason;
  badge: string;
  urgencyRank: number;
  sortDays: number;
}

export function computeTodayPriorities(leads: Lead[], todayRef?: Date): PriorityItem[] {
  const today = getDateStringInFortaleza(todayRef);
  const items: PriorityItem[] = [];

  for (const lead of leads) {
    if (isActiveLead(lead)) {
      if (lead.proximo_contato) {
        const diff = diffDaysYmd(today, lead.proximo_contato);
        if (diff !== null && diff < 0) {
          const overdueDays = Math.abs(diff);
          items.push({
            lead,
            reason: "atrasado",
            badge: overdueDays === 1 ? "Atrasado há 1 dia" : `Atrasado há ${overdueDays} dias`,
            urgencyRank: 1,
            sortDays: overdueDays,
          });
          continue;
        }
        if (diff === 0) {
          items.push({
            lead,
            reason: "hoje",
            badge: "Hoje",
            urgencyRank: 2,
            sortDays: 0,
          });
          continue;
        }
      }

      if (
        (lead.credito_status === "Em análise" ||
          lead.credito_status === "Pendente" ||
          lead.credito_status === "Enviada") &&
        lead.credito_data_envio
      ) {
        const elapsed = diffDaysYmd(lead.credito_data_envio, today);
        if (elapsed !== null && elapsed > ANALISE_PARADA_DIAS) {
          items.push({
            lead,
            reason: "analise_parada",
            badge: `Análise parada há ${elapsed} dias`,
            urgencyRank: 3,
            sortDays: elapsed,
          });
          continue;
        }
      }

      if (lead.status === "Remarketing" && lead.data_reativacao) {
        const diff = diffDaysYmd(today, lead.data_reativacao);
        if (diff !== null && diff <= 0) {
          items.push({
            lead,
            reason: "reativar",
            badge: "Reativar",
            urgencyRank: 5,
            sortDays: Math.abs(diff),
          });
        }
        continue;
      }

      if (!lead.proximo_contato) {
        items.push({
          lead,
          reason: "sem_proximo_passo",
          badge: "Sem próximo passo",
          urgencyRank: 4,
          sortDays: 0,
        });
      }
      continue;
    }
  }

  items.sort((a, b) => {
    if (a.urgencyRank !== b.urgencyRank) return a.urgencyRank - b.urgencyRank;
    if (a.sortDays !== b.sortDays) return b.sortDays - a.sortDays;
    return a.lead.nome.localeCompare(b.lead.nome, "pt-BR");
  });

  return items;
}

export type ReminderKind = "visita" | "tarefa" | "followup";

export interface DashboardReminder {
  id: string;
  kind: ReminderKind;
  kindLabel: string;
  title: string;
  lead: Lead | null;
  dateYmd: string;
  timeLabel: string;
  isOverdue: boolean;
  overdueDays: number;
  badge: string;
}

export function computeDashboardReminders(
  agendaItems: AgendaItem[],
  followUps: LeadFollowUp[],
  leads: Lead[],
  todayRef?: Date,
): DashboardReminder[] {
  const today = getDateStringInFortaleza(todayRef);
  const leadById = new Map(leads.map((l) => [l.id, l]));
  const reminders: DashboardReminder[] = [];

  for (const item of agendaItems) {
    if (item.status !== "Pendente") continue;
    const diff = diffDaysYmd(today, item.data_agenda);
    if (diff === null || diff > 0) continue;

    const isOverdue = diff < 0;
    const overdueDays = isOverdue ? Math.abs(diff) : 0;
    reminders.push({
      id: `agenda-${item.id}`,
      kind: item.tipo === "Visita" ? "visita" : "tarefa",
      kindLabel: item.tipo,
      title: item.titulo,
      lead: item.lead_id ? (leadById.get(item.lead_id) ?? null) : null,
      dateYmd: item.data_agenda,
      timeLabel: formatTimeBR(item.hora),
      isOverdue,
      overdueDays,
      badge: isOverdue
        ? overdueDays === 1
          ? "Atrasado há 1 dia"
          : `Atrasado há ${overdueDays} dias`
        : "Hoje",
    });
  }

  for (const fu of followUps) {
    if (fu.status !== "Ativo") continue;
    const lead = leadById.get(fu.lead_id);
    if (!lead) continue;
    const diff = diffDaysYmd(today, fu.proxima_data);
    if (diff === null || diff > 0) continue;

    const isOverdue = diff < 0;
    const overdueDays = isOverdue ? Math.abs(diff) : 0;
    reminders.push({
      id: `followup-${fu.id}`,
      kind: "followup",
      kindLabel: "Follow-up",
      title: fu.tipo,
      lead,
      dateYmd: fu.proxima_data,
      timeLabel: formatTimeBR(fu.horario_preferencial),
      isOverdue,
      overdueDays,
      badge: isOverdue
        ? overdueDays === 1
          ? "Atrasado há 1 dia"
          : `Atrasado há ${overdueDays} dias`
        : "Hoje",
    });
  }

  reminders.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.dateYmd !== b.dateYmd) return a.dateYmd.localeCompare(b.dateYmd);
    if (a.timeLabel !== b.timeLabel) {
      if (!a.timeLabel) return 1;
      if (!b.timeLabel) return -1;
      return a.timeLabel.localeCompare(b.timeLabel);
    }
    const nameA = a.lead?.nome ?? a.title;
    const nameB = b.lead?.nome ?? b.title;
    return nameA.localeCompare(nameB, "pt-BR");
  });

  return reminders;
}