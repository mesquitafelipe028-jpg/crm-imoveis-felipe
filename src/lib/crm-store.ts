import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import {
  DOCUMENT_STATUSES,
  LEAD_TEMPERATURES,
  migrateLegacyCreditStatus,
  migrateLegacyLeadStatus,
  type CreditStatus,
  type DocumentStatus,
  type Lead,
  type LeadDocument,
  type LeadDocumentKey,
  type LeadNote,
  type LeadStatus,
  type LeadTemperature,
} from "./crm-types";
import type { Database } from "@/integrations/supabase/types";
import {
  AGENDA_STATUSES,
  AGENDA_TYPES,
  LEAD_ACTIVITY_TYPES,
  type AgendaItem,
  type AgendaStatus,
  type AgendaType,
  type LeadActivity,
} from "./crm-agenda";

type LeadRow = Database["public"]["Tables"]["leads"]["Row"];
type LeadDocumentRow = Database["public"]["Tables"]["lead_documents"]["Row"];
type AgendaRow = Database["public"]["Tables"]["agenda_items"]["Row"];
type ActivityRow = Database["public"]["Tables"]["lead_activities"]["Row"];
export interface LeadInput {
  nome: string;
  telefone: string;
  origem: string;
  observacoes?: string;
  proximo_contato?: string;
}
function toLead(row: LeadRow): Lead {
  return {
    ...row,
    status: migrateLegacyLeadStatus(row.status),
    credito_status: migrateLegacyCreditStatus(row.credito_status),
    temperatura: row.temperatura
      ? z.enum(LEAD_TEMPERATURES).catch("Morno").parse(row.temperatura)
      : null,
    tipos_imovel: row.tipos_imovel ?? [],
    caracteristicas_desejadas: row.caracteristicas_desejadas ?? [],
    empreendimentos_apresentados: row.empreendimentos_apresentados ?? [],
  };
}

function toLeadDocument(row: LeadDocumentRow): LeadDocument {
  return {
    ...row,
    doc_key: row.doc_key as LeadDocumentKey,
    status: z.enum(DOCUMENT_STATUSES).catch("Pendente").parse(row.status),
  };
}
/**
 * Ordem do funil: lead atualizado mais recentemente primeiro.
 * É o que faz um lead criado, movido de etapa ou atualizado subir para o
 * topo da coluna dele. Desempate por created_at (mais recente primeiro) e
 * por id, para a ordem ser determinística. Não altera o array recebido.
 */
export function sortLeadsByUpdatedAt(leads: Lead[]): Lead[] {
  return [...leads].sort((a, b) => {
    const byUpdated = b.updated_at.localeCompare(a.updated_at);
    if (byUpdated !== 0) return byUpdated;
    const byCreated = b.created_at.localeCompare(a.created_at);
    if (byCreated !== 0) return byCreated;
    return a.id.localeCompare(b.id);
  });
}
export async function listLeads(userId: string): Promise<Lead[]> {
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error("Não foi possível carregar seus leads. Tente novamente.");
  return sortLeadsByUpdatedAt(data.map(toLead));
}
export async function getLeadById(userId: string, leadId: string): Promise<Lead | null> {
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("user_id", userId)
    .eq("id", leadId)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar este lead. Tente novamente.");
  return data ? toLead(data) : null;
}
export async function createLead(input: LeadInput): Promise<Lead> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("leads")
    .insert({
      nome: input.nome.trim(),
      telefone: input.telefone.trim(),
      origem: input.origem.trim(),
      observacoes: input.observacoes?.trim() ?? "",
      proximo_contato: input.proximo_contato || null,
      updated_at: now,
    })
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível cadastrar o lead. Tente novamente.");
  return toLead(data);
}

export interface BatchLeadInput {
  nome: string;
  telefone: string;
  origem: string;
  status: LeadStatus;
  empreendimento?: string | null;
}

