import { useMemo, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarPlus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  createAgendaItem,
  createLeadNote,
  deleteAgendaItem,
  leadAgendaItemsQueryOptions,
  updateAgendaItem,
  updateLead,
  type AgendaItemInput,
} from "@/lib/crm-store";
import type { Lead } from "@/lib/crm-types";
import type { AgendaItem, AgendaType } from "@/lib/crm-agenda";
import { AgendaFormModal } from "./AgendaFormModal";
import { AgendaItemRow } from "./AgendaItemRow";

interface LeadAgendaSectionProps {
  userId: string;
  lead: Lead;
}

export function LeadAgendaSection({ userId, lead }: LeadAgendaSectionProps) {
  const queryClient = useQueryClient();
  const { data: items } = useSuspenseQuery(leadAgendaItemsQueryOptions(userId, lead.id));
  const [modalType, setModalType] = useState<AgendaType | null>(null);
  const [offerMoveToVisit, setOfferMoveToVisit] = useState(false);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      const aPending = a.status === "Pendente" ? 0 : 1;
      const bPending = b.status === "Pendente" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return a.data_agenda.localeCompare(b.data_agenda);
    });
  }, [items]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["agenda_items", userId] });
    void queryClient.invalidateQueries({ queryKey: ["agenda_items", userId, lead.id] });
    void queryClient.invalidateQueries({ queryKey: ["lead_activities", userId, lead.id] });
    void queryClient.invalidateQueries({ queryKey: ["leads", userId] });
    void queryClient.invalidateQueries({ queryKey: ["leads", userId, lead.id] });
  };

  const createMutation = useMutation({
    mutationFn: (input: AgendaItemInput) => createAgendaItem(input),
    onSuccess: (created) => {
      setModalType(null);
      invalidateAll();
      toast.success(created.tipo === "Visita" ? "Visita agendada!" : "Tarefa criada!");
      if (created.tipo === "Visita" && lead.status !== "Em atendimento") {
        setOfferMoveToVisit(true);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const moveToVisitMutation = useMutation({
    mutationFn: () => updateLead(userId, lead.id, { status: "Em atendimento" }),
    onSuccess: () => {
      setOfferMoveToVisit(false);
      invalidateAll();
      toast.success("Etapa atualizada para Em atendimento.");
    },
    onError: (err) => toast.error(err.message),
  });

  const completeMutation = useMutation({
    mutationFn: async ({ item, visitNote }: { item: AgendaItem; visitNote?: string | undefined }) => {
      await updateAgendaItem(userId, item.id, {
        status: "Concluída",
        concluido_em: new Date().toISOString(),
      });
      if (visitNote) {
        await createLeadNote(lead.id, visitNote);
      }
    },
    onSuccess: (_, vars) => {
      invalidateAll();
      void queryClient.invalidateQueries({ queryKey: ["lead_notes", userId, lead.id] });
      void queryClient.invalidateQueries({ queryKey: ["lead_notes_latest", userId] });
      toast.success(vars.item.tipo === "Visita" ? "Visita concluída!" : "Tarefa concluída!");
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      itemId,
      patch,
    }: {
      itemId: string;
      patch: Parameters<typeof updateAgendaItem>[2];
    }) => updateAgendaItem(userId, itemId, patch),
    onSuccess: () => {
      invalidateAll();
      toast.success("Agendamento atualizado!");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => deleteAgendaItem(userId, itemId),
    onSuccess: () => {
      invalidateAll();
      toast.success("Agendamento excluído.");
    },
    onError: (err) => toast.error(err.message),
  });

  const busy =
    completeMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <section
      aria-label="Agenda do cliente"
      className="rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-foreground">Agenda do cliente</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            type="button"
            onClick={() => setModalType("Visita")}
            className="min-h-11 rounded-xl border border-gold/60 bg-gold-soft/55 px-3 text-xs font-semibold text-foreground hover:bg-gold-soft"
          >
            <CalendarPlus className="mr-1 size-3.5 text-gold" />
            Agendar visita
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => setModalType("Tarefa")}
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Plus className="mr-1 size-3.5" />
            Nova tarefa
          </Button>
        </div>
      </div>

      {offerMoveToVisit && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/55 bg-gold-soft/45 p-3">
          <p className="text-xs font-medium text-foreground">
            Mover este cliente para a etapa <strong>Em atendimento</strong>?
          </p>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              type="button"
              disabled={moveToVisitMutation.isPending}
              onClick={() => moveToVisitMutation.mutate()}
              className="min-h-11 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              {moveToVisitMutation.isPending ? "Movendo..." : "Sim, mover"}
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setOfferMoveToVisit(false)}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground"
            >
              Agora não
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {sortedItems.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
            Nada agendado para este cliente.
          </p>
        ) : (
          sortedItems.map((item) => (
            <AgendaItemRow
              key={item.id}
              item={item}
              lead={lead}
              showLeadLink={false}
              busy={busy}
              onComplete={(target, visitNote) =>
                completeMutation.mutate({ item: target, visitNote })
              }
              onReschedule={(target, data_agenda, hora) =>
                updateMutation.mutate({ itemId: target.id, patch: { data_agenda, hora } })
              }
              onCancelVisit={(target) =>
                updateMutation.mutate({ itemId: target.id, patch: { status: "Cancelada" } })
              }
              onDelete={(target) => deleteMutation.mutate(target.id)}
            />
          ))
        )}
      </div>

      <AgendaFormModal
        open={modalType !== null}
        defaultType={modalType ?? "Tarefa"}
        fixedLead={lead}
        submitting={createMutation.isPending}
        onClose={() => setModalType(null)}
        onSubmit={async (input) => {
          await createMutation.mutateAsync(input);
        }}
      />
    </section>
  );
}