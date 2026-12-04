import { STAGE_COLOR_VAR, type LeadStatus } from "@/lib/crm-types";

interface StageBadgeProps {
  status: LeadStatus;
  size?: "sm" | "md";
}

export function StageBadge({ status, size = "sm" }: StageBadgeProps) {
  const color = STAGE_COLOR_VAR[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-semibold ${
        size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]"
      }`}
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 12%, var(--card))`,
        borderColor: `color-mix(in srgb, ${color} 30%, var(--border))`,
        color: `color-mix(in srgb, ${color} 55%, var(--foreground))`,
      }}
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      {status}
    </span>
  );
}