import { describe, expect, it } from "vitest";
import type { Lead, LeadNote } from "@/lib/crm-types";
import {
  SEM_CONTATO_DIAS,
  agendaItemCreateSchema,
  buildLeadTimeline,
  classifyAgenda,
  type AgendaItem,
  type LeadActivity,
} from "@/lib/crm-agenda";

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: overrides.id ?? "lead-1",
    user_id: "user-1",
    nome: overrides.nome ?? "Carlos Souza",
    telefone: "85999990000",
    email: null,
    origem: "Instagram",
    status: overrides.status ?? "Novo cliente",
    observacoes: "",
    lembrete: "",
    proximo_contato: overrides.proximo_contato ?? null,
    empreendimento: null,
    renda_familiar: null,
    entrada_disponivel: null,
    fgts: null,
    interesse_mcmv: null,
    regiao_desejada: null,
    tipo_imovel: null,
    quartos: null,
    valor_maximo: null,
    valor_oportunidade: null,
    previsao_fechamento: null,
    profissao: null,
    cidade: null,
    bairro: null,
    composicao_renda: null,
    tipo_renda: null,
    tempo_trabalho: null,
    possui_fgts: null,
    possui_entrada: null,
    possui_dependentes: null,
    possui_imovel_nome: null,
    tipos_imovel: [],
    bairros_desejados: null,
    valor_minimo: null,
    situacao_imovel: null,
    vaga_garagem: null,
    caracteristicas_desejadas: [],
    empreendimentos_apresentados: [],
    valor_imovel: null,
    entrada_estimada: null,
    valor_financiado_estimado: null,
    temperatura: null,
    documentacao_observacoes: "",
    credito_status: "Não iniciada",
    credito_banco: null,
    credito_data_envio: null,
    credito_pendencia: "",
    credito_resultado: null,
    credito_valor_aprovado: null,
    credito_observacoes: "",
    motivo_perda: null,
    data_reativacao: null,
    created_at: overrides.created_at ?? "2026-12-01T12:00:00.000Z",
    updated_at: "2026-12-01T12:00:00.000Z",
  };
}

function makeAgendaItem(overrides: Partial<AgendaItem> = {}): AgendaItem {
  return {
    id: overrides.id ?? "ag-1",
    user_id: "user-1",
    lead_id: overrides.lead_id ?? null,
    tipo: overrides.tipo ?? "Tarefa",
    titulo: overrides.titulo ?? "Enviar proposta",
    descricao: "",
    data_agenda: overrides.data_agenda ?? "2026-12-01",
    hora: overrides.hora ?? null,
    local: overrides.local ?? null,
    status: overrides.status ?? "Pendente",
    concluido_em: null,
    created_at: "2026-12-01T12:00:00.000Z",
    updated_at: "2026-12-01T12:00:00.000Z",
  };
}

