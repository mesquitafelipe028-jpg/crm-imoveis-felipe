import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD_STATUSES, leadUpdateSchema } from "@/lib/crm-types";

const backend = vi.hoisted(() => {
  const result: { data: unknown; error: unknown } = { data: [], error: null };
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    maybeSingle: vi.fn(),
    single: vi.fn(),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(resolve(result)),
  };
  return { result, chain, from: vi.fn(() => chain) };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: backend.from } }));
import {
  createLead,
  createLeadNote,
  deleteLead,
  deleteLeadNote,
  getLeadById,
  listLeadNotes,
  listLeads,
  sortLeadsByUpdatedAt,
  updateLead,
} from "@/lib/crm-store";
const row = {
  id: "lead-1",
  user_id: "owner-1",
  nome: "Maria",
  telefone: "11999999999",
  origem: "Instagram",
  status: "Novo cliente",
  observacoes: "",
  proximo_contato: null,
  empreendimento: null,
  renda_familiar: null,
  valor_oportunidade: null,
  previsao_fechamento: null,
  credito_status: "Não iniciada",
  temperatura: null,
  tipos_imovel: [],
  caracteristicas_desejadas: [],
  empreendimentos_apresentados: [],
  credito_data_envio: null,
  credito_pendencia: "",
  motivo_perda: null,
  data_reativacao: null,
  created_at: "2026-11-30T00:00:00Z",
  updated_at: "2026-11-30T00:00:00Z",
};
const noteRow = {
  id: "note-1",
  lead_id: "lead-1",
  user_id: "owner-1",
  texto: "Ligação realizada",
  created_at: "2026-11-30T15:00:00Z",
};
beforeEach(() => {
  vi.clearAllMocks();
  backend.result.data = [];
  backend.result.error = null;
  for (const mock of [
    backend.chain.select,
    backend.chain.eq,
    backend.chain.order,
    backend.chain.insert,
    backend.chain.update,
    backend.chain.delete,
    backend.chain.maybeSingle,
    backend.chain.single,
  ])
    mock.mockReturnValue(backend.chain);
});
describe("Persistência privada no backend", () => {
  it("lista apenas os leads do dono e ordena pela atualização mais recente", async () => {
    backend.result.data = [row];
    expect(await listLeads("owner-1")).toEqual([row]);
    expect(backend.from).toHaveBeenCalledWith("leads");
    expect(backend.chain.eq).toHaveBeenCalledWith("user_id", "owner-1");
    expect(backend.chain.order).toHaveBeenCalledWith("updated_at", { ascending: false });
    expect(backend.chain.order).toHaveBeenCalledWith("created_at", { ascending: false });
  });
  it("ordena os leads pela atualização mais recente mesmo se o banco devolver fora de ordem", async () => {
    const antigoAtualizado = {
      ...row,
      id: "lead-antigo",
      updated_at: "2026-12-04T10:00:00Z",
      created_at: "2026-11-01T00:00:00Z",
    };
    const novoCriado = {
      ...row,
      id: "lead-novo",
      updated_at: "2026-11-30T00:00:00Z",
      created_at: "2026-11-30T00:00:00Z",
    };
    backend.result.data = [novoCriado, antigoAtualizado];
    const listed = await listLeads("owner-1");
    expect(listed.map((lead) => lead.id)).toEqual(["lead-antigo", "lead-novo"]);
  });
  it("desempata a ordenação pelo cadastro mais recente", async () => {
    const primeiro = {
      ...row,
      id: "lead-a",
      updated_at: "2026-12-01T10:00:00Z",
      created_at: "2026-11-01T00:00:00Z",
    };
    const segundo = {
      ...row,
      id: "lead-b",
      updated_at: "2026-12-01T10:00:00Z",
      created_at: "2026-11-20T00:00:00Z",
    };
    backend.result.data = [primeiro, segundo];
    const listed = await listLeads("owner-1");
    expect(listed.map((lead) => lead.id)).toEqual(["lead-b", "lead-a"]);
  });
  it("ordenação por atualização não altera a lista original", () => {
    const leads = [
      { ...row, id: "lead-a", updated_at: "2026-11-01T00:00:00Z" },
      { ...row, id: "lead-b", updated_at: "2026-12-01T00:00:00Z" },
    ];
    const sorted = sortLeadsByUpdatedAt(leads as never);
    expect(sorted.map((lead) => lead.id)).toEqual(["lead-b", "lead-a"]);
    expect(leads.map((lead) => lead.id)).toEqual(["lead-a", "lead-b"]);
  });
  it("consulta detalhes pelo dono e identificador", async () => {
    backend.result.data = row;
    expect(await getLeadById("owner-1", "lead-1")).toEqual(row);
    expect(backend.chain.eq).toHaveBeenCalledWith("user_id", "owner-1");
    expect(backend.chain.eq).toHaveBeenCalledWith("id", "lead-1");
  });
  it("cria com dono e etapa definidos pelo banco e data vazia como null", async () => {
    backend.result.data = row;
    await createLead({
      nome: " Maria ",
      telefone: "11999999999",
      origem: "Instagram",
      proximo_contato: "",
    });
    expect(backend.chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        nome: "Maria",
        telefone: "11999999999",
        origem: "Instagram",
        observacoes: "",
        proximo_contato: null,
        updated_at: expect.any(String),
      }),
    );
  });
  it("mover de etapa atualiza o registro restrito ao dono", async () => {
    backend.result.data = { ...row, status: "Em atendimento" };
    expect((await updateLead("owner-1", "lead-1", { status: "Em atendimento" })).status).toBe(
      "Em atendimento",
    );
    expect(backend.chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Em atendimento", updated_at: expect.any(String) }),
    );
    expect(backend.chain.eq).toHaveBeenCalledWith("user_id", "owner-1");
    expect(backend.chain.eq).toHaveBeenCalledWith("id", "lead-1");
  });
  it("exclui somente o registro do dono e exige confirmação do banco", async () => {
    backend.result.data = [{ id: "lead-1" }];
    await deleteLead("owner-1", "lead-1");
    expect(backend.chain.eq).toHaveBeenCalledWith("user_id", "owner-1");
    expect(backend.chain.eq).toHaveBeenCalledWith("id", "lead-1");
    backend.result.data = [];
    await expect(deleteLead("owner-1", "lead-1")).rejects.toThrow();
  });
  it("não trata falhas do backend como listas vazias", async () => {
    backend.result.error = { code: "42501" };
    await expect(listLeads("owner-1")).rejects.toThrow();
  });
  it("aceita somente as dez etapas solicitadas", () => {
    expect(LEAD_STATUSES).toEqual([
      "Novo cliente",
      "1 contato",
      "Em atendimento",
      "Em análise",
      "Aprovado",
      "Reprovado",
      "Remarketing",
      "Sem interesse",
      "Venda realizada",
      "Lista",
    ]);
    for (const status of LEAD_STATUSES) {
      expect(
        leadUpdateSchema.safeParse({
          nome: row.nome,
          telefone: row.telefone,
          origem: row.origem,
          status,
          proximo_contato: "",
          motivo_perda: status === "Sem interesse" ? "Sem interesse" : null,
        }).success,
      ).toBe(true);
    }
    expect(
      leadUpdateSchema.safeParse({
        nome: row.nome,
        telefone: row.telefone,
        origem: row.origem,
        status: "Inválido",
        proximo_contato: "",
      }).success,
    ).toBe(false);
  });
  it("adia e conclui follow-up atualizando proximo_contato", async () => {
    backend.result.data = { ...row, proximo_contato: "2026-12-05" };
    expect(
      (await updateLead("owner-1", "lead-1", { proximo_contato: "2026-12-05" })).proximo_contato,
    ).toBe("2026-12-05");
    expect(backend.chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ proximo_contato: "2026-12-05", updated_at: expect.any(String) }),
    );

    backend.result.data = { ...row, proximo_contato: null };
    expect(
      (await updateLead("owner-1", "lead-1", { proximo_contato: null })).proximo_contato,
    ).toBeNull();
    expect(backend.chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ proximo_contato: null, updated_at: expect.any(String) }),
    );
  });
  it("lista, cria e exclui anotações do lead restritas ao dono", async () => {
    backend.result.data = [noteRow];
    expect(await listLeadNotes("owner-1", "lead-1")).toEqual([noteRow]);
    expect(backend.from).toHaveBeenCalledWith("lead_notes");
    expect(backend.chain.order).toHaveBeenCalledWith("created_at", { ascending: false });

    backend.result.data = noteRow;
    expect(await createLeadNote("lead-1", "  Ligação realizada  ")).toEqual(noteRow);
    expect(backend.chain.insert).toHaveBeenCalledWith({
      lead_id: "lead-1",
      texto: "Ligação realizada",
    });
    // Registrar a anotação atualiza o lead para ele subir ao topo da coluna.
    expect(backend.from).toHaveBeenCalledWith("leads");
    expect(backend.chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ updated_at: expect.any(String) }),
    );
    expect(backend.chain.eq).toHaveBeenCalledWith("id", "lead-1");

    backend.result.data = [{ id: "note-1" }];
    await deleteLeadNote("owner-1", "note-1");
    expect(backend.chain.eq).toHaveBeenCalledWith("user_id", "owner-1");
    expect(backend.chain.eq).toHaveBeenCalledWith("id", "note-1");
  });
});