export async function createLeadsBatch(inputs: BatchLeadInput[]): Promise<Lead[]> {
  if (inputs.length === 0) return [];
  const now = new Date().toISOString();
  const rows = inputs.map((item) => ({
    nome: item.nome.trim(),
    telefone: item.telefone.trim(),
    origem: item.origem.trim(),
    status: item.status,
    empreendimento: item.empreendimento?.trim() || null,
    observacoes: "",
    proximo_contato: null,
    updated_at: now,
  }));
  const { data, error } = await supabase.from("leads").insert(rows).select("*");
  if (error) throw new Error("Não foi possível importar os contatos. Tente novamente.");
  return data.map(toLead);
}
export async function updateLead(
  userId: string,
  leadId: string,
  patch: Partial<{
    nome: string;
    telefone: string;
    email: string | null;
    profissao: string | null;
    cidade: string | null;
    bairro: string | null;
    origem: string;
    status: LeadStatus;
    observacoes: string;
    lembrete: string;
    proximo_contato: string | null;
    empreendimento: string | null;
    renda_familiar: number | null;
    composicao_renda: string | null;
    tipo_renda: string | null;
    tempo_trabalho: string | null;
    possui_fgts: boolean | null;
    entrada_disponivel: number | null;
    possui_entrada: boolean | null;
    fgts: number | null;
    possui_dependentes: boolean | null;
    possui_imovel_nome: boolean | null;
    interesse_mcmv: boolean | null;
    regiao_desejada: string | null;
    bairros_desejados: string | null;
    tipo_imovel: string | null;
    tipos_imovel: string[];
    quartos: number | null;
    valor_minimo: number | null;
    valor_maximo: number | null;
    situacao_imovel: string | null;
    vaga_garagem: string | null;
    caracteristicas_desejadas: string[];
    empreendimentos_apresentados: string[];
    valor_oportunidade: number | null;
    valor_imovel: number | null;
    entrada_estimada: number | null;
    valor_financiado_estimado: number | null;
    previsao_fechamento: string | null;
    temperatura: LeadTemperature | null;
    documentacao_observacoes: string;
    credito_status: CreditStatus;
    credito_banco: string | null;
    credito_data_envio: string | null;
    credito_pendencia: string;
    credito_resultado: string | null;
    credito_valor_aprovado: number | null;
    credito_observacoes: string;
    motivo_perda: string | null;
    data_reativacao: string | null;
  }>,
): Promise<Lead> {
  // Grava updated_at explicitamente: é o campo que ordena o funil, e não
  // dá para depender de trigger no banco para ele mudar em toda edição
  // (mover de etapa, editar a ficha, adiar contato). Assim o lead editado
  // sobe para o topo da coluna dele.
  const { data, error } = await supabase
    .from("leads")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("id", leadId)
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível salvar o lead. Tente novamente.");
  return toLead(data);
}
/**
 * Marca um lead como atualizado agora, para ele subir ao topo da coluna.
 * Usado quando o contato é registrado em outra tabela (anotação, follow-up
 * concluído), que por si só não altera a linha do lead. É best-effort:
 * se o toque falhar, o registro principal (anotação/follow-up) já foi salvo
 * e não deve ser desfeito por causa da ordenação.
 */
export async function touchLead(leadId: string): Promise<void> {
  try {
    await supabase.from("leads").update({ updated_at: new Date().toISOString() }).eq("id", leadId);
  } catch {
    // Ordenação é cosmética: nunca derruba o salvamento do contato.
  }
}
export async function deleteLead(userId: string, leadId: string): Promise<void> {
  const { data, error } = await supabase
    .from("leads")
    .delete()
    .eq("user_id", userId)
    .eq("id", leadId)
    .select("id");
  if (error || !data?.length) throw new Error("Não foi possível excluir o lead. Tente novamente.");
}
export async function listLeadNotes(userId: string, leadId: string): Promise<LeadNote[]> {
  const { data, error } = await supabase
    .from("lead_notes")
    .select("*")
    .eq("user_id", userId)
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Não foi possível carregar o histórico de anotações.");
  return data;
}
export async function listLatestNoteByLead(userId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from("lead_notes")
    .select("lead_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Não foi possível carregar o último contato dos leads.");
  const latest: Record<string, string> = {};
  for (const row of data) {
    if (!latest[row.lead_id]) latest[row.lead_id] = row.created_at;
  }
  return latest;
}
export async function createLeadNote(leadId: string, texto: string): Promise<LeadNote> {
  const { data, error } = await supabase
    .from("lead_notes")
    .insert({ lead_id: leadId, texto: texto.trim() })
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível salvar a anotação. Tente novamente.");
  // Registrar o contato atualiza o lead: ele sobe para o topo da coluna.
  await touchLead(leadId);
  return data;
}
export async function deleteLeadNote(userId: string, noteId: string): Promise<void> {
  const { data, error } = await supabase
    .from("lead_notes")
    .delete()
    .eq("user_id", userId)
    .eq("id", noteId)
    .select("id");
  if (error || !data?.length)
    throw new Error("Não foi possível excluir a anotação. Tente novamente.");
}

function toAgendaItem(row: AgendaRow): AgendaItem {
  return {
    ...row,
    tipo: z.enum(AGENDA_TYPES).catch("Tarefa").parse(row.tipo),
    status: z.enum(AGENDA_STATUSES).catch("Pendente").parse(row.status),
  };
}

function toLeadActivity(row: ActivityRow): LeadActivity {
  return {
    ...row,
    tipo: z.enum(LEAD_ACTIVITY_TYPES).catch("lead_criado").parse(row.tipo),
  };
}

export interface AgendaItemInput {
  tipo: AgendaType;
  titulo: string;
  descricao?: string;
  data_agenda: string;
  hora?: string | null;
  local?: string | null;
  lead_id?: string | null;
}

