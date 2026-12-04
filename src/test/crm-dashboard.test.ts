import { describe, expect, it } from "vitest";
import type { Lead } from "@/lib/crm-types";
import {
  ANALISE_PARADA_DIAS,
  computeConversionByOrigin,
  computeDashboardMetrics,
  computeDashboardReminders,
  computeLeadsByOrigin,
  computeLeadsByStage,
  computeMonthlyGoal,
  computeNewLeadsByWeek,
  computeStageConversion,
  computeStalledByStage,
  computeStalledLeads,
  computeTodayPriorities,
  getMondayYmd,
  isActiveLeadStatus,
} from "@/lib/crm-dashboard";
import type { AgendaItem } from "@/lib/crm-agenda";
import type { LeadFollowUp } from "@/lib/crm-followups";

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: overrides.id ?? "lead-1",
    user_id: "user-1",
    nome: overrides.nome ?? "Maria Silva",
    telefone: "85999990000",
    email: null,
    origem: overrides.origem ?? "Instagram",
    status: overrides.status ?? "Novo cliente",
    observacoes: "",
    lembrete: overrides.lembrete ?? "",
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
    credito_status: overrides.credito_status ?? "Não iniciada",
    credito_banco: null,
    credito_data_envio: overrides.credito_data_envio ?? null,
    credito_pendencia: "",
    credito_resultado: null,
    credito_valor_aprovado: null,
    credito_observacoes: "",
    motivo_perda: null,
    data_reativacao: overrides.data_reativacao ?? null,
    created_at: overrides.created_at ?? "2026-11-30T15:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-11-30T15:00:00.000Z",
  };
}

