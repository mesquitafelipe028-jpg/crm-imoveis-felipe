import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FollowUpConfigModal } from "@/components/FollowUpConfigModal";
import type { LeadFollowUp } from "@/lib/crm-followups";

function renderModal(existing: LeadFollowUp | null) {
  return render(
    <FollowUpConfigModal
      open
      leadName="Cliente teste"
      existing={existing}
      onClose={vi.fn()}
      onSubmit={vi.fn(async () => {})}
    />,
  );
}

function dateInputs() {
  return {
    inicio: screen.getByLabelText(/Data do primeiro contato/) as HTMLInputElement,
    proxima: screen.getByLabelText(/Próxima data de retorno/) as HTMLInputElement,
  };
}

describe("FollowUpConfigModal — recálculo da próxima data", () => {
  it("frequência personalizada de 45 dias: 07/12/2026 → 21/01/2027", () => {
    renderModal(null);
    const { inicio, proxima } = dateInputs();
    fireEvent.change(inicio, { target: { value: "2026-12-07" } });
    // Frequência padrão de 5 dias já recalcula a partir do primeiro contato.
    expect(proxima.value).toBe("2026-12-12");

    fireEvent.click(screen.getByRole("button", { name: "Personalizado" }));
    fireEvent.change(screen.getByLabelText(/Repetir a cada/), { target: { value: "45" } });
    expect(proxima.value).toBe("2027-01-21");
  });

  it("respeita edição manual da próxima data até mudar frequência ou início", () => {
    renderModal(null);
    const { inicio, proxima } = dateInputs();
    fireEvent.change(inicio, { target: { value: "2026-12-07" } });
    fireEvent.change(proxima, { target: { value: "2027-02-01" } });
    expect(proxima.value).toBe("2027-02-01");

    fireEvent.click(screen.getByRole("button", { name: "A cada 7 dias" }));
    expect(proxima.value).toBe("2026-12-14");
  });

  it("abrir follow-up existente preserva a data salva; mudar o início recalcula", () => {
    const existing: LeadFollowUp = {
      id: "fu-1",
      user_id: "owner-1",
      lead_id: "lead-1",
      tipo: "Retorno de conversa",
      data_inicio: "2026-12-07",
      frequencia_dias: 5,
      horario_preferencial: null,
      observacoes: "",
      proxima_data: "2026-12-20",
      status: "Ativo",
      ultima_interacao_em: null,
      ultimo_resultado: null,
      total_concluidos: 0,
      encerrado_em: null,
      created_at: "2026-12-07T12:00:00Z",
      updated_at: "2026-12-07T12:00:00Z",
    };
    renderModal(existing);
    const { inicio, proxima } = dateInputs();
    expect(proxima.value).toBe("2026-12-20");

    fireEvent.change(inicio, { target: { value: "2026-12-10" } });
    expect(proxima.value).toBe("2026-12-15");
  });
});
