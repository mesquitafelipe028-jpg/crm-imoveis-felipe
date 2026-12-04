import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Pause,
  Play,
  Repeat,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StageBadge } from "@/components/StageBadge";
import { FollowUpCompleteModal } from "@/components/FollowUpCompleteModal";
import {
  addDaysYmd,
  buildWhatsAppUrl,
  formatDateBR,
  formatDateTimeBR,
  formatPhoneBR,
  getDateStringInFortaleza,
  getOverdueDays,
  type Lead,
} from "@/lib/crm-types";
import { formatTimeBR } from "@/lib/crm-agenda";
import {
  classifySmartFollowUps,
  completeLeadFollowUp,
  formatFrequencyLabel,
  postponeLeadFollowUp,
  setLeadFollowUpStatus,
  type FollowUpCompleteInput,
  type FollowUpStatus,
  type LeadFollowUp,
  type LeadFollowUpLog,
  type SmartFollowUpItem,
} from "@/lib/crm-followups";

type FilterKey = "hoje" | "atrasados" | "proximos" | "ativos" | "pausados" | "concluidos";

interface SmartFollowUpsTabProps {
  userId: string;
  leads: Lead[];
  followUps: LeadFollowUp[];
  logs: LeadFollowUpLog[];
}

export function SmartFollowUpsTab({
  userId,
  leads,
  followUps,
  logs,
}: SmartFollowUpsTabProps) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterKey>("hoje");
  const [completingItem, setCompletingItem] = useState<SmartFollowUpItem | null>(null);
  const [datePickerId, setDatePickerId] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState("");

  const buckets = useMemo(
    () => classifySmartFollowUps(followUps, leads),
    [followUps, leads],
  );
  const leadById = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["lead-follow-ups", userId] });
    void queryClient.invalidateQueries({ queryKey: ["lead-follow-up-logs", userId] });
    void queryClient.invalidateQueries({ queryKey: ["lead-activities"] });
  };

  const completeMutation = useMutation({
    mutationFn: ({
      followUp,
      input,
    }: {
      followUp: LeadFollowUp;
      input: FollowUpCompleteInput;
    }) => completeLeadFollowUp(userId, followUp, input),
    onSuccess: (updated) => {
      invalidateAll();
      setCompletingItem(null);
      toast.success(
        `Contato concluído! Próximo lembrete em ${formatDateBR(updated.proxima_data)}.`,
      );
    },
    onError: (err) => toast.error(err.message),
  });

  const postponeMutation = useMutation({
    mutationFn: ({ id, nextDate }: { id: string; nextDate: string }) =>
      postponeLeadFollowUp(userId, id, nextDate),
    onSuccess: (updated) => {
      invalidateAll();
      setDatePickerId(null);
      toast.success(`Adiado para ${formatDateBR(updated.proxima_data)}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: FollowUpStatus }) =>
      setLeadFollowUpStatus(userId, id, status),
    onSuccess: (updated) => {
      invalidateAll();
      const label =
        updated.status === "Pausado"
          ? "Acompanhamento pausado"
          : updated.status === "Encerrado"
            ? "Acompanhamento encerrado"
            : "Acompanhamento retomado";
      toast.success(label);
    },
    onError: (err) => toast.error(err.message),
  });

  const busy =
    completeMutation.isPending || postponeMutation.isPending || statusMutation.isPending;

  const filterOptions: Array<{ key: FilterKey; label: string; count: number; danger?: boolean }> = [
    { key: "hoje", label: "Hoje", count: buckets.hoje.length },
    {
      key: "atrasados",
      label: "Atrasados",
      count: buckets.atrasados.length,
      danger: buckets.atrasados.length > 0,
    },
    { key: "proximos", label: "Próximos 7 dias", count: buckets.proximos.length },
    { key: "ativos", label: "Todos ativos", count: buckets.ativos.length },
    { key: "pausados", label: "Pausados", count: buckets.pausados.length },
    {
      key: "concluidos",
      label: "Concluídos",
      count: logs.length + buckets.encerrados.length,
    },
  ];

  const activeList: SmartFollowUpItem[] =
    filter === "hoje"
      ? buckets.hoje
      : filter === "atrasados"
        ? buckets.atrasados
        : filter === "proximos"
          ? buckets.proximos
          : filter === "ativos"
            ? buckets.ativos
            : filter === "pausados"
              ? buckets.pausados
              : [];

  const todayYmd = getDateStringInFortaleza();

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">
            Follow-up Inteligente
          </h2>
          <p className="text-xs text-muted-foreground">
            Acompanhamentos recorrentes vinculados aos seus clientes
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtros de follow-up">
        {filterOptions.map((opt) => {
          const selected = filter === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFilter(opt.key)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : opt.danger
                    ? "border-destructive/40 bg-overdue-bg text-destructive hover:opacity-90"
                    : "border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                  selected
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>

      {filter !== "concluidos" ? (
        activeList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              Nenhum acompanhamento nesta lista.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Abra a ficha de um cliente e toque em &ldquo;Configurar Follow-up&rdquo; para
              ativar lembretes recorrentes.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeList.map(({ followUp, lead }) => {
              const overdueDays =
                followUp.status === "Ativo" ? getOverdueDays(followUp.proxima_data) : 0;
              const isPaused = followUp.status === "Pausado";
              const showDatePicker = datePickerId === followUp.id;

              return (
                <article
                  key={followUp.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-base font-bold text-foreground">
                          {lead.nome}
                        </h3>
                        <StageBadge status={lead.status} />
                        {overdueDays > 0 && (
                          <span className="rounded-full bg-overdue-bg px-2 py-0.5 text-[11px] font-semibold text-destructive">
                            Atrasado há {overdueDays}{" "}
                            {overdueDays === 1 ? "dia" : "dias"}
                          </span>
                        )}
                        {isPaused && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                            Pausado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatPhoneBR(lead.telefone)}
                        {lead.empreendimento ? ` • ${lead.empreendimento}` : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      <a
                        href={buildWhatsAppUrl(lead.telefone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-95"
                      >
                        <MessageCircle className="size-3.5" />
                        WhatsApp
                      </a>
                      <Link
                        to="/leads/$leadId"
                        params={{ leadId: lead.id }}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <ExternalLink className="size-3.5" />
                        Abrir ficha
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 rounded-xl bg-muted/40 p-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block text-[11px] text-muted-foreground">Motivo</span>
                      <span className="font-semibold text-foreground">{followUp.tipo}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Repeat className="size-3 text-gold" />
                        {formatFrequencyLabel(followUp.frequencia_dias)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground">
                        Data prevista
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Clock className="size-3 text-primary" />
                        {formatDateBR(followUp.proxima_data)}
                        {followUp.horario_preferencial
                          ? ` às ${formatTimeBR(followUp.horario_preferencial)}`
                          : ""}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground">
                        Última interação
                      </span>
                      <span className="font-medium text-foreground">
                        {followUp.ultima_interacao_em
                          ? `${formatDateTimeBR(followUp.ultima_interacao_em)}${
                              followUp.ultimo_resultado
                                ? ` • ${followUp.ultimo_resultado}`
                                : ""
                            }`
                          : "Nenhum contato concluído"}
                      </span>
                    </div>
                  </div>

                  {followUp.observacoes && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Obs.: {followUp.observacoes}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button
                      variant="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() => setCompletingItem({ followUp, lead })}
                      className="min-h-10 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-95"
                    >
                      <CheckCircle2 className="mr-1 size-3.5" />
                      Concluir contato
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        postponeMutation.mutate({
                          id: followUp.id,
                          nextDate: addDaysYmd(todayYmd, 1),
                        })
                      }
                      className="min-h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      Amanhã
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        postponeMutation.mutate({
                          id: followUp.id,
                          nextDate: addDaysYmd(todayYmd, 3),
                        })
                      }
                      className="min-h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      +3 dias
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setCustomDate(followUp.proxima_data);
                        setDatePickerId(showDatePicker ? null : followUp.id);
                      }}
                      className="min-h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <CalendarClock className="mr-1 size-3.5" />
                      Outra data
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        statusMutation.mutate({
                          id: followUp.id,
                          status: isPaused ? "Ativo" : "Pausado",
                        })
                      }
                      className="min-h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      {isPaused ? (
                        <>
                          <Play className="mr-1 size-3.5 text-primary" />
                          Retomar
                        </>
                      ) : (
                        <>
                          <Pause className="mr-1 size-3.5" />
                          Pausar
                        </>
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        statusMutation.mutate({ id: followUp.id, status: "Encerrado" })
                      }
                      className="min-h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-destructive hover:bg-overdue-bg"
                    >
                      <XCircle className="mr-1 size-3.5" />
                      Encerrar
                    </Button>
                  </div>

                  {showDatePicker && (
                    <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-border bg-background p-3">
                      <div>
                        <label
                          htmlFor={`fu-date-${followUp.id}`}
                          className="mb-1 block text-[11px] font-medium text-muted-foreground"
                        >
                          Escolher nova data
                        </label>
                        <input
                          id={`fu-date-${followUp.id}`}
                          type="date"
                          value={customDate}
                          onChange={(e) => setCustomDate(e.target.value)}
                          className="min-h-10 rounded-xl border border-input bg-card px-2.5 text-base text-foreground sm:text-sm"
                        />
                      </div>
                      <Button
                        variant="ghost"
                        type="button"
                        disabled={busy || !customDate}
                        onClick={() =>
                          postponeMutation.mutate({ id: followUp.id, nextDate: customDate })
                        }
                        className="min-h-10 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
                      >
                        Salvar
                      </Button>
                      <Button
                        variant="ghost"
                        type="button"
                        onClick={() => setDatePickerId(null)}
                        className="min-h-10 rounded-xl border border-border px-3 text-xs font-medium text-foreground"
                      >
                        Cancelar
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {logs.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-foreground">
                Contatos concluídos ({logs.length})
              </h3>
              {logs.map((log) => {
                const lead = leadById.get(log.lead_id);
                return (
                  <article
                    key={log.id}
                    className="rounded-2xl border border-border bg-card p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {lead?.nome ?? "Cliente"}
                        </p>
                        <p className="text-xs font-medium text-primary">{log.resultado}</p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTimeBR(log.concluido_em)}
                      </span>
                    </div>
                    {log.observacoes && (
                      <p className="mt-1.5 text-xs text-muted-foreground">{log.observacoes}</p>
                    )}
                    {log.proxima_data_gerada && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Próximo agendado para {formatDateBR(log.proxima_data_gerada)}
                      </p>
                    )}
                  </article>
                );
              })}
            </section>
          )}

          {buckets.encerrados.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-foreground">
                Acompanhamentos encerrados ({buckets.encerrados.length})
              </h3>
              {buckets.encerrados.map(({ followUp, lead }) => (
                <article
                  key={followUp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4 shadow-xs"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{lead.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {followUp.tipo} • {formatFrequencyLabel(followUp.frequencia_dias)} •{" "}
                      {followUp.total_concluidos}{" "}
                      {followUp.total_concluidos === 1 ? "contato" : "contatos"}
                    </p>
                  </div>
                  <Link
                    to="/leads/$leadId"
                    params={{ leadId: lead.id }}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <ExternalLink className="size-3.5" />
                    Abrir ficha
                  </Link>
                </article>
              ))}
            </section>
          )}

          {logs.length === 0 && buckets.encerrados.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">
              Nenhum contato concluído ou acompanhamento encerrado ainda.
            </div>
          )}
        </div>
      )}

      <FollowUpCompleteModal
        open={Boolean(completingItem)}
        leadName={completingItem?.lead.nome ?? ""}
        followUp={completingItem?.followUp ?? null}
        submitting={completeMutation.isPending}
        onClose={() => setCompletingItem(null)}
        onSubmit={async (input) => {
          if (!completingItem) return;
          await completeMutation.mutateAsync({
            followUp: completingItem.followUp,
            input,
          });
        }}
      />
    </div>
  );
}