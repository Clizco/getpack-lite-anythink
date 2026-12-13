import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { Summary } from "@/lib/shipments";

/** Values are printed on the bars, so there is no need for a value axis, legend or tooltip. */
export function DistributionChart({ distribution }: Pick<Summary, "distribution">) {
  return (
    <div
      className="chart"
      role="img"
      aria-label={distribution.map((entry) => `${entry.name}: ${entry.count}`).join(", ")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={distribution}
          margin={{ top: 24, right: 0, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <XAxis
            dataKey="name"
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
            tick={{ fontSize: 13, fill: "var(--muted)" }}
          />
          <YAxis hide domain={[0, "dataMax"]} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
            {distribution.map((entry) => (
              <Cell key={entry.status} fill={`var(--status-${entry.status})`} />
            ))}
            <LabelList
              dataKey="count"
              position="top"
              style={{ fontSize: 14, fontWeight: 600, fill: "var(--text)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