describe("crm-dashboard", () => {
  it("define corretamente etapas ativas excluindo Reprovado, Sem interesse, Venda realizada e Lista", () => {
    expect(isActiveLeadStatus("Novo cliente")).toBe(true);
    expect(isActiveLeadStatus("1 contato")).toBe(true);
    expect(isActiveLeadStatus("Em atendimento")).toBe(true);
    expect(isActiveLeadStatus("Em análise")).toBe(true);
    expect(isActiveLeadStatus("Aprovado")).toBe(true);
    expect(isActiveLeadStatus("Reprovado")).toBe(false);
    expect(isActiveLeadStatus("Remarketing")).toBe(true);
    expect(isActiveLeadStatus("Sem interesse")).toBe(false);
    expect(isActiveLeadStatus("Venda realizada")).toBe(false);
    expect(isActiveLeadStatus("Lista")).toBe(false);
  });

  it("calcula todos os indicadores corretamente e exclui Sem interesse/Venda realizada/Lista dos ativos", () => {
    // 2026-12-01 12:00 UTC = 09:00 em America/Fortaleza -> hoje = 2026-12-01
    const todayRef = new Date("2026-12-01T12:00:00.000Z");
    const leads: Lead[] = [
      makeLead({ id: "1", status: "Novo cliente", proximo_contato: "2026-12-01" }),
      makeLead({ id: "2", status: "1 contato", proximo_contato: "2026-11-29" }),
      makeLead({
        id: "3",
        status: "Em análise",
        proximo_contato: "2026-12-05",
        credito_status: "Em análise",
      }),
      makeLead({
        id: "4",
        status: "Aprovado",
        proximo_contato: null,
        credito_status: "Pendente",
      }),
      makeLead({
        id: "5",
        status: "Venda realizada",
        proximo_contato: "2026-11-20",
        credito_status: "Em análise",
      }),
      makeLead({
        id: "6",
        status: "Lista",
        proximo_contato: "2026-11-25",
        credito_status: "Pendente",
      }),
      makeLead({
        id: "7",
        status: "Sem interesse",
        proximo_contato: "2026-11-28",
        credito_status: "Em análise",
      }),
    ];

    const metrics = computeDashboardMetrics(leads, todayRef);
    expect(metrics).toEqual({
      totalClientes: 7,
      novosLeads: 1,
      emAtendimento: 3,
      retornosPendentes: 2,
      analisesCredito: 2,
      propostas: 1,
      vendasConcluidas: 1,
    });
  });

  it("respeita virada de dia em America/Fortaleza (UTC-3)", () => {
    // 2026-12-02T01:30:00Z = 2026-12-01 22:30 em Fortaleza
    const beforeMidnightFortaleza = new Date("2026-12-02T01:30:00.000Z");
    // 2026-12-02T03:05:00Z = 2026-12-02 00:05 em Fortaleza
    const afterMidnightFortaleza = new Date("2026-12-02T03:05:00.000Z");

    const lead = makeLead({ id: "1", status: "Novo cliente", proximo_contato: "2026-12-01" });

    const before = computeTodayPriorities([lead], beforeMidnightFortaleza);
    expect(before[0]?.reason).toBe("hoje");
    expect(before[0]?.badge).toBe("Hoje");

    const after = computeTodayPriorities([lead], afterMidnightFortaleza);
    expect(after[0]?.reason).toBe("atrasado");
    expect(after[0]?.badge).toBe("Atrasado há 1 dia");
  });

  it("ordena prioridades: atrasados > hoje > análise parada > sem próximo passo > remarketing vencido", () => {
    const todayRef = new Date("2026-12-10T15:00:00.000Z"); // 2026-12-10 em Fortaleza
    expect(ANALISE_PARADA_DIAS).toBe(5);

    const leads: Lead[] = [
      makeLead({
        id: "bolsao-futuro",
        nome: "Futuro",
        status: "Remarketing",
        data_reativacao: "2026-12-11",
      }),
      makeLead({
        id: "bolsao-hoje",
        nome: "Reativar Hoje",
        status: "Remarketing",
        data_reativacao: "2026-12-10",
      }),
      makeLead({
        id: "bolsao-vencido",
        nome: "Reativar Vencido",
        status: "Remarketing",
        data_reativacao: "2026-12-07",
      }),
      makeLead({
        id: "sem-passo",
        nome: "Sem Passo",
        status: "Em atendimento",
        proximo_contato: null,
      }),
      makeLead({
        id: "analise-5d",
        nome: "Analise 5d",
        status: "Em análise",
        proximo_contato: "2026-12-15",
        credito_status: "Em análise",
        credito_data_envio: "2026-12-05", // exatamente 5 dias: NÃO entra
      }),
      makeLead({
        id: "analise-sem-data",
        nome: "Analise Sem Data",
        status: "Em análise",
        proximo_contato: "2026-12-15",
        credito_status: "Pendente",
        credito_data_envio: null, // sem data: NÃO entra
      }),
      makeLead({
        id: "analise-6d",
        nome: "Analise 6d",
        status: "Em análise",
        proximo_contato: "2026-12-15",
        credito_status: "Em análise",
        credito_data_envio: "2026-12-04", // 6 dias: ENTRA
      }),
      makeLead({
        id: "hoje",
        nome: "Contato Hoje",
        status: "1 contato",
        proximo_contato: "2026-12-10",
      }),
      makeLead({
        id: "atrasado-2d",
        nome: "Atrasado 2d",
        status: "Novo cliente",
        proximo_contato: "2026-12-08",
      }),
      makeLead({
        id: "atrasado-5d",
        nome: "Atrasado 5d",
        status: "Novo cliente",
        proximo_contato: "2026-12-05",
      }),
      makeLead({
        id: "vendido",
        nome: "Vendido",
        status: "Venda realizada",
        proximo_contato: null,
      }),
      makeLead({
        id: "perdido",
        nome: "Perdido",
        status: "Sem interesse",
        proximo_contato: "2026-12-01",
      }),
      makeLead({ id: "lista", nome: "Lista", status: "Lista", proximo_contato: null }),
    ];

    const priorities = computeTodayPriorities(leads, todayRef);
    expect(priorities.map((p) => p.lead.id)).toEqual([
      "atrasado-5d",
      "atrasado-2d",
      "hoje",
      "analise-6d",
      "sem-passo",
      "bolsao-vencido",
      "bolsao-hoje",
    ]);
    expect(priorities[0]?.badge).toBe("Atrasado há 5 dias");
    expect(priorities[3]?.badge).toBe("Análise parada há 6 dias");
    expect(priorities[4]?.badge).toBe("Sem próximo passo");
    expect(priorities[5]?.badge).toBe("Reativar");
  });

  it("agrupa novos leads por semana começando na segunda-feira em America/Fortaleza", () => {
    // 2026-12-02 é quarta-feira; segunda da semana = 2026-11-30
    expect(getMondayYmd("2026-12-02")).toBe("2026-11-30");
    // 2026-11-29 é domingo; segunda da semana = 2026-11-23
    expect(getMondayYmd("2026-11-29")).toBe("2026-11-23");

    const todayRef = new Date("2026-12-02T15:00:00.000Z");
    const leads: Lead[] = [
      // 2026-11-30T01:00:00Z = 2026-11-29 22:00 Fortaleza (domingo -> semana 2026-11-23)
      makeLead({ id: "1", created_at: "2026-11-30T01:00:00.000Z" }),
      // 2026-11-30T04:00:00Z = 2026-11-30 01:00 Fortaleza (segunda -> semana 2026-11-30)
      makeLead({ id: "2", created_at: "2026-11-30T04:00:00.000Z" }),
      makeLead({ id: "3", created_at: "2026-12-02T12:00:00.000Z" }),
      // Mais antigo que 8 semanas -> fora da janela
      makeLead({ id: "4", created_at: "2026-08-01T12:00:00.000Z" }),
    ];

    const weekly = computeNewLeadsByWeek(leads, 8, todayRef);
    expect(weekly).toHaveLength(8);
    expect(weekly[7]).toEqual({ weekStart: "2026-11-30", label: "30/11", count: 2 });
    expect(weekly[6]).toEqual({ weekStart: "2026-11-23", label: "23/11", count: 1 });
    expect(weekly[0]?.weekStart).toBe("2026-10-12");
  });

  it("não conta Reprovado como em andamento no painel", () => {
    const todayRef = new Date("2026-12-01T12:00:00.000Z");
    const leads: Lead[] = [
      makeLead({ id: "1", nome: "Ana", status: "1 contato" }),
      makeLead({ id: "2", nome: "Beto", status: "Reprovado", proximo_contato: "2026-11-30" }),
      makeLead({ id: "3", nome: "Caio", status: "Aprovado" }),
    ];
    const metrics = computeDashboardMetrics(leads, todayRef);
    expect(metrics.emAtendimento).toBe(2);
    expect(metrics.retornosPendentes).toBe(0);
    // O Reprovado não aparece nas prioridades; os outros dois sim (sem próximo passo)
    expect(computeTodayPriorities(leads, todayRef).map((p) => p.lead.id)).toEqual(["1", "3"]);
  });

  it("calcula a meta do mês com as vendas atualizadas no mês atual", () => {
    // 2026-12-10 em Fortaleza
    const todayRef = new Date("2026-12-10T15:00:00.000Z");
    const leads: Lead[] = [
      makeLead({ id: "v1", status: "Venda realizada", updated_at: "2026-12-03T12:00:00.000Z" }),
      // Venda de novembro, sem atualização em dezembro: fora da meta do mês
      makeLead({ id: "v2", status: "Venda realizada", updated_at: "2026-11-28T12:00:00.000Z" }),
      makeLead({ id: "v3", status: "Aprovado", updated_at: "2026-12-05T12:00:00.000Z" }),
    ];
    const goal = computeMonthlyGoal(leads, todayRef);
    expect(goal.monthKey).toBe("2026-12");
    expect(goal.monthLabel).toBe("dezembro de 2026");
    expect(goal.sales).toBe(1);
    expect(goal.goal).toBe(2);
    expect(goal.remaining).toBe(1);
    expect(goal.reached).toBe(false);
    expect(goal.progress).toBe(0.5);

    const goalDone = computeMonthlyGoal(
      [
        makeLead({ id: "a", status: "Venda realizada", updated_at: "2026-12-01T12:00:00.000Z" }),
        makeLead({ id: "b", status: "Venda realizada", updated_at: "2026-12-02T12:00:00.000Z" }),
        makeLead({ id: "c", status: "Venda realizada", updated_at: "2026-12-09T12:00:00.000Z" }),
      ],
      todayRef,
    );
    expect(goalDone.sales).toBe(3);
    expect(goalDone.remaining).toBe(0);
    expect(goalDone.reached).toBe(true);
    expect(goalDone.progress).toBe(1);
  });

  it("calcula conversão por etapa a partir do retrato do funil", () => {
    const leads: Lead[] = [
      makeLead({ id: "1", status: "Novo cliente" }),
      makeLead({ id: "2", status: "1 contato" }),
      makeLead({ id: "3", status: "Em atendimento" }),
      makeLead({ id: "4", status: "Aprovado" }),
      makeLead({ id: "5", status: "Venda realizada" }),
      // Etapas laterais não contam como avanço no funil principal
      makeLead({ id: "6", status: "Reprovado" }),
      makeLead({ id: "7", status: "Remarketing" }),
      makeLead({ id: "8", status: "Sem interesse" }),
      makeLead({ id: "9", status: "Lista" }),
    ];
    const conversion = computeStageConversion(leads);
    // Entradas: Novo 5, 1 contato 4, Em atendimento 3, Em análise 2, Aprovado 2, Venda 1
    expect(conversion.totalEntered).toBe(5);
    expect(conversion.totalSales).toBe(1);
    expect(conversion.overallRate).toBeCloseTo(0.2);
    expect(conversion.points[0]).toEqual({
      from: "Novo cliente",
      to: "1 contato",
      enteredFrom: 5,
      enteredTo: 4,
      rate: 0.8,
    });
    expect(conversion.points[2]).toEqual({
      from: "Em atendimento",
      to: "Em análise",
      enteredFrom: 3,
      enteredTo: 2,
      rate: expect.closeTo(2 / 3),
    });
    expect(conversion.points[4]).toEqual({
      from: "Aprovado",
      to: "Venda realizada",
      enteredFrom: 2,
      enteredTo: 1,
      rate: 0.5,
    });

    const empty = computeStageConversion([]);
    expect(empty.totalEntered).toBe(0);
    expect(empty.overallRate).toBeNull();
    expect(empty.points[0]?.rate).toBeNull();
  });

  it("calcula conversão por origem com vendas e taxa", () => {
    const leads: Lead[] = [
      makeLead({ id: "1", status: "Venda realizada", origem: "Lista fria" }),
      makeLead({ id: "2", status: "Em atendimento", origem: "Lista fria" }),
      makeLead({ id: "3", status: "Novo cliente", origem: "Lista fria" }),
      makeLead({ id: "4", status: "Novo cliente", origem: "Instagram" }),
      makeLead({ id: "5", status: "1 contato", origem: "Instagram" }),
    ];
    expect(computeConversionByOrigin(leads)).toEqual([
      { origem: "Lista fria", total: 3, sales: 1, rate: expect.closeTo(1 / 3) },
      { origem: "Instagram", total: 2, sales: 0, rate: 0 },
    ]);
    expect(computeConversionByOrigin([])).toEqual([]);
  });

  it("lista os leads parados há mais tempo e o tempo médio por etapa", () => {
    // 2026-12-10 em Fortaleza
    const todayRef = new Date("2026-12-10T15:00:00.000Z");
    const leads: Lead[] = [
      makeLead({
        id: "parado-10d",
        nome: "Parado 10d",
        status: "Em atendimento",
        updated_at: "2026-11-30T12:00:00.000Z",
      }),
      makeLead({
        id: "parado-3d",
        nome: "Parado 3d",
        status: "Em atendimento",
        updated_at: "2026-12-07T12:00:00.000Z",
      }),
      makeLead({
        id: "hoje",
        nome: "Hoje",
        status: "Novo cliente",
        updated_at: "2026-12-10T12:00:00.000Z",
      }),
      // Reprovado parado há muito tempo não entra na lista
      makeLead({
        id: "reprovado",
        nome: "Reprovado",
        status: "Reprovado",
        updated_at: "2026-11-01T12:00:00.000Z",
      }),
      makeLead({
        id: "vendido",
        nome: "Vendido",
        status: "Venda realizada",
        updated_at: "2026-11-01T12:00:00.000Z",
      }),
    ];
    const stalled = computeStalledLeads(leads, 5, todayRef);
    expect(stalled.map((item) => item.lead.id)).toEqual(["parado-10d", "parado-3d", "hoje"]);
    expect(stalled[0]?.daysStalled).toBe(10);
    expect(stalled[1]?.daysStalled).toBe(3);
    expect(stalled[2]?.daysStalled).toBe(0);

    const byStage = computeStalledByStage(leads, todayRef);
    const emAtendimento = byStage.find((entry) => entry.status === "Em atendimento");
    expect(emAtendimento).toEqual({ status: "Em atendimento", count: 2, avgDaysStalled: 6.5 });
    const reprovado = byStage.find((entry) => entry.status === "Reprovado");
    expect(reprovado).toEqual({ status: "Reprovado", count: 0, avgDaysStalled: null });
    const novo = byStage.find((entry) => entry.status === "Novo cliente");
    expect(novo).toEqual({ status: "Novo cliente", count: 1, avgDaysStalled: 0 });
  });

  it("calcula dados de etapa na ordem do funil e de origem ordenados por quantidade", () => {
    const leads: Lead[] = [
      makeLead({ id: "1", status: "Novo cliente", origem: "WhatsApp" }),
      makeLead({ id: "2", status: "Venda realizada", origem: "WhatsApp" }),
      makeLead({ id: "3", status: "Novo cliente", origem: "Instagram" }),
    ];

    const byStage = computeLeadsByStage(leads);
    expect(byStage).toHaveLength(10);
    expect(byStage[0]).toEqual({ status: "Novo cliente", count: 2 });
    expect(byStage[8]).toEqual({ status: "Venda realizada", count: 1 });

    const byOrigin = computeLeadsByOrigin(leads);
    expect(byOrigin).toEqual([
      { origem: "WhatsApp", count: 2 },
      { origem: "Instagram", count: 1 },
    ]);
  });

  it("lista apenas compromissos pendentes e follow-ups ativos de hoje ou atrasados nos lembretes", () => {
    const todayRef = new Date("2026-12-03T15:00:00.000Z"); // 12:00 Fortaleza
    const leadA = makeLead({ id: "lead-a", nome: "Ana Paula" });
    const leadB = makeLead({ id: "lead-b", nome: "Bruno Costa" });

    const agendaItems: AgendaItem[] = [
      {
        id: "ag-atrasado",
        user_id: "user-1",
        lead_id: "lead-a",
        tipo: "Visita",
        titulo: "Visita no decorado",
        descricao: "",
        data_agenda: "2026-12-01",
        hora: "14:00:00",
        local: null,
        status: "Pendente",
        concluido_em: null,
        created_at: "2026-11-30T12:00:00.000Z",
        updated_at: "2026-11-30T12:00:00.000Z",
      },
      {
        id: "ag-hoje",
        user_id: "user-1",
        lead_id: "lead-b",
        tipo: "Tarefa",
        titulo: "Cobrar comprovante de renda",
        descricao: "",
        data_agenda: "2026-12-03",
        hora: "09:00:00",
        local: null,
        status: "Pendente",
        concluido_em: null,
        created_at: "2026-11-30T12:00:00.000Z",
        updated_at: "2026-11-30T12:00:00.000Z",
      },
      {
        id: "ag-futuro",
        user_id: "user-1",
        lead_id: "lead-a",
        tipo: "Visita",
        titulo: "Visita futura",
        descricao: "",
        data_agenda: "2026-12-05",
        hora: "10:00:00",
        local: null,
        status: "Pendente",
        concluido_em: null,
        created_at: "2026-11-30T12:00:00.000Z",
        updated_at: "2026-11-30T12:00:00.000Z",
      },
      {
        id: "ag-concluido",
        user_id: "user-1",
        lead_id: "lead-a",
        tipo: "Tarefa",
        titulo: "Já feita",
        descricao: "",
        data_agenda: "2026-12-03",
        hora: null,
        local: null,
        status: "Concluída",
        concluido_em: "2026-12-03T13:00:00.000Z",
        created_at: "2026-11-30T12:00:00.000Z",
        updated_at: "2026-12-03T13:00:00.000Z",
      },
    ];

    const followUps: LeadFollowUp[] = [
      {
        id: "fu-hoje",
        user_id: "user-1",
        lead_id: "lead-a",
        tipo: "Retorno comercial",
        data_inicio: "2026-12-01",
        frequencia_dias: 2,
        horario_preferencial: "11:00:00",
        observacoes: "",
        proxima_data: "2026-12-03",
        status: "Ativo",
        ultima_interacao_em: null,
        ultimo_resultado: null,
        total_concluidos: 0,
        encerrado_em: null,
        created_at: "2026-12-01T12:00:00.000Z",
        updated_at: "2026-12-01T12:00:00.000Z",
      },
      {
        id: "fu-pausado",
        user_id: "user-1",
        lead_id: "lead-b",
        tipo: "Retorno pausado",
        data_inicio: "2026-12-01",
        frequencia_dias: 2,
        horario_preferencial: null,
        observacoes: "",
        proxima_data: "2026-12-02",
        status: "Pausado",
        ultima_interacao_em: null,
        ultimo_resultado: null,
        total_concluidos: 0,
        encerrado_em: null,
        created_at: "2026-12-01T12:00:00.000Z",
        updated_at: "2026-12-01T12:00:00.000Z",
      },
    ];

    const reminders = computeDashboardReminders(agendaItems, followUps, [leadA, leadB], todayRef);
    expect(reminders.map((r) => r.id)).toEqual([
      "agenda-ag-atrasado",
      "agenda-ag-hoje",
      "followup-fu-hoje",
    ]);
    expect(reminders[0]?.badge).toBe("Atrasado há 2 dias");
    expect(reminders[1]?.badge).toBe("Hoje");
    expect(reminders[1]?.timeLabel).toBe("09:00");
    expect(reminders[2]?.kindLabel).toBe("Follow-up");
  });

  it("não gera lembretes apenas por faltar um próximo passo ao cliente", () => {
    expect(
      computeDashboardReminders([], [], [makeLead()], new Date("2026-12-03T15:00:00Z")),
    ).toEqual([]);
  });

  it("exclui tarefas canceladas e usa a virada do dia em Fortaleza", () => {
    const item: AgendaItem = {
      id: "a1",
      user_id: "user-1",
      lead_id: null,
      tipo: "Tarefa",
      titulo: "Compromisso",
      descricao: "",
      data_agenda: "2026-12-03",
      hora: null,
      local: null,
      status: "Pendente",
      concluido_em: null,
      created_at: "2026-12-03T12:00:00Z",
      updated_at: "2026-12-03T12:00:00Z",
    };
    expect(
      computeDashboardReminders(
        [{ ...item, status: "Cancelada" }],
        [],
        [],
        new Date("2026-12-04T01:00:00Z"),
      ),
    ).toEqual([]);
    expect(
      computeDashboardReminders([item], [], [], new Date("2026-12-04T01:00:00Z"))[0]?.isOverdue,
    ).toBe(false);
    expect(
      computeDashboardReminders([item], [], [], new Date("2026-12-04T03:01:00Z"))[0]?.overdueDays,
    ).toBe(1);
  });

  it("exclui follow-ups encerrados e futuros, mantendo ativos atrasados", () => {
    const fu: LeadFollowUp = {
      id: "fu1",
      user_id: "user-1",
      lead_id: "lead-1",
      tipo: "Documentação pendente",
      data_inicio: "2026-12-01",
      frequencia_dias: 3,
      horario_preferencial: null,
      observacoes: "",
      proxima_data: "2026-12-02",
      status: "Ativo",
      ultima_interacao_em: null,
      ultimo_resultado: null,
      total_concluidos: 0,
      encerrado_em: null,
      created_at: "2026-12-01T12:00:00Z",
      updated_at: "2026-12-01T12:00:00Z",
    };
    const reminders = computeDashboardReminders(
      [],
      [
        fu,
        { ...fu, id: "closed", status: "Encerrado" },
        { ...fu, id: "future", proxima_data: "2026-12-04" },
      ],
      [makeLead()],
      new Date("2026-12-03T15:00:00Z"),
    );
    expect(reminders.map((r) => r.id)).toEqual(["followup-fu1"]);
    expect(reminders[0]?.overdueDays).toBe(1);
  });
});
