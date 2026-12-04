import { describe, expect, it } from "vitest";
import {
  classifySmartFollowUps,
  computeNextFollowUpDate,
  followUpCompleteSchema,
  followUpConfigSchema,
  formatFrequencyLabel,
  type LeadFollowUp,
} from "@/lib/crm-followups";
import type { Lead } from "@/lib/crm-types";

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    user_id: "00000000-0000-0000-0000-0000000000aa",
    nome: "Júlia Silva",
    telefone: "85999990000",
    origem: "WhatsApp",
    status: "Em atendimento",
    observacoes: "",
    lembrete: "",
    proximo_contato: null,
    empreendimento: null,
    renda_familiar: null,
    valor_oportunidade: null,
    previsao_fechamento: null,
    credito_status: "Não iniciada",
    credito_data_envio: null,
    credito_pendencia: "",
    motivo_perda: null,
    data_reativacao: null,
    email: null,
    entrada_disponivel: null,
    fgts: null,
    interesse_mcmv: null,
    regiao_desejada: null,
    tipo_imovel: null,
    quartos: null,
    valor_maximo: null,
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
    credito_banco: null,
    credito_resultado: null,
    credito_valor_aprovado: null,
    credito_observacoes: "",
    created_at: "2026-11-20T12:00:00Z",
    updated_at: "2026-11-20T12:00:00Z",
    ...overrides,
  };
}

function makeFollowUp(overrides: Partial<LeadFollowUp> = {}): LeadFollowUp {
  return {
    id: "fu-1",
    user_id: "00000000-0000-0000-0000-0000000000aa",
    lead_id: "00000000-0000-0000-0000-000000000001",
    tipo: "Retorno de conversa",
    data_inicio: "2026-12-01",
    frequencia_dias: 5,
    horario_preferencial: "10:00:00",
    observacoes: "",
    proxima_data: "2026-12-01",
    status: "Ativo",
    ultima_interacao_em: null,
    ultimo_resultado: null,
    total_concluidos: 0,
    encerrado_em: null,
    created_at: "2026-12-01T12:00:00Z",
    updated_at: "2026-12-01T12:00:00Z",
    ...overrides,
  };
}

describe("Follow-up Inteligente", () => {
  it("calcula a próxima data corretamente a partir da frequência em dias", () => {
    expect(computeNextFollowUpDate("2026-12-01", 5)).toBe("2026-12-06");
    expect(computeNextFollowUpDate("2026-12-30", 3)).toBe("2027-01-02");
    expect(formatFrequencyLabel(1)).toBe("Todos os dias");
    expect(formatFrequencyLabel(5)).toBe("A cada 5 dias");
  });

  it("classifica corretamente hoje, atrasados, próximos 7 dias, pausados e encerrados", () => {
    const todayRef = new Date("2026-12-05T15:00:00Z"); // 2026-12-05 em Fortaleza
    const leads = [
      makeLead({ id: "l1", nome: "Ana" }),
      makeLead({ id: "l2", nome: "Bruno" }),
      makeLead({ id: "l3", nome: "Carla" }),
      makeLead({ id: "l4", nome: "Diego" }),
      makeLead({ id: "l5", nome: "Eva" }),
    ];
    const followUps = [
      makeFollowUp({ id: "f1", lead_id: "l1", proxima_data: "2026-12-03", status: "Ativo" }),
      makeFollowUp({ id: "f2", lead_id: "l2", proxima_data: "2026-12-05", status: "Ativo" }),
      makeFollowUp({ id: "f3", lead_id: "l3", proxima_data: "2026-12-10", status: "Ativo" }),
      makeFollowUp({ id: "f4", lead_id: "l4", proxima_data: "2026-12-01", status: "Pausado" }),
      makeFollowUp({ id: "f5", lead_id: "l5", proxima_data: "2026-12-01", status: "Encerrado" }),
    ];

    const buckets = classifySmartFollowUps(followUps, leads, todayRef);
    expect(buckets.atrasados.map((x) => x.lead.nome)).toEqual(["Ana"]);
    expect(buckets.hoje.map((x) => x.lead.nome)).toEqual(["Bruno"]);
    expect(buckets.proximos.map((x) => x.lead.nome)).toEqual(["Carla"]);
    expect(buckets.ativos).toHaveLength(3);
    expect(buckets.pausados.map((x) => x.lead.nome)).toEqual(["Diego"]);
    expect(buckets.encerrados.map((x) => x.lead.nome)).toEqual(["Eva"]);
    expect(buckets.overdueCount).toBe(1);
  });

  it("valida configuração de follow-up e resultado de conclusão", () => {
    expect(
      followUpConfigSchema.safeParse({
        ativo: true,
        tipo: "Análise de crédito",
        data_inicio: "2026-12-01",
        frequencia_dias: 0,
        horario_preferencial: "14:00",
        observacoes: "",
        proxima_data: "2026-12-01",
      }).success,
    ).toBe(false);

    expect(
      followUpCompleteSchema.safeParse({
        resultado: "Demonstrou interesse",
        observacoes: "Enviar tabela atualizada",
      }).success,
    ).toBe(true);
  });
});