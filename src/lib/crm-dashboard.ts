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
  "Remarketing",
] as const;

export const IN_PROGRESS_LEAD_STATUSES: readonly LeadStatus[] = [
  "1 contato",
  "Em atendimento",
  "Em análise",
  "Aprovado",
] as const;

// "Reprovado" não entra em nenhuma das duas listas acima: o crédito foi
// negado e o lead saiu do atendimento ativo, então ele não conta como
// em andamento em nenhuma contagem do painel.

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
  const utcDay = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  ).getUTCDay();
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
  "atrasado" | "hoje" | "analise_parada" | "sem_proximo_passo" | "reativar";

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
export const MONTHLY_SALES_GOAL = 2;

export interface MonthlyGoal {
  monthKey: string; // YYYY-MM
  monthLabel: string; // ex.: "dezembro de 2026"
  sales: number;
  goal: number;
  remaining: number;
  reached: boolean;
  progress: number; // 0..1, limitado para a barra de progresso
}

function getMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month! - 1, 1)));
  return label;
}

/**
 * Vendas fechadas no mês atual vs. meta de 2.
 *
 * Aproximação: o banco não guarda a data da venda, então conta os leads em
 * "Venda realizada" cuja última atualização (updated_at) caiu no mês atual,
 * em America/Fortaleza. Se um lead vendido em outro mês tiver a ficha
 * atualizada neste mês, ele conta aqui — e uma venda deste mês cuja ficha
 * só for atualizada depois não aparece até lá.
 */
export function computeMonthlyGoal(leads: Lead[], todayRef?: Date): MonthlyGoal {
  const todayYmd = getDateStringInFortaleza(todayRef);
  const monthKey = todayYmd.slice(0, 7);
  let sales = 0;
  for (const lead of leads) {
    if (lead.status !== "Venda realizada") continue;
    const updated = new Date(lead.updated_at);
    if (Number.isNaN(updated.getTime())) continue;
    if (getDateStringInFortaleza(updated).slice(0, 7) === monthKey) {
      sales++;
    }
  }
  return {
    monthKey,
    monthLabel: getMonthLabel(monthKey),
    sales,
    goal: MONTHLY_SALES_GOAL,
    remaining: Math.max(0, MONTHLY_SALES_GOAL - sales),
    reached: sales >= MONTHLY_SALES_GOAL,
    progress: Math.min(1, sales / MONTHLY_SALES_GOAL),
  };
}

/**
 * Etapas do funil principal, na ordem. Etapas laterais (Reprovado,
 * Remarketing, Sem interesse e Lista) ficam fora: um lead nelas saiu do
 * fluxo principal e não conta como tendo avançado para a próxima etapa.
 */
export const MAIN_FUNNEL_STAGES: readonly LeadStatus[] = [
  "Novo cliente",
  "1 contato",
  "Em atendimento",
  "Em análise",
  "Aprovado",
  "Venda realizada",
] as const;

export interface StageConversionPoint {
  from: LeadStatus;
  to: LeadStatus;
  enteredFrom: number;
  enteredTo: number;
  /** null quando ninguém entrou na etapa de origem. */
  rate: number | null;
}

export interface StageConversion {
  points: StageConversionPoint[];
  totalEntered: number;
  totalSales: number;
  /** Conversão total Novo cliente -> Venda realizada; null sem entradas. */
  overallRate: number | null;
}

/**
 * Conversão por etapa a partir de um retrato do funil (não há histórico de
 * mudança de etapa no banco): um lead hoje numa etapa conta como tendo
 * entrado nela e em todas as anteriores do funil principal. Ex.: um lead
 * "Aprovado" conta como entrada em Novo cliente, 1 contato, Em atendimento,
 * Em análise e Aprovado.
 */
