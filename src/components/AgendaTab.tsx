import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Check, Clock, MessageCircle, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StageBadge } from "./StageBadge";
import {
  createAgendaItem,
  createLeadNote,
  deleteAgendaItem,
  updateAgendaItem,
  updateLead,
  type AgendaItemInput,
} from "@/lib/crm-store";
import {
  buildWhatsAppUrl,
  computeSnoozeDate,
  formatDateBR,
  formatPhoneBR,
  getOverdueDays,
  leadNoteCreateSchema,
  type Lead,
  formatLeadName,
} from "@/lib/crm-types";
import {
  SEM_CONTATO_DIAS,
  classifyAgenda,
  formatTimeBR,
  type AgendaEntry,
  type AgendaItem,
} from "@/lib/crm-agenda";
import {
  classifySmartFollowUps,
  formatFrequencyLabel,
  type LeadFollowUp,
} from "@/lib/crm-followups";
import { AgendaFormModal } from "./AgendaFormModal";
import { AgendaItemRow } from "./AgendaItemRow";

interface AgendaTabProps {
  leads: Lead[];
  agendaItems: AgendaItem[];
  lastNoteByLead: Record<string, string>;
  userId: string;
  followUps?: LeadFollowUp[];
}

type ReturnPanelState =
  | { kind: "contact"; leadId: string; texto: string; nextDate: string; error: string | null }
  | { kind: "snooze"; leadId: string; customDate: string }
  | null;

