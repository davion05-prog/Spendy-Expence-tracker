"use client";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Entry, colors, money } from "./data";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
export function Charts({
  transactions,
  month,
}: {
  transactions: Entry[];
  month: string;
}) {
  const [range, setRange] = useState(6);
  const points = Array.from({ length: range }, (_, i) => {
    const d = new Date(month + "-01T12:00Z");
    d.setUTCMonth(d.getUTCMonth() + i - range + 1);
    const rows = transactions.filter((r) =>
      r.day.startsWith(d.toISOString().slice(0, 7)),
    );
    return {
      label: d.toLocaleString("en", { month: "short", timeZone: "UTC" }),
      Income: rows
        .filter((r) => r.kind === "income")
        .reduce((s, r) => s + r.amount, 0),
      Expenses: rows
        .filter((r) => r.kind === "expense")
        .reduce((s, r) => s + r.amount, 0),
    };
  });
  const groups: Record<string, number> = {};
  transactions
    .filter((r) => r.day.startsWith(month) && r.kind === "expense")
    .forEach((r) => {
      groups[r.category] = (groups[r.category] || 0) + r.amount;
    });
  const parts = Object.entries(groups)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value })),
    total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="chartgrid">
      <section className="panel">
        <div className="panelhead">
          <h2>Cash flow</h2>
          <label className="selectwrap">
            <select
              aria-label="Cash flow range"
              value={range}
              onChange={(e) => setRange(+e.target.value)}
            >
              <option value={6}>Last 6 months</option>
              <option value={3}>Last 3 months</option>
              <option value={12}>Last 12 months</option>
            </select>
            <ChevronDown size={13} />
          </label>
        </div>
        <div className="legend">
          <span>
            <i />
            Income
          </span>
          <span>
            <i style={{ background: "#a9c7aa" }} />
            Expenses
          </span>
        </div>
        <div style={{ height: 195 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={points}
              barGap={4}
              margin={{ left: -12, right: 4, top: 10, bottom: 0 }}
            >
              <CartesianGrid
                stroke="var(--line)"
                vertical={false}
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted)", fontSize: 10 }}
                tickFormatter={(v) => (v >= 1000 ? v / 1000 + "k" : v)}
              />
              <Tooltip
                formatter={(v) => "KES " + money(Number(v))}
                contentStyle={{ background: "var(--panel)" }}
              />
              <Bar
                dataKey="Income"
                fill="#32765c"
                radius={[4, 4, 0, 0]}
                maxBarSize={23}
              />
              <Bar
                dataKey="Expenses"
                fill="#a9c7aa"
                radius={[4, 4, 0, 0]}
                maxBarSize={23}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="panel">
        <div className="panelhead">
          <h2>Spending breakdown</h2>
        </div>
        <div className="breakdown">
          <div className="donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={parts.length ? parts : [{ name: "Empty", value: 1 }]}
                  dataKey="value"
                  innerRadius="72%"
                  outerRadius="94%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={2}
                  stroke="none"
                >
                  {(parts.length ? parts : [{}]).map((_, i) => (
                    <Cell
                      key={i}
                      fill={
                        parts.length ? colors[i % colors.length] : "#d9e4dc"
                      }
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div>
              <small>Total spent</small>
              <strong>{money(total)}</strong>
              <small>KES</small>
            </div>
          </div>
          <div className="parts">
            {parts.length ? (
              parts.map((p, i) => (
                <div key={p.name}>
                  <i style={{ background: colors[i % colors.length] }} />
                  {p.name}
                  <b>{Math.round((100 * p.value) / total)}%</b>
                </div>
              ))
            ) : (
              <small>No spending this month</small>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
