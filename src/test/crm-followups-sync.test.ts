import { beforeEach, describe, expect, it, vi } from "vitest";

interface RecordedCall {
  table: string;
  op: string | null;
  payload: unknown;
  filters: Array<[string, unknown]>;
}

const backend = vi.hoisted(() => {
  const results: Array<{ data: unknown; error: unknown }> = [];
  const calls: RecordedCall[] = [];
  const from = vi.fn((table: string) => {
    const call: RecordedCall = { table, op: null, payload: undefined, filters: [] };
    calls.push(call);
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "order"]) {
      chain[method] = vi.fn(() => chain);
    }
    for (const method of ["insert", "update", "delete"]) {
      chain[method] = vi.fn((payload: unknown) => {
        call.op = method;
        call.payload = payload;
        return chain;
      });
    }
    for (const method of ["eq", "in"]) {
      chain[method] = vi.fn((column: string, value: unknown) => {
        call.filters.push([column, value]);
        return chain;
      });
    }
    chain.single = vi.fn(() => Promise.resolve(results.shift() ?? { data: null, error: null }));
    chain.maybeSingle = chain.single;
    chain.then = (resolve: (value: { data: unknown; error: unknown }) => unknown) =>
      Promise.resolve(resolve(results.shift() ?? { data: null, error: null }));
    return chain;
  });
  return { results, calls, from };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: backend.from } }));

import {
  closeActiveLeadFollowUps,
  completeLeadFollowUp,
  computeNextFollowUpDate,
  postponeLeadFollowUp,
  saveLeadFollowUp,
  setLeadFollowUpStatus,
  type LeadFollowUp,
} from "@/lib/crm-followups";
import { getDateStringInFortaleza } from "@/lib/crm-types";

function makeFollowUp(overrides: Partial<LeadFollowUp> = {}): LeadFollowUp {
  return {
    id: "fu-1",
    user_id: "owner-1",
    lead_id: "lead-1",
    tipo: "Regularização de crédito",
    data_inicio: "2026-12-07",
    frequencia_dias: 45,
    horario_preferencial: "12:00:00",
    observacoes: "",
    proxima_data: "2027-01-21",
    status: "Ativo",
    ultima_interacao_em: null,
    ultimo_resultado: null,
    total_concluidos: 0,
    encerrado_em: null,
    created_at: "2026-12-07T12:00:00Z",
    updated_at: "2026-12-07T12:00:00Z",
    ...overrides,
  };
}

function queue(...datas: unknown[]) {
  for (const data of datas) backend.results.push({ data, error: null });
}

function leadUpdates() {
  return backend.calls.filter((c) => c.table === "leads" && c.op === "update");
}

beforeEach(() => {
  vi.clearAllMocks();
  backend.results.length = 0;
  backend.calls.length = 0;
});