export function AgendaTab({
  leads,
  agendaItems,
  lastNoteByLead,
  userId,
  followUps = [],
}: AgendaTabProps) {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [returnPanel, setReturnPanel] = useState<ReturnPanelState>(null);

  const buckets = useMemo(
    () => classifyAgenda(leads, agendaItems, lastNoteByLead),
    [leads, agendaItems, lastNoteByLead],
  );
  const smartFollowUpsDue = useMemo(() => {
    const b = classifySmartFollowUps(followUps, leads);
    return [...b.atrasados, ...b.hoje, ...b.proximos];
  }, [followUps, leads]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["leads", userId] });
    void queryClient.invalidateQueries({ queryKey: ["agenda_items", userId] });
    void queryClient.invalidateQueries({ queryKey: ["lead_notes_latest", userId] });
    void queryClient.invalidateQueries({ queryKey: ["lead_activities", userId] });
  };

  const createAgendaMutation = useMutation({
    mutationFn: (input: AgendaItemInput) => createAgendaItem(input),
    onSuccess: (created) => {
      setModalOpen(false);
      invalidateAll();
      toast.success(created.tipo === "Visita" ? "Visita agendada!" : "Tarefa criada!");
    },
    onError: (err) => toast.error(err.message),
  });

  const completeAgendaMutation = useMutation({
    mutationFn: async ({ item, visitNote }: { item: AgendaItem; visitNote?: string | undefined }) => {
      await updateAgendaItem(userId, item.id, {
        status: "Concluída",
        concluido_em: new Date().toISOString(),
      });
      if (visitNote && item.lead_id) {
        await createLeadNote(item.lead_id, visitNote);
      }
    },
    onSuccess: (_, vars) => {
      invalidateAll();
      if (vars.item.lead_id) {
        void queryClient.invalidateQueries({
          queryKey: ["lead_notes", userId, vars.item.lead_id],
        });
      }
      toast.success(vars.item.tipo === "Visita" ? "Visita concluída!" : "Tarefa concluída!");
    },
    onError: (err) => toast.error(err.message),
  });

  const updateAgendaMutation = useMutation({
    mutationFn: ({
      itemId,
      patch,
    }: {
      itemId: string;
      patch: Parameters<typeof updateAgendaItem>[2];
    }) => updateAgendaItem(userId, itemId, patch),
    onSuccess: () => {
      invalidateAll();
      toast.success("Agenda atualizada!");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteAgendaMutation = useMutation({
    mutationFn: (itemId: string) => deleteAgendaItem(userId, itemId),
    onSuccess: () => {
      invalidateAll();
      toast.success("Agendamento excluído.");
    },
    onError: (err) => toast.error(err.message),
  });

  const updateReturnMutation = useMutation({
    mutationFn: ({ leadId, proximo_contato }: { leadId: string; proximo_contato: string | null }) =>
      updateLead(userId, leadId, { proximo_contato }),
    onSuccess: (_, vars) => {
      setReturnPanel(null);
      invalidateAll();
      toast.success(
        vars.proximo_contato ? `Retorno adiado para ${formatDateBR(vars.proximo_contato)}.` : "Retorno concluído!",
      );
    },
    onError: (err) => toast.error(err.message),
  });

  const registerContactMutation = useMutation({
    mutationFn: async ({
      leadId,
      texto,
      nextDate,
    }: {
      leadId: string;
      texto: string;
      nextDate: string;
    }) => {
      await createLeadNote(leadId, texto);
      await updateLead(userId, leadId, { proximo_contato: nextDate || null });
    },
    onSuccess: (_, vars) => {
      setReturnPanel(null);
      invalidateAll();
      void queryClient.invalidateQueries({ queryKey: ["lead_notes", userId, vars.leadId] });
      toast.success("Contato registrado!");
    },
    onError: (err) => toast.error(err.message),
  });

  const busy =
    completeAgendaMutation.isPending ||
    updateAgendaMutation.isPending ||
    deleteAgendaMutation.isPending ||
    updateReturnMutation.isPending ||
    registerContactMutation.isPending;

  const isAllEmpty =
    buckets.atrasados.length === 0 &&
    buckets.hoje.length === 0 &&
    buckets.proximos.length === 0 &&
    buckets.semContato.length === 0;

  function renderReturnCard(lead: Lead) {
    const overdueDays = getOverdueDays(lead.proximo_contato);
    const isContactOpen = returnPanel?.kind === "contact" && returnPanel.leadId === lead.id;
    const isSnoozeOpen = returnPanel?.kind === "snooze" && returnPanel.leadId === lead.id;

    return (
      <article key={`retorno-${lead.id}`} className="rounded-2xl border border-border bg-card p-3.5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                Retorno
              </span>
              <StageBadge status={lead.status} />
              {overdueDays > 0 && (
                <span className="inline-flex items-center rounded-full bg-overdue-bg px-2 py-0.5 text-xs font-semibold text-destructive">
                  {overdueDays === 1 ? "Atrasado há 1 dia" : `Atrasado há ${overdueDays} dias`}
                </span>
              )}
            </div>
            <h3 className="text-sm font-semibold text-foreground">{formatLeadName(lead.nome)}</h3>
            <p className="text-xs text-muted-foreground">
              {formatPhoneBR(lead.telefone)} • {formatDateBR(lead.proximo_contato)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() =>
                setReturnPanel(
                  isContactOpen
                    ? null
                    : {
                        kind: "contact",
                        leadId: lead.id,
                        texto: "",
                        nextDate: computeSnoozeDate(lead.proximo_contato, 3),
                        error: null,
                      },
                )
              }
              className="min-h-11 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-95"
            >
              <NotebookPen className="mr-1 size-3.5" />
              Registrar contato
            </Button>
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() =>
                setReturnPanel(
                  isSnoozeOpen
                    ? null
                    : {
                        kind: "snooze",
                        leadId: lead.id,
                        customDate: computeSnoozeDate(lead.proximo_contato, 1),
                      },
                )
              }
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Clock className="mr-1 size-3.5" />
              Adiar
            </Button>
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => updateReturnMutation.mutate({ leadId: lead.id, proximo_contato: null })}
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Check className="mr-1 size-3.5" />
              Concluir
            </Button>
            <a
              href={buildWhatsAppUrl(lead.telefone)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir WhatsApp de ${formatLeadName(lead.nome)}`}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-95"
            >
              <MessageCircle className="size-3.5" />
              WhatsApp
            </a>
            <Link
              to="/leads/$leadId"
              params={{ leadId: lead.id }}
              className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Ficha
            </Link>
          </div>
        </div>

        {isContactOpen && returnPanel.kind === "contact" && (
          <div className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3">
            <textarea
              rows={2}
              maxLength={2000}
              value={returnPanel.texto}
              onChange={(e) => setReturnPanel({ ...returnPanel, texto: e.target.value, error: null })}
              placeholder="Resumo do contato..."
              className="w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground outline-none focus:border-primary sm:text-sm"
            />
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Próximo contato (opcional)
                </label>
                <input
                  type="date"
                  value={returnPanel.nextDate}
                  onChange={(e) => setReturnPanel({ ...returnPanel, nextDate: e.target.value })}
                  className="min-h-11 rounded-xl border border-input bg-card px-2.5 text-base text-foreground sm:text-sm"
                />
              </div>
              <Button
                variant="ghost"
                type="button"
                disabled={registerContactMutation.isPending}
                onClick={() => {
                  const parsed = leadNoteCreateSchema.safeParse({ texto: returnPanel.texto });
                  if (!parsed.success) {
                    setReturnPanel({
                      ...returnPanel,
                      error: parsed.error.issues[0]?.message ?? "Digite uma anotação.",
                    });
                    return;
                  }
                  registerContactMutation.mutate({
                    leadId: lead.id,
                    texto: parsed.data.texto,
                    nextDate: returnPanel.nextDate,
                  });
                }}
                className="min-h-11 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
              >
                {registerContactMutation.isPending ? "Salvando..." : "Salvar contato"}
              </Button>
              <Button
                variant="ghost"
                type="button"
                onClick={() => setReturnPanel(null)}
                className="min-h-11 rounded-xl border border-border px-3 text-xs font-medium text-foreground"
              >
                Cancelar
              </Button>
            </div>
            {returnPanel.error && (
              <p role="alert" className="text-xs text-destructive">
                {returnPanel.error}
              </p>
            )}
          </div>
        )}

        {isSnoozeOpen && returnPanel.kind === "snooze" && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3">
            {[1, 3, 7].map((days) => (
              <Button
                key={days}
                variant="ghost"
                type="button"
                disabled={busy}
                onClick={() =>
                  updateReturnMutation.mutate({
                    leadId: lead.id,
                    proximo_contato: computeSnoozeDate(lead.proximo_contato, days),
                  })
                }
                className="min-h-11 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted"
              >
                +{days} {days === 1 ? "dia" : "dias"}
              </Button>
            ))}
            <input
              type="date"
              value={returnPanel.customDate}
              onChange={(e) => setReturnPanel({ ...returnPanel, customDate: e.target.value })}
              className="min-h-11 rounded-xl border border-input bg-card px-2.5 text-base text-foreground sm:text-sm"
            />
            <Button
              variant="ghost"
              type="button"
              disabled={busy || !returnPanel.customDate}
              onClick={() =>
                updateReturnMutation.mutate({
                  leadId: lead.id,
                  proximo_contato: returnPanel.customDate,
                })
              }
              className="min-h-11 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              Aplicar
            </Button>
          </div>
        )}
      </article>
    );
  }

  function renderEntries(entries: AgendaEntry[]) {
    return (
      <div className="space-y-2.5">
        {entries.map((entry) =>
          entry.kind === "retorno" ? (
            renderReturnCard(entry.lead)
          ) : (
            <AgendaItemRow
              key={entry.id}
              item={entry.item}
              lead={entry.lead}
              busy={busy}
              onComplete={(item, visitNote) =>
                completeAgendaMutation.mutate({ item, visitNote })
              }
              onReschedule={(item, data_agenda, hora) =>
                updateAgendaMutation.mutate({ itemId: item.id, patch: { data_agenda, hora } })
              }
              onCancelVisit={(item) =>
                updateAgendaMutation.mutate({ itemId: item.id, patch: { status: "Cancelada" } })
              }
              onDelete={(item) => deleteAgendaMutation.mutate(item.id)}
            />
          ),
        )}
      </div>
    );
  }

  const sections: { title: string; entries: AgendaEntry[]; alert?: boolean }[] = [
    { title: "Atrasados", entries: buckets.atrasados, alert: true },
    { title: "Hoje", entries: buckets.hoje },
    { title: "Próximos 7 dias", entries: buckets.proximos },
  ];

  return (
    <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-5 px-4 py-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">Agenda</h2>
        <Button
          variant="ghost"
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-95"
        >
          <CalendarPlus className="size-4" />
          + Agendar
        </Button>
      </div>

      {smartFollowUpsDue.length > 0 && (
        <section aria-label="Follow-ups programados" className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Follow-ups programados ({smartFollowUpsDue.length})
          </h3>
          <div className="space-y-2">
            {smartFollowUpsDue.map(({ followUp, lead }) => {
              const overdueDays = getOverdueDays(followUp.proxima_data);
              return (
                <article
                  key={followUp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/25 bg-card p-3.5 shadow-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {formatLeadName(lead.nome)}
                      </span>
                      <StageBadge status={lead.status} />
                      {overdueDays > 0 && (
                        <span className="rounded-full bg-overdue-bg px-2 py-0.5 text-xs font-semibold text-destructive">
                          Atrasado {overdueDays}d
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {followUp.tipo} • {formatDateBR(followUp.proxima_data)}
                      {followUp.horario_preferencial
                        ? ` às ${formatTimeBR(followUp.horario_preferencial)}`
                        : ""}{" "}
                      • {formatFrequencyLabel(followUp.frequencia_dias)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={buildWhatsAppUrl(lead.telefone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-95"
                    >
                      <MessageCircle className="size-3.5" />
                      WhatsApp
                    </a>
                    <Link
                      to="/leads/$leadId"
                      params={{ leadId: lead.id }}
                      className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      Ficha
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {isAllEmpty ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <p className="text-sm font-semibold text-foreground">Nada agendado</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Sem retornos nem compromissos por aqui. Abra a ficha de um cliente e use
            &ldquo;Agendar&rdquo; ou configure um follow-up para não perder o próximo contato.
          </p>
        </div>
      ) : (
        <>
          {sections.map((section) =>
            section.entries.length === 0 ? null : (
              <section key={section.title} aria-label={section.title} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <h3
                    className={`text-sm font-semibold ${
                      section.alert ? "text-destructive" : "text-foreground"
                    }`}
                  >
                    {section.title}
                  </h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                    {section.entries.length}
                  </span>
                </div>
                {renderEntries(section.entries)}
              </section>
            ),
          )}

          {buckets.semContato.length > 0 && (
            <section aria-label={`Sem contato há ${SEM_CONTATO_DIAS} dias ou mais`} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Sem contato há {SEM_CONTATO_DIAS} dias ou mais
                </h3>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                  {buckets.semContato.length}
                </span>
              </div>
              <div className="space-y-2">
                {buckets.semContato.map(({ lead, daysWithoutContact }) => (
                  <article
                    key={`stale-${lead.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3.5 shadow-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-foreground">{formatLeadName(lead.nome)}</span>
                        <StageBadge status={lead.status} />
                        <span className="rounded-full bg-overdue-bg px-2 py-0.5 text-xs font-semibold text-destructive">
                          Há {daysWithoutContact} dias sem contato
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{formatPhoneBR(lead.telefone)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={buildWhatsAppUrl(lead.telefone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir WhatsApp de ${formatLeadName(lead.nome)}`}
                        className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-95"
                      >
                        <MessageCircle className="size-3.5" />
                        WhatsApp
                      </a>
                      <Link
                        to="/leads/$leadId"
                        params={{ leadId: lead.id }}
                        className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        Ficha
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <AgendaFormModal
        open={modalOpen}
        leads={leads}
        submitting={createAgendaMutation.isPending}
        onClose={() => setModalOpen(false)}
        onSubmit={async (input) => {
          await createAgendaMutation.mutateAsync(input);
        }}
      />
    </div>
  );
}