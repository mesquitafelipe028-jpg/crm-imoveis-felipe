import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Check, Clock, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StageBadge } from "./StageBadge";
import { createLeadNote, updateLead } from "@/lib/crm-store";
import {
  buildWhatsAppUrl,
  classifyFollowUps,
  computeSnoozeDate,
  formatDateBR,
  getOverdueDays,
  leadNoteCreateSchema,
  type Lead,
  formatLeadName,
} from "@/lib/crm-types";

interface FollowUpsTabProps {
  leads: Lead[];
  userId: string;
}

type ItemPanel = null | "contact-note" | "contact-next" | "snooze";

function FollowUpItem({ lead, userId, section }: { lead: Lead; userId: string; section: "atrasados" | "hoje" | "proximos" }) {
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<ItemPanel>(null);
  const [noteText, setNoteText] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState(lead.proximo_contato ?? "");

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["leads", userId] });
    void queryClient.invalidateQueries({ queryKey: ["lead_notes", userId, lead.id] });
    void queryClient.invalidateQueries({ queryKey: ["lead_notes_latest", userId] });
  };

  const noteMutation = useMutation({
    mutationFn: (texto: string) => createLeadNote(lead.id, texto),
    onSuccess: () => {
      invalidateAll();
      setNoteText("");
      setNoteError(null);
      setPanel("contact-next");
      toast.success("Contato registrado! Defina o próximo contato.");
    },
    onError: (err) => toast.error(err.message),
  });

  const updateDateMutation = useMutation({
    mutationFn: (nextDate: string | null) => updateLead(userId, lead.id, { proximo_contato: nextDate }),
    onSuccess: (_data, nextDate) => {
      invalidateAll();
      setPanel(null);
      toast.success(nextDate ? `Próximo contato atualizado para ${formatDateBR(nextDate)}.` : "Follow-up concluído.");
    },
    onError: (err) => toast.error(err.message),
  });

  function handleSaveNote() {
    const parsed = leadNoteCreateSchema.safeParse({ texto: noteText });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? "Digite uma anotação.");
      return;
    }
    setNoteError(null);
    noteMutation.mutate(parsed.data.texto);
  }

  function handleSnoozeDays(days: number) {
    const nextDate = computeSnoozeDate(lead.proximo_contato, days);
    updateDateMutation.mutate(nextDate);
  }

  function handleSaveCustomDate() {
    if (!customDate) {
      toast.error("Escolha uma data válida.");
      return;
    }
    updateDateMutation.mutate(customDate);
  }

  const overdueDays = section === "atrasados" ? getOverdueDays(lead.proximo_contato) : 0;
  const busy = noteMutation.isPending || updateDateMutation.isPending;

  return (
    <article className="rounded-xl border border-border bg-card p-3.5 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-card-foreground">{formatLeadName(lead.nome)}</h3>
          <div className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Phone className="size-3.5 shrink-0" />
            <span className="truncate">{lead.telefone}</span>
          </div>
        </div>
        <StageBadge status={lead.status} />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
          <Calendar className="size-3" />
          {formatDateBR(lead.proximo_contato)}
        </span>
        {section === "atrasados" && overdueDays > 0 && (
          <span className="rounded-md bg-overdue-bg px-2 py-0.5 text-xs font-semibold text-destructive">
            {overdueDays === 1 ? "1 dia de atraso" : `${overdueDays} dias de atraso`}
          </span>
        )}
        {section === "hoje" && (
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
            Hoje
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={buildWhatsAppUrl(lead.telefone)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-whatsapp px-3 text-xs font-semibold text-whatsapp-foreground hover:opacity-90"
        >
          <MessageCircle className="size-4" />
          WhatsApp
        </a>
        <Link
          to="/leads/$leadId"
          params={{ leadId: lead.id }}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
        >
          Ver detalhes
        </Link>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="ghost"
          type="button"
          disabled={busy}
          onClick={() => setPanel(panel === "contact-note" ? null : "contact-note")}
          className="min-h-11 flex-1 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-95"
        >
          Registrar contato
        </Button>
        <Button
          variant="ghost"
          type="button"
          disabled={busy}
          onClick={() => setPanel(panel === "snooze" ? null : "snooze")}
          className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
        >
          <Clock className="size-3.5" />
          Adiar
        </Button>
        <Button
          variant="ghost"
          type="button"
          disabled={busy}
          onClick={() => updateDateMutation.mutate(null)}
          className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
        >
          <Check className="size-3.5" />
          {updateDateMutation.isPending ? "Salvando..." : "Concluir"}
        </Button>
      </div>

      {panel === "contact-note" && (
        <div className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3">
          <label htmlFor={`note-${lead.id}`} className="block text-xs font-semibold text-foreground">
            Anotação do contato
          </label>
          <textarea
            id={`note-${lead.id}`}
            rows={2}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Resumo rápido da conversa..."
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-base text-foreground outline-none focus:border-primary sm:text-sm"
          />
          {noteError && <p role="alert" className="text-xs text-destructive">{noteError}</p>}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              type="button"
              disabled={noteMutation.isPending}
              onClick={handleSaveNote}
              className="min-h-11 flex-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              {noteMutation.isPending ? "Salvando..." : "Salvar anotação"}
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => { setPanel(null); setNoteError(null); }}
              className="min-h-11 rounded-lg border border-border px-3 text-xs font-medium text-foreground"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {(panel === "snooze" || panel === "contact-next") && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-border bg-background p-3">
          <p className="text-xs font-semibold text-foreground">
            {panel === "contact-next" ? "Definir próximo contato:" : "Adiar próximo contato:"}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[1, 3, 7].map((days) => (
              <Button
                key={days}
                variant="ghost"
                type="button"
                disabled={updateDateMutation.isPending}
                onClick={() => handleSnoozeDays(days)}
                className="min-h-11 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted"
              >
                +{days} {days === 1 ? "dia" : "dias"}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Escolher data do próximo contato"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="min-h-11 flex-1 rounded-lg border border-input bg-card px-3 text-base text-foreground outline-none focus:border-primary sm:text-sm"
            />
            <Button
              variant="ghost"
              type="button"
              disabled={updateDateMutation.isPending}
              onClick={handleSaveCustomDate}
              className="min-h-11 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
            >
              {updateDateMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
          {panel === "contact-next" && (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                type="button"
                disabled={updateDateMutation.isPending}
                onClick={() => updateDateMutation.mutate(null)}
                className="min-h-11 flex-1 rounded-lg border border-border text-xs font-medium text-foreground hover:bg-muted"
              >
                Sem próximo contato
              </Button>
              <Button
                variant="ghost"
                type="button"
                onClick={() => setPanel(null)}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                Manter atual
              </Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function FollowUpsTab({ leads, userId }: FollowUpsTabProps) {
  const { atrasados, hoje, proximos } = classifyFollowUps(leads);
  const sections = [
    { key: "atrasados" as const, title: "Atrasados", items: atrasados, empty: "Nenhum follow-up atrasado." },
    { key: "hoje" as const, title: "Hoje", items: hoje, empty: "Nenhum follow-up para hoje." },
    { key: "proximos" as const, title: "Próximos 7 dias", items: proximos, empty: "Nenhum follow-up nos próximos 7 dias." },
  ];

  return (
    <div className="mx-auto grid max-w-screen-2xl grid-cols-1 gap-6 px-4 py-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:grid-cols-2 md:items-start md:px-6 lg:grid-cols-3">
      {sections.map((section) => (
        <section key={section.key} aria-label={section.title} className="space-y-2.5">
          <header className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">{section.title}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                section.key === "atrasados" && section.items.length > 0
                  ? "bg-overdue-bg text-destructive"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {section.items.length}
            </span>
          </header>
          {section.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card/60 px-4 py-5 text-center text-sm text-muted-foreground">
              {section.empty}
            </p>
          ) : (
            <div className="space-y-2.5">
              {section.items.map((lead) => (
                <FollowUpItem key={lead.id} lead={lead} userId={userId} section={section.key} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}