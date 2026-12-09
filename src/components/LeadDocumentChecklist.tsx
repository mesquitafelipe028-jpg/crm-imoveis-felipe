import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Clock, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DOCUMENT_STATUSES,
  LEAD_DOCUMENT_ITEMS,
  formatDateTimeBR,
  summarizeLeadDocuments,
  type DocumentStatus,
  type LeadDocument,
  type LeadDocumentKey,
} from "@/lib/crm-types";
import { updateLead, upsertLeadDocument } from "@/lib/crm-store";

interface LeadDocumentChecklistProps {
  userId: string;
  leadId: string;
  documents: LeadDocument[];
  initialObservations: string;
}

export function LeadDocumentChecklist({
  userId,
  leadId,
  documents,
  initialObservations,
}: LeadDocumentChecklistProps) {
  const queryClient = useQueryClient();
  const [obs, setObs] = useState(initialObservations);
  const [savingKey, setSavingKey] = useState<LeadDocumentKey | null>(null);

  const docByKey = new Map(documents.map((d) => [d.doc_key, d]));
  const summary = summarizeLeadDocuments(documents);
  const receivedPct = Math.round((summary.receivedCount / summary.total) * 100);
  const verifiedPct = Math.round((summary.verifiedCount / summary.total) * 100);

  const toggleMutation = useMutation({
    mutationFn: async ({
      docKey,
      status,
    }: {
      docKey: LeadDocumentKey;
      status: DocumentStatus;
    }) => {
      setSavingKey(docKey);
      return upsertLeadDocument(leadId, docKey, status, docByKey.get(docKey) ?? null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lead_documents", userId, leadId] });
      void queryClient.invalidateQueries({ queryKey: ["lead_activities", userId, leadId] });
      toast.success("Documento atualizado!");
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => setSavingKey(null),
  });

  const obsMutation = useMutation({
    mutationFn: () =>
      updateLead(userId, leadId, { documentacao_observacoes: obs.trim() }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["leads", userId, leadId] });
      void queryClient.invalidateQueries({ queryKey: ["leads", userId] });
      toast.success("Observações da documentação salvas!");
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <section aria-label="Documentação" className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-foreground">Documentação</h2>
            <p className="text-xs text-muted-foreground">
              O checklist só é considerado completo quando todos os documentos estiverem conferidos.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              summary.isComplete
                ? "bg-credit-approved-bg text-credit-approved-fg"
                : "bg-credit-pending-bg text-credit-pending-fg"
            }`}
          >
            <FileCheck2 className="size-3.5" />
            {summary.isComplete ? "Completa" : "Incompleta"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-muted-foreground">Recebidos</span>
              <span className="text-foreground">
                {summary.receivedCount}/{summary.total} ({receivedPct}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gold transition-all"
                style={{ width: `${receivedPct}%` }}
              />
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-muted-foreground">Conferidos</span>
              <span className="text-foreground">
                {summary.verifiedCount}/{summary.total} ({verifiedPct}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${verifiedPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {LEAD_DOCUMENT_ITEMS.map((item) => {
            const record = docByKey.get(item.key);
            const status: DocumentStatus = record?.status ?? "Pendente";
            const isSaving = savingKey === item.key;

            return (
              <div
                key={item.key}
                className="flex flex-col gap-2.5 rounded-xl border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{item.label}</p>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    {record?.recebido_em && (
                      <span>Recebido em {formatDateTimeBR(record.recebido_em)}</span>
                    )}
                    {record?.conferido_em && (
                      <span className="font-medium text-credit-approved-fg">
                        Conferido em {formatDateTimeBR(record.conferido_em)}
                      </span>
                    )}
                    {!record?.recebido_em && !record?.conferido_em && (
                      <span>Aguardando envio</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:shrink-0">
                  {DOCUMENT_STATUSES.map((option) => {
                    const active = status === option;
                    const activeCls =
                      option === "Conferido"
                        ? "bg-primary text-primary-foreground border-primary"
                        : option === "Recebido"
                          ? "bg-gold-soft text-foreground border-gold"
                          : "bg-muted text-foreground border-border";
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={isSaving}
                        aria-pressed={active}
                        onClick={() => {
                          if (!active) {
                            toggleMutation.mutate({ docKey: item.key, status: option });
                          }
                        }}
                        className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? activeCls
                            : "border-border bg-card text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {option === "Pendente" && <Clock className="size-3.5" />}
                        {option === "Recebido" && <Check className="size-3.5" />}
                        {option === "Conferido" && <CheckCheck className="size-3.5" />}
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <label
          htmlFor="doc-observacoes"
          className="block text-sm font-semibold text-foreground"
        >
          Observações sobre documentos pendentes ou ilegíveis
        </label>
        <textarea
          id="doc-observacoes"
          rows={3}
          maxLength={2000}
          value={obs}
          onChange={(e) => setObs(e.target.value)}
          placeholder="Ex.: Comprovante de renda enviado está cortado; falta verso do RG..."
          className="mt-2 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
        />
        <Button
          variant="ghost"
          type="button"
          disabled={obsMutation.isPending}
          onClick={() => obsMutation.mutate()}
          className="mt-3 min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-95"
        >
          {obsMutation.isPending ? "Salvando..." : "Salvar observações"}
        </Button>
      </div>
    </section>
  );
}