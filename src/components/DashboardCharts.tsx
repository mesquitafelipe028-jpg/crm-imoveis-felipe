import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { STAGE_COLOR_VAR } from "@/lib/crm-types";
import type {
  OriginChartPoint,
  StageChartPoint,
  WeeklyLeadsPoint,
} from "@/lib/crm-dashboard";

const ORIGIN_COLORS = [
  "var(--primary)",
  "var(--gold)",
  "var(--stage-novo-cliente)",
  "var(--stage-venda-realizada)",
  "var(--stage-primeiro-contato)",
  "var(--stage-lista)",
];

interface DashboardChartsProps {
  byStage: StageChartPoint[];
  byOrigin: OriginChartPoint[];
  byWeek: WeeklyLeadsPoint[];
  hasLeads: boolean;
}

export function DashboardCharts({
  byStage,
  byOrigin,
  byWeek,
  hasLeads,
}: DashboardChartsProps) {
  const hasWeeklyData = byWeek.some((w) => w.count > 0);

  return (
    <section aria-label="Gráficos do funil" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs lg:col-span-2">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Leads por etapa</h2>
        {!hasLeads ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Sem dados ainda. Cadastre leads para o gráfico aparecer.</p>
        ) : (
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byStage}
                layout="vertical"
                margin={{ top: 4, right: 20, bottom: 4, left: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={122}
                  tick={{ fill: "var(--foreground)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [`${value} ${value === 1 ? "lead" : "leads"}`, "Total"]}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18}>
                  {byStage.map((entry) => (
                    <Cell key={entry.status} fill={STAGE_COLOR_VAR[entry.status]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Leads por origem</h2>
        {byOrigin.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Sem dados ainda. Cadastre leads para o gráfico aparecer.</p>
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="h-[190px] w-full sm:w-1/2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byOrigin}
                    dataKey="count"
                    nameKey="origem"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {byOrigin.map((entry, idx) => (
                      <Cell
                        key={entry.origem}
                        fill={ORIGIN_COLORS[idx % ORIGIN_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                    formatter={(value: number) => [`${value} ${value === 1 ? "lead" : "leads"}`, "Total"]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex w-full flex-col gap-2 sm:w-1/2">
              {byOrigin.map((entry, idx) => (
                <li
                  key={entry.origem}
                  className="flex items-center justify-between gap-2 text-xs text-foreground"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: ORIGIN_COLORS[idx % ORIGIN_COLORS.length] }}
                    />
                    <span className="truncate">{entry.origem}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-muted-foreground">
                    {entry.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Novos leads por semana (últimas 8 semanas)
        </h2>
        {!hasWeeklyData ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Sem dados ainda. Cadastre leads para o gráfico aparecer.</p>
        ) : (
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byWeek} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                  labelFormatter={(label) => `Semana de ${String(label)}`}
                  formatter={(value: number) => [`${value} ${value === 1 ? "novo" : "novos"}`, "Leads"]}
                />
                <Bar dataKey="count" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}