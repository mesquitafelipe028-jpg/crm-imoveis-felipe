import { formatTimeBR } from "@/lib/crm-agenda";

export const HOURLY_SLOTS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
] as const;

interface HourSlotPickerProps {
  value: string;
  allowClear?: boolean;
  onChange: (next: string) => void;
}

export function HourSlotPicker({
  value,
  allowClear = false,
  onChange,
}: HourSlotPickerProps) {
  const normalized = formatTimeBR(value);

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">
        Horários rápidos
      </p>
      <div
        role="group"
        aria-label="Horários de hora em hora"
        className="flex gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-7 sm:overflow-visible sm:pb-0"
      >
        {HOURLY_SLOTS.map((slot) => {
          const selected = normalized === slot;
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(selected && allowClear ? "" : slot)}
              className={`min-h-10 shrink-0 rounded-lg border px-2.5 text-xs font-medium tabular-nums transition-colors ${
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:bg-muted"
              }`}
            >
              {slot}
            </button>
          );
        })}
      </div>
    </div>
  );
}