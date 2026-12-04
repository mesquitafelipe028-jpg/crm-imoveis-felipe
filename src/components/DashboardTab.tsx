import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bell, Calendar, Clock, MessageCircle, Trophy } from "lucide-react";
import { buildWhatsAppUrl, formatDateBR, type Lead } from "@/lib/crm-types";
import type { AgendaItem } from "@/lib/crm-agenda";
import type { LeadFollowUp } from "@/lib/crm-followups";
import {
  computeDashboardMetrics,
  computeDashboardReminders,
  computeLeadsByOrigin,
  computeLeadsByStage,
  computeNewLeadsByWeek,
} from "@/lib/crm-dashboard";
import { DashboardCharts } from "./DashboardCharts";
import { Button } from "./ui/button";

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
                  card.alert
                    ? "text-destructive"
                    : card.gold
                      ? "text-primary"
                      : "text-foreground"
                }`}
              >
                {card.value}
              </span>
            </button>
          ))}
        </div>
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
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-95"
                    >
                      <MessageCircle className="size-3.5" />
                      WhatsApp
                    </a>
                    <Link
                      to="/leads/$leadId"
                      params={{ leadId: item.lead.id }}
                      className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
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