describe("Sincronização follow-up ↔ próximo contato do lead", () => {
  it("salvar follow-up ativo grava proximo_contato = proxima_data (45 dias)", async () => {
    const saved = makeFollowUp();
    queue(saved, null); // insert follow-up, update lead
    const result = await saveLeadFollowUp("owner-1", "lead-1", null, {
      ativo: true,
      tipo: "Regularização de crédito",
      data_inicio: "2026-12-07",
      frequencia_dias: 45,
      horario_preferencial: "12:00",
      observacoes: "",
      proxima_data: "2027-01-21",
    });
    expect(result.proxima_data).toBe("2027-01-21");
    expect(leadUpdates()).toHaveLength(1);
    expect(leadUpdates()[0].payload).toEqual(
      expect.objectContaining({ proximo_contato: "2027-01-21" }),
    );
    expect(leadUpdates()[0].filters).toContainEqual(["id", "lead-1"]);
  });

  it("salvar follow-up novo pausado não mexe no próximo contato manual", async () => {
    queue(makeFollowUp({ status: "Pausado" }));
    await saveLeadFollowUp("owner-1", "lead-1", null, {
      ativo: false,
      tipo: "Retorno de conversa",
      data_inicio: "2026-12-07",
      frequencia_dias: 5,
      horario_preferencial: null,
      observacoes: "",
      proxima_data: "2026-12-12",
    });
    expect(leadUpdates()).toHaveLength(0);
  });

  it("pausar ao salvar limpa só o próximo contato sincronizado por este follow-up", async () => {
    const previous = makeFollowUp({ proxima_data: "2026-12-12", frequencia_dias: 5 });
    queue(previous, makeFollowUp({ status: "Pausado", proxima_data: "2027-01-21" }), null);
    await saveLeadFollowUp("owner-1", "lead-1", "fu-1", {
      ativo: false,
      tipo: "Regularização de crédito",
      data_inicio: "2026-12-07",
      frequencia_dias: 45,
      horario_preferencial: "12:00",
      observacoes: "",
      proxima_data: "2027-01-21",
    });
    expect(leadUpdates()).toHaveLength(1);
    expect(leadUpdates()[0].payload).toEqual(expect.objectContaining({ proximo_contato: null }));
    // Limpeza condicional: um próximo contato manual diferente é preservado.
    expect(leadUpdates()[0].filters).toContainEqual(["proximo_contato", "2026-12-12"]);
  });

  it("concluir follow-up ativo sincroniza a nova data gerada", async () => {
    const followUp = makeFollowUp();
    const expectedNext = computeNextFollowUpDate(getDateStringInFortaleza(), 45);
    queue(null, makeFollowUp({ proxima_data: expectedNext, total_concluidos: 1 }), null);
    const result = await completeLeadFollowUp("owner-1", followUp, {
      resultado: "Não respondeu",
      observacoes: "",
    });
    expect(result.proxima_data).toBe(expectedNext);
    expect(leadUpdates()).toHaveLength(1);
    expect(leadUpdates()[0].payload).toEqual(
      expect.objectContaining({ proximo_contato: expectedNext }),
    );
  });

  it("adiar follow-up ativo sincroniza; adiar pausado não cria retorno fantasma", async () => {
    queue(makeFollowUp(), makeFollowUp({ proxima_data: "2027-01-25" }), null);
    await postponeLeadFollowUp("owner-1", "fu-1", "2027-01-25");
    expect(leadUpdates()[0].payload).toEqual(
      expect.objectContaining({ proximo_contato: "2027-01-25" }),
    );

    backend.calls.length = 0;
    queue(
      makeFollowUp({ status: "Pausado" }),
      makeFollowUp({ status: "Pausado", proxima_data: "2027-01-25" }),
    );
    await postponeLeadFollowUp("owner-1", "fu-1", "2027-01-25");
    expect(leadUpdates()).toHaveLength(0);
  });

  it("retomar sincroniza a data; pausar/encerrar limpa condicionalmente", async () => {
    queue(makeFollowUp({ status: "Pausado" }), makeFollowUp({ status: "Ativo" }), null);
    await setLeadFollowUpStatus("owner-1", "fu-1", "Ativo");
    expect(leadUpdates()[0].payload).toEqual(
      expect.objectContaining({ proximo_contato: "2027-01-21" }),
    );

    backend.calls.length = 0;
    queue(makeFollowUp(), makeFollowUp({ status: "Encerrado" }), null);
    await setLeadFollowUpStatus("owner-1", "fu-1", "Encerrado");
    expect(leadUpdates()[0].payload).toEqual(expect.objectContaining({ proximo_contato: null }));
    expect(leadUpdates()[0].filters).toContainEqual(["proximo_contato", "2027-01-21"]);
  });

  it("encerrar acompanhamentos limpa só a data do follow-up ativo", async () => {
    queue(
      [
        { proxima_data: "2027-01-21", status: "Ativo" },
        { proxima_data: "2026-12-12", status: "Pausado" },
      ],
      null, // update follow-ups
      null, // update lead (condicional)
    );
    await closeActiveLeadFollowUps("owner-1", "lead-1");
    expect(leadUpdates()).toHaveLength(1);
    expect(leadUpdates()[0].payload).toEqual(expect.objectContaining({ proximo_contato: null }));
    expect(leadUpdates()[0].filters).toContainEqual(["proximo_contato", "2027-01-21"]);
  });
});
