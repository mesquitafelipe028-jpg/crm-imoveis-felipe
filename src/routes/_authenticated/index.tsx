import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  LogOut,
  Plus,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { KanbanColumn } from "@/components/KanbanColumn";
import { LeadCard } from "@/components/LeadCard";
import { NewLeadModal } from "@/components/NewLeadModal";
import { ImportListModal } from "@/components/ImportListModal";
import { AgendaTab } from "@/components/AgendaTab";
import { DashboardTab } from "@/components/DashboardTab";
import { SmartFollowUpsTab } from "@/components/SmartFollowUpsTab";
import { CloseFollowUpsDialog } from "@/components/CloseFollowUpsDialog";
import { ProfileDialog } from "@/components/ProfileDialog";
import { BolsaoDialog, PerdidoDialog } from "@/components/LeadTransitionDialogs";
import {
  LEAD_STATUSES,
  classifyFollowUps,
  matchesLeadSearch,
  type Lead,
  type LeadStatus,
} from "@/lib/crm-types";
import { downloadLeadsCsv } from "@/lib/crm-csv";
import { classifyAgenda } from "@/lib/crm-agenda";
import {
  classifySmartFollowUps,
  closeActiveLeadFollowUps,
  followUpLogsQueryOptions,
  followUpsQueryOptions,
} from "@/lib/crm-followups";
import { formatCreciDisplay, profileQueryOptions, type BrokerProfile } from "@/lib/crm-profile";
import {
  agendaItemsQueryOptions,
  createLead,
  createLeadsBatch,
  deleteLead,
  latestNotesQueryOptions,
  leadsQueryOptions,
  sortLeadsByUpdatedAt,
  updateLead,
  type LeadInput,
} from "@/lib/crm-store";

export const Route = createFileRoute("/_authenticated/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(leadsQueryOptions(context.user.id)),
      context.queryClient.ensureQueryData(latestNotesQueryOptions(context.user.id)),
      context.queryClient.ensureQueryData(agendaItemsQueryOptions(context.user.id)),
      context.queryClient.ensureQueryData(profileQueryOptions(context.user.id)),
      context.queryClient.ensureQueryData(followUpsQueryOptions(context.user.id)),
      context.queryClient.ensureQueryData(followUpLogsQueryOptions(context.user.id)),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Painel — Meu CRM" },
      {
        name: "description",
        content: "Painel, funil Kanban e follow-ups do seu CRM imobiliário pessoal.",
      },
      { property: "og:title", content: "Painel — Meu CRM" },
      {
        property: "og:description",
        content: "Painel, funil Kanban e follow-ups do seu CRM imobiliário pessoal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FunnelPage,
});

function FunnelPage() {
  const navigate = useNavigate();
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: leads } = useSuspenseQuery(leadsQueryOptions(user.id));
  const { data: lastNoteByLead } = useSuspenseQuery(latestNotesQueryOptions(user.id));
  const { data: agendaItems } = useSuspenseQuery(agendaItemsQueryOptions(user.id));
  const { data: profile } = useSuspenseQuery(profileQueryOptions(user.id));
  const { data: followUps } = useSuspenseQuery(followUpsQueryOptions(user.id));
  const { data: followUpLogs } = useSuspenseQuery(followUpLogsQueryOptions(user.id));
  const [activeTab, setActiveTab] = useState<"painel" | "funil" | "followups" | "agenda">("painel");
  const [profileOpen, setProfileOpen] = useState(false);
  const brokerName = profile.nome.trim();
  const brokerCreci = formatCreciDisplay(profile.creci);
  const [signingOut, setSigningOut] = useState(false);
  const [pendingLossLead, setPendingLossLead] = useState<Lead | null>(null);
  const [pendingBolsaoLead, setPendingBolsaoLead] = useState<Lead | null>(null);
  const [pendingDeleteLead, setPendingDeleteLead] = useState<Lead | null>(null);
  const [pendingCloseFollowUp, setPendingCloseFollowUp] = useState<{
    leadId: string;
    leadName: string;
    stage: string;
  } | null>(null);
  const [collapsedStatuses, setCollapsedStatuses] = useState<Set<LeadStatus>>(() => new Set());

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("crm:kanban-collapsed");
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter((item): item is LeadStatus =>
          LEAD_STATUSES.includes(item as LeadStatus),
        );
        setCollapsedStatuses(new Set(valid));
      }
    } catch {
      // ignore invalid preference
    }
  }, []);

  const updateCollapsed = (next: Set<LeadStatus>) => {
    setCollapsedStatuses(next);
    try {
      window.localStorage.setItem("crm:kanban-collapsed", JSON.stringify(Array.from(next)));
    } catch {
      // ignore storage quota errors
    }
  };

  const toggleColumn = (status: LeadStatus) => {
    const next = new Set(collapsedStatuses);
    if (next.has(status)) next.delete(status);
    else next.add(status);
    updateCollapsed(next);
  };

  const allCollapsed = collapsedStatuses.size === LEAD_STATUSES.length;
  const toggleAllColumns = () => {
    updateCollapsed(allCollapsed ? new Set() : new Set(LEAD_STATUSES));
  };
  const moveMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Parameters<typeof updateLead>[2] }) =>
      updateLead(user.id, id, patch),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["leads", user.id] });
      setPendingLossLead(null);
      setPendingBolsaoLead(null);
      toast.success(`Movido para ${updated.status}`);
      if (updated.status === "Venda realizada" || updated.status === "Sem interesse") {
        const hasOpenFollowUp = followUps.some(
          (f) => f.lead_id === updated.id && f.status !== "Encerrado",
        );
        if (hasOpenFollowUp) {
          setPendingCloseFollowUp({
            leadId: updated.id,
            leadName: updated.nome,
            stage: updated.status,
          });
        }
      }
    },
    onError: (err) => toast.error(err.message),
  });
  const closeFollowUpMutation = useMutation({
    mutationFn: (leadId: string) => closeActiveLeadFollowUps(user.id, leadId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lead-follow-ups", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["leads", user.id] });
      setPendingCloseFollowUp(null);
      toast.success("Acompanhamento encerrado.");
    },
    onError: (err) => toast.error(err.message),
  });
  const createMutation = useMutation({
    mutationFn: createLead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["leads", user.id] });
      toast.success("Lead cadastrado!");
    },
    onError: (err) => toast.error(err.message),
  });
  const importMutation = useMutation({
    mutationFn: (
      contacts: Array<{ nome: string; telefone: string; empreendimento: string | null }>,
    ) =>
      createLeadsBatch(
        contacts.map((c) => ({
          nome: c.nome,
          telefone: c.telefone,
          empreendimento: c.empreendimento,
          origem: "Lista fria",
          status: "Lista",
        })),
      ),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["leads", user.id] });
      setImportModalOpen(false);
      toast.success(
        `${created.length} ${created.length === 1 ? "contato importado" : "contatos importados"} para Lista!`,
      );
    },
    onError: (err) => toast.error(err.message),
  });
  const deleteMutation = useMutation({
    mutationFn: (leadId: string) => deleteLead(user.id, leadId),
    onSuccess: (_data, leadId) => {
      queryClient.setQueryData<Lead[]>(["leads", user.id], (current) =>
        current ? current.filter((item) => item.id !== leadId) : current,
      );
      void queryClient.invalidateQueries({ queryKey: ["leads", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["latest-notes", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["agenda-items", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["lead-follow-ups", user.id] });
      setPendingDeleteLead(null);
      toast.success("Lead excluído");
    },
    onError: (err) => toast.error(err.message),
  });
  const [search, setSearch] = useState("");
  const [activeLead, setActiveLead] = useState<Lead | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const filteredLeads = useMemo(
    () => sortLeadsByUpdatedAt(leads.filter((lead) => matchesLeadSearch(lead, search))),
    [leads, search],
  );

  const followUpCounts = useMemo(() => {
    const buckets = classifyFollowUps(leads);
    return { atrasados: buckets.atrasados.length, hoje: buckets.hoje.length };
  }, [leads]);

  const agendaOverdueCount = useMemo(
    () => classifyAgenda(leads, agendaItems, lastNoteByLead).overdueCount,
    [leads, agendaItems, lastNoteByLead],
  );

  const smartFollowUpOverdueCount = useMemo(
    () => classifySmartFollowUps(followUps, leads).overdueCount,
    [followUps, leads],
  );

  function handleDragStart(event: DragStartEvent) {
    const found = leads.find((item) => item.id === String(event.active.id)) ?? null;
    setActiveLead(found);
  }

  function requestMoveLead(lead: Lead, nextStatus: LeadStatus) {
    if (lead.status === nextStatus || moveMutation.isPending) return;
    if (nextStatus === "Sem interesse") {
      setPendingLossLead(lead);
      return;
    }
    if (nextStatus === "Remarketing") {
      setPendingBolsaoLead(lead);
      return;
    }
    moveMutation.mutate({ id: lead.id, patch: { status: nextStatus } });
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveLead(null);
    if (!user || !event.over) return;
    const leadId = String(event.active.id);
    const nextStatus = String(event.over.id) as LeadStatus;
    if (!LEAD_STATUSES.includes(nextStatus)) return;

    const current = leads.find((item) => item.id === leadId);
    if (!current) return;
    requestMoveLead(current, nextStatus);
  }

  async function handleCreateLead(input: LeadInput) {
    await createMutation.mutateAsync(input);
  }

  function handleExportCsv() {
    downloadLeadsCsv(leads);
    toast.success(
      `Exportação concluída (${leads.length} ${leads.length === 1 ? "lead" : "leads"}).`,
    );
  }

  async function handleLogout() {
    setSigningOut(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error("Não foi possível sair. Tente novamente.");
      await navigate({ to: "/auth", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível sair.");
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xs md:px-6">
        <div className="mx-auto flex max-w-screen-2xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="relative size-10 shrink-0 overflow-hidden rounded-full border-2 border-gold/75 bg-primary/10 shadow-xs sm:size-12">
                {profile.fotoUrl ? (
                  <img
                    src={profile.fotoUrl}
                    alt={brokerName ? `Foto de ${brokerName}` : "Foto do corretor"}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-primary">
                    <UserRound className="size-5 sm:size-6" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
                  {brokerName || "Meu CRM"}
                </h1>
                {brokerCreci && (
                  <p className="truncate text-xs font-medium text-muted-foreground">
                    {brokerCreci}
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
              <Button
                variant="ghost"
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="Meu perfil"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <UserRound className="size-3.5 text-gold" />
                Meu perfil
              </Button>
              <Button
                variant="ghost"
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                aria-label="Sair"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <LogOut className="size-3.5" />
                Sair
              </Button>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-2 lg:max-w-xl">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar nome, telefone ou empreendimento"
                aria-label="Buscar por nome, telefone, e-mail ou empreendimento"
                className="min-h-11 w-full rounded-xl border border-input bg-background py-2 pr-9 pl-9 text-base text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25 sm:text-sm"
              />
              {search && (
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>

            <Button
              variant="ghost"
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Meu perfil"
              className="hidden min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex"
            >
              <UserRound className="size-3.5 text-gold" />
              Meu perfil
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              aria-label="Sair"
              className="hidden min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex"
            >
              <LogOut className="size-3.5" />
              Sair
            </Button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Visualização do CRM"
          className="mx-auto mt-3 flex max-w-screen-2xl flex-wrap gap-2 pb-0.5"
        >
          <Button
            variant="ghost"
            type="button"
            role="tab"
            aria-selected={activeTab === "painel"}
            onClick={() => setActiveTab("painel")}
            className={`min-h-11 flex-1 rounded-xl px-4 text-sm font-semibold sm:flex-none ${
              activeTab === "painel"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-foreground hover:bg-muted"
            }`}
          >
            Painel
          </Button>
          <Button
            variant="ghost"
            type="button"
            role="tab"
            aria-selected={activeTab === "funil"}
            onClick={() => setActiveTab("funil")}
            className={`min-h-11 flex-1 rounded-xl px-4 text-sm font-semibold sm:flex-none ${
              activeTab === "funil"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-foreground hover:bg-muted"
            }`}
          >
            Funil
          </Button>
          <Button
            variant="ghost"
            type="button"
            role="tab"
            aria-selected={activeTab === "followups"}
            onClick={() => setActiveTab("followups")}
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold ${
              activeTab === "followups"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-foreground hover:bg-muted"
            }`}
          >
            Follow-ups
            {smartFollowUpOverdueCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-xs leading-none font-bold text-destructive-foreground">
                {smartFollowUpOverdueCount}
              </span>
            )}
          </Button>
          <Button
            variant="ghost"
            type="button"
            role="tab"
            aria-selected={activeTab === "agenda"}
            onClick={() => setActiveTab("agenda")}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold sm:flex-none ${
              activeTab === "agenda"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-foreground hover:bg-muted"
            }`}
          >
            Agenda
            {agendaOverdueCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-xs leading-none font-bold text-destructive-foreground">
                {agendaOverdueCount}
              </span>
            )}
          </Button>
          <Link
            to="/empreendimentos"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted sm:flex-none"
          >
            Empreendimentos
          </Link>
        </div>
      </header>

      <ProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        userId={user.id}
        profile={profile}
        onSaved={(updated: BrokerProfile) => {
          queryClient.setQueryData(profileQueryOptions(user.id).queryKey, updated);
        }}
      />

      {activeTab === "painel" ? (
        <main className="flex-1">
          <DashboardTab
            leads={leads}
            agendaItems={agendaItems}
            followUps={followUps}
            onOpenFunnel={() => setActiveTab("funil")}
            onOpenFollowUps={() => setActiveTab("followups")}
            onOpenAgenda={() => setActiveTab("agenda")}
          />
        </main>
      ) : activeTab === "funil" ? (
        <div className="flex flex-1 flex-col">
          <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center gap-2 px-4 pt-3 md:px-6">
            <Button
              variant="ghost"
              type="button"
              onClick={() => setActiveTab("agenda")}
              className={`min-h-11 rounded-xl px-3.5 text-xs font-semibold ${
                followUpCounts.atrasados > 0
                  ? "bg-overdue-bg text-destructive hover:opacity-90"
                  : "border border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              Atrasados: {followUpCounts.atrasados}
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setActiveTab("agenda")}
              className="min-h-11 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Hoje: {followUpCounts.hoje}
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={toggleAllColumns}
              className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-medium text-muted-foreground hover:border-gold/60 hover:bg-muted hover:text-foreground"
            >
              {allCollapsed ? (
                <ChevronsUpDown className="size-3.5 text-gold" />
              ) : (
                <ChevronsDownUp className="size-3.5 text-gold" />
              )}
              {allCollapsed ? "Expandir todas" : "Recolher todas"}
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-medium text-muted-foreground hover:border-gold/60 hover:bg-muted hover:text-foreground"
            >
              <Download className="size-3.5 text-gold" />
              Exportar CSV
            </Button>
          </div>

          <nav
            aria-label="Ir para a etapa do funil"
            className="mx-auto flex w-full max-w-screen-2xl gap-1.5 overflow-x-auto px-4 pt-2.5 md:px-6"
          >
            {LEAD_STATUSES.map((status, stageIndex) => {
              const count = filteredLeads.filter((lead) => lead.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    if (collapsedStatuses.has(status)) toggleColumn(status);
                    requestAnimationFrame(() => {
                      document
                        .getElementById(`funil-etapa-${stageIndex}`)
                        ?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
                    });
                  }}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:border-gold/60 hover:bg-muted"
                >
                  {status}
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-xs leading-none font-bold text-muted-foreground">
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>

          <main className="flex-1 overflow-x-auto snap-x snap-mandatory scroll-pl-4 px-4 py-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:scroll-pl-6 md:px-6">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <div className="flex h-[calc(100dvh-16rem)] min-h-[360px] items-stretch gap-3 pr-4 md:h-[calc(100dvh-15rem)] md:gap-4">
                {LEAD_STATUSES.map((status, stageIndex) => (
                  <KanbanColumn
                    key={status}
                    anchorId={`funil-etapa-${stageIndex}`}
                    status={status}
                    leads={filteredLeads.filter((lead) => lead.status === status)}
                    onMoveLead={requestMoveLead}
                    onDeleteLead={(lead) => setPendingDeleteLead(lead)}
                    collapsed={collapsedStatuses.has(status)}
                    onToggle={() => toggleColumn(status)}
                    {...(status === "Lista"
                      ? { onImportList: () => setImportModalOpen(true) }
                      : {})}
                  />
                ))}
              </div>

              <DragOverlay>
                {activeLead ? <LeadCard lead={activeLead} isDraggingOverlay /> : null}
              </DragOverlay>
            </DndContext>
          </main>
        </div>
      ) : activeTab === "followups" ? (
        <main className="flex-1">
          <SmartFollowUpsTab
            userId={user.id}
            leads={filteredLeads}
            followUps={followUps}
            logs={followUpLogs}
          />
        </main>
      ) : (
        <main className="flex-1">
          <AgendaTab
            leads={filteredLeads}
            agendaItems={agendaItems}
            lastNoteByLead={lastNoteByLead}
            userId={user.id}
            followUps={followUps}
          />
        </main>
      )}

      <Button
        variant="ghost"
        type="button"
        onClick={() => setModalOpen(true)}
        className="fixed right-[max(1.25rem,env(safe-area-inset-right),calc((100vw-96rem)/2+1.5rem))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:opacity-95 active:scale-95"
      >
        <Plus className="size-4" />
        Novo lead
      </Button>

      <NewLeadModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateLead}
      />

      <ImportListModal
        open={importModalOpen}
        existingLeads={leads}
        submitting={importMutation.isPending}
        onClose={() => setImportModalOpen(false)}
        onConfirm={async (contacts) => {
          await importMutation.mutateAsync(contacts);
        }}
      />

      <PerdidoDialog
        open={Boolean(pendingLossLead)}
        leadName={pendingLossLead?.nome ?? ""}
        initialReason={pendingLossLead?.motivo_perda}
        submitting={moveMutation.isPending}
        onCancel={() => setPendingLossLead(null)}
        onConfirm={(motivoPerda) => {
          if (!pendingLossLead) return;
          moveMutation.mutate({
            id: pendingLossLead.id,
            patch: { status: "Sem interesse", motivo_perda: motivoPerda },
          });
        }}
      />

      <BolsaoDialog
        open={Boolean(pendingBolsaoLead)}
        leadName={pendingBolsaoLead?.nome ?? ""}
        initialDate={pendingBolsaoLead?.data_reativacao}
        submitting={moveMutation.isPending}
        onCancel={() => setPendingBolsaoLead(null)}
        onConfirm={(dataReativacao) => {
          if (!pendingBolsaoLead) return;
          moveMutation.mutate({
            id: pendingBolsaoLead.id,
            patch: { status: "Remarketing", data_reativacao: dataReativacao },
          });
        }}
      />

      <AlertDialog
        open={Boolean(pendingDeleteLead)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setPendingDeleteLead(null);
        }}
      >
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {pendingDeleteLead?.nome ?? ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação apaga também anotações, agenda e histórico deste cliente e não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending} className="min-h-11">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (pendingDeleteLead) deleteMutation.mutate(pendingDeleteLead.id);
              }}
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CloseFollowUpsDialog
        open={Boolean(pendingCloseFollowUp)}
        leadName={pendingCloseFollowUp?.leadName ?? ""}
        targetStage={pendingCloseFollowUp?.stage ?? ""}
        submitting={closeFollowUpMutation.isPending}
        onKeepActive={() => setPendingCloseFollowUp(null)}
        onCloseFollowUps={() => {
          if (pendingCloseFollowUp) closeFollowUpMutation.mutate(pendingCloseFollowUp.leadId);
        }}
      />
    </div>
  );
}
