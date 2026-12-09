import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CreditCard,
  FileCheck2,
  Handshake,
  History,
  Save,
  StickyNote,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LeadSheetHeader } from "@/components/LeadSheetHeader";
import {
  FinancialProfileTab,
  PersonalDataTab,
  PropertyPreferencesTab,
  fromTriState,
  toTriState,
  type TriState,
} from "@/components/LeadProfileTabs";
import { CreditAnalysisTab, NegotiationTab } from "@/components/LeadDealTabs";
import { LeadDocumentChecklist } from "@/components/LeadDocumentChecklist";
import { LeadAgendaSection } from "@/components/LeadAgendaSection";
import { LeadNotesSection } from "@/components/LeadNotesSection";
import { FollowUpConfigModal } from "@/components/FollowUpConfigModal";
import { FollowUpCompleteModal } from "@/components/FollowUpCompleteModal";
import { CloseFollowUpsDialog } from "@/components/CloseFollowUpsDialog";
import {
  BolsaoDialog,
  CreditRejectedDialog,
  PerdidoDialog,
} from "@/components/LeadTransitionDialogs";
import {
  PROPERTY_TYPES,
  formatCurrencyBRL,
  leadUpdateSchema,
  parseCurrencyBRL,
  summarizeLeadDocuments,
  type CreditStatus,
  type LeadStatus,
  type LeadTemperature,
  type PropertyType,
} from "@/lib/crm-types";
import {
  deleteLead,
  leadActivitiesQueryOptions,
  leadAgendaItemsQueryOptions,
  leadDocumentsQueryOptions,
  leadNotesQueryOptions,
  leadQueryOptions,
  updateLead,
} from "@/lib/crm-store";
import {
  closeActiveLeadFollowUps,
  completeLeadFollowUp,
  followUpsQueryOptions,
  saveLeadFollowUp,
  type FollowUpCompleteInput,
  type FollowUpConfigInput,
} from "@/lib/crm-followups";

type SheetTab =
  | "pessoais"
  | "financeiro"
  | "imovel"
  | "negociacao"
  | "documentacao"
  | "credito"
  | "agenda"
  | "historico";

const SHEET_TABS: { id: SheetTab; label: string; icon: typeof User }[] = [
  { id: "pessoais", label: "Dados pessoais", icon: User },
  { id: "financeiro", label: "Perfil financeiro", icon: Wallet },
  { id: "imovel", label: "Imóvel desejado", icon: Building2 },
  { id: "negociacao", label: "Negociação", icon: Handshake },
  { id: "documentacao", label: "Documentação", icon: FileCheck2 },
  { id: "credito", label: "Crédito", icon: CreditCard },
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "historico", label: "Histórico", icon: History },
];

export const Route = createFileRoute("/_authenticated/leads/$leadId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(leadQueryOptions(context.user.id, params.leadId)),
      context.queryClient.ensureQueryData(leadNotesQueryOptions(context.user.id, params.leadId)),
      context.queryClient.ensureQueryData(
        leadAgendaItemsQueryOptions(context.user.id, params.leadId),
      ),
      context.queryClient.ensureQueryData(
        leadActivitiesQueryOptions(context.user.id, params.leadId),
      ),
      context.queryClient.ensureQueryData(
        leadDocumentsQueryOptions(context.user.id, params.leadId),
      ),
      context.queryClient.ensureQueryData(followUpsQueryOptions(context.user.id)),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Ficha do cliente — Meu CRM" },
      {
        name: "description",
        content: "Acompanhe dados, documentação, crédito, agenda e histórico do cliente.",
      },
      { property: "og:title", content: "Ficha do cliente — Meu CRM" },
      {
        property: "og:description",
        content: "Acompanhe dados, documentação, crédito, agenda e histórico do cliente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LeadDetailPage,
});