export function computeStageConversion(leads: Lead[]): StageConversion {
  const counts = new Map<LeadStatus, number>();
  for (const status of MAIN_FUNNEL_STAGES) counts.set(status, 0);
  for (const lead of leads) {
    if (counts.has(lead.status)) {
      counts.set(lead.status, (counts.get(lead.status) ?? 0) + 1);
    }
  }

  const entered: number[] = [];
  let running = 0;
  for (let i = MAIN_FUNNEL_STAGES.length - 1; i >= 0; i--) {
    running += counts.get(MAIN_FUNNEL_STAGES[i]!) ?? 0;
    entered[i] = running;
  }

  const points: StageConversionPoint[] = [];
  for (let i = 0; i < MAIN_FUNNEL_STAGES.length - 1; i++) {
    const enteredFrom = entered[i]!;
    const enteredTo = entered[i + 1]!;
    points.push({
      from: MAIN_FUNNEL_STAGES[i]!,
      to: MAIN_FUNNEL_STAGES[i + 1]!,
      enteredFrom,
      enteredTo,
      rate: enteredFrom === 0 ? null : enteredTo / enteredFrom,
    });
  }

  const totalEntered = entered[0] ?? 0;
  const totalSales = entered[MAIN_FUNNEL_STAGES.length - 1] ?? 0;
  return {
    points,
    totalEntered,
    totalSales,
    overallRate: totalEntered === 0 ? null : totalSales / totalEntered,
  };
}

export interface OriginConversionPoint {
  origem: string;
  total: number;
  sales: number;
  /** Vendas / total de leads da origem. */
  rate: number;
}

export function computeConversionByOrigin(leads: Lead[]): OriginConversionPoint[] {
  const byOrigin = new Map<string, { total: number; sales: number }>();
  for (const lead of leads) {
    const key = lead.origem.trim() || "Outro";
    const entry = byOrigin.get(key) ?? { total: 0, sales: 0 };
    entry.total++;
    if (lead.status === "Venda realizada") entry.sales++;
    byOrigin.set(key, entry);
  }
  return Array.from(byOrigin.entries())
    .map(([origem, { total, sales }]) => ({
      origem,
      total,
      sales,
      rate: total === 0 ? 0 : sales / total,
    }))
    .sort(
      (a, b) => b.sales - a.sales || b.total - a.total || a.origem.localeCompare(b.origem, "pt-BR"),
    );
}

function getDaysSinceUpdatedAt(lead: Lead, todayYmd: string): number | null {
  const updated = new Date(lead.updated_at);
  if (Number.isNaN(updated.getTime())) return null;
  const diff = diffDaysYmd(getDateStringInFortaleza(updated), todayYmd);
  if (diff === null) return null;
  return Math.max(0, diff);
}

export interface StalledLeadItem {
  lead: Lead;
  daysStalled: number;
}

export interface StageStalledPoint {
  status: LeadStatus;
  count: number;
  /** Média de dias parado dos leads da etapa; null quando não há leads. */
  avgDaysStalled: number | null;
}

/**
 * Tempo parado por etapa e leads parados há mais tempo.
 *
 * Aproximação: o banco não guarda a data de entrada em cada etapa, então
 * "parado há X dias" é o tempo desde a última atualização da ficha do lead
 * (updated_at), em America/Fortaleza. Só entram leads em atendimento ativo
 * — Reprovado, Sem interesse, Venda realizada e Lista ficam fora.
 */
export function computeStalledByStage(leads: Lead[], todayRef?: Date): StageStalledPoint[] {
  const todayYmd = getDateStringInFortaleza(todayRef);
  const sums = new Map<LeadStatus, { count: number; totalDays: number }>();
  for (const status of LEAD_STATUSES) sums.set(status, { count: 0, totalDays: 0 });
  for (const lead of leads) {
    if (!isActiveLead(lead)) continue;
    const days = getDaysSinceUpdatedAt(lead, todayYmd);
    if (days === null) continue;
    const entry = sums.get(lead.status)!;
    entry.count++;
    entry.totalDays += days;
  }
  return LEAD_STATUSES.map((status) => {
    const entry = sums.get(status)!;
    return {
      status,
      count: entry.count,
      avgDaysStalled: entry.count === 0 ? null : entry.totalDays / entry.count,
    };
  });
}

export function computeStalledLeads(leads: Lead[], limit = 5, todayRef?: Date): StalledLeadItem[] {
  const todayYmd = getDateStringInFortaleza(todayRef);
  const items: StalledLeadItem[] = [];
  for (const lead of leads) {
    if (!isActiveLead(lead)) continue;
    const days = getDaysSinceUpdatedAt(lead, todayYmd);
    if (days === null) continue;
    items.push({ lead, daysStalled: days });
  }
  items.sort(
    (a, b) => b.daysStalled - a.daysStalled || a.lead.nome.localeCompare(b.lead.nome, "pt-BR"),
  );
  return items.slice(0, limit);
}
