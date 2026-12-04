import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateBR, getDateStringInFortaleza } from "@/lib/crm-types";
import {
  FOLLOW_UP_OUTCOMES,
  computeNextFollowUpDate,
  followUpCompleteSchema,
  formatFrequencyLabel,
  type FollowUpCompleteInput,
  type FollowUpOutcome,
  type LeadFollowUp,
} from "@/lib/crm-followups";

interface FollowUpCompleteModalProps {
  open: boolean;
  leadName: string;
  followUp: LeadFollowUp | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (input: FollowUpCompleteInput) => Promise<void>;
}

export function FollowUpCompleteModal({
  open,
  leadName,
  followUp,
  submitting = false,
  onClose,
  onSubmit,
}: FollowUpCompleteModalProps) {
  const [resultado, setResultado] = useState<FollowUpOutcome>("Conversou com o cliente");
  const [observacoes, setObservacoes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setResultado("Conversou com o cliente");
    setObservacoes("");
    setError(null);
  }, [open, followUp?.id]);

  if (!open || !followUp) return null;

  const nextDatePreview =
    followUp.status === "Ativo"
      ? computeNextFollowUpDate(getDateStringInFortaleza(), followUp.frequencia_dias)
      : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = followUpCompleteSchema.safeParse({ resultado, observacoes });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos informados.");
      return;
    }
    setError(null);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Concluir contato de follow-up"
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:max-w-md sm:rounded-2xl sm:pb-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">Concluir contato</h2>
            <p className="truncate text-xs text-muted-foreground">
              {leadName} • {followUp.tipo}
            </p>
          </div>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Resultado do contato *
            </p>
            <div className="space-y-1.5">
              {FOLLOW_UP_OUTCOMES.map((option) => {
                const selected = resultado === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setResultado(option)}
                    className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 text-left text-sm font-medium transition-colors ${
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    <span>{option}</span>
                    {selected && <CheckCircle2 className="size-4 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="fu-complete-obs" className="mb-1 block text-xs font-medium text-muted-foreground">
              Observações (opcional)
            </label>
            <textarea
              id="fu-complete-obs"
              rows={3}
              maxLength={2000}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Anote o que foi combinado com o cliente..."
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </div>

          {nextDatePreview && (
            <div className="rounded-xl border border-gold/40 bg-gold-soft/40 px-3.5 py-2.5 text-xs text-foreground">
              Próximo lembrete automático:{" "}
              <strong>{formatDateBR(nextDatePreview)}</strong> (
              {formatFrequencyLabel(followUp.frequencia_dias)})
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2">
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
              {submitting ? "Salvando..." : "Confirmar conclusão"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}