import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bell, Calendar, Clock, MessageCircle, Target, Trophy } from "lucide-react";
import { buildWhatsAppUrl, formatDateBR, type Lead } from "@/lib/crm-types";
import type { AgendaItem } from "@/lib/crm-agenda";
import type { LeadFollowUp } from "@/lib/crm-followups";
import {
  computeConversionByOrigin,
  computeDashboardMetrics,
  computeDashboardReminders,
  computeLeadsByOrigin,
  computeLeadsByStage,
  computeMonthlyGoal,
  computeNewLeadsByWeek,
  computeStageConversion,
  computeStalledByStage,
  computeStalledLeads,
} from "@/lib/crm-dashboard";
import { DashboardCharts } from "./DashboardCharts";
import { StageBadge } from "./StageBadge";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";

function formatPercent(rate: number | null): string {
  if (rate === null) return "—";
  return `${Math.round(rate * 100)}%`;
}

interface DashboardTabProps {
  leads: Lead[];
  agendaItems: AgendaItem[];
  followUps: LeadFollowUp[];
  onOpenFunnel: () => void;
  onOpenFollowUps: () => void;
  onOpenAgenda: () => void;
}

export function DashboardTab({
  leads,
  agendaItems,
  followUps,
  onOpenFunnel,
  onOpenFollowUps,
  onOpenAgenda,
}: DashboardTabProps) {
  const metrics = useMemo(() => computeDashboardMetrics(leads), [leads]);
  const monthlyGoal = useMemo(() => computeMonthlyGoal(leads), [leads]);
  const stageConversion = useMemo(() => computeStageConversion(leads), [leads]);
  const originConversion = useMemo(() => computeConversionByOrigin(leads), [leads]);
  const stalledByStage = useMemo(() => computeStalledByStage(leads), [leads]);
  const stalledLeads = useMemo(() => computeStalledLeads(leads, 5), [leads]);
  const byStage = useMemo(() => computeLeadsByStage(leads), [leads]);
  const byOrigin = useMemo(() => computeLeadsByOrigin(leads), [leads]);
  const byWeek = useMemo(() => computeNewLeadsByWeek(leads, 8), [leads]);
  const reminders = useMemo(
    () => computeDashboardReminders(agendaItems, followUps, leads),
    [agendaItems, followUps, leads],
  );

  const metricCards = [
    { label: "Total de clientes", value: metrics.totalClientes, onClick: onOpenFunnel },
    { label: "Novos clientes", value: metrics.novosLeads, onClick: onOpenFunnel },
    { label: "Em atendimento", value: metrics.emAtendimento, onClick: onOpenFunnel },
    {
      label: "Retornos pendentes",
      value: metrics.retornosPendentes,
      onClick: onOpenFollowUps,
      alert: metrics.retornosPendentes > 0,
    },
    {
      label: "Análises de crédito em andamento",
      value: metrics.analisesCredito,
      onClick: onOpenFunnel,
    },
    { label: "Aprovados", value: metrics.propostas, onClick: onOpenFunnel },
    {
      label: "Vendas realizadas",
      value: metrics.vendasConcluidas,
      onClick: onOpenFunnel,
      gold: true,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
      <section aria-label="Indicadores principais">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {metricCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className={`flex min-h-[88px] flex-col justify-between rounded-2xl border p-3.5 text-left shadow-xs transition-colors hover:border-gold/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                card.gold
                  ? "border-gold/55 bg-gold-soft/45"
                  : "border-border bg-card hover:bg-accent/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium leading-snug text-muted-foreground">
                  {card.label}
                </span>
                {card.gold && <Trophy className="size-4 shrink-0 text-gold" aria-hidden="true" />}
              </div>
              <span
                className={`mt-2 font-display text-2xl font-bold tracking-tight ${
                  card.alert ? "text-destructive" : card.gold ? "text-primary" : "text-foreground"
                }`}
              >
                {card.value}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section
        aria-label="Meta do mês"
        className="rounded-2xl border border-gold/55 bg-gold-soft/45 p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Target className="size-4 text-gold" aria-hidden="true" />
            Meta de vendas — {monthlyGoal.monthLabel}
          </h2>
          <span className="font-display text-2xl font-bold tracking-tight text-primary">
            {monthlyGoal.sales}/{monthlyGoal.goal}
          </span>
        </div>
        <Progress
          value={monthlyGoal.progress * 100}
          className="mt-3"
          aria-label={`Meta do mês: ${monthlyGoal.sales} de ${monthlyGoal.goal} vendas`}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          {monthlyGoal.reached
            ? "Meta batida! Parabéns — agora é buscar a próxima."
            : monthlyGoal.remaining === 1
              ? "Falta 1 venda para bater a meta do mês."
              : `Faltam ${monthlyGoal.remaining} vendas para bater a meta do mês.`}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Conta os leads em “Venda realizada” com a ficha atualizada neste mês.
        </p>
      </section>

      <section aria-label="Conversão" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-foreground">Conversão por etapa</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Quantos entram em cada etapa e quantos avançam para a próxima.
          </p>
          {stageConversion.points.length === 0 || stageConversion.totalEntered === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Sem dados ainda</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {stageConversion.points.map((point) => (
                <li key={`${point.from}-${point.to}`}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate text-foreground">
                      {point.from} → {point.to}
                    </span>
                    <span className="shrink-0 font-semibold text-muted-foreground">
                      {point.enteredTo}/{point.enteredFrom} · {formatPercent(point.rate)}
                    </span>
                  </div>
                  <Progress
                    value={(point.rate ?? 0) * 100}
                    className="mt-1.5"
                    aria-label={`Conversão de ${point.from} para ${point.to}: ${formatPercent(point.rate)}`}
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
            Do primeiro contato à venda:{" "}
            <span className="font-semibold text-foreground">
              {formatPercent(stageConversion.overallRate)}
            </span>{" "}
            ({stageConversion.totalSales} de {stageConversion.totalEntered} leads)
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-foreground">Conversão por origem</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Vendas e conversão de cada origem de lead.
          </p>
          {originConversion.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Sem dados ainda</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {originConversion.map((entry) => (
                <li
                  key={entry.origem}
                  className="flex items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {entry.origem}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {entry.sales} {entry.sales === 1 ? "venda" : "vendas"} de {entry.total}{" "}
                    {entry.total === 1 ? "lead" : "leads"} ·{" "}
                    <span className="font-semibold text-foreground">
                      {formatPercent(entry.rate)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section
        aria-label="Leads parados"
        className="rounded-2xl border border-border bg-card p-4 shadow-xs"
      >
        <h2 className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Clock className="size-4 text-gold" aria-hidden="true" />
          Leads parados há mais tempo
        </h2>
        <p className="mb-3 text-xs text-muted-foreground">
          Tempo parado é o tempo desde a última atualização da ficha do lead.
        </p>
        {stalledLeads.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum lead em atendimento no momento
          </p>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-border">
              {stalledLeads.map(({ lead, daysStalled }) => (
                <li
                  key={lead.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Link
                      to="/leads/$leadId"
                      params={{ leadId: lead.id }}
                      className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {lead.nome}
                    </Link>
                    <StageBadge status={lead.status} />
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      daysStalled >= 7
                        ? "bg-overdue-bg text-destructive"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    Parado há {daysStalled} {daysStalled === 1 ? "dia" : "dias"}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-border pt-3">
              <h3 className="mb-2 text-xs font-semibold text-foreground">
                Tempo médio parado por etapa
              </h3>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {stalledByStage
                  .filter((entry) => entry.count > 0)
                  .map((entry) => (
                    <li
                      key={entry.status}
                      className="flex items-center justify-between gap-2 text-xs text-muted-foreground"
                    >
                      <span className="truncate">
                        {entry.status} ({entry.count})
                      </span>
                      <span className="shrink-0 font-semibold text-foreground">
                        {entry.avgDaysStalled === null
                          ? "—"
                          : `${entry.avgDaysStalled.toFixed(1).replace(".", ",")} dias`}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </>
        )}
      </section>

      <section
        aria-label="Lembretes"
        className="rounded-2xl border border-border bg-card p-4 shadow-xs"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Bell className="size-4 text-gold" aria-hidden="true" />
            Lembretes
            {reminders.length > 0 && (
              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {reminders.length}
              </span>
            )}
          </h2>
          {reminders.length > 0 && (
            <Button
              variant="ghost"
              type="button"
              onClick={onOpenAgenda}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-accent"
            >
              Ver agenda
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </div>

        {reminders.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum compromisso para hoje
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {reminders.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.lead ? (
                      <Link
                        to="/leads/$leadId"
                        params={{ leadId: item.lead.id }}
                        className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {item.lead.nome}
                      </Link>
                    ) : (
                      <span className="truncate text-sm font-semibold text-foreground">
                        {item.title}
                      </span>
                    )}
                    <span className="inline-flex shrink-0 items-center rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                      {item.kindLabel}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.isOverdue
                          ? "bg-overdue-bg text-destructive"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    {item.lead && <span className="truncate">{item.title}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3" />
                      {formatDateBR(item.dateYmd)}
                    </span>
                    {item.timeLabel && (
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Clock className="size-3" />
                        {item.timeLabel}
                      </span>
                    )}
                  </div>
                </div>

                {item.lead && (
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={buildWhatsAppUrl(item.lead.telefone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Abrir WhatsApp de ${item.lead.nome}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-95"
                    >
                      <MessageCircle className="size-3.5" />
                      WhatsApp
                    </a>
                    <Link
                      to="/leads/$leadId"
                      params={{ leadId: item.lead.id }}
                      className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      Ficha
                    </Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <DashboardCharts
        byStage={byStage}
        byOrigin={byOrigin}
        byWeek={byWeek}
        hasLeads={leads.length > 0}
      />
    </div>
  );
}