export async function listAgendaItems(userId: string): Promise<AgendaItem[]> {
  const { data, error } = await supabase
    .from("agenda_items")
    .select("*")
    .eq("user_id", userId)
    .order("data_agenda", { ascending: true });
  if (error) throw new Error("Não foi possível carregar a agenda. Tente novamente.");
  return data.map(toAgendaItem);
}

export async function listLeadAgendaItems(userId: string, leadId: string): Promise<AgendaItem[]> {
  const { data, error } = await supabase
    .from("agenda_items")
    .select("*")
    .eq("user_id", userId)
    .eq("lead_id", leadId)
    .order("data_agenda", { ascending: true });
  if (error) throw new Error("Não foi possível carregar a agenda do cliente.");
  return data.map(toAgendaItem);
}

export async function createAgendaItem(input: AgendaItemInput): Promise<AgendaItem> {
  const { data, error } = await supabase
    .from("agenda_items")
    .insert({
      tipo: input.tipo,
      titulo: input.titulo.trim(),
      descricao: input.descricao?.trim() ?? "",
      data_agenda: input.data_agenda,
      hora: input.hora?.trim() || null,
      local: input.local?.trim() || null,
      lead_id: input.lead_id || null,
    })
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível salvar o agendamento. Tente novamente.");
  return toAgendaItem(data);
}

export async function updateAgendaItem(
  userId: string,
  itemId: string,
  patch: Partial<{
    titulo: string;
    descricao: string;
    data_agenda: string;
    hora: string | null;
    local: string | null;
    status: AgendaStatus;
    concluido_em: string | null;
  }>,
): Promise<AgendaItem> {
  const { data, error } = await supabase
    .from("agenda_items")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", itemId)
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível atualizar o agendamento. Tente novamente.");
  return toAgendaItem(data);
}

export async function deleteAgendaItem(userId: string, itemId: string): Promise<void> {
  const { data, error } = await supabase
    .from("agenda_items")
    .delete()
    .eq("user_id", userId)
    .eq("id", itemId)
    .select("id");
  if (error || !data?.length) throw new Error("Não foi possível excluir o agendamento.");
}

export async function listLeadActivities(userId: string, leadId: string): Promise<LeadActivity[]> {
  const { data, error } = await supabase
    .from("lead_activities")
    .select("*")
    .eq("user_id", userId)
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Não foi possível carregar as atividades do cliente.");
  return data.map(toLeadActivity);
}

export async function listLeadDocuments(userId: string, leadId: string): Promise<LeadDocument[]> {
  const { data, error } = await supabase
    .from("lead_documents")
    .select("*")
    .eq("user_id", userId)
    .eq("lead_id", leadId);
  if (error) throw new Error("Não foi possível carregar os documentos do cliente.");
  return data.map(toLeadDocument);
}

export async function upsertLeadDocument(
  leadId: string,
  docKey: LeadDocumentKey,
  status: DocumentStatus,
  existing?: LeadDocument | null,
): Promise<LeadDocument> {
  const now = new Date().toISOString();
  const recebido_em = status === "Pendente" ? null : (existing?.recebido_em ?? now);
  const conferido_em = status === "Conferido" ? now : null;

  const { data, error } = await supabase
    .from("lead_documents")
    .upsert(
      {
        lead_id: leadId,
        doc_key: docKey,
        status,
        recebido_em,
        conferido_em,
        updated_at: now,
      },
      { onConflict: "lead_id,doc_key" },
    )
    .select("*")
    .single();
  if (error) throw new Error("Não foi possível salvar o status do documento.");
  return toLeadDocument(data);
}

export const leadsQueryOptions = (userId: string) =>
  queryOptions({ queryKey: ["leads", userId], queryFn: () => listLeads(userId) });
export const leadQueryOptions = (userId: string, leadId: string) =>
  queryOptions({ queryKey: ["leads", userId, leadId], queryFn: () => getLeadById(userId, leadId) });
export const leadNotesQueryOptions = (userId: string, leadId: string) =>
  queryOptions({
    queryKey: ["lead_notes", userId, leadId],
    queryFn: () => listLeadNotes(userId, leadId),
  });
export const latestNotesQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["lead_notes_latest", userId],
    queryFn: () => listLatestNoteByLead(userId),
  });
export const agendaItemsQueryOptions = (userId: string) =>
  queryOptions({ queryKey: ["agenda_items", userId], queryFn: () => listAgendaItems(userId) });
export const leadAgendaItemsQueryOptions = (userId: string, leadId: string) =>
  queryOptions({
    queryKey: ["agenda_items", userId, leadId],
    queryFn: () => listLeadAgendaItems(userId, leadId),
  });
export const leadActivitiesQueryOptions = (userId: string, leadId: string) =>
  queryOptions({
    queryKey: ["lead_activities", userId, leadId],
    queryFn: () => listLeadActivities(userId, leadId),
  });
export const leadDocumentsQueryOptions = (userId: string, leadId: string) =>
  queryOptions({
    queryKey: ["lead_documents", userId, leadId],
    queryFn: () => listLeadDocuments(userId, leadId),
  });
