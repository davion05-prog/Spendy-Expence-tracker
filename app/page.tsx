"use client";
import { useState, useEffect, useRef, FormEvent } from "react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesColumnIncreasing,
  Wallet,
  Target,
  Repeat2,
  FileText,
  ChevronDown,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  CalendarDays,
  ChevronRight,
  Moon,
  Sun,
  Menu,
  X,
  Download,
  Search,
  ShoppingBag,
  Utensils,
  Car,
  Receipt,
  LogIn,
  LogOut,
  Pencil,
  Trash2,
  Layers,
  BriefcaseBusiness,
  PanelLeft,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Charts } from "./charts";
import {
  db,
  Ledger,
  Entry,
  Table,
  empty,
  sample,
  advanceDemo,
  readLedger,
  money,
  today,
  categories,
} from "./data";
const nav = [
  ["Overview", LayoutDashboard],
  ["Transactions", ArrowLeftRight],
  ["Analytics", ChartNoAxesColumnIncreasing],
  ["Budgets", Wallet],
  ["Savings goals", Target],
  ["Recurring", Repeat2],
  ["Reports", FileText],
] as const;
const tableFor: Record<string, Table> = {
  Transactions: "transactions",
  Budgets: "budgets",
  "Savings goals": "savings_goals",
  Recurring: "recurring",
};
const nouns: Record<Table, string> = {
  transactions: "transaction",
  budgets: "budget",
  savings_goals: "savings goal",
  recurring: "recurring expense",
};
const icons: Record<string, typeof Wallet> = {
  "Food & dining": Utensils,
  Transport: Car,
  Shopping: ShoppingBag,
  Salary: BriefcaseBusiness,
};
const sum = (rows: Entry[]) => rows.reduce((s, r) => s + r.amount, 0);
const periodName = (v: string) =>
  new Date(v + "-01T12:00Z").toLocaleDateString("en-KE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
export default function Page() {
  const [page, setPage] = useState("Overview"),
    [ledger, setLedger] = useState<Ledger>(empty),
    [user, setUser] = useState<{ id: string; email?: string } | null>(null),
    [ready, setReady] = useState(false),
    [month, setMonth] = useState(today().slice(0, 7)),
    [dark, setDark] = useState(false),
    [drawer, setDrawer] = useState(false),
    [query, setQuery] = useState(""),
    [report, setReport] = useState("Monthly"),
    [notice, setNotice] = useState(""),
    [modal, setModal] = useState<Table | "auth" | null>(null),
    [edit, setEdit] = useState<Entry | null>(null),
    [busy, setBusy] = useState(false),
    [kind, setKind] = useState<Entry["kind"]>("expense");
  const dialog = useRef<HTMLDialogElement>(null),
    generation = useRef(0);
  useEffect(() => {
    setDark(localStorage.getItem("spendy-theme") === "dark");
    let alive = true;
    async function open(u: typeof user) {
      const seq = ++generation.current;
      setReady(false);
      setUser(u);
      setLedger(empty());
      setModal(null);
      try {
        let data: Ledger;
        if (u) data = await readLedger();
        else {
          const raw = localStorage.getItem("spendy-demo-v1");
          data = advanceDemo(raw ? JSON.parse(raw) : sample());
          localStorage.setItem("spendy-demo-v1", JSON.stringify(data));
        }
        if (alive && seq === generation.current) {
          setLedger(data);
          setReady(true);
        }
      } catch (e) {
        if (alive) setNotice((e as Error).message);
      }
    }
    if (!db) {
      void open(null);
      return;
    }
    let last: string | undefined;
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id || "";
      if (id !== last) {
        last = id;
        setTimeout(() => {
          if (alive) void open(session?.user || null);
        }, 0);
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  function navigate(s: string) {
    setPage(s);
    setDrawer(false);
    setQuery("");
  }
  function openForm(t: Table, r: Entry | null = null) {
    setEdit(r);
    setKind(r?.kind || "expense");
    setNotice("");
    setModal(t);
  }
  const sorted = [...ledger.transactions].sort((a, b) =>
      b.day.localeCompare(a.day),
    ),
    rows = sorted.filter((r) => r.day.startsWith(month)),
    income = sum(rows.filter((r) => r.kind === "income")),
    expenses = sum(rows.filter((r) => r.kind === "expense")),
    balance = sorted
      .filter((r) => r.day.slice(0, 7) <= month)
      .reduce((s, r) => s + (r.kind === "income" ? r.amount : -r.amount), 0);
  async function persist(t: Table, r: Entry, remove = false) {
    if (busy || !ready) return;
    const seq = generation.current;
    setBusy(true);
    setNotice("");
    try {
      let data: Ledger;
      if (user && db) {
        const res = remove
          ? await db.from(t).delete().eq("id", r.id)
          : await db.from(t).upsert({ ...r, user_id: user.id });
        if (res.error) throw res.error;
        data = await readLedger();
      } else {
        data = structuredClone(ledger);
        data[t] = data[t].filter((x) => x.id !== r.id);
        if (!remove) data[t].push(r);
        advanceDemo(data);
        localStorage.setItem("spendy-demo-v1", JSON.stringify(data));
      }
      if (seq === generation.current) {
        setLedger(data);
        setModal(null);
      }
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (modal === "auth") {
      if (!db) {
        setNotice(
          "Account sign-in needs a connected Supabase project. You can explore the demo now.",
        );
        return;
      }
      setBusy(true);
      try {
        const res = await db.auth.signInWithOtp({
          email: String(f.get("email")),
          options: { emailRedirectTo: location.origin },
        });
        if (res.error) throw res.error;
        setModal(null);
        setNotice("Check your email for your Spendy sign-in link.");
      } catch (e) {
        setNotice((e as Error).message);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!modal) return;
    const category = String(f.get("category") || "Other"),
      day = String(f.get("day") || today()),
      r: Entry = {
        id: edit?.id || crypto.randomUUID(),
        name: String(f.get("name") || category).trim(),
        category,
        kind: modal === "transactions" ? kind : "expense",
        amount: Number(f.get("amount")),
        saved:
          modal === "recurring"
            ? edit?.day === day
              ? edit.saved
              : Number(day.slice(-2))
            : Number(f.get("saved") || 0),
        day: modal === "budgets" ? month + "-01" : day,
      };
    if (!r.name) {
      setNotice("Enter a name.");
      return;
    }
    if (
      modal === "budgets" &&
      ledger.budgets.some(
        (b) => b.id !== r.id && b.day === r.day && b.category === category,
      )
    ) {
      setNotice("A budget already exists for this category and month.");
      return;
    }
    await persist(modal, r);
  }
  function exportCsv(records: Entry[]) {
    const safe = (s: string) =>
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
    const blob = new Blob(
      [
        [
          "Date,Description,Category,Type,Amount (KES)",
          ...records.map((r) =>
            [r.day, safe(r.name), safe(r.category), r.kind, r.amount].join(","),
          ),
        ].join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "spendy-" + month + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const activeTable = tableFor[page] || "transactions",
    list =
      page === "Overview"
        ? rows.slice(0, 5)
        : page === "Transactions"
          ? rows.filter((r) =>
              (r.name + " " + r.category + " " + r.kind)
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
          : ledger[activeTable].filter(
              (r) => page !== "Budgets" || r.day.startsWith(month),
            );
  const reportRows =
    report === "Monthly"
      ? rows
      : sorted.filter((r) => r.day.startsWith(month.slice(0, 4)));
  function transactionList(records: Entry[]) {
    return (
      <div>
        {records.map((r) => {
          const Icon = icons[r.category] || Receipt;
          return (
            <button
              className="transaction"
              key={r.id}
              onClick={() => openForm("transactions", r)}
            >
              <span className={"tile cat" + categories.indexOf(r.category)}>
                <Icon size={18} />
              </span>
              <span className="txname">
                <b>{r.name}</b>
                <small>{r.category}</small>
              </span>
              <span className="txdate">
                {new Date(r.day + "T12:00Z").toLocaleDateString("en-KE", {
                  day: "numeric",
                  month: "short",
                })}
              </span>
              <b className={r.kind === "income" ? "positive" : ""}>
                {r.kind === "income" ? "+" : "−"} KES {money(r.amount)}
              </b>
            </button>
          );
        })}
        {!records.length && (
          <p className="empty">No transactions for this selection.</p>
        )}
      </div>
    );
  }
  return (
    <div className="shell">
      {drawer && (
        <button
          aria-label="Close navigation"
          className="scrim"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={drawer ? "shown" : ""}>
        <div className="brand">
          <span>
            <Layers size={25} strokeWidth={2.5} />
          </span>
          Spendy<span className="branddot">.</span>
        </div>
        <div className="navlabel">WORKSPACE</div>
        <nav>
          {nav.map(([s, I]) => (
            <button
              key={s}
              className={s === page ? "active" : ""}
              onClick={() => navigate(s)}
            >
              <I size={18} />
              {s}
            </button>
          ))}
        </nav>
        <div className="sidefoot">
          <button
            onClick={() => {
              setDark(!dark);
              localStorage.setItem("spendy-theme", dark ? "light" : "dark");
            }}
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}{" "}
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <button
            className="account"
            onClick={async () => {
              if (user) {
                const res = await db?.auth.signOut();
                if (res?.error) setNotice(res.error.message);
              } else {
                setNotice("");
                setModal("auth");
              }
            }}
          >
            <span className="avatar">
              {user ? user.email?.slice(0, 1).toUpperCase() : "S"}
            </span>
            <span>
              <b>{user ? user.email?.split("@")[0] : "Demo workspace"}</b>
              <small>{user ? "Sign out" : "Sign in to sync"}</small>
            </span>
            {user ? <LogOut size={15} /> : <LogIn size={15} />}
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu />
          </button>
          <PanelLeft size={16} className="desktop" />
          <span className="rule" />
          Workspace <ChevronRight size={13} /> <b>{page}</b>
          <span className="headercurrency">
            <i /> KES <span>· Kenyan Shilling</span>
          </span>
        </header>
        <div className="content">
          <div className="titlebar">
            <div>
              <h1>{page === "Overview" ? "Financial overview" : page}</h1>
              <p>
                {
                  {
                    Overview: "A snapshot of your money, all in one place.",
                    Transactions: "Manage your income and expenses.",
                    Analytics: "Explore your cash flow and spending patterns.",
                    Budgets: "Set monthly limits for your spending categories.",
                    "Savings goals":
                      "Track progress toward your personal targets.",
                    Recurring: "Manage expenses that repeat every month.",
                    Reports: "Review and export your financial activity.",
                  }[page]
                }
              </p>
            </div>
            <div className="actions">
              <label className="month">
                <CalendarDays size={15} />
                {periodName(month)}
                <ChevronDown size={13} />
                <input
                  aria-label="Select month"
                  type="month"
                  value={month}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker();
                    } catch {}
                  }}
                  onChange={(e) => {
                    if (e.target.value) setMonth(e.target.value);
                  }}
                />
              </label>
              <Button disabled={!ready} onClick={() => openForm(activeTable)}>
                <Plus size={16} />
                Add {nouns[activeTable]}
              </Button>
            </div>
          </div>
          {notice && !modal && (
            <p role="status" className="notice">
              {notice}
            </p>
          )}
          {page === "Overview" && (
            <div className="summary">
              <section className="balance">
                <div className="contours" aria-hidden="true">
                  {Array.from({ length: 20 }, (_, i) => (
                    <i
                      key={i}
                      style={{ width: 125 + i * 12, height: 125 + i * 12 }}
                    />
                  ))}
                </div>
                <div className="metriclabel">
                  <Wallet size={17} />
                  Total balance
                </div>
                <strong>
                  <em>KES</em> {money(balance)}
                </strong>
                <small>Balance through {periodName(month)}</small>
              </section>
              {[
                [ArrowDownLeft, "Income", income, "green"],
                [ArrowUpRight, "Expenses", expenses, "orange"],
                [
                  PiggyBank,
                  "Savings",
                  ledger.savings_goals.reduce((s, r) => s + r.saved, 0),
                  "purple",
                ],
              ].map(([I, label, value, color]) => {
                const Icon = I as typeof Wallet;
                return (
                  <section className="metric" key={String(label)}>
                    <div className="metriclabel">
                      <span className={"tile " + color}>
                        <Icon size={17} />
                      </span>
                      {String(label)}
                    </div>
                    <strong>
                      <em>KES</em> {money(Number(value))}
                    </strong>
                    <small>
                      {label === "Savings"
                        ? "Across savings goals"
                        : "This month"}
                    </small>
                  </section>
                );
              })}
            </div>
          )}
          {(page === "Overview" || page === "Analytics") && (
            <Charts transactions={sorted} month={month} />
          )}
          {(page === "Overview" || page === "Transactions") && (
            <section className="panel">
              <div className="panelhead">
                <h2>
                  {page === "Overview"
                    ? "Recent transactions"
                    : "Transaction history"}
                </h2>
                {page === "Overview" ? (
                  <button
                    className="textbtn"
                    onClick={() => navigate("Transactions")}
                  >
                    View all <ChevronRight size={14} />
                  </button>
                ) : (
                  <Button variant="outline" onClick={() => exportCsv(list)}>
                    <Download size={15} />
                    CSV
                  </Button>
                )}
              </div>
              {page === "Transactions" && (
                <label className="search">
                  <Search size={16} />
                  <input
                    placeholder="Search transactions"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              )}
              {transactionList(list)}
            </section>
          )}
          {["Budgets", "Savings goals", "Recurring"].includes(page) && (
            <section className="panel">
              <h2>
                {page === "Budgets"
                  ? periodName(month)
                  : page === "Recurring"
                    ? "Monthly expenses"
                    : "Your goals"}
              </h2>
              {list.map((r) => {
                const value =
                  page === "Budgets"
                    ? sum(
                        rows.filter(
                          (x) =>
                            x.kind === "expense" && x.category === r.category,
                        ),
                      )
                    : r.saved;
                return (
                  <button
                    key={r.id}
                    className="plan"
                    onClick={() => openForm(activeTable, r)}
                  >
                    <b>{r.name}</b>
                    <Pencil size={14} />
                    <small>
                      {page === "Recurring"
                        ? "Next due " + r.day + " · KES " + money(r.amount)
                        : "KES " + money(value) + " of " + money(r.amount)}
                    </small>
                    {page !== "Recurring" && (
                      <progress value={value} max={r.amount} />
                    )}
                  </button>
                );
              })}
              {!list.length && (
                <p className="empty">
                  Add your first {nouns[activeTable]} to get started.
                </p>
              )}
            </section>
          )}
          {page === "Reports" && (
            <section className="panel">
              <div className="panelhead">
                <h2>{report} report</h2>
                <select
                  value={report}
                  onChange={(e) => setReport(e.target.value)}
                >
                  <option>Monthly</option>
                  <option>Yearly</option>
                </select>
              </div>
              <p>
                {report === "Monthly" ? periodName(month) : month.slice(0, 4)} ·{" "}
                {reportRows.length} transactions
              </p>
              {(["income", "expense"] as const).map((k) => (
                <div className="reportrow" key={k}>
                  <b>{k === "income" ? "Total income" : "Total expenses"}</b>KES{" "}
                  {money(sum(reportRows.filter((r) => r.kind === k)))}
                </div>
              ))}
              <Button variant="outline" onClick={() => exportCsv(reportRows)}>
                <Download size={16} />
                Export transactions
              </Button>
            </section>
          )}
        </div>
      </main>
      <dialog ref={dialog} onCancel={() => setModal(null)}>
        <div className="panelhead">
          <h2>
            {modal === "auth"
              ? "Sign in to Spendy"
              : modal
                ? (edit ? "Edit " : "Add ") + nouns[modal]
                : ""}
          </h2>
          <button aria-label="Close" onClick={() => setModal(null)}>
            <X size={19} />
          </button>
        </div>
        {modal && (
          <form key={modal + (edit?.id || "new")} onSubmit={submit}>
            {modal === "auth" ? (
              <>
                <p>
                  Receive a secure sign-in link by email to access your private
                  ledger.
                </p>
                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                  />
                </label>
              </>
            ) : (
              <>
                {modal === "transactions" && (
                  <label>
                    Type
                    <select
                      value={kind}
                      onChange={(e) => setKind(e.target.value as Entry["kind"])}
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </label>
                )}
                {modal !== "budgets" && (
                  <label>
                    Name
                    <input
                      name="name"
                      required
                      maxLength={120}
                      defaultValue={edit?.name}
                    />
                  </label>
                )}
                {modal !== "savings_goals" && (
                  <label>
                    Category
                    <select
                      key={kind}
                      name="category"
                      defaultValue={
                        edit?.category ||
                        (kind === "income" ? "Salary" : categories[0])
                      }
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {modal === "savings_goals"
                    ? "Target"
                    : modal === "budgets"
                      ? "Monthly limit"
                      : "Amount"}{" "}
                  (KES)
                  <input
                    name="amount"
                    type="number"
                    min=".01"
                    max="9999999999999"
                    step=".01"
                    required
                    defaultValue={edit?.amount}
                  />
                </label>
                {modal === "savings_goals" ? (
                  <label>
                    Saved so far (KES)
                    <input
                      name="saved"
                      type="number"
                      min="0"
                      step=".01"
                      required
                      defaultValue={edit?.saved || 0}
                    />
                  </label>
                ) : (
                  modal !== "budgets" && (
                    <label>
                      {modal === "recurring" ? "Next due date" : "Date"}
                      <input
                        type="date"
                        name="day"
                        required
                        defaultValue={
                          edit?.day ||
                          (month === today().slice(0, 7)
                            ? today()
                            : month + "-01")
                        }
                      />
                    </label>
                  )
                )}
              </>
            )}
            {notice && (
              <p role="status" className="notice">
                {notice}
              </p>
            )}
            <div className="formfoot">
              {edit && modal !== "auth" && (
                <button
                  type="button"
                  aria-label="Delete record"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Delete this " + nouns[modal] + "?"))
                      void persist(modal, edit, true);
                  }}
                >
                  <Trash2 size={17} />
                </button>
              )}
              <Button disabled={busy}>
                {busy
                  ? "Saving…"
                  : modal === "auth"
                    ? "Email sign-in link"
                    : "Save " + nouns[modal]}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
