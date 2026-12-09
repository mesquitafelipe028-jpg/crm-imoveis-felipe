import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { LEAD_ORIGINS, leadCreateSchema, maskPhoneBRInput } from "@/lib/crm-types";

interface NewLeadModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    nome: string;
    telefone: string;
    origem: string;
    observacoes?: string;
    proximo_contato?: string;
  }) => Promise<void>;
}

export function NewLeadModal({ open, onClose, onSubmit }: NewLeadModalProps) {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [origem, setOrigem] = useState<string>("Instagram");
  const [showOptional, setShowOptional] = useState(false);
  const [proximoContato, setProximoContato] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function resetAndClose() {
    if (saving) return;
    setNome("");
    setTelefone("");
    setOrigem("Instagram");
    setProximoContato("");
    setObservacoes("");
    setShowOptional(false);
    setError(null);
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = leadCreateSchema.safeParse({
      nome,
      telefone,
      origem,
      observacoes: observacoes || undefined,
      proximo_contato: proximoContato || undefined,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos informados.");
      return;
    }

    if (saving) return;
    setError(null);
    setSaving(true);
    try {
    await onSubmit({
      nome: parsed.data.nome,
      telefone: parsed.data.telefone,
      origem: parsed.data.origem,
      ...(parsed.data.observacoes ? { observacoes: parsed.data.observacoes } : {}),
      ...(parsed.data.proximo_contato ? { proximo_contato: parsed.data.proximo_contato } : {}),
    });
    setNome("");
    setTelefone("");
    setOrigem("Instagram");
    setProximoContato("");
    setObservacoes("");
    setShowOptional(false);
    onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível cadastrar o lead.");
    } finally { setSaving(false); }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-lead-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 md:items-center md:p-6"
      onClick={resetAndClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl md:rounded-2xl md:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="new-lead-title" className="text-lg font-bold text-foreground">
            Novo lead
          </h2>
          <Button
              variant="ghost"
            type="button"
            onClick={resetAndClose}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="lead-nome" className="mb-1 block text-sm font-medium text-foreground">
              Nome *
            </label>
            <input
              id="lead-nome"
              type="text"
              autoFocus
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Maria Silva"
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label htmlFor="lead-telefone" className="mb-1 block text-sm font-medium text-foreground">
              Telefone (com DDD) *
            </label>
            <input
              id="lead-telefone"
              type="tel"
              required
              value={telefone}
              onChange={(e) => setTelefone(maskPhoneBRInput(e.target.value))}
              placeholder="(11) 99999-9999"
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label htmlFor="lead-origem" className="mb-1 block text-sm font-medium text-foreground">
              Origem *
            </label>
            <select
              id="lead-origem"
              value={origem}
              onChange={(e) => setOrigem(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {LEAD_ORIGINS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <Button
              variant="ghost"
            type="button"
            onClick={() => setShowOptional((prev) => !prev)}
            className="flex h-auto w-full items-center justify-between whitespace-normal text-left rounded-xl bg-muted/70 px-3.5 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <span>Campos opcionais (próximo contato e observações)</span>
            {showOptional ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </Button>

          {showOptional && (
            <div className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-3.5">
              <div>
                <label
                  htmlFor="lead-proximo-contato"
                  className="mb-1 block text-sm font-medium text-foreground"
                >
                  Próximo contato
                </label>
                <input
                  id="lead-proximo-contato"
                  type="date"
                  value={proximoContato}
                  onChange={(e) => setProximoContato(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-observacoes"
                  className="mb-1 block text-sm font-medium text-foreground"
                >
                  Observações
                </label>
                <textarea
                  id="lead-observacoes"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Detalhes importantes sobre o lead..."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <Button
              variant="ghost"
              type="button"
              onClick={resetAndClose}
              className="flex-1 rounded-xl border border-border bg-background py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Cancelar
            </Button>
            <Button
              variant="ghost"
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              {saving ? "Salvando…" : "Salvar lead"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}