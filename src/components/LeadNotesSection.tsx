import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  Building2,
  CalendarCheck2,
  CalendarPlus,
  CalendarX2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileUp,
  ListTodo,
  NotebookPen,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  createLeadNote,
  deleteLeadNote,
  leadActivitiesQueryOptions,
  leadNotesQueryOptions,
} from "@/lib/crm-store";
import { formatDateTimeBR, leadNoteCreateSchema } from "@/lib/crm-types";
import { buildLeadTimeline, type LeadActivityType } from "@/lib/crm-agenda";

interface LeadNotesSectionProps {
  userId: string;
  leadId: string;
}

function ActivityIcon({ tipo }: { tipo: LeadActivityType }) {
  const cls = "size-4 shrink-0 text-primary";
  switch (tipo) {
    case "lead_criado":
      return <Sparkles className={cls} />;
    case "mudanca_etapa":
      return <ArrowRightLeft className={cls} />;
    case "mudanca_credito":
      return <CreditCard className={cls} />;
    case "tarefa_criada":
      return <ListTodo className={cls} />;
    case "tarefa_concluida":
      return <CheckCircle2 className={cls} />;
    case "visita_agendada":
      return <CalendarPlus className="size-4 shrink-0 text-gold" />;
    case "visita_realizada":
      return <CalendarCheck2 className="size-4 shrink-0 text-gold" />;
    case "visita_cancelada":
      return <CalendarX2 className="size-4 shrink-0 text-muted-foreground" />;
    case "documento_recebido":
      return <FileUp className="size-4 shrink-0 text-gold" />;
    case "documento_conferido":
      return <FileCheck2 className="size-4 shrink-0 text-credit-approved-fg" />;
    case "imovel_apresentado":
      return <Building2 className="size-4 shrink-0 text-primary" />;
  }
}

export function LeadNotesSection({ userId, leadId }: LeadNotesSectionProps) {
  const queryClient = useQueryClient();
  const { data: notes } = useSuspenseQuery(leadNotesQueryOptions(userId, leadId));
  const { data: activities } = useSuspenseQuery(leadActivitiesQueryOptions(userId, leadId));
  const timeline = useMemo(() => buildLeadTimeline(notes, activities), [notes, activities]);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmNoteId, setConfirmNoteId] = useState<string | null>(null);

  const addMutation = useMutation({
    mutationFn: (value: string) => createLeadNote(leadId, value),
    onSuccess: () => {
      setTexto("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["lead_notes", userId, leadId] });
      void queryClient.invalidateQueries({ queryKey: ["lead_notes_latest", userId] });
      // A anotação atualiza o lead: recarrega o funil para ele subir ao topo.
      void queryClient.invalidateQueries({ queryKey: ["leads", userId] });
      toast.success("Anotação adicionada!");
    },
    onError: (err) => {
      setError(err.message);
      toast.error(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (noteId: string) => deleteLeadNote(userId, noteId),
    onSuccess: () => {
      setConfirmNoteId(null);
      void queryClient.invalidateQueries({ queryKey: ["lead_notes", userId, leadId] });
      void queryClient.invalidateQueries({ queryKey: ["lead_notes_latest", userId] });
      toast.success("Anotação excluída.");
    },
    onError: (err) => {
      setConfirmNoteId(null);
      toast.error(err.message);
    },
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const parsed = leadNoteCreateSchema.safeParse({ texto });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Digite uma anotação.");
      return;
    }
    setError(null);
    if (!addMutation.isPending) addMutation.mutate(parsed.data.texto);
  }

  return (
    <section
      aria-label="Histórico"
      className="rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <h2 className="text-lg font-bold text-foreground">Histórico</h2>

      <form onSubmit={handleAdd} className="mt-3 space-y-2.5">
        <label htmlFor="new-lead-note" className="sr-only">
          Nova anotação
        </label>
        <textarea
          id="new-lead-note"
          rows={3}
          maxLength={2000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Registre uma ligação, mensagem ou atualização..."
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        {error && (
          <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          variant="ghost"
          type="submit"
          disabled={addMutation.isPending}
          className="min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-95 sm:w-auto"
        >
          {addMutation.isPending ? "Adicionando..." : "Adicionar"}
        </Button>
      </form>

      <div className="mt-5 space-y-3">
        {timeline.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
            Nenhuma anotação ou atividade registrada ainda.
          </p>
        ) : (
          timeline.map((entry) => {
            if (entry.kind === "activity") {
              return (
                <article
                  key={entry.id}
                  className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5"
                >
                  <div className="mt-0.5">
                    <ActivityIcon tipo={entry.activity.tipo} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {entry.activity.descricao}
                    </p>
                    <time className="text-xs text-muted-foreground">
                      {formatDateTimeBR(entry.created_at)}
                    </time>
                  </div>
                </article>
              );
            }

            const { note } = entry;
            return (
              <article
                key={note.id}
                className="rounded-xl border border-border bg-background p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <time className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <NotebookPen className="size-3.5 text-primary" />
                    {formatDateTimeBR(note.created_at)}
                  </time>
                  {confirmNoteId === note.id ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(note.id)}
                        className="min-h-11 rounded-lg bg-destructive px-3 text-xs font-semibold text-destructive-foreground"
                      >
                        {deleteMutation.isPending ? "Excluindo..." : "Confirmar"}
                      </Button>
                      <Button
                        variant="ghost"
                        type="button"
                        onClick={() => setConfirmNoteId(null)}
                        className="min-h-11 rounded-lg border border-border px-3 text-xs font-medium text-foreground"
                      >
                        Cancelar
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      type="button"
                      aria-label="Excluir anotação"
                      onClick={() => setConfirmNoteId(note.id)}
                      className="min-h-11 min-w-11 rounded-lg text-muted-foreground hover:bg-overdue-bg hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{note.texto}</p>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
