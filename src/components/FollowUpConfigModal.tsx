import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HourSlotPicker } from "@/components/HourSlotPicker";
import { formatTimeBR } from "@/lib/crm-agenda";
import { getDateStringInFortaleza } from "@/lib/crm-types";
import {
  FOLLOW_UP_FREQUENCIES,
  FOLLOW_UP_TYPES,
  computeNextFollowUpDate,
  followUpConfigSchema,
  type FollowUpConfigInput,
  type FollowUpType,
  type LeadFollowUp,
} from "@/lib/crm-followups";

interface FollowUpConfigModalProps {
  open: boolean;
  leadName: string;
  existing: LeadFollowUp | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (input: FollowUpConfigInput) => Promise<void>;
}

const PRESET_DAYS = new Set<number>(FOLLOW_UP_FREQUENCIES.map((f) => f.days));

export function FollowUpConfigModal({
  open,
  leadName,
  existing,
  submitting = false,
  onClose,
  onSubmit,
}: FollowUpConfigModalProps) {
  const [ativo, setAtivo] = useState(true);
  const [tipo, setTipo] = useState<FollowUpType>("Retorno de conversa");
  const [dataInicio, setDataInicio] = useState(() => getDateStringInFortaleza());
  const [proximaData, setProximaData] = useState(() =>
    computeNextFollowUpDate(getDateStringInFortaleza(), 5),
  );
  const [isCustomFreq, setIsCustomFreq] = useState(false);
  const [frequenciaDias, setFrequenciaDias] = useState("5");
  const [horario, setHorario] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Próxima data = primeiro contato + frequência. Recalcula ao mudar a
  // frequência ou a data do primeiro contato; edição manual da próxima
  // data é respeitada até uma dessas duas mudar de novo.
  function recalculateNextDate(startYmd: string, frequencyDays: string) {
    const days = Number(frequencyDays);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startYmd)) return;
    if (!Number.isInteger(days) || days < 1 || days > 365) return;
    setProximaData(computeNextFollowUpDate(startYmd, days));
  }

  useEffect(() => {
    if (!open) return;
    const today = getDateStringInFortaleza();
    if (existing && existing.status !== "Encerrado") {
      setAtivo(existing.status === "Ativo");
      const validType = FOLLOW_UP_TYPES.includes(existing.tipo as FollowUpType)
        ? (existing.tipo as FollowUpType)
        : "Outros";
      setTipo(validType);
      setDataInicio(existing.data_inicio);
      setProximaData(existing.proxima_data);
      setIsCustomFreq(!PRESET_DAYS.has(existing.frequencia_dias));
      setFrequenciaDias(String(existing.frequencia_dias));
      setHorario(formatTimeBR(existing.horario_preferencial));
      setObservacoes(existing.observacoes ?? "");
    } else {
      setAtivo(true);
      setTipo("Retorno de conversa");
      setDataInicio(today);
      setProximaData(computeNextFollowUpDate(today, 5));
      setIsCustomFreq(false);
      setFrequenciaDias("5");
      setHorario("");
      setObservacoes("");
    }
    setError(null);
  }, [open, existing]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const daysNum = Number(frequenciaDias);
    const parsed = followUpConfigSchema.safeParse({
      ativo,
      tipo,
      data_inicio: dataInicio,
      frequencia_dias: Number.isFinite(daysNum) ? daysNum : 0,
      horario_preferencial: horario.trim() || null,
      observacoes,
      proxima_data: proximaData,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos informados.");
      return;
    }
    setError(null);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Configurar Follow-up"
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:max-w-lg sm:rounded-2xl sm:pb-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">Configurar Follow-up</h2>
            <p className="truncate text-xs text-muted-foreground">{leadName}</p>
          </div>
          <Button
            variant="ghost"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-11 min-w-11 rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
            <div>
              <p className="text-sm font-semibold text-foreground">Acompanhamento ativo</p>
              <p className="text-xs text-muted-foreground">
                {ativo
                  ? "Gera o próximo lembrete automaticamente após cada contato"
                  : "Acompanhamento pausado até você retomar"}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={ativo}
              onClick={() => setAtivo((prev) => !prev)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                ativo ? "bg-primary" : "bg-muted-foreground/30"
              }`}
            >
              <span
                className={`inline-block size-5 transform rounded-full bg-card shadow-xs transition-transform ${
                  ativo ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div>
            <label
              htmlFor="fu-tipo"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Tipo de acompanhamento *
            </label>
            <select
              id="fu-tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as FollowUpType)}
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            >
              {FOLLOW_UP_TYPES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">
              Frequência de repetição *
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FOLLOW_UP_FREQUENCIES.map((freq) => {
                const selected = !isCustomFreq && Number(frequenciaDias) === freq.days;
                return (
                  <button
                    key={freq.days}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setIsCustomFreq(false);
                      setFrequenciaDias(String(freq.days));
                      recalculateNextDate(dataInicio, String(freq.days));
                    }}
                    className={`min-h-11 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {freq.label}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={isCustomFreq}
                onClick={() => setIsCustomFreq(true)}
                className={`min-h-11 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  isCustomFreq
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                Personalizado
              </button>
            </div>
            {isCustomFreq && (
              <div className="mt-2 flex items-center gap-2">
                <label
                  htmlFor="fu-custom-days"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Repetir a cada
                </label>
                <input
                  id="fu-custom-days"
                  type="number"
                  min={1}
                  max={365}
                  value={frequenciaDias}
                  onChange={(e) => {
                    setFrequenciaDias(e.target.value);
                    recalculateNextDate(dataInicio, e.target.value);
                  }}
                  className="min-h-11 w-24 rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
                <span className="text-xs text-muted-foreground">dias</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="fu-inicio"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Data do primeiro contato *
              </label>
              <input
                id="fu-inicio"
                type="date"
                required
                value={dataInicio}
                onChange={(e) => {
                  const next = e.target.value;
                  setDataInicio(next);
                  recalculateNextDate(next, frequenciaDias);
                }}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="fu-proxima"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Próxima data de retorno *
              </label>
              <input
                id="fu-proxima"
                type="date"
                required
                value={proximaData}
                onChange={(e) => setProximaData(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="fu-hora"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Horário preferencial (opcional)
            </label>
            <input
              id="fu-hora"
              type="time"
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              className="mb-2 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
            <HourSlotPicker value={horario} allowClear onChange={setHorario} />
          </div>

          <div>
            <label
              htmlFor="fu-obs"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Observações (opcional)
            </label>
            <textarea
              id="fu-obs"
              rows={2}
              maxLength={2000}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex.: Preferência por contato no fim da tarde..."
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              variant="ghost"
              type="button"
              onClick={onClose}
              className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-muted"
            >
              Cancelar
            </Button>
            <Button
              variant="ghost"
              type="submit"
              disabled={submitting}
              className="min-h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              {submitting ? "Salvando..." : "Salvar follow-up"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
