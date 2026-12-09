import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  Building2,
  Calendar,
  GripVertical,
  MessageCircle,
  Phone,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  LEAD_STATUSES,
  STAGE_COLOR_VAR,
  buildWhatsAppUrl,
  formatCurrencyBRL,
  formatLeadEntryLabel,
  formatPhoneBR,
  formatReturnDateLabel,
  getInitials,
  isActiveLeadStatus,
  isCreditVisibleForStatus,
  type CreditStatus,
  type ReturnDateTone,
  type Lead,
  type LeadStatus,
  formatLeadName,
} from "@/lib/crm-types";

const AVATAR_TONES = [
  "bg-accent text-accent-foreground",
  "bg-credit-approved-bg text-credit-approved-fg",
  "bg-credit-analysis-bg text-credit-analysis-fg",
  "bg-credit-pending-bg text-credit-pending-fg",
  "bg-secondary text-secondary-foreground",
] as const;

function getAvatarTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length] ?? AVATAR_TONES[0];
}

const CREDIT_BADGE_CLASS: Record<CreditStatus, string> = {
  "Não iniciada": "bg-muted text-muted-foreground",
  "Aguardando documentos": "bg-credit-pending-bg text-credit-pending-fg",
  Enviada: "bg-credit-analysis-bg text-credit-analysis-fg",
  "Em análise": "bg-credit-analysis-bg text-credit-analysis-fg",
  Pendente: "bg-credit-pending-bg text-credit-pending-fg",
  Aprovada: "bg-credit-approved-bg text-credit-approved-fg",
  Reprovada: "bg-credit-rejected-bg text-credit-rejected-fg",
};

interface LeadCardProps {
  lead: Lead;
  isDraggingOverlay?: boolean;
  onMoveLead?: (lead: Lead, nextStatus: LeadStatus) => void;
  onDeleteLead?: (lead: Lead) => void;
}

const RETURN_BADGE_CLASS: Record<ReturnDateTone, string> = {
  overdue: "bg-overdue-bg font-semibold text-destructive",
  today: "bg-secondary font-semibold text-secondary-foreground",
  future: "bg-muted font-medium text-muted-foreground",
};

