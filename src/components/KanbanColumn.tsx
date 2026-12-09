import { useDroppable } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, FileUp, Inbox } from "lucide-react";
import { STAGE_COLOR_VAR, type Lead, type LeadStatus } from "@/lib/crm-types";
import { LeadCard } from "./LeadCard";

interface KanbanColumnProps {
  anchorId?: string;
  status: LeadStatus;
  leads: Lead[];
  onMoveLead: (lead: Lead, nextStatus: LeadStatus) => void;
  onDeleteLead?: (lead: Lead) => void;
  onImportList?: () => void;
  collapsed: boolean;
  onToggle: () => void;
}

export function KanbanColumn({
  anchorId,
  status,
  leads,
  onMoveLead,
  onDeleteLead,
  onImportList,
  collapsed,
  onToggle,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const isEmpty = leads.length === 0;
  const stageColor = STAGE_COLOR_VAR[status];

  if (collapsed) {
    return (
      <section
        id={anchorId}
        ref={setNodeRef}
        aria-label={`Etapa ${status} recolhida`}
        className={`flex h-full w-14 shrink-0 snap-start flex-col rounded-2xl border border-t-[3px] transition-all ${
          isOver ? "ring-2 ring-primary/50" : ""
        }`}
        style={{
          backgroundColor: `color-mix(in srgb, ${stageColor} 10%, var(--card))`,
          borderColor: `color-mix(in srgb, ${stageColor} 24%, var(--border))`,
          borderTopColor: stageColor,
        }}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-label={`Expandir etapa ${status}`}
          aria-expanded={false}
          className="flex h-full w-full flex-col items-center gap-2.5 rounded-2xl px-1.5 py-2.5 text-foreground transition-colors hover:bg-muted/60"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground">
            <ChevronRight className="size-4" />
          </span>
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: stageColor }}
          />
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: `color-mix(in srgb, ${stageColor} 16%, var(--card))`,
              color: `color-mix(in srgb, ${stageColor} 55%, var(--foreground))`,
            }}
          >
            {leads.length}
          </span>
          <h2 className="min-h-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-sm font-bold tracking-tight text-foreground [writing-mode:vertical-rl] rotate-180">
            {status}
          </h2>
        </button>
      </section>
    );
  }

  return (
    <section
      id={anchorId}
      ref={setNodeRef}
      aria-label={`Etapa ${status}`}
      className={`flex h-full min-h-0 w-[272px] shrink-0 snap-start flex-col rounded-2xl bg-column p-2.5 transition-all sm:w-[290px] md:w-[300px] md:p-3 ${
        isOver ? "ring-2 ring-primary/50" : ""
      }`}
    >
      <header
        className="sticky top-0 z-10 mb-2.5 flex shrink-0 items-center justify-between gap-1.5 rounded-xl border border-t-[3px] py-1 pl-2.5 pr-1"
        style={{
          backgroundColor: `color-mix(in srgb, ${stageColor} 10%, var(--card))`,
          borderColor: `color-mix(in srgb, ${stageColor} 24%, var(--border))`,
          borderTopColor: stageColor,
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: stageColor }}
          />
          <h2 className="truncate text-sm font-bold tracking-tight text-foreground">{status}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: `color-mix(in srgb, ${stageColor} 16%, var(--card))`,
              color: `color-mix(in srgb, ${stageColor} 55%, var(--foreground))`,
            }}
          >
            {leads.length}
          </span>
          <button
            type="button"
            onClick={onToggle}
            aria-label={`Recolher etapa ${status}`}
            aria-expanded={true}
            className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain pr-0.5">
        {status === "Lista" && onImportList && (
          <button
            type="button"
            onClick={onImportList}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-dashed border-gold/70 bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-gold hover:bg-muted"
          >
            <FileUp className="size-3.5 text-gold" />
            Importar lista
          </button>
        )}
        {isEmpty ? (
          <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-border/70 px-2 py-5 text-center">
            <Inbox className="size-4 text-muted-foreground" aria-hidden="true" />
            <p className="text-xs font-medium text-muted-foreground">Nenhum lead nesta etapa</p>
            <p className="text-[11px] leading-snug text-muted-foreground">
              Arraste um cartão para cá ou use o botão Mover.
            </p>
          </div>
        ) : (
          leads.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              onMoveLead={onMoveLead}
              {...(onDeleteLead ? { onDeleteLead } : {})}
            />
          ))
        )}
      </div>
    </section>
  );
}
