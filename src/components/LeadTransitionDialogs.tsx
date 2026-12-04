import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { LOSS_REASONS, getDefaultReactivationDate } from "@/lib/crm-types";

interface PerdidoDialogProps {
  open: boolean;
  leadName: string;
  initialReason?: string | null | undefined;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (motivoPerda: string) => void;
}

export function PerdidoDialog({
  open,
  leadName,
  initialReason,
  submitting = false,
  onCancel,
  onConfirm,
}: PerdidoDialogProps) {
  const [reason, setReason] = useState(initialReason || "");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Selecione o motivo da perda.");
      return;
    }
    setError(null);
    onConfirm(reason.trim());
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="perdido-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl"
      >
        <h2 id="perdido-dialog-title" className="text-lg font-bold text-foreground">
          Marcar como Sem interesse
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Informe o motivo da perda para <strong>{leadName}</strong>.
        </p>

        <div className="mt-4">
          <label htmlFor="motivo-perda-select" className="mb-1 block text-sm font-medium text-foreground">
            Motivo da perda *
          </label>
          <select
            id="motivo-perda-select"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError(null);
            }}
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Selecione um motivo...</option>
            {LOSS_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p role="alert" className="mt-2 rounded-lg bg-overdue-bg px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="mt-5 flex gap-2.5">
          <Button
            variant="ghost"
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="min-h-11 flex-1 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted"
          >
            Cancelar
          </Button>
          <Button
            variant="ghost"
            type="submit"
            disabled={submitting}
            className="min-h-11 flex-1 rounded-xl bg-destructive text-sm font-semibold text-destructive-foreground hover:opacity-95"
          >
            {submitting ? "Salvando..." : "Confirmar"}
          </Button>
        </div>
      </form>
    </div>
  );
}

interface BolsaoDialogProps {
  open: boolean;
  leadName: string;
  initialDate?: string | null | undefined;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (dataReativacao: string | null) => void;
}

export function BolsaoDialog({
  open,
  leadName,
  initialDate,
  submitting = false,
  onCancel,
  onConfirm,
}: BolsaoDialogProps) {
  const [date, setDate] = useState(initialDate ?? "");

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onConfirm(date.trim() ? date.trim() : null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bolsao-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl"
      >
        <h2 id="bolsao-dialog-title" className="text-lg font-bold text-foreground">
          Mover para Remarketing
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Defina uma data opcional para reativar <strong>{leadName}</strong>.
        </p>

        <div className="mt-4">
          <label htmlFor="bolsao-reativacao" className="mb-1 block text-sm font-medium text-foreground">
            Data de reativação (opcional)
          </label>
          <input
            id="bolsao-reativacao"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="mt-5 flex gap-2.5">
          <Button
            variant="ghost"
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="min-h-11 flex-1 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted"
          >
            Cancelar
          </Button>
          <Button
            variant="ghost"
            type="submit"
            disabled={submitting}
            className="min-h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-95"
          >
            {submitting ? "Movendo..." : "Mover para Remarketing"}
          </Button>
        </div>
      </form>
    </div>
  );
}

interface CreditRejectedDialogProps {
  open: boolean;
  leadName: string;
  onKeepStage: () => void;
  onMoveToBolsao: (dataReativacao: string | null, motivoCurto: string) => void;
}

export function CreditRejectedDialog({
  open,
  leadName,
  onKeepStage,
  onMoveToBolsao,
}: CreditRejectedDialogProps) {
  const [date, setDate] = useState(() => getDefaultReactivationDate());
  const [reason, setReason] = useState("");

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onMoveToBolsao(date.trim() ? date.trim() : null, reason.trim());
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="credit-rejected-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={onKeepStage}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl"
      >
        <h2 id="credit-rejected-title" className="text-lg font-bold text-foreground">
          Crédito reprovado — mover para Remarketing?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Deseja mover <strong>{leadName}</strong> para Remarketing e agendar a reativação?
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="reprovado-reativacao" className="mb-1 block text-sm font-medium text-foreground">
              Data de reativação
            </label>
            <input
              id="reprovado-reativacao"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label htmlFor="reprovado-motivo" className="mb-1 block text-sm font-medium text-foreground">
              Motivo curto (adicionado às observações)
            </label>
            <input
              id="reprovado-motivo"
              type="text"
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: Restrição no CPF, renda insuficiente..."
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          <Button
            variant="ghost"
            type="button"
            onClick={onKeepStage}
            className="min-h-11 flex-1 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted"
          >
            Manter etapa
          </Button>
          <Button
            variant="ghost"
            type="submit"
            className="min-h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-95"
          >
            Mover para Remarketing
          </Button>
        </div>
      </form>
    </div>
  );
}