import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileWarning,
  MessageCircle,
  Phone,
  Repeat,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StageBadge } from "@/components/StageBadge";
import { formatTimeBR } from "@/lib/crm-agenda";
import { formatFrequencyLabel, type LeadFollowUp } from "@/lib/crm-followups";
import {
  buildTelUrl,
  buildWhatsAppScriptUrl,
  buildWhatsAppUrl,
  formatDateBR,
  formatDateTimeBR,
  formatPhoneBR,
  isOverdueDate,
  WHATSAPP_SCRIPTS,
  type Lead,
  type LeadDocumentSummary,
  formatLeadName,
} from "@/lib/crm-types";

interface LeadSheetHeaderProps {
  lead: Lead;
  docSummary: LeadDocumentSummary;
  followUp: LeadFollowUp | null;
  onQuickSchedule: () => void;
  onConfigureFollowUp: () => void;
  onCompleteFollowUp?: () => void;
}

export function LeadSheetHeader({
  lead,
  docSummary,
  followUp,
  onQuickSchedule,
  onConfigureFollowUp,
  onCompleteFollowUp,
}: LeadSheetHeaderProps) {
  const overdue = isOverdueDate(lead.proximo_contato);
  const scriptValor = lead.valor_oportunidade ?? lead.valor_imovel ?? lead.valor_maximo ?? null;
  const scriptContext = {
    nome: lead.nome,
    empreendimento: lead.empreendimento,
    valor: scriptValor,
  };
  const creditApproved = lead.credito_status === "Aprovada";
  const creditPending =
    lead.credito_status === "Pendente" ||
    lead.credito_status === "Aguardando documentos" ||
    lead.credito_status === "Em análise" ||
    lead.credito_status === "Enviada";

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-bold text-foreground sm:text-2xl">{formatLeadName(lead.nome)}</h1>
            <StageBadge status={lead.status} />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{formatPhoneBR(lead.telefone)}</span>
            <span>Origem: {lead.origem}</span>
            <span>Cadastro: {formatDateTimeBR(lead.created_at)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {docSummary.isComplete ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-credit-approved-bg px-2.5 py-1 text-xs font-semibold text-credit-approved-fg">
                <FileCheck2 className="size-3.5" />
                Documentação completa ({docSummary.verifiedCount}/{docSummary.total})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-credit-pending-bg px-2.5 py-1 text-xs font-semibold text-credit-pending-fg">
                <FileWarning className="size-3.5" />
                Documentação incompleta ({docSummary.verifiedCount}/{docSummary.total})
              </span>
            )}

            {creditApproved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-credit-approved-bg px-2.5 py-1 text-xs font-semibold text-credit-approved-fg">
                <CheckCircle2 className="size-3.5" />
                Crédito aprovado
              </span>
            )}

            {creditPending && (
              <span className="inline-flex items-center gap-1 rounded-full bg-credit-analysis-bg px-2.5 py-1 text-xs font-semibold text-credit-analysis-fg">
                <Clock className="size-3.5" />
                Crédito: {lead.credito_status}
              </span>
            )}

            {overdue && (
              <span className="inline-flex items-center gap-1 rounded-full bg-overdue-bg px-2.5 py-1 text-xs font-semibold text-destructive">
                <AlertTriangle className="size-3.5" />
                Próximo contato atrasado
              </span>
            )}

            {followUp && followUp.status !== "Encerrado" && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  followUp.status === "Pausado"
                    ? "bg-muted text-muted-foreground"
                    : isOverdueDate(followUp.proxima_data)
                      ? "bg-overdue-bg text-destructive"
                      : "bg-primary/10 text-primary"
                }`}
              >
                <Repeat className="size-3.5" />
                {followUp.status === "Pausado"
                  ? `Follow-up pausado (${followUp.tipo})`
                  : `Próximo follow-up: ${formatDateBR(followUp.proxima_data)}${
                      followUp.horario_preferencial
                        ? ` às ${formatTimeBR(followUp.horario_preferencial)}`
                        : ""
                    } • ${formatFrequencyLabel(followUp.frequencia_dias)}`}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:shrink-0">
          <a
            href={buildWhatsAppUrl(lead.telefone)}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-whatsapp px-4 text-sm font-semibold text-whatsapp-foreground hover:opacity-95 sm:col-span-1 sm:min-h-11 sm:flex-none"
          >
            <MessageCircle className="size-4" />
            WhatsApp
          </a>
          <a
            href={buildTelUrl(lead.telefone)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted sm:flex-none"
          >
            <Phone className="size-4" />
            Ligar
          </a>
          <Button
            variant="ghost"
            type="button"
            onClick={onConfigureFollowUp}
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground sm:flex-none"
          >
            <Repeat className="mr-1.5 size-4" />
            Configurar Follow-up
          </Button>
          {followUp && followUp.status === "Ativo" && onCompleteFollowUp && (
            <Button
              variant="ghost"
              type="button"
              onClick={onCompleteFollowUp}
              className="min-h-11 flex-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-95 sm:flex-none"
            >
              <CheckCircle2 className="mr-1.5 size-4" />
              Concluir follow-up
            </Button>
          )}
          <Button
            variant="ghost"
            type="button"
            onClick={onQuickSchedule}
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground sm:flex-none"
          >
            <CalendarPlus className="mr-1.5 size-4 text-gold" />
            Agendar
          </Button>
        </div>
      </div>

      <div className="mt-4 border-t border-border pt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Script no WhatsApp
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {WHATSAPP_SCRIPTS.map((script) => (
            <a
              key={script.key}
              href={buildWhatsAppScriptUrl(lead.telefone, script.key, scriptContext)}
              target="_blank"
              rel="noopener noreferrer"
              title={script.description}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <MessageCircle className="size-3.5" />
              {script.label}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
