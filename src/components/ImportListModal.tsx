import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileUp, Loader2, MessageCircle, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl, type Lead } from "@/lib/crm-types";
import {
  MAX_IMPORT_FILE_BYTES,
  buildExistingPhoneSet,
  buildImportPreviewRows,
  normalizePhoneKey,
  revalidatePreviewRow,
  type ImportPreviewRow,
} from "@/lib/crm-import";
import { extractColdListFromFile } from "@/lib/crm-import.functions";

interface ImportListModalProps {
  open: boolean;
  existingLeads: Lead[];
  submitting: boolean;
  onClose: () => void;
  onConfirm: (
    contacts: Array<{ nome: string; telefone: string; empreendimento: string | null }>,
  ) => Promise<void>;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Não foi possível ler o arquivo."));
    };
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

export function ImportListModal({
  open,
  existingLeads,
  submitting,
  onClose,
  onConfirm,
}: ImportListModalProps) {
  const extractFn = useServerFn(extractColdListFromFile);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportPreviewRow[]>([]);

  const existingKeys = useMemo(() => buildExistingPhoneSet(existingLeads), [existingLeads]);

  if (!open) return null;

  const selectedRows = rows.filter((r) => r.selected && r.nome.trim() && r.isPhoneValid);
  const duplicateCount = rows.filter((r) => r.isDuplicate).length;
  const invalidCount = rows.filter((r) => !r.isPhoneValid).length;

  function resetState() {
    setFileName(null);
    setErrorMessage(null);
    setRows([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleClose() {
    if (extracting || submitting) return;
    resetState();
    onClose();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setErrorMessage("O arquivo excede o limite de 10 MB.");
      return;
    }

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = file.type.startsWith("image/");
    if (!isPdf && !isImage) {
      setErrorMessage("Envie um arquivo PDF ou uma foto (JPG, PNG ou WebP).");
      return;
    }

    setExtracting(true);
    setFileName(file.name);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const mimeType = file.type || (isPdf ? "application/pdf" : "image/jpeg");
      const result = await extractFn({
        data: { fileName: file.name, mimeType, dataUrl },
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        setRows([]);
        return;
      }

      setRows(buildImportPreviewRows(result.contacts, existingLeads));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Erro ao ler o arquivo. Tente novamente.",
      );
      setRows([]);
    } finally {
      setExtracting(false);
    }
  }

  function updateRow(id: string, patch: Partial<Pick<ImportPreviewRow, "nome" | "telefone" | "empreendimento" | "selected">>) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, ...patch };
        return patch.telefone !== undefined ? revalidatePreviewRow(updated, existingKeys) : updated;
      }),
    );
  }

  async function handleConfirm() {
    if (selectedRows.length === 0) {
      toast.error("Selecione pelo menos um contato válido para importar.");
      return;
    }
    await onConfirm(
      selectedRows.map((row) => ({
        nome: row.nome.trim(),
        telefone: normalizePhoneKey(row.telefone),
        empreendimento: row.empreendimento.trim() || null,
      })),
    );
    resetState();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-list-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl bg-card shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5 sm:px-5">
          <div>
            <h2 id="import-list-title" className="text-base font-bold text-foreground">
              Importar lista fria
            </h2>
            <p className="text-xs text-muted-foreground">
              Envie um PDF ou foto para cadastrar clientes na etapa Lista.
            </p>
          </div>
          <Button
            variant="ghost"
            type="button"
            onClick={handleClose}
            disabled={extracting || submitting}
            aria-label="Fechar"
            className="size-10 rounded-xl p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/*"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Selecionar arquivo PDF ou foto"
          />

          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-background/60 px-4 py-10 text-center">
              {extracting ? (
                <>
                  <Loader2 className="mb-3 size-8 animate-spin text-primary" />
                  <p className="text-sm font-semibold text-foreground">Lendo contatos do arquivo...</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fileName ?? "Isso pode levar alguns segundos."}
                  </p>
                </>
              ) : (
                <>
                  <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <FileUp className="size-6" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    Escolha um PDF ou foto da lista
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Aceita PDF (várias páginas) ou foto da câmera/galeria até 10 MB. O arquivo não fica salvo.
                  </p>
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-95"
                  >
                    <Upload className="size-4" />
                    Selecionar arquivo
                  </Button>
                </>
              )}

              {errorMessage && (
                <p role="alert" className="mt-4 rounded-xl bg-overdue-bg px-3.5 py-2 text-xs font-medium text-destructive">
                  {errorMessage}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs">
                <span className="font-medium text-foreground">
                  {rows.length} {rows.length === 1 ? "contato encontrado" : "contatos encontrados"}
                  {duplicateCount > 0 ? ` · ${duplicateCount} já cadastrado(s)` : ""}
                  {invalidCount > 0 ? ` · ${invalidCount} telefone(s) inválido(s)` : ""}
                </span>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    resetState();
                    fileInputRef.current?.click();
                  }}
                  disabled={submitting}
                  className="h-8 rounded-lg px-2.5 text-xs font-semibold text-primary hover:bg-background"
                >
                  Trocar arquivo
                </Button>
              </div>

              <div className="space-y-2.5">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      row.selected ? "border-border bg-card" : "border-border/60 bg-muted/30 opacity-80"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          disabled={!row.isPhoneValid || submitting}
                          onChange={(e) => updateRow(row.id, { selected: e.target.checked })}
                          className="size-4 rounded border-input accent-primary"
                        />
                        Importar
                      </label>

                      <div className="flex items-center gap-1.5">
                        {!row.isPhoneValid && (
                          <span className="rounded-full bg-overdue-bg px-2 py-0.5 text-[11px] font-semibold text-destructive">
                            Telefone inválido
                          </span>
                        )}
                        {row.isPhoneValid && row.isDuplicate && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Já cadastrado
                          </span>
                        )}
                        {row.isPhoneValid && (
                          <a
                            href={buildWhatsAppUrl(row.telefone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-whatsapp px-2.5 text-xs font-semibold text-whatsapp-foreground hover:opacity-90"
                          >
                            <MessageCircle className="size-3.5" />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={row.nome}
                        onChange={(e) => updateRow(row.id, { nome: e.target.value })}
                        placeholder="Nome do cliente"
                        aria-label="Nome do cliente"
                        className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-base text-foreground outline-none focus:border-gold sm:text-sm"
                      />
                      <input
                        type="tel"
                        value={row.telefone}
                        onChange={(e) => updateRow(row.id, { telefone: e.target.value })}
                        placeholder="Telefone com DDD"
                        aria-label="Telefone com DDD"
                        className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-base text-foreground outline-none focus:border-gold sm:text-sm"
                      />
                      <input
                        type="text"
                        value={row.empreendimento}
                        onChange={(e) => updateRow(row.id, { empreendimento: e.target.value })}
                        placeholder="Empreendimento (opcional)"
                        aria-label="Empreendimento"
                        className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-base text-foreground outline-none focus:border-gold sm:text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <Button
            variant="ghost"
            type="button"
            onClick={handleClose}
            disabled={extracting || submitting}
            className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Cancelar
          </Button>
          {rows.length > 0 && (
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={submitting || selectedRows.length === 0}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Importar {selectedRows.length} {selectedRows.length === 1 ? "contato" : "contatos"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}