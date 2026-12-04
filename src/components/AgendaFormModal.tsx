import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HourSlotPicker } from "@/components/HourSlotPicker";
import {
  AGENDA_TYPES,
  agendaItemCreateSchema,
  type AgendaType,
} from "@/lib/crm-agenda";
import {
  QUICK_TASK_TEMPLATES,
  getDateStringInFortaleza,
  type Lead,
} from "@/lib/crm-types";
import type { AgendaItemInput } from "@/lib/crm-store";

interface AgendaFormModalProps {
  open: boolean;
  defaultType?: AgendaType;
  fixedLead?: Lead;
  leads?: Lead[];
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (input: AgendaItemInput) => Promise<void>;
}

export function AgendaFormModal({
  open,
  defaultType = "Tarefa",
  fixedLead,
  leads = [],
  submitting = false,
  onClose,
  onSubmit,
}: AgendaFormModalProps) {
  const [tipo, setTipo] = useState<AgendaType>(defaultType);
  const [titulo, setTitulo] = useState("");
  const [dataAgenda, setDataAgenda] = useState(() => getDateStringInFortaleza());
  const [hora, setHora] = useState("");
  const [local, setLocal] = useState("");
  const [descricao, setDescricao] = useState("");
  const [leadId, setLeadId] = useState<string>(fixedLead?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTipo(defaultType);
    setTitulo("");
    setDataAgenda(getDateStringInFortaleza());
    setHora(defaultType === "Visita" ? "10:00" : "");
    setLeadId(fixedLead?.id ?? "");
    setLocal(defaultType === "Visita" ? (fixedLead?.empreendimento ?? "") : "");
    setDescricao("");
    setError(null);
  }, [open, defaultType, fixedLead]);

  if (!open) return null;

  function handleTypeChange(next: AgendaType) {
    setTipo(next);
    if (next === "Visita") {
      if (!hora) setHora("10:00");
      const selectedLead = fixedLead ?? leads.find((l) => l.id === leadId);
      if (!local && selectedLead?.empreendimento) {
        setLocal(selectedLead.empreendimento);
      }
    }
  }

  function handleLeadChange(nextLeadId: string) {
    setLeadId(nextLeadId);
    if (tipo === "Visita" && !local) {
      const found = leads.find((l) => l.id === nextLeadId);
      if (found?.empreendimento) setLocal(found.empreendimento);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = agendaItemCreateSchema.safeParse({
      tipo,
      titulo,
      descricao,
      data_agenda: dataAgenda,
      hora: hora.trim() || null,
      local: local.trim() || null,
      lead_id: fixedLead?.id ?? (leadId || null),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos informados.");
      return;
    }
    setError(null);
    try {
      await onSubmit({
        tipo: parsed.data.tipo,
        titulo: parsed.data.titulo,
        descricao: parsed.data.descricao ?? "",
        data_agenda: parsed.data.data_agenda,
        hora: parsed.data.hora ?? null,
        local: parsed.data.local ?? null,
        lead_id: parsed.data.lead_id ?? null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Novo agendamento"
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:max-w-md sm:rounded-2xl sm:pb-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">
            {tipo === "Visita" ? "Agendar visita" : "Nova tarefa"}
          </h2>
          <Button
            variant="ghost"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-10 min-w-10 rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {AGENDA_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleTypeChange(option)}
                className={`min-h-11 rounded-xl text-sm font-semibold transition-colors ${
                  tipo === option
                    ? option === "Visita"
                      ? "border border-gold bg-gold-soft text-foreground"
                      : "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground hover:bg-muted"
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Opções rápidas</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TASK_TEMPLATES.map((tpl) => {
                const selected = titulo === tpl;
                return (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => {
                      setTitulo(tpl === "Outros" ? "" : tpl);
                      if (tpl === "Agendar visita" || tpl === "Confirmar visita") {
                        handleTypeChange("Visita");
                      } else {
                        handleTypeChange("Tarefa");
                      }
                    }}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {tpl}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="agenda-titulo" className="mb-1 block text-xs font-medium text-muted-foreground">
              Título *
            </label>
            <input
              id="agenda-titulo"
              type="text"
              required
              maxLength={200}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder={tipo === "Visita" ? "Ex.: Visita ao decorado" : "Ex.: Enviar simulação"}
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </div>

          {!fixedLead && (
            <div>
              <label htmlFor="agenda-lead" className="mb-1 block text-xs font-medium text-muted-foreground">
                Cliente (opcional)
              </label>
              <select
                id="agenda-lead"
                value={leadId}
                onChange={(e) => handleLeadChange(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
              >
                <option value="">Tarefa avulsa (sem cliente)</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="agenda-data" className="mb-1 block text-xs font-medium text-muted-foreground">
                Data *
              </label>
              <input
                id="agenda-data"
                type="date"
                required
                value={dataAgenda}
                onChange={(e) => setDataAgenda(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="agenda-hora" className="mb-1 block text-xs font-medium text-muted-foreground">
                Hora {tipo === "Visita" ? "*" : "(opcional)"}
              </label>
              <input
                id="agenda-hora"
                type="time"
                required={tipo === "Visita"}
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
              />
            </div>
          </div>

          <HourSlotPicker
            value={hora}
            allowClear={tipo === "Tarefa"}
            onChange={setHora}
          />

          <div>
            <label htmlFor="agenda-local" className="mb-1 block text-xs font-medium text-muted-foreground">
              Local (opcional)
            </label>
            <input
              id="agenda-local"
              type="text"
              maxLength={200}
              value={local}
              onChange={(e) => setLocal(e.target.value)}
              placeholder="Ex.: Stand de vendas / Empreendimento"
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="agenda-desc" className="mb-1 block text-xs font-medium text-muted-foreground">
              Descrição (opcional)
            </label>
            <textarea
              id="agenda-desc"
              rows={2}
              maxLength={2000}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Detalhes adicionais..."
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              variant="ghost"
              type="button"
              onClick={onClose}
              className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-muted"
            >
              Cancelar
            </Button>
            <Button
              variant="ghost"
              type="submit"
              disabled={submitting}
              className="min-h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              {submitting ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}