import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LeadCard } from "@/components/LeadCard";
import { formatLeadEntryLabel, formatReturnDateLabel, type Lead } from "@/lib/crm-types";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a href="/leads/teste" className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@dnd-kit/core", () => ({
  useDraggable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: () => {},
    transform: null,
    isDragging: false,
  }),
}));

// 2026-12-07 12:00 em America/Fortaleza.
const TODAY = new Date("2026-12-07T15:00:00Z");

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "lead-1",
    user_id: "owner-1",
    nome: "Cliente teste",
    telefone: "85999990000",
    email: null,
    profissao: null,
    cidade: null,
    bairro: null,
    origem: "Lista fria",
    status: "Em atendimento",
    observacoes: "",
    lembrete: "",
    proximo_contato: null,
    empreendimento: null,
    renda_familiar: null,
    composicao_renda: null,
    tipo_renda: null,
    tempo_trabalho: null,
    possui_fgts: null,
    entrada_disponivel: null,
    possui_entrada: null,
    fgts: null,
    possui_dependentes: null,
    possui_imovel_nome: null,
    interesse_mcmv: null,
    regiao_desejada: null,
    bairros_desejados: null,
    tipo_imovel: null,
    tipos_imovel: [],
    quartos: null,
    valor_minimo: null,
    valor_maximo: null,
    situacao_imovel: null,
    vaga_garagem: null,
    caracteristicas_desejadas: [],
    empreendimentos_apresentados: [],
    valor_oportunidade: null,
    valor_imovel: null,
    entrada_estimada: null,
    valor_financiado_estimado: null,
    previsao_fechamento: null,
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
    // 2026-12-02 22:30 em Fortaleza (01:30 UTC do dia seguinte).
    created_at: "2026-12-03T01:30:00Z",
    updated_at: "2026-12-07T12:00:00Z",
    ...overrides,
  };
}

describe("rótulos de data do card do funil", () => {
  it("retorno hoje, amanhã e futuro são rotulados", () => {
    expect(formatReturnDateLabel("2026-12-07", TODAY)).toEqual({
      label: "Retorno: hoje",
      tone: "today",
    });
    expect(formatReturnDateLabel("2026-12-08", TODAY)).toEqual({
      label: "Retorno: amanhã",
      tone: "future",
    });
    expect(formatReturnDateLabel("2026-12-12", TODAY)).toEqual({
      label: "Retorno: 12/12",
      tone: "future",
    });
    expect(formatReturnDateLabel("2027-01-21", TODAY)).toEqual({
      label: "Retorno: 21/01/2027",
      tone: "future",
    });
    expect(formatReturnDateLabel(null, TODAY)).toBeNull();
  });

  it("retorno atrasado mostra os dias e a data original", () => {
    expect(formatReturnDateLabel("2026-12-04", TODAY)).toEqual({
      label: "Atrasado há 3 dias • era 04/12",
      tone: "overdue",
    });
    expect(formatReturnDateLabel("2026-12-06", TODAY)?.label).toBe("Atrasado há 1 dia • era 06/12");
    expect(formatReturnDateLabel("2025-12-20", TODAY)?.label).toBe(
      "Atrasado há 352 dias • era 20/12/2025",
    );
  });

  it("entrada usa o dia em America/Fortaleza, não o dia UTC", () => {
    expect(formatLeadEntryLabel("2026-12-03T01:30:00Z", "Lista fria", TODAY)).toBe(
      "Entrou 02/12 • Lista fria",
    );
    expect(formatLeadEntryLabel("2025-11-20T15:00:00Z", "Instagram", TODAY)).toBe(
      "Entrou 20/11/2025 • Instagram",
    );
  });
});

describe("LeadCard — datas visíveis no funil", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("mostra retorno rotulado e linha de entrada com origem", () => {
    render(<LeadCard lead={makeLead({ proximo_contato: "2026-12-12" })} />);
    expect(screen.getByText("Retorno: 12/12")).toBeInTheDocument();
    expect(screen.getByText("Entrou 02/12 • Lista fria")).toBeInTheDocument();
    expect(screen.queryByText("Sem retorno definido")).not.toBeInTheDocument();
  });

  it("mostra retorno de hoje e atrasado com a data", () => {
    const { rerender } = render(<LeadCard lead={makeLead({ proximo_contato: "2026-12-07" })} />);
    expect(screen.getByText("Retorno: hoje")).toBeInTheDocument();

    rerender(<LeadCard lead={makeLead({ proximo_contato: "2026-12-04" })} />);
    expect(screen.getByText("Atrasado há 3 dias • era 04/12")).toBeInTheDocument();
  });

  it("sem retorno em etapa ativa avisa; em Lista/Venda/Sem interesse, não", () => {
    const { rerender } = render(<LeadCard lead={makeLead({ status: "Novo cliente" })} />);
    expect(screen.getByText("Sem retorno definido")).toBeInTheDocument();

    for (const status of ["Lista", "Venda realizada", "Sem interesse"] as const) {
      rerender(<LeadCard lead={makeLead({ status })} />);
      expect(screen.queryByText("Sem retorno definido")).not.toBeInTheDocument();
      // A linha de entrada continua visível em qualquer etapa.
      expect(screen.getByText("Entrou 02/12 • Lista fria")).toBeInTheDocument();
    }
  });
});