describe("crm-agenda", () => {
  it("valida visita exigindo hora e tarefa aceitando sem hora", () => {
    const visitaSemHora = agendaItemCreateSchema.safeParse({
      tipo: "Visita",
      titulo: "Visita decorado",
      data_agenda: "2026-12-05",
      hora: "",
    });
    expect(visitaSemHora.success).toBe(false);

    const visitaComHora = agendaItemCreateSchema.safeParse({
      tipo: "Visita",
      titulo: "Visita decorado",
      data_agenda: "2026-12-05",
      hora: "14:30",
    });
    expect(visitaComHora.success).toBe(true);

    const tarefaSemHora = agendaItemCreateSchema.safeParse({
      tipo: "Tarefa",
      titulo: "Ligar para banco",
      data_agenda: "2026-12-05",
    });
    expect(tarefaSemHora.success).toBe(true);
  });

  it("respeita virada de dia em America/Fortaleza (UTC-3)", () => {
    const beforeMidnightFortaleza = new Date("2026-12-02T01:30:00.000Z"); // 2026-12-01 22:30 Fortaleza
    const afterMidnightFortaleza = new Date("2026-12-02T03:05:00.000Z"); // 2026-12-02 00:05 Fortaleza

    const item = makeAgendaItem({ id: "ag-1", data_agenda: "2026-12-01", hora: "10:00" });

    const before = classifyAgenda([], [item], {}, beforeMidnightFortaleza);
    expect(before.hoje).toHaveLength(1);
    expect(before.atrasados).toHaveLength(0);
    expect(before.overdueCount).toBe(0);

    const after = classifyAgenda([], [item], {}, afterMidnightFortaleza);
    expect(after.hoje).toHaveLength(0);
    expect(after.atrasados).toHaveLength(1);
    expect(after.overdueCount).toBe(1);
  });

  it("exclui itens concluídos e cancelados das listas e mistura retorno derivado sem duplicar", () => {
    const todayRef = new Date("2026-12-10T15:00:00.000Z");
    const leads = [
      makeLead({ id: "l1", nome: "Ana", proximo_contato: "2026-12-10" }),
      makeLead({ id: "l2", nome: "Bruno", status: "Venda realizada", proximo_contato: "2026-12-09" }),
    ];
    const items = [
      makeAgendaItem({ id: "a1", tipo: "Visita", titulo: "Visita 1", data_agenda: "2026-12-10", hora: "09:00", lead_id: "l1" }),
      makeAgendaItem({ id: "a2", tipo: "Tarefa", titulo: "Concluída", data_agenda: "2026-12-08", status: "Concluída" }),
      makeAgendaItem({ id: "a3", tipo: "Visita", titulo: "Cancelada", data_agenda: "2026-12-08", hora: "11:00", status: "Cancelada" }),
      makeAgendaItem({ id: "a4", tipo: "Tarefa", titulo: "Próx semana", data_agenda: "2026-12-15" }),
    ];

    const buckets = classifyAgenda(leads, items, {}, todayRef);
    expect(buckets.atrasados).toHaveLength(0);
    expect(buckets.hoje).toHaveLength(2);
    expect(buckets.hoje[0]?.kind).toBe("agenda"); // 09:00 vem antes de retorno sem hora
    expect(buckets.hoje[1]?.kind).toBe("retorno");
    expect(buckets.proximos).toHaveLength(1);
  });

  it("classifica leads ativos sem contato há 7+ dias e exclui Venda realizada/Sem interesse/Lista", () => {
    expect(SEM_CONTATO_DIAS).toBe(7);
    const todayRef = new Date("2026-12-15T15:00:00.000Z"); // 2026-12-15 em Fortaleza
    const leads = [
      makeLead({ id: "ativo-antigo-sem-nota", nome: "Antigo", status: "Em atendimento", created_at: "2026-12-01T15:00:00.000Z" }),
      makeLead({ id: "ativo-nota-recente", nome: "Recente", status: "1 contato", created_at: "2026-12-01T15:00:00.000Z" }),
      makeLead({ id: "ativo-nota-7d", nome: "Sete Dias", status: "Novo cliente", created_at: "2026-11-20T15:00:00.000Z" }),
      makeLead({ id: "vendido", nome: "Vendido", status: "Venda realizada", created_at: "2026-11-01T15:00:00.000Z" }),
      makeLead({ id: "perdido", nome: "Perdido", status: "Sem interesse", created_at: "2026-11-01T15:00:00.000Z" }),
      makeLead({ id: "lista", nome: "Lista", status: "Lista", created_at: "2026-11-01T15:00:00.000Z" }),
    ];
    const lastNotes: Record<string, string> = {
      "ativo-nota-recente": "2026-12-12T15:00:00.000Z", // 3 dias -> fora
      "ativo-nota-7d": "2026-12-08T15:00:00.000Z", // 7 dias exatos -> entra
    };

    const buckets = classifyAgenda(leads, [], lastNotes, todayRef);
    expect(buckets.semContato.map((s) => s.lead.id)).toEqual([
      "ativo-antigo-sem-nota",
      "ativo-nota-7d",
    ]);
    expect(buckets.semContato[0]?.daysWithoutContact).toBe(14);
    expect(buckets.semContato[1]?.daysWithoutContact).toBe(7);
  });

  it("mescla anotações e atividades na linha do tempo do mais recente para o mais antigo", () => {
    const notes: LeadNote[] = [
      { id: "n1", lead_id: "l1", user_id: "u1", texto: "Ligação feita", created_at: "2026-12-02T12:00:00.000Z" },
    ];
    const activities: LeadActivity[] = [
      { id: "a1", lead_id: "l1", user_id: "u1", tipo: "lead_criado", descricao: "Lead cadastrado", created_at: "2026-12-01T10:00:00.000Z" },
      { id: "a2", lead_id: "l1", user_id: "u1", tipo: "mudanca_etapa", descricao: "Etapa: Novo → Em contato", created_at: "2026-12-03T09:00:00.000Z" },
    ];

    const timeline = buildLeadTimeline(notes, activities);
    expect(timeline.map((e) => e.id)).toEqual(["activity-a2", "note-n1", "activity-a1"]);
  });
});