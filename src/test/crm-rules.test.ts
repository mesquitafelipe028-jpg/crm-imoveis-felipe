import { describe, expect, it } from "vitest";
import {
  buildWhatsAppScript,
  buildWhatsAppScriptUrl,
  buildWhatsAppUrl,
  classifyFollowUps,
  computeSnoozeDate,
  formatCurrencyBRL,
  formatLastContactLabel,
  formatLeadName,
  formatPhoneBR,
  getDateStringInFortaleza,
  getDefaultReactivationDate,
  getInitials,
  isCreditReadOnlyForStatus,
  isCreditVisibleForStatus,
  isOverdueDate,
  isTodayDate,
  leadUpdateSchema,
  maskCurrencyBRLInput,
  maskPhoneBRInput,
  matchesLeadSearch,
  migrateLegacyCreditStatus,
  migrateLegacyLeadStatus,
  parseCurrencyBRL,
  summarizeLeadDocuments,
  WHATSAPP_SCRIPTS,
  LEAD_DOCUMENT_ITEMS,
  type Lead,
  type LeadDocument,
} from "@/lib/crm-types";
import { buildLeadsCsv, getLeadsCsvFilename, sanitizeCsvCell } from "@/lib/crm-csv";

function makeLead(overrides: Partial<Lead>): Lead {
  return {
    id: "1",
    user_id: "u1",
    nome: "Carlos Andrade",
    telefone: "(11) 91234-5678",
    email: null,
    origem: "Instagram",
    status: "Novo cliente",
    observacoes: "",
    lembrete: "",
    proximo_contato: null,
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
    created_at: "2026-11-30T12:00:00Z",
    updated_at: "2026-11-30T12:00:00Z",
    ...overrides,
  };
}

describe("Regras do CRM", () => {
  it("limita a observação do funil a 200 caracteres e permite limpar", () => {
    const input = {
      nome: "Ana",
      telefone: "85999990000",
      origem: "WhatsApp",
      status: "Novo cliente",
    };
    expect(leadUpdateSchema.safeParse({ ...input, lembrete: "a".repeat(200) }).success).toBe(true);
    expect(leadUpdateSchema.safeParse({ ...input, lembrete: "a".repeat(201) }).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ ...input, lembrete: "" }).success).toBe(true);
  });

  it("normaliza telefone brasileiro para link wa.me adicionando 55 quando falta", () => {
    expect(buildWhatsAppUrl("(11) 98765-4321")).toBe("https://wa.me/5511987654321");
    expect(buildWhatsAppUrl("+55 21 99999-0000")).toBe("https://wa.me/5521999990000");
  });

  it("anexa o texto codificado ao link do WhatsApp e mantém o link vazio sem texto", () => {
    expect(buildWhatsAppUrl("85999990000", "Oi, Ana!")).toBe(
      "https://wa.me/5585999990000?text=Oi%2C%20Ana!",
    );
    expect(buildWhatsAppUrl("85999990000", "   ")).toBe("https://wa.me/5585999990000");
    expect(buildWhatsAppUrl("85999990000")).toBe("https://wa.me/5585999990000");
  });

  it("monta os modelos do script de vendas com nome, empreendimento e valor", () => {
    expect(WHATSAPP_SCRIPTS.map((s) => s.key)).toEqual([
      "primeiro-contato",
      "retomada",
      "documentos",
      "simulacao",
    ]);

    const primeiro = buildWhatsAppScript("primeiro-contato", {
      nome: "Ana Paula",
      empreendimento: "Residencial Jardins",
    });
    expect(primeiro).toContain("Oi, Ana!");
    expect(primeiro).toContain("no Residencial Jardins");
    expect(primeiro).toContain("é para morar ou investir");

    expect(buildWhatsAppScript("retomada", { nome: "Carlos Andrade" })).toContain(
      "Oi, Carlos! Conseguiu olhar as opções que te mandei?",
    );

    expect(buildWhatsAppScript("documentos", { nome: "Maria" })).toContain("Minha Casa Minha Vida");

    const simulacao = buildWhatsAppScript("simulacao", {
      nome: "João",
      empreendimento: "Residencial Jardins",
      valor: 290000,
    });
    expect(simulacao).toContain("do Residencial Jardins (R$ 290.000,00)");
    expect(simulacao).toContain("simulação de financiamento pronta");

    const url = buildWhatsAppScriptUrl("85999990000", "retomada", { nome: "Ana" });
    expect(url).toBe(
      `https://wa.me/5585999990000?text=${encodeURIComponent(
        "Oi, Ana! Conseguiu olhar as opções que te mandei? A que mais te chamou atenção foi a primeira ou a segunda?",
      )}`,
    );
  });

  it("identifica data de próximo contato atrasada e hoje em America/Fortaleza", () => {
    const today = new Date("2026-11-30T15:00:00Z"); // 12:00 em Fortaleza
    expect(isOverdueDate("2026-11-29", today)).toBe(true);
    expect(isOverdueDate("2026-11-30", today)).toBe(false);
    expect(isOverdueDate("2026-12-01", today)).toBe(false);
    expect(isOverdueDate(null, today)).toBe(false);
    expect(isTodayDate("2026-11-30", today)).toBe(true);
    expect(isTodayDate("2026-11-29", today)).toBe(false);
  });

  it("classifica Atrasados, Hoje e Próximos 7 dias respeitando virada de dia em America/Fortaleza e ignorando Venda realizada/Sem interesse/Lista", () => {
    // 2026-12-01T01:30:00Z já é 01/12 em UTC, mas em America/Fortaleza (UTC-3) ainda é 30/11 às 22:30.
    const lateNightFortaleza = new Date("2026-12-01T01:30:00Z");
    expect(getDateStringInFortaleza(lateNightFortaleza)).toBe("2026-11-30");

    const leads = [
      makeLead({ id: "atrasado", proximo_contato: "2026-11-28" }),
      makeLead({ id: "hoje", proximo_contato: "2026-11-30" }),
      makeLead({ id: "prox-1", proximo_contato: "2026-12-01" }),
      makeLead({ id: "prox-7", proximo_contato: "2026-12-07" }),
      makeLead({ id: "distante", proximo_contato: "2026-12-08" }),
      makeLead({ id: "vendido", status: "Venda realizada", proximo_contato: "2026-11-29" }),
      makeLead({ id: "perdido", status: "Sem interesse", proximo_contato: "2026-11-30" }),
      makeLead({ id: "lista", status: "Lista", proximo_contato: "2026-11-30" }),
      makeLead({ id: "sem-data", proximo_contato: null }),
    ];

    const buckets = classifyFollowUps(leads, lateNightFortaleza);
    expect(buckets.atrasados.map((l) => l.id)).toEqual(["atrasado"]);
    expect(buckets.hoje.map((l) => l.id)).toEqual(["hoje"]);
    expect(buckets.proximos.map((l) => l.id)).toEqual(["prox-1", "prox-7"]);
  });

  it("calcula adiamento (+1, +3, +7 dias) a partir de hoje para atrasados ou da data futura", () => {
    const today = new Date("2026-11-30T15:00:00Z");
    expect(computeSnoozeDate("2026-11-25", 1, today)).toBe("2026-12-01");
    expect(computeSnoozeDate("2026-11-30", 3, today)).toBe("2026-12-03");
    expect(computeSnoozeDate("2026-12-02", 7, today)).toBe("2026-12-09");
  });

  it("formata indicador de último contato em dias", () => {
    const today = new Date("2026-11-30T15:00:00Z");
    expect(formatLastContactLabel("2026-11-30T10:00:00Z", today)).toBe("último contato: hoje");
    expect(formatLastContactLabel("2026-11-29T10:00:00Z", today)).toBe("último contato: há 1 dia");
    expect(formatLastContactLabel("2026-11-27T10:00:00Z", today)).toBe("último contato: há 3 dias");
  });

  it("filtra leads por nome ou telefone", () => {
    const lead = makeLead({
      email: "carlos.andrade@exemplo.com",
      empreendimento: "Residencial Jardins",
    });
    expect(matchesLeadSearch(lead, "carlos")).toBe(true);
    expect(matchesLeadSearch(lead, "91234")).toBe(true);
    expect(matchesLeadSearch(lead, "exemplo.com")).toBe(true);
    expect(matchesLeadSearch(lead, "jardins")).toBe(true);
    expect(matchesLeadSearch(lead, "maria")).toBe(false);
  });

  it("migra etapas antigas para o novo fluxo de 10 etapas", () => {
    expect(migrateLegacyLeadStatus("Novo")).toBe("Novo cliente");
    expect(migrateLegacyLeadStatus("Em contato")).toBe("1 contato");
    expect(migrateLegacyLeadStatus("Qualificado")).toBe("Em atendimento");
    expect(migrateLegacyLeadStatus("Visita/Plantão")).toBe("Em atendimento");
    expect(migrateLegacyLeadStatus("Documentação")).toBe("Em análise");
    expect(migrateLegacyLeadStatus("Proposta/Contrato")).toBe("Aprovado");
    expect(migrateLegacyLeadStatus("Vendido")).toBe("Venda realizada");
    expect(migrateLegacyLeadStatus("Bolsão")).toBe("Remarketing");
    expect(migrateLegacyLeadStatus("Perdido")).toBe("Sem interesse");
  });

  it("controla visibilidade e somente leitura da seção Crédito conforme etapa", () => {
    expect(isCreditVisibleForStatus("Novo cliente")).toBe(false);
    expect(isCreditVisibleForStatus("Em análise")).toBe(true);
    expect(isCreditVisibleForStatus("Aprovado")).toBe(true);
    expect(isCreditVisibleForStatus("Reprovado")).toBe(true);
    expect(isCreditVisibleForStatus("Venda realizada")).toBe(true);
    expect(isCreditReadOnlyForStatus("Em análise")).toBe(false);
    expect(isCreditReadOnlyForStatus("Venda realizada")).toBe(true);
  });

  it("exige motivo_perda ao marcar Sem interesse e calcula reativação padrão de 30 dias para Remarketing", () => {
    const invalid = leadUpdateSchema.safeParse({
      nome: "Maria",
      telefone: "85981403048",
      origem: "Instagram",
      status: "Sem interesse",
      motivo_perda: null,
    });
    expect(invalid.success).toBe(false);

    const valid = leadUpdateSchema.safeParse({
      nome: "Maria",
      telefone: "85981403048",
      origem: "Instagram",
      status: "Sem interesse",
      motivo_perda: "Crédito reprovado",
    });
    expect(valid.success).toBe(true);

    const today = new Date("2026-11-30T15:00:00Z");
    expect(getDefaultReactivationDate(today)).toBe("2026-12-30");
  });

  it("aplica máscara, parse e formatação BRL corretamente", () => {
    expect(formatCurrencyBRL(248672)).toBe("R$ 248.672,00");
    expect(maskCurrencyBRLInput("24867200")).toBe("R$ 248.672,00");
    expect(parseCurrencyBRL("R$ 248.672,00")).toBe(248672);
    expect(parseCurrencyBRL("")).toBeNull();
  });

  it("formata telefone brasileiro na exibição mantendo +55 quando presente", () => {
    expect(formatPhoneBR("85981403048")).toBe("(85) 98140-3048");
    expect(formatPhoneBR("+5585981403048")).toBe("+55 (85) 98140-3048");
    expect(formatPhoneBR("8532145678")).toBe("(85) 3214-5678");
    expect(getInitials("Claudia Hemilly Oliveira")).toBe("CO");
  });

  it("valida os novos campos da ficha completa do cliente (e-mail, valores e quartos)", () => {
    const base = {
      nome: "Ana Paula",
      telefone: "85981403048",
      origem: "WhatsApp",
      status: "Em atendimento" as const,
    };

    expect(leadUpdateSchema.safeParse({ ...base, email: "invalido" }).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ ...base, quartos: 0 }).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ ...base, quartos: 11 }).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ ...base, entrada_disponivel: -10 }).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ ...base, fgts: -1 }).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ ...base, valor_maximo: -500 }).success).toBe(false);

    const valid = leadUpdateSchema.safeParse({
      ...base,
      email: "ana@exemplo.com",
      entrada_disponivel: 35000,
      fgts: 12000,
      interesse_mcmv: true,
      regiao_desejada: "Aldeota",
      tipo_imovel: "Apartamento",
      quartos: 3,
      valor_maximo: 320000,
    });
    expect(valid.success).toBe(true);
  });

  it("exporta CSV com BOM UTF-8, separador ponto e vírgula, datas BR, vírgula decimal e proteção contra injeção de fórmula", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+5585999990000")).toBe("'+5585999990000");
    expect(sanitizeCsvCell("-100")).toBe("'-100");
    expect(sanitizeCsvCell("@comando")).toBe("'@comando");

    const lead = makeLead({
      nome: "=Formula Lead",
      telefone: "+5585981403048",
      email: "lead@exemplo.com",
      empreendimento: "Reserva Verde",
      renda_familiar: 7500.5,
      entrada_disponivel: 30000,
      fgts: 15000,
      interesse_mcmv: true,
      regiao_desejada: "Eusébio",
      tipo_imovel: "Casa em condomínio",
      quartos: 3,
      valor_maximo: 380000,
      valor_oportunidade: 350000,
      previsao_fechamento: "2026-12-20",
      proximo_contato: "2026-12-05",
      created_at: "2026-12-01T01:30:00Z", // 30/11/2026 em America/Fortaleza
    });

    const csv = buildLeadsCsv([lead]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]!.split(";")).toHaveLength(24);
    expect(lines[1]).toContain("'=Formula Lead");
    expect(lines[1]).toContain("'+5585981403048");
    expect(lines[1]).toContain("7500,50");
    expect(lines[1]).toContain("Sim");
    expect(lines[1]).toContain("20/12/2026");
    expect(lines[1]).toContain("05/12/2026");
    expect(lines[1]).toContain("30/11/2026");
    expect(getLeadsCsvFilename(new Date("2026-12-01T01:30:00Z"))).toBe("crm-leads-2026-11-30.csv");
  });

  it("diferencia documentos recebidos de conferidos e só completa quando todos estão conferidos", () => {
    const allReceived: LeadDocument[] = LEAD_DOCUMENT_ITEMS.map((item, idx) => ({
      id: `doc-${idx}`,
      lead_id: "lead-1",
      user_id: "user-1",
      doc_key: item.key,
      status: "Recebido",
      recebido_em: "2026-12-01T10:00:00Z",
      conferido_em: null,
      updated_at: "2026-12-01T10:00:00Z",
    }));
    const summaryReceived = summarizeLeadDocuments(allReceived);
    expect(summaryReceived.receivedCount).toBe(9);
    expect(summaryReceived.verifiedCount).toBe(0);
    expect(summaryReceived.isComplete).toBe(false);
    expect(summaryReceived.isIncomplete).toBe(true);

    const allVerified: LeadDocument[] = allReceived.map((d) => ({
      ...d,
      status: "Conferido",
      conferido_em: "2026-12-01T11:00:00Z",
    }));
    const summaryVerified = summarizeLeadDocuments(allVerified);
    expect(summaryVerified.receivedCount).toBe(9);
    expect(summaryVerified.verifiedCount).toBe(9);
    expect(summaryVerified.isComplete).toBe(true);
  });

  it("migra status legados de crédito para os novos nomes padronizados", () => {
    expect(migrateLegacyCreditStatus("Não iniciado")).toBe("Não iniciada");
    expect(migrateLegacyCreditStatus("Pendência")).toBe("Pendente");
    expect(migrateLegacyCreditStatus("Aprovado")).toBe("Aprovada");
    expect(migrateLegacyCreditStatus("Reprovado")).toBe("Reprovada");
    expect(migrateLegacyCreditStatus("Aguardando documentos")).toBe("Aguardando documentos");
  });
});

describe("formatLeadName e maskPhoneBRInput", () => {
  it("limpa apostrofo final e caixa alta/baixa do nome", () => {
    expect(formatLeadName("MARIA DA SILVA'")).toBe("Maria da Silva");
    expect(formatLeadName("joao de souza")).toBe("Joao de Souza");
    expect(formatLeadName("Ana Beatriz")).toBe("Ana Beatriz");
  });

  it("mascara telefone progressivamente", () => {
    expect(maskPhoneBRInput("85981403048")).toBe("(85) 98140-3048");
    expect(maskPhoneBRInput("5585981403048")).toBe("(85) 98140-3048");
    expect(maskPhoneBRInput("85")).toBe("(85");
    expect(maskPhoneBRInput("")).toBe("");
  });
});