export function LeadCard({
  lead,
  isDraggingOverlay = false,
  onMoveLead,
  onDeleteLead,
}: LeadCardProps) {
  const [moveOpen, setMoveOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
    data: { lead },
    disabled: isDraggingOverlay,
  });

  const stageColor = STAGE_COLOR_VAR[lead.status];
  const style = {
    ...(transform ? { transform: CSS.Translate.toString(transform) } : {}),
    borderLeftColor: stageColor,
  };

  const returnLabel = formatReturnDateLabel(lead.proximo_contato);
  const showNoReturn = !returnLabel && isActiveLeadStatus(lead.status);
  const entryLabel = formatLeadEntryLabel(lead.created_at, lead.origem);
  const whatsappUrl = buildWhatsAppUrl(lead.telefone);
  const showCredit = isCreditVisibleForStatus(lead.status);
  const formattedValue = formatCurrencyBRL(lead.valor_oportunidade);
  const formattedPhone = formatPhoneBR(lead.telefone);
  const lembrete = lead.lembrete.trim();

  return (
    <article
      ref={isDraggingOverlay ? undefined : setNodeRef}
      style={style}
      className={`relative min-w-0 shrink-0 overflow-hidden rounded-xl border border-l-[3px] border-border bg-card p-2.5 shadow-xs transition-shadow ${
        isDragging ? "opacity-40" : "hover:shadow-sm"
      } ${isDraggingOverlay ? "shadow-lg ring-2 ring-primary/30" : ""}`}
    >
      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${getAvatarTone(lead.nome)}`}
        >
          {getInitials(lead.nome)}
        </span>

        <Link
          to="/leads/$leadId"
          params={{ leadId: lead.id }}
          className="min-w-0 flex-1 pt-0.5 text-sm font-semibold leading-snug text-card-foreground hover:text-primary"
        >
          <span className="line-clamp-2">{formatLeadName(lead.nome)}</span>
        </Link>

        <button
          type="button"
          aria-label={`Arrastar ${formatLeadName(lead.nome)}`}
          className="inline-flex min-h-11 min-w-11 -mt-1.5 -mr-1.5 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
          {...listeners}
          {...attributes}
        >
          <GripVertical className="size-4" />
        </button>
      </div>

      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Phone className="size-3.5 shrink-0" />
        <span className="truncate">{formattedPhone}</span>
      </div>

      {lead.empreendimento && (
        <div className="mt-1 flex items-center gap-1.5 text-xs text-foreground/80">
          <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{lead.empreendimento}</span>
        </div>
      )}

      {formattedValue && (
        <p className="mt-1 text-xs font-semibold text-foreground">{formattedValue}</p>
      )}

      {lembrete && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-gold/45 bg-gold-soft/75 px-2 py-1.5 text-xs text-foreground">
          <StickyNote className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden="true" />
          <p className="line-clamp-2 leading-snug">{lembrete}</p>
        </div>
      )}

      {(showCredit || returnLabel || showNoReturn) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {showCredit && (
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${CREDIT_BADGE_CLASS[lead.credito_status]}`}
            >
              Crédito: {lead.credito_status}
            </span>
          )}

          {returnLabel && (
            <span
              className={`inline-flex max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-xs leading-tight ${RETURN_BADGE_CLASS[returnLabel.tone]}`}
            >
              {returnLabel.tone === "overdue" ? (
                <AlertCircle className="size-3 shrink-0" aria-hidden="true" />
              ) : (
                <Calendar className="size-3 shrink-0" aria-hidden="true" />
              )}
              {returnLabel.label}
            </span>
          )}

          {showNoReturn && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-dashed border-border px-2 py-0.5 text-xs leading-tight font-medium text-muted-foreground">
              <Calendar className="size-3 shrink-0" aria-hidden="true" />
              Sem retorno definido
            </span>
          )}
        </div>
      )}

      {entryLabel && (
        <p className="mt-1.5 truncate text-xs text-muted-foreground" title={entryLabel}>
          {entryLabel}
        </p>
      )}

      <div className="mt-2 grid gap-1.5 border-t border-border/70 pt-1.5">
        <div className="flex min-w-0 items-center justify-between gap-1">
          <Link
            to="/leads/$leadId"
            params={{ leadId: lead.id }}
            className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Detalhes
          </Link>

          {!isDraggingOverlay && onMoveLead && (
            <button
              type="button"
              aria-label={`Mover ${formatLeadName(lead.nome)} para outra etapa`}
              aria-expanded={moveOpen}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setMoveOpen(true)}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ArrowRightLeft className="size-3.5" />
              Mover
            </button>
          )}

          {!isDraggingOverlay && onDeleteLead && (
            <button
              type="button"
              aria-label={`Excluir ${formatLeadName(lead.nome)}`}
              title={`Excluir ${formatLeadName(lead.nome)}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteLead(lead);
              }}
              className="ml-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-destructive/30 px-2 text-xs font-semibold text-destructive/85 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
              Excluir
            </button>
          )}
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
            returnLabel && returnLabel.tone !== "future"
              ? "bg-whatsapp text-whatsapp-foreground hover:opacity-90"
              : "border border-whatsapp/55 bg-card text-whatsapp hover:bg-whatsapp/10"
          }`}
        >
          <MessageCircle className="size-3.5 shrink-0" />
          WhatsApp
        </a>
      </div>

      {moveOpen && onMoveLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Mover ${formatLeadName(lead.nome)} para`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 sm:items-center"
          onClick={() => setMoveOpen(false)}
        >
          <div
            role="menu"
            className="w-full max-w-sm rounded-2xl bg-card p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-2.5 text-sm font-bold text-foreground">Mover {formatLeadName(lead.nome)} para:</p>
            <div className="grid grid-cols-1 gap-1">
              {LEAD_STATUSES.map((target) => (
                <button
                  key={target}
                  type="button"
                  role="menuitem"
                  disabled={target === lead.status}
                  onClick={() => {
                    setMoveOpen(false);
                    if (target !== lead.status) onMoveLead(lead, target);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-sm font-medium ${
                    target === lead.status
                      ? "bg-muted text-muted-foreground"
                      : "text-card-foreground hover:bg-muted"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: STAGE_COLOR_VAR[target] }}
                    />
                    {target}
                  </span>
                  {target === lead.status && <span className="text-xs">Atual</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
