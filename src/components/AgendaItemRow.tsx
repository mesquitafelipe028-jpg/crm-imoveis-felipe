import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarClock,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HourSlotPicker } from "@/components/HourSlotPicker";
import {
  buildWhatsAppUrl,
  formatDateBR,
  getOverdueDays,
  type Lead,
  formatLeadName,
} from "@/lib/crm-types";
import { formatTimeBR, type AgendaItem } from "@/lib/crm-agenda";

interface AgendaItemRowProps {
  item: AgendaItem;
  lead?: Lead | null;
  showLeadLink?: boolean;
  busy?: boolean;
  onComplete: (item: AgendaItem, visitNote?: string) => void;
  onReschedule: (item: AgendaItem, nextDate: string, nextTime: string | null) => void;
  onCancelVisit: (item: AgendaItem) => void;
  onDelete: (item: AgendaItem) => void;
}

export function AgendaItemRow({
  item,
  lead,
  showLeadLink = true,
  busy = false,
  onComplete,
  onReschedule,
  onCancelVisit,
  onDelete,
}: AgendaItemRowProps) {
  const [panel, setPanel] = useState<null | "reschedule" | "visit_note" | "delete">(null);
  const [nextDate, setNextDate] = useState(item.data_agenda);
  const [nextTime, setNextTime] = useState(formatTimeBR(item.hora));
  const [visitNote, setVisitNote] = useState("");

  const isVisita = item.tipo === "Visita";
  const isPending = item.status === "Pendente";
  const overdueDays = isPending ? getOverdueDays(item.data_agenda) : 0;
  const formattedTime = formatTimeBR(item.hora);

  function handleCompleteClick() {
    if (isVisita && item.lead_id) {
      setVisitNote("");
      setPanel("visit_note");
      return;
    }
    onComplete(item);
  }

  return (
    <article
      className={`rounded-2xl border p-3.5 shadow-xs ${
        isVisita && isPending
          ? "border-gold/55 bg-gold-soft/35"
          : "border-border bg-card"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                isVisita
                  ? "border border-gold/50 bg-gold-soft text-foreground"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {item.tipo}
            </span>
            {!isPending && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                  item.status === "Concluída"
                    ? "bg-credit-approved-bg text-credit-approved-fg"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {item.status}
              </span>
            )}
            {overdueDays > 0 && (
              <span className="inline-flex items-center rounded-full bg-overdue-bg px-2 py-0.5 text-xs font-semibold text-destructive">
                {overdueDays === 1 ? "Atrasado há 1 dia" : `Atrasado há ${overdueDays} dias`}
              </span>
            )}
          </div>

          <h3 className="text-sm font-semibold text-foreground">{item.titulo}</h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{formatDateBR(item.data_agenda)}</span>
            {formattedTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {formattedTime}
              </span>
            )}
            {item.local && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {item.local}
              </span>
            )}
            {showLeadLink && lead && (
              <Link
                to="/leads/$leadId"
                params={{ leadId: lead.id }}
                className="font-semibold text-primary hover:underline"
              >
                {formatLeadName(lead.nome)}
              </Link>
            )}
          </div>

          {item.descricao && (
            <p className="text-xs text-muted-foreground">{item.descricao}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isPending && (
            <>
              <Button
                variant="ghost"
                type="button"
                disabled={busy}
                onClick={handleCompleteClick}
                className="min-h-11 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-95"
              >
                <Check className="mr-1 size-3.5" />
                Concluir
              </Button>
              <Button
                variant="ghost"
                type="button"
                disabled={busy}
                onClick={() => {
                  setNextDate(item.data_agenda);
                  setNextTime(formatTimeBR(item.hora));
                  setPanel(panel === "reschedule" ? null : "reschedule");
                }}
                className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                <CalendarClock className="mr-1 size-3.5" />
                Remarcar
              </Button>
              {isVisita && (
                <Button
                  variant="ghost"
                  type="button"
                  disabled={busy}
                  onClick={() => onCancelVisit(item)}
                  className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  <XCircle className="mr-1 size-3.5" />
                  Cancelar
                </Button>
              )}
            </>
          )}

          {lead && (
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
          )}

          <Button
            variant="ghost"
            type="button"
            disabled={busy}
            aria-label="Excluir agendamento"
            onClick={() => setPanel(panel === "delete" ? null : "delete")}
            className="min-h-11 min-w-11 rounded-xl text-muted-foreground hover:bg-overdue-bg hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      {panel === "visit_note" && (
        <div className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3">
          <label htmlFor={`visit-note-${item.id}`} className="block text-xs font-semibold text-foreground">
            Registrar anotação sobre a visita (opcional)
          </label>
          <textarea
            id={`visit-note-${item.id}`}
            rows={2}
            maxLength={2000}
            value={visitNote}
            onChange={(e) => setVisitNote(e.target.value)}
            placeholder="Ex.: Cliente gostou da planta de 2 quartos..."
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground outline-none focus:border-primary sm:text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => {
                onComplete(item, visitNote.trim() || undefined);
                setPanel(null);
              }}
              className="min-h-11 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
            >
              {visitNote.trim() ? "Concluir e salvar anotação" : "Concluir sem anotação"}
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setPanel(null)}
              className="min-h-11 rounded-xl border border-border px-3 text-xs font-medium text-foreground"
            >
              Voltar
            </Button>
          </div>
        </div>
      )}

      {panel === "reschedule" && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-border bg-background p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor={`resched-date-${item.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                Nova data
              </label>
              <input
                id={`resched-date-${item.id}`}
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                className="min-h-11 rounded-xl border border-input bg-card px-2.5 text-base text-foreground sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor={`resched-time-${item.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                Hora {isVisita ? "*" : ""}
              </label>
              <input
                id={`resched-time-${item.id}`}
                type="time"
                value={nextTime}
                onChange={(e) => setNextTime(e.target.value)}
                className="min-h-11 rounded-xl border border-input bg-card px-2.5 text-base text-foreground sm:text-sm"
              />
            </div>
            <Button
              variant="ghost"
              type="button"
              disabled={busy || !nextDate || (isVisita && !nextTime)}
              onClick={() => {
                onReschedule(item, nextDate, nextTime || null);
                setPanel(null);
              }}
              className="min-h-11 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
            >
              Salvar
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setPanel(null)}
              className="min-h-11 rounded-xl border border-border px-3 text-xs font-medium text-foreground"
            >
              Cancelar
            </Button>
          </div>
          <HourSlotPicker
            value={nextTime}
            allowClear={!isVisita}
            onChange={setNextTime}
          />
        </div>
      )}

      {panel === "delete" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-overdue-bg/50 p-3">
          <span className="text-xs font-medium text-foreground">Excluir este agendamento?</span>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => {
                onDelete(item);
                setPanel(null);
              }}
              className="min-h-11 rounded-xl bg-destructive px-3 text-xs font-semibold text-destructive-foreground"
            >
              Confirmar
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setPanel(null)}
              className="min-h-11 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}