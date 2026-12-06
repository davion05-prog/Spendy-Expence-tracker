import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;
export type Table = "transactions" | "budgets" | "savings_goals" | "recurring";
export type Entry = {
  id: string;
  name: string;
  category: string;
  amount: number;
  day: string;
  kind: "income" | "expense";
  saved: number;
};
export type Ledger = Record<Table, Entry[]>;
export const empty = (): Ledger => ({
  transactions: [],
  budgets: [],
  savings_goals: [],
  recurring: [],
});
export const categories = [
  "Food & dining",
  "Transport",
  "Shopping",
  "Bills & utilities",
  "Health",
  "Entertainment",
  "Housing",
  "Salary",
  "Freelance",
  "Other",
];
export const colors = [
  "#32765c",
  "#a8c77b",
  "#e8b56f",
  "#83a6b8",
  "#b5a2bc",
  "#c7ac85",
];
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const money = (n: number) =>
  new Intl.NumberFormat("en-KE", { maximumFractionDigits: 2 }).format(n);
export function sample(): Ledger {
  const data = empty(),
    now = today(),
    m = now.slice(0, 7);
  function item(
    name: string,
    category: string,
    amount: number,
    day: string,
    kind: Entry["kind"] = "expense",
    saved = 0,
  ): Entry {
    return {
      id: crypto.randomUUID(),
      name,
      category,
      amount,
      day,
      kind,
      saved,
    };
  }
  for (let i = 5; i >= 0; i--) {
    const d = new Date(m + "-01T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - i);
    const month = d.toISOString().slice(0, 7);
    const add = (
      name: string,
      category: string,
      amount: number,
      day: number,
      kind: Entry["kind"] = "expense",
    ) =>
      data.transactions.push(
        item(
          name,
          category,
          amount,
          month +
            "-" +
            String(i ? day : Math.min(day, +now.slice(-2))).padStart(2, "0"),
          kind,
        ),
      );
    add(
      "Monthly salary",
      "Salary",
      [68000, 74000, 72000, 84000, 79000, 95000][5 - i],
      1,
      "income",
    );
    add("Naivas Supermarket", "Food & dining", 12850 - i * 700, 5);
    add("Bolt rides", "Transport", 6400 + i * 230, 4);
    add("Jumia Kenya", "Shopping", 4200 + i * 350, 3);
    add("Kenya Power", "Bills & utilities", 3400 + i * 110, 2);
  }
  data.budgets = categories
    .slice(0, 3)
    .map((c, i) => item(c, c, [18000, 9000, 8000][i], m + "-01"));
  data.savings_goals = [
    item("Emergency fund", "Other", 100000, now, "expense", 32000),
  ];
  return data;
}
export function nextMonth(day: string, anchor: number) {
  const d = new Date(day.slice(0, 7) + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 2, 0);
  d.setUTCDate(Math.min(anchor, d.getUTCDate()));
  return d.toISOString().slice(0, 10);
}
export function advanceDemo(ledger: Ledger) {
  for (const r of ledger.recurring) {
    while (r.day <= today()) {
      ledger.transactions.push({ ...r, id: crypto.randomUUID() });
      r.day = nextMonth(r.day, r.saved);
    }
  }
  return ledger;
}
export async function readLedger(): Promise<Ledger> {
  if (!db) throw Error("Database connection is unavailable.");
  const result = await db.rpc("post_due_expenses");
  if (result.error) throw result.error;
  const ledger = empty();
  await Promise.all(
    (Object.keys(ledger) as Table[]).map(async (table) => {
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await db!
          .from(table)
          .select("id,name,category,amount,day,kind,saved")
          .order("id")
          .range(offset, offset + 499);
        if (error) throw error;
        ledger[table].push(...data);
        if (data.length < 500) break;
      }
    }),
  );
  return ledger;
}
