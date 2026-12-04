import { z } from "zod";
import {
  diffDaysYmd,
  getDateStringInFortaleza,
  type Lead,
  type LeadNote,
} from "./crm-types";
import { isActiveLead } from "./crm-dashboard";

export const SEM_CONTATO_DIAS = 7;

export const AGENDA_TYPES = ["Tarefa", "Visita"] as const;
export type AgendaType = (typeof AGENDA_TYPES)[number];

export const AGENDA_STATUSES = ["Pendente", "Concluída", "Cancelada"] as const;
export type AgendaStatus = (typeof AGENDA_STATUSES)[number];

export const LEAD_ACTIVITY_TYPES = [
  "lead_criado",
  "mudanca_etapa",
  "mudanca_credito",
  "tarefa_criada",
  "tarefa_concluida",
  "visita_agendada",
  "visita_realizada",
  "visita_cancelada",
  "documento_recebido",
  "documento_conferido",
  "imovel_apresentado",
] as const;
export type LeadActivityType = (typeof LEAD_ACTIVITY_TYPES)[number];

export interface AgendaItem {
  id: string;
  user_id: string;
  lead_id: string | null;
  tipo: AgendaType;
  titulo: string;
  descricao: string;
  data_agenda: string; // YYYY-MM-DD
  hora: string | null; // HH:MM ou HH:MM:SS
  local: string | null;
  status: AgendaStatus;
  concluido_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadActivity {
  id: string;
  user_id: string;
  lead_id: string;
  tipo: LeadActivityType;
  descricao: string;
  created_at: string;
}

export const agendaItemCreateSchema = z
  .object({
    tipo: z.enum(AGENDA_TYPES),
    titulo: z
      .string()
      .trim()
      .min(1, "Informe o título.")
      .max(200, "Título muito longo (máximo 200 caracteres)."),
    descricao: z.string().trim().max(2000, "Descrição muito longa.").optional(),
    data_agenda: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida."),
    hora: z
      .string()
      .trim()
      .regex(/^(\d{2}:\d{2}(:\d{2})?)?$/, "Informe um horário válido.")
      .nullable()
      .optional(),
    local: z.string().trim().max(200, "Local muito longo.").nullable().optional(),
    lead_id: z.string().uuid().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.tipo === "Visita" && !data.hora?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["hora"],
        message: "Informe o horário da visita.",
      });
    }
  });

export function formatTimeBR(hora: string | null | undefined): string {
  if (!hora) return "";
  const match = /^(\d{2}:\d{2})/.exec(hora.trim());
  return match ? match[1]! : hora;
}

export type AgendaEntry =
  | {
      kind: "retorno";
      id: string;
      lead: Lead;
      date: string;
      time: null;
    }
  | {
      kind: "agenda";
      id: string;
      item: AgendaItem;
      lead: Lead | null;
      date: string;
      time: string | null;
    };

export interface StaleLeadEntry {
  lead: Lead;
  daysWithoutContact: number;
}

export interface AgendaBuckets {
  atrasados: AgendaEntry[];
  hoje: AgendaEntry[];
  proximos: AgendaEntry[];
  semContato: StaleLeadEntry[];
  overdueCount: number;
}

function compareAgendaEntries(a: AgendaEntry, b: AgendaEntry): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  const aTime = a.time ? formatTimeBR(a.time) : "99:99";
  const bTime = b.time ? formatTimeBR(b.time) : "99:99";
  if (aTime !== bTime) return aTime.localeCompare(bTime);
  const aLabel = a.kind === "retorno" ? a.lead.nome : a.item.titulo;
  const bLabel = b.kind === "retorno" ? b.lead.nome : b.item.titulo;
  return aLabel.localeCompare(bLabel, "pt-BR");
}

export function classifyAgenda(
  leads: Lead[],
  agendaItems: AgendaItem[],
  lastNoteByLead: Record<string, string>,
  todayRef?: Date,
): AgendaBuckets {
  const today = getDateStringInFortaleza(todayRef);
  const leadById = new Map(leads.map((l) => [l.id, l]));

  const atrasados: AgendaEntry[] = [];
  const hoje: AgendaEntry[] = [];
  const proximos: AgendaEntry[] = [];
  const semContato: StaleLeadEntry[] = [];

  for (const lead of leads) {
    if (
      lead.proximo_contato &&
      lead.status !== "Venda realizada" &&
      lead.status !== "Sem interesse" &&
      lead.status !== "Lista"
    ) {
      const diff = diffDaysYmd(today, lead.proximo_contato);
      if (diff !== null) {
        const entry: AgendaEntry = {
          kind: "retorno",
          id: `retorno-${lead.id}`,
          lead,
          date: lead.proximo_contato,
          time: null,
        };
        if (diff < 0) atrasados.push(entry);
        else if (diff === 0) hoje.push(entry);
        else if (diff <= 7) proximos.push(entry);
      }
    }

    if (isActiveLead(lead)) {
      const refIso = lastNoteByLead[lead.id] ?? lead.created_at;
      const refDate = new Date(refIso);
      if (!Number.isNaN(refDate.getTime())) {
        const refYmd = getDateStringInFortaleza(refDate);
        const days = diffDaysYmd(refYmd, today);
        if (days !== null && days >= SEM_CONTATO_DIAS) {
          semContato.push({ lead, daysWithoutContact: days });
        }
      }
    }
  }

  for (const item of agendaItems) {
    if (item.status !== "Pendente") continue;
    const diff = diffDaysYmd(today, item.data_agenda);
    if (diff === null) continue;
    const entry: AgendaEntry = {
      kind: "agenda",
      id: `agenda-${item.id}`,
      item,
      lead: item.lead_id ? (leadById.get(item.lead_id) ?? null) : null,
      date: item.data_agenda,
      time: item.hora,
    };
    if (diff < 0) atrasados.push(entry);
    else if (diff === 0) hoje.push(entry);
    else if (diff <= 7) proximos.push(entry);
  }

  atrasados.sort(compareAgendaEntries);
  hoje.sort(compareAgendaEntries);
  proximos.sort(compareAgendaEntries);
  semContato.sort(
    (a, b) =>
      b.daysWithoutContact - a.daysWithoutContact ||
      a.lead.nome.localeCompare(b.lead.nome, "pt-BR"),
  );

  return {
    atrasados,
    hoje,
    proximos,
    semContato,
    overdueCount: atrasados.length,
  };
}

export type TimelineEntry =
  | { kind: "note"; id: string; created_at: string; note: LeadNote }
  | { kind: "activity"; id: string; created_at: string; activity: LeadActivity };

export function buildLeadTimeline(notes: LeadNote[], activities: LeadActivity[]): TimelineEntry[] {
  const entries: TimelineEntry[] = [
    ...notes.map((note) => ({
      kind: "note" as const,
      id: `note-${note.id}`,
      created_at: note.created_at,
      note,
    })),
    ...activities.map((activity) => ({
      kind: "activity" as const,
      id: `activity-${activity.id}`,
      created_at: activity.created_at,
      activity,
    })),
  ];

  entries.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return entries;
}