function LeadDetailPage() {
  const { leadId } = Route.useParams();
  const navigate = useNavigate();
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();

  const { data: lead } = useSuspenseQuery(leadQueryOptions(user.id, leadId));
  const { data: documents } = useSuspenseQuery(leadDocumentsQueryOptions(user.id, leadId));
  const { data: allFollowUps } = useSuspenseQuery(followUpsQueryOptions(user.id));
  const openFollowUp =
    allFollowUps.find((f) => f.lead_id === leadId && f.status !== "Encerrado") ?? null;

  const [activeTab, setActiveTab] = useState<SheetTab>("pessoais");

  // 1. Dados pessoais
  const [nome, setNome] = useState(lead?.nome ?? "");
  const [telefone, setTelefone] = useState(lead?.telefone ?? "");
  const [email, setEmail] = useState(lead?.email ?? "");
  const [profissao, setProfissao] = useState(lead?.profissao ?? "");
  const [origem, setOrigem] = useState(lead?.origem ?? "Instagram");
  const [cidade, setCidade] = useState(lead?.cidade ?? "");
  const [bairro, setBairro] = useState(lead?.bairro ?? "");

  // 2. Perfil financeiro
  const [rendaFamiliar, setRendaFamiliar] = useState(() => formatCurrencyBRL(lead?.renda_familiar));
  const [composicaoRenda, setComposicaoRenda] = useState(lead?.composicao_renda ?? "");
  const [tipoRenda, setTipoRenda] = useState(lead?.tipo_renda ?? "");
  const [tempoTrabalho, setTempoTrabalho] = useState(lead?.tempo_trabalho ?? "");
  const [possuiFgts, setPossuiFgts] = useState<TriState>(() => toTriState(lead?.possui_fgts));
  const [fgts, setFgts] = useState(() => formatCurrencyBRL(lead?.fgts));
  const [possuiEntrada, setPossuiEntrada] = useState<TriState>(() =>
    toTriState(lead?.possui_entrada),
  );
  const [entradaDisponivel, setEntradaDisponivel] = useState(() =>
    formatCurrencyBRL(lead?.entrada_disponivel),
  );
  const [possuiDependentes, setPossuiDependentes] = useState<TriState>(() =>
    toTriState(lead?.possui_dependentes),
  );
  const [possuiImovelNome, setPossuiImovelNome] = useState<TriState>(() =>
    toTriState(lead?.possui_imovel_nome),
  );
  const [interesseMcmv, setInteresseMcmv] = useState<TriState>(() =>
    toTriState(lead?.interesse_mcmv),
  );

  // 3. Imóvel desejado
  const [tiposImovel, setTiposImovel] = useState<string[]>(() =>
    lead?.tipos_imovel?.length ? lead.tipos_imovel : lead?.tipo_imovel ? [lead.tipo_imovel] : [],
  );
  const [regiaoDesejada, setRegiaoDesejada] = useState(lead?.regiao_desejada ?? "");
  const [bairrosDesejados, setBairrosDesejados] = useState(lead?.bairros_desejados ?? "");
  const [quartos, setQuartos] = useState(lead?.quartos ? String(lead.quartos) : "");
  const [valorMinimo, setValorMinimo] = useState(() => formatCurrencyBRL(lead?.valor_minimo));
  const [valorMaximo, setValorMaximo] = useState(() => formatCurrencyBRL(lead?.valor_maximo));
  const [situacaoImovel, setSituacaoImovel] = useState(lead?.situacao_imovel ?? "");
  const [vagaGaragem, setVagaGaragem] = useState(lead?.vaga_garagem ?? "");
  const [caracteristicas, setCaracteristicas] = useState<string[]>(
    lead?.caracteristicas_desejadas ?? [],
  );
  const [empreendimentosApresentados, setEmpreendimentosApresentados] = useState<string[]>(
    lead?.empreendimentos_apresentados ?? [],
  );

  // 4. Negociação
  const [status, setStatus] = useState<LeadStatus>(lead?.status ?? "Novo cliente");
  const [valorOportunidade, setValorOportunidade] = useState(() =>
    formatCurrencyBRL(lead?.valor_oportunidade),
  );
  const [empreendimento, setEmpreendimento] = useState(lead?.empreendimento ?? "");
  const [valorImovel, setValorImovel] = useState(() => formatCurrencyBRL(lead?.valor_imovel));
  const [entradaEstimada, setEntradaEstimada] = useState(() =>
    formatCurrencyBRL(lead?.entrada_estimada),
  );
  const [valorFinanciadoEstimado, setValorFinanciadoEstimado] = useState(() =>
    formatCurrencyBRL(lead?.valor_financiado_estimado),
  );
  const [previsaoFechamento, setPrevisaoFechamento] = useState(lead?.previsao_fechamento ?? "");
  const [proximoContato, setProximoContato] = useState(lead?.proximo_contato ?? "");
  const [temperatura, setTemperatura] = useState<LeadTemperature | "">(lead?.temperatura ?? "");
  const [motivoPerda, setMotivoPerda] = useState(lead?.motivo_perda ?? "");
  const [dataReativacao, setDataReativacao] = useState(lead?.data_reativacao ?? "");
  const [observacoes, setObservacoes] = useState(lead?.observacoes ?? "");
  const [lembrete, setLembrete] = useState(lead?.lembrete ?? "");

  // 6. Crédito
  const [creditoStatus, setCreditoStatus] = useState<CreditStatus>(
    lead?.credito_status ?? "Não iniciada",
  );
  const [creditoBanco, setCreditoBanco] = useState(lead?.credito_banco ?? "");
  const [creditoDataEnvio, setCreditoDataEnvio] = useState(lead?.credito_data_envio ?? "");
  const [creditoPendencia, setCreditoPendencia] = useState(lead?.credito_pendencia ?? "");
  const [creditoResultado, setCreditoResultado] = useState(lead?.credito_resultado ?? "");
  const [creditoValorAprovado, setCreditoValorAprovado] = useState(() =>
    formatCurrencyBRL(lead?.credito_valor_aprovado),
  );
  const [creditoObservacoes, setCreditoObservacoes] = useState(lead?.credito_observacoes ?? "");

  // UI state
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [perdidoDialogOpen, setPerdidoDialogOpen] = useState(false);
  const [bolsaoDialogOpen, setBolsaoDialogOpen] = useState(false);
  const [creditRejectedOpen, setCreditRejectedOpen] = useState(false);
  const [followUpConfigOpen, setFollowUpConfigOpen] = useState(false);
  const [followUpCompleteOpen, setFollowUpCompleteOpen] = useState(false);
  const [closeFollowUpStage, setCloseFollowUpStage] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: (patch: Parameters<typeof updateLead>[2]) => updateLead(user.id, leadId, patch),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["leads", user.id] }),
        queryClient.invalidateQueries({ queryKey: ["leads", user.id, leadId] }),
        queryClient.invalidateQueries({ queryKey: ["lead_activities", user.id, leadId] }),
      ]);
      toast.success("Ficha atualizada!");
      if (
        (updated.status === "Venda realizada" || updated.status === "Sem interesse") &&
        openFollowUp
      ) {
        setCloseFollowUpStage(updated.status);
      }
    },
    onError: (err) => {
      setError(err.message);
      toast.error(err.message);
    },
  });

  // Após salvar/concluir/encerrar follow-up, o próximo contato do lead pode
  // ter mudado no banco: recarrega a ficha e reflete no campo sem reload.
  async function refreshLeadNextContact() {
    const fresh = await queryClient.fetchQuery({
      ...leadQueryOptions(user.id, leadId),
      staleTime: 0,
    });
    setProximoContato(fresh?.proximo_contato ?? "");
    await queryClient.invalidateQueries({ queryKey: ["leads", user.id], exact: true });
  }

  const saveFollowUpMutation = useMutation({
    mutationFn: (input: FollowUpConfigInput) =>
      saveLeadFollowUp(user.id, leadId, openFollowUp?.id ?? null, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["lead-follow-ups", user.id] }),
        refreshLeadNextContact(),
      ]);
      setFollowUpConfigOpen(false);
      toast.success("Follow-up salvo!");
    },
    onError: (err) => toast.error(err.message),
  });

  const saveLembreteMutation = useMutation({
    mutationFn: (nextLembrete: string) => updateLead(user.id, leadId, { lembrete: nextLembrete }),
    onSuccess: (updated) => {
      queryClient.setQueryData(leadQueryOptions(user.id, leadId).queryKey, updated);
      queryClient.invalidateQueries({ queryKey: ["leads", user.id] });
      setLembrete(updated.lembrete);
      toast.success(updated.lembrete ? "Observação salva no funil." : "Observação removida.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleSaveLembrete() {
    const next = lembrete.trim().slice(0, 200);
    setLembrete(next);
    saveLembreteMutation.mutate(next);
  }

  function handleClearLembrete() {
    setLembrete("");
    saveLembreteMutation.mutate("");
  }

  const completeFollowUpMutation = useMutation({
    mutationFn: (input: FollowUpCompleteInput) => {
      if (!openFollowUp) throw new Error("Nenhum follow-up ativo.");
      return completeLeadFollowUp(user.id, openFollowUp, input);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["lead-follow-ups", user.id] }),
        queryClient.invalidateQueries({ queryKey: ["lead-follow-up-logs", user.id] }),
        queryClient.invalidateQueries({ queryKey: ["lead_activities", user.id, leadId] }),
        // Concluir atualiza o lead (próximo contato + topo da coluna).
        refreshLeadNextContact(),
      ]);
      setFollowUpCompleteOpen(false);
      toast.success("Contato concluído e próximo lembrete programado!");
    },
    onError: (err) => toast.error(err.message),
  });

  const closeFollowUpMutation = useMutation({
    mutationFn: () => closeActiveLeadFollowUps(user.id, leadId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["lead-follow-ups", user.id] }),
        refreshLeadNextContact(),
      ]);
      setCloseFollowUpStage(null);
      toast.success("Acompanhamento encerrado.");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteLead(user.id, leadId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["leads", user.id, leadId], exact: true });
      await queryClient.invalidateQueries({ queryKey: ["leads", user.id], exact: true });
      toast.success("Cliente excluído.");
      await navigate({ to: "/", replace: true });
    },
    onError: (err) => {
      setConfirmDelete(false);
      setError(err.message);
      toast.error(err.message);
    },
  });

  if (!lead) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-base font-semibold text-foreground">Cliente não encontrado.</p>
        <Link
          to="/"
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Voltar para o CRM
        </Link>
      </div>
    );
  }

  const docSummary = summarizeLeadDocuments(documents);
  const isFormTab =
    activeTab === "pessoais" ||
    activeTab === "financeiro" ||
    activeTab === "imovel" ||
    activeTab === "negociacao" ||
    activeTab === "credito";

  function handleStatusChange(nextStatus: LeadStatus) {
    if (nextStatus === "Sem interesse" && !motivoPerda.trim()) {
      setPerdidoDialogOpen(true);
      return;
    }
    if (nextStatus === "Remarketing") {
      setBolsaoDialogOpen(true);
      return;
    }
    setStatus(nextStatus);
  }

  function handleCreditStatusChange(nextCredit: CreditStatus) {
    setCreditoStatus(nextCredit);
    if (nextCredit === "Reprovada") {
      setCreditRejectedOpen(true);
    }
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const firstTipo = tiposImovel[0];
    const legacyTipoImovel =
      firstTipo && PROPERTY_TYPES.includes(firstTipo as PropertyType)
        ? (firstTipo as PropertyType)
        : null;

    const parsed = leadUpdateSchema.safeParse({
      nome,
      telefone,
      email: email.trim() || null,
      profissao: profissao.trim() || null,
      origem,
      cidade: cidade.trim() || null,
      bairro: bairro.trim() || null,
      status,
      empreendimento: empreendimento || undefined,
      renda_familiar: parseCurrencyBRL(rendaFamiliar),
      composicao_renda: composicaoRenda.trim() || null,
      tipo_renda: tipoRenda || null,
      tempo_trabalho: tempoTrabalho.trim() || null,
      possui_fgts: fromTriState(possuiFgts),
      fgts: parseCurrencyBRL(fgts),
      possui_entrada: fromTriState(possuiEntrada),
      entrada_disponivel: parseCurrencyBRL(entradaDisponivel),
      possui_dependentes: fromTriState(possuiDependentes),
      possui_imovel_nome: fromTriState(possuiImovelNome),
      interesse_mcmv: fromTriState(interesseMcmv),
      tipos_imovel: tiposImovel,
      tipo_imovel: legacyTipoImovel,
      regiao_desejada: regiaoDesejada.trim() || null,
      bairros_desejados: bairrosDesejados.trim() || null,
      quartos: quartos.trim() === "" ? null : Number(quartos),
      valor_minimo: parseCurrencyBRL(valorMinimo),
      valor_maximo: parseCurrencyBRL(valorMaximo),
      situacao_imovel: situacaoImovel || null,
      vaga_garagem: vagaGaragem || null,
      caracteristicas_desejadas: caracteristicas,
      empreendimentos_apresentados: empreendimentosApresentados,
      valor_oportunidade: parseCurrencyBRL(valorOportunidade),
      valor_imovel: parseCurrencyBRL(valorImovel),
      entrada_estimada: parseCurrencyBRL(entradaEstimada),
      valor_financiado_estimado: parseCurrencyBRL(valorFinanciadoEstimado),
      previsao_fechamento: previsaoFechamento || undefined,
      proximo_contato: proximoContato || undefined,
      temperatura: temperatura || null,
      motivo_perda: motivoPerda.trim() || null,
      data_reativacao: dataReativacao || undefined,
      observacoes,
      credito_status: creditoStatus,
      credito_banco: creditoBanco.trim() || null,
      credito_data_envio: creditoDataEnvio || undefined,
      credito_pendencia: creditoPendencia,
      credito_resultado: creditoResultado.trim() || null,
      credito_valor_aprovado: parseCurrencyBRL(creditoValorAprovado),
      credito_observacoes: creditoObservacoes,
    });

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Verifique os campos informados.";
      setError(msg);
      toast.error(msg);
      return;
    }

    const d = parsed.data;
    saveMutation.mutate({
      nome: d.nome,
      telefone: d.telefone,
      email: d.email ?? null,
      profissao: d.profissao ?? null,
      origem: d.origem,
      cidade: d.cidade ?? null,
      bairro: d.bairro ?? null,
      status: d.status,
      empreendimento: d.empreendimento?.trim() || null,
      renda_familiar: d.renda_familiar ?? null,
      composicao_renda: d.composicao_renda ?? null,
      tipo_renda: d.tipo_renda ?? null,
      tempo_trabalho: d.tempo_trabalho ?? null,
      possui_fgts: d.possui_fgts ?? null,
      fgts: d.fgts ?? null,
      possui_entrada: d.possui_entrada ?? null,
      entrada_disponivel: d.entrada_disponivel ?? null,
      possui_dependentes: d.possui_dependentes ?? null,
      possui_imovel_nome: d.possui_imovel_nome ?? null,
      interesse_mcmv: d.interesse_mcmv ?? null,
      tipos_imovel: d.tipos_imovel ?? [],
      tipo_imovel: d.tipo_imovel ?? null,
      regiao_desejada: d.regiao_desejada ?? null,
      bairros_desejados: d.bairros_desejados ?? null,
      quartos: d.quartos ?? null,
      valor_minimo: d.valor_minimo ?? null,
      valor_maximo: d.valor_maximo ?? null,
      situacao_imovel: d.situacao_imovel ?? null,
      vaga_garagem: d.vaga_garagem ?? null,
      caracteristicas_desejadas: d.caracteristicas_desejadas ?? [],
      empreendimentos_apresentados: d.empreendimentos_apresentados ?? [],
      valor_oportunidade: d.valor_oportunidade ?? null,
      valor_imovel: d.valor_imovel ?? null,
      entrada_estimada: d.entrada_estimada ?? null,
      valor_financiado_estimado: d.valor_financiado_estimado ?? null,
      previsao_fechamento: d.previsao_fechamento || null,
      proximo_contato: d.proximo_contato || null,
      temperatura: d.temperatura ?? null,
      motivo_perda: d.motivo_perda ?? null,
      data_reativacao: d.data_reativacao || null,
      observacoes: d.observacoes ?? "",
      credito_status: d.credito_status,
      credito_banco: d.credito_banco ?? null,
      credito_data_envio: d.credito_data_envio || null,
      credito_pendencia: d.credito_pendencia ?? "",
      credito_resultado: d.credito_resultado ?? null,
      credito_valor_aprovado: d.credito_valor_aprovado ?? null,
      credito_observacoes: d.credito_observacoes ?? "",
    });
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-4xl space-y-4 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-4" />
            Voltar
          </Link>

          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
                className="min-h-11 rounded-xl bg-destructive px-3.5 text-xs font-semibold text-destructive-foreground"
              >
                {deleteMutation.isPending ? "Excluindo..." : "Confirmar exclusão"}
              </Button>
              <Button
                variant="ghost"
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-11 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground"
              >
                Cancelar
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-11 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover:bg-overdue-bg hover:text-destructive"
            >
              <Trash2 className="mr-1.5 size-4" />
              Excluir cliente
            </Button>
          )}
        </div>

        <LeadSheetHeader
          lead={lead}
          docSummary={docSummary}
          followUp={openFollowUp}
          onQuickSchedule={() => setActiveTab("agenda")}
          onConfigureFollowUp={() => setFollowUpConfigOpen(true)}
          onCompleteFollowUp={() => setFollowUpCompleteOpen(true)}
        />

        <section
          aria-label="Observação visível no funil"
          className="rounded-2xl border border-gold/45 bg-gold-soft/40 p-4 shadow-xs"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="lead-lembrete-funil"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <StickyNote className="size-4 text-gold" aria-hidden="true" />
              Observação (visível no funil)
            </label>
            <span className="text-[11px] text-muted-foreground">{lembrete.length}/200</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="lead-lembrete-funil"
              type="text"
              maxLength={200}
              value={lembrete}
              onChange={(e) => setLembrete(e.target.value)}
              placeholder="Ex.: Cliente precisa enviar comprovante de renda"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-input bg-card px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                onClick={handleSaveLembrete}
                disabled={saveLembreteMutation.isPending || lembrete.trim() === lead.lembrete}
                className="min-h-11 rounded-xl px-4 text-xs font-semibold"
              >
                <Save className="mr-1.5 size-3.5" />
                {saveLembreteMutation.isPending ? "Salvando…" : "Salvar"}
              </Button>
              {(lembrete.length > 0 || lead.lembrete.length > 0) && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleClearLembrete}
                  disabled={saveLembreteMutation.isPending}
                  className="min-h-11 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="mr-1 size-3.5" />
                  Limpar
                </Button>
              )}
            </div>
          </div>
        </section>

        <nav
          aria-label="Seções da ficha do cliente"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {SHEET_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <Icon className="size-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-overdue-bg px-4 py-3 text-sm font-medium text-destructive"
          >
            {error}
          </p>
        )}

        {isFormTab ? (
          <form onSubmit={handleSave} className="space-y-4">
            {activeTab === "pessoais" && (
              <PersonalDataTab
                nome={nome}
                setNome={setNome}
                telefone={telefone}
                setTelefone={setTelefone}
                email={email}
                setEmail={setEmail}
                profissao={profissao}
                setProfissao={setProfissao}
                origem={origem}
                setOrigem={setOrigem}
                cidade={cidade}
                setCidade={setCidade}
                bairro={bairro}
                setBairro={setBairro}
                createdAt={lead.created_at}
              />
            )}

            {activeTab === "financeiro" && (
              <FinancialProfileTab
                rendaFamiliar={rendaFamiliar}
                setRendaFamiliar={setRendaFamiliar}
                composicaoRenda={composicaoRenda}
                setComposicaoRenda={setComposicaoRenda}
                tipoRenda={tipoRenda}
                setTipoRenda={setTipoRenda}
                tempoTrabalho={tempoTrabalho}
                setTempoTrabalho={setTempoTrabalho}
                possuiFgts={possuiFgts}
                setPossuiFgts={setPossuiFgts}
                fgts={fgts}
                setFgts={setFgts}
                possuiEntrada={possuiEntrada}
                setPossuiEntrada={setPossuiEntrada}
                entradaDisponivel={entradaDisponivel}
                setEntradaDisponivel={setEntradaDisponivel}
                possuiDependentes={possuiDependentes}
                setPossuiDependentes={setPossuiDependentes}
                possuiImovelNome={possuiImovelNome}
                setPossuiImovelNome={setPossuiImovelNome}
                interesseMcmv={interesseMcmv}
                setInteresseMcmv={setInteresseMcmv}
              />
            )}

            {activeTab === "imovel" && (
              <PropertyPreferencesTab
                tiposImovel={tiposImovel}
                setTiposImovel={setTiposImovel}
                regiaoDesejada={regiaoDesejada}
                setRegiaoDesejada={setRegiaoDesejada}
                bairrosDesejados={bairrosDesejados}
                setBairrosDesejados={setBairrosDesejados}
                quartos={quartos}
                setQuartos={setQuartos}
                valorMinimo={valorMinimo}
                setValorMinimo={setValorMinimo}
                valorMaximo={valorMaximo}
                setValorMaximo={setValorMaximo}
                situacaoImovel={situacaoImovel}
                setSituacaoImovel={setSituacaoImovel}
                vagaGaragem={vagaGaragem}
                setVagaGaragem={setVagaGaragem}
                caracteristicas={caracteristicas}
                setCaracteristicas={setCaracteristicas}
                empreendimentosApresentados={empreendimentosApresentados}
                setEmpreendimentosApresentados={setEmpreendimentosApresentados}
              />
            )}

            {activeTab === "negociacao" && (
              <NegotiationTab
                status={status}
                onStatusChange={handleStatusChange}
                valorOportunidade={valorOportunidade}
                setValorOportunidade={setValorOportunidade}
                empreendimento={empreendimento}
                setEmpreendimento={setEmpreendimento}
                valorImovel={valorImovel}
                setValorImovel={setValorImovel}
                entradaEstimada={entradaEstimada}
                setEntradaEstimada={setEntradaEstimada}
                valorFinanciadoEstimado={valorFinanciadoEstimado}
                setValorFinanciadoEstimado={setValorFinanciadoEstimado}
                previsaoFechamento={previsaoFechamento}
                setPrevisaoFechamento={setPrevisaoFechamento}
                proximoContato={proximoContato}
                setProximoContato={setProximoContato}
                temperatura={temperatura}
                setTemperatura={setTemperatura}
                motivoPerda={motivoPerda}
                setMotivoPerda={setMotivoPerda}
                dataReativacao={dataReativacao}
                setDataReativacao={setDataReativacao}
                observacoes={observacoes}
                setObservacoes={setObservacoes}
              />
            )}

            {activeTab === "credito" && (
              <CreditAnalysisTab
                leadStatus={status}
                creditoStatus={creditoStatus}
                onCreditStatusChange={handleCreditStatusChange}
                creditoBanco={creditoBanco}
                setCreditoBanco={setCreditoBanco}
                creditoDataEnvio={creditoDataEnvio}
                setCreditoDataEnvio={setCreditoDataEnvio}
                creditoPendencia={creditoPendencia}
                setCreditoPendencia={setCreditoPendencia}
                creditoResultado={creditoResultado}
                setCreditoResultado={setCreditoResultado}
                creditoValorAprovado={creditoValorAprovado}
                setCreditoValorAprovado={setCreditoValorAprovado}
                creditoObservacoes={creditoObservacoes}
                setCreditoObservacoes={setCreditoObservacoes}
              />
            )}

            <div className="sticky bottom-0 z-20 -mx-4 flex justify-end border-t border-border bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:px-6">
              <Button
                variant="ghost"
                type="submit"
                disabled={saveMutation.isPending}
                className="min-h-12 w-full rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg hover:opacity-95 sm:w-auto"
              >
                <Save className="mr-2 size-4" />
                {saveMutation.isPending ? "Salvando..." : "Salvar alterações"}
              </Button>
            </div>
          </form>
        ) : activeTab === "documentacao" ? (
          <LeadDocumentChecklist
            userId={user.id}
            leadId={lead.id}
            documents={documents}
            initialObservations={lead.documentacao_observacoes}
          />
        ) : activeTab === "agenda" ? (
          <LeadAgendaSection userId={user.id} lead={lead} />
        ) : (
          <LeadNotesSection userId={user.id} leadId={lead.id} />
        )}
      </div>

      <PerdidoDialog
        open={perdidoDialogOpen}
        leadName={nome || lead.nome}
        initialReason={motivoPerda}
        onCancel={() => setPerdidoDialogOpen(false)}
        onConfirm={(reason) => {
          setMotivoPerda(reason);
          setStatus("Sem interesse");
          setPerdidoDialogOpen(false);
        }}
      />

      <FollowUpConfigModal
        open={followUpConfigOpen}
        leadName={nome || lead.nome}
        existing={openFollowUp}
        submitting={saveFollowUpMutation.isPending}
        onClose={() => setFollowUpConfigOpen(false)}
        onSubmit={async (input) => {
          await saveFollowUpMutation.mutateAsync(input);
        }}
      />

      <FollowUpCompleteModal
        open={followUpCompleteOpen}
        leadName={nome || lead.nome}
        followUp={openFollowUp}
        submitting={completeFollowUpMutation.isPending}
        onClose={() => setFollowUpCompleteOpen(false)}
        onSubmit={async (input) => {
          await completeFollowUpMutation.mutateAsync(input);
        }}
      />

      <CloseFollowUpsDialog
        open={Boolean(closeFollowUpStage)}
        leadName={nome || lead.nome}
        targetStage={closeFollowUpStage ?? ""}
        submitting={closeFollowUpMutation.isPending}
        onKeepActive={() => setCloseFollowUpStage(null)}
        onCloseFollowUps={() => closeFollowUpMutation.mutate()}
      />

      <BolsaoDialog
        open={bolsaoDialogOpen}
        leadName={nome || lead.nome}
        initialDate={dataReativacao}
        onCancel={() => setBolsaoDialogOpen(false)}
        onConfirm={(date) => {
          setDataReativacao(date ?? "");
          setStatus("Remarketing");
          setBolsaoDialogOpen(false);
        }}
      />

      <CreditRejectedDialog
        open={creditRejectedOpen}
        leadName={nome || lead.nome}
        onKeepStage={() => setCreditRejectedOpen(false)}
        onMoveToBolsao={(date, motivoCurto) => {
          setStatus("Remarketing");
          setDataReativacao(date ?? "");
          if (motivoCurto) {
            setObservacoes((prev) =>
              prev.trim()
                ? `${prev.trim()}\nCrédito reprovado: ${motivoCurto}`
                : `Crédito reprovado: ${motivoCurto}`,
            );
          }
          setCreditRejectedOpen(false);
        }}
      />
    </div>
  );
}
