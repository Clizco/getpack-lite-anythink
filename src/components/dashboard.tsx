"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Package,
  LayoutDashboard,
  Truck,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Search,
  Moon,
  Sun,
  LogOut,
  ShieldCheck,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CircleCheck,
  Euro,
  Clock3,
  Menu,
  Box,
  MapPin,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import {
  labels,
  statuses,
  money,
  shipmentInput,
  type Shipment,
  type ShipmentInput,
  type ShipmentPage,
  type Summary,
  type Status,
} from "@/lib/shipments";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed. Please try again.");
  return data;
}
function useResource<T>(url: string, revision: number) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean; key?: string }>({
    loading: true,
  });
  const key = `${url}:${revision}`;
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    request<T>(url, { signal: controller.signal })
      .then((data) => {
        if (active) setState({ data, loading: false, key });
      })
      .catch((e) => {
        if (active) setState({ error: e.message, loading: false, key });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [url, key]);
  return state.key === key ? state : { loading: true, data: undefined, error: undefined };
}
const colors = ["#d7a24f", "#7765d9", "#459c82", "#a6a4ad"];
function Badge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`}>
      <span />
      {labels[status]}
    </span>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <header>
          <div>
            <span className="eyebrow">SHIPMENT WORKSPACE</span>
            <h2>{title}</h2>
          </div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function ShipmentForm({
  shipment,
  onClose,
  onSaved,
}: {
  shipment?: Shipment;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const result = shipmentInput.safeParse({ ...raw, shipping_cost: Number(raw.shipping_cost) });
    if (!result.success) {
      setFields(result.error.flatten().fieldErrors);
      setError("Please correct the highlighted fields.");
      return;
    }
    setSaving(true);
    setError("");
    setFields({});
    try {
      await request(`/api/shipments${shipment ? `/${shipment.id}` : ""}`, {
        method: shipment ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const input = (key: keyof ShipmentInput, label: string, type = "text") => (
    <label key={key}>
      {label}
      <input
        name={key}
        type={type}
        required
        defaultValue={shipment?.[key] ?? ""}
        aria-invalid={!!fields[key]}
        aria-describedby={fields[key] ? `${key}-error` : undefined}
        {...(type === "number"
          ? { min: 0, max: 1000000, step: "0.01" }
          : { maxLength: key === "tracking_number" ? 40 : 100 })}
      />
      {fields[key] && (
        <small className="field-error" id={`${key}-error`}>
          {fields[key]?.[0]}
        </small>
      )}
    </label>
  );
  return (
    <Modal title={shipment ? "Edit shipment" : "Create a shipment"} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted">Keep your delivery details up to date. All costs are in EUR.</p>
        <div className="form-grid">
          {input("tracking_number", "Tracking number")}
          {input("customer_name", "Customer name")}
          {input("origin", "Origin")}
          {input("destination", "Destination")}
          <label>
            Status
            <select name="status" defaultValue={shipment?.status ?? "pending"}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {labels[s]}
                </option>
              ))}
            </select>
          </label>
          {input("shipping_cost", "Shipping cost (€)", "number")}
          {input("estimated_delivery", "Estimated delivery", "date")}
          <label className="full">
            Notes (optional)
            <textarea name="notes" maxLength={2000} rows={3} defaultValue={shipment?.notes ?? ""} />
          </label>
        </div>
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
        <footer>
          <button type="button" className="button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="button primary" disabled={saving}>
            {saving ? "Saving…" : shipment ? "Save changes" : "Create shipment"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
function ShipmentDetail({
  id,
  operator,
  onClose,
  onEdit,
}: {
  id: number;
  operator: boolean;
  onClose: () => void;
  onEdit: (s: Shipment) => void;
}) {
  const { data: s, error } = useResource<Shipment>(`/api/shipments/${id}`, 0);
  return (
    <Modal title={s?.tracking_number ?? "Shipment details"} onClose={onClose}>
      {error ? (
        <p role="alert" className="error-box">
          {error}
        </p>
      ) : !s ? (
        <p role="status">Loading shipment…</p>
      ) : (
        <>
          <div className="detail-top">
            <Badge status={s.status} />
            <span className="muted">#{s.id}</span>
          </div>
          <div className="route-card">
            <MapPin />
            <div>
              <small>ORIGIN</small>
              <strong>{s.origin}</strong>
            </div>
            <ArrowRight />
            <div>
              <small>DESTINATION</small>
              <strong>{s.destination}</strong>
            </div>
          </div>
          <dl className="detail-grid">
            <div>
              <dt>Customer</dt>
              <dd>{s.customer_name}</dd>
            </div>
            <div>
              <dt>Shipping cost</dt>
              <dd>{money(s.shipping_cost)}</dd>
            </div>
            <div>
              <dt>Estimated delivery</dt>
              <dd>{s.estimated_delivery}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{new Date(s.created_at).toLocaleString("en-GB")}</dd>
            </div>
            <div>
              <dt>Last updated</dt>
              <dd>{new Date(s.updated_at).toLocaleString("en-GB")}</dd>
            </div>
            <div className="full">
              <dt>Notes</dt>
              <dd>{s.notes || "No notes added."}</dd>
            </div>
          </dl>
          {operator && (
            <footer>
              <button className="button primary" onClick={() => onEdit(s)}>
                Edit shipment / change status
              </button>
            </footer>
          )}
        </>
      )}
    </Modal>
  );
}
export default function Dashboard() {
  const [view, setView] = useState<"overview" | "shipments">("overview");
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState<Shipment | "new" | null>(null);
  const [detail, setDetail] = useState<number | null>(null);
  const [login, setLogin] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [search]);
  const query = new URLSearchParams({
    page: String(page),
    search: debounced,
    ...(status ? { status } : {}),
  });
  const shipments = useResource<ShipmentPage>(`/api/shipments?${query}`, revision);
  const summary = useResource<Summary>("/api/summary", revision);
  const session = useResource<{ operator: boolean; readOnly: boolean }>("/api/session", revision);
  const operator = session.data?.operator ?? false;
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(id);
  }, [notice]);
  const refresh = () => setRevision((r) => r + 1);
  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    const password = new FormData(e.currentTarget).get("password");
    try {
      await request("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      setLogin(false);
      refresh();
      setNotice("Signed in. Operator access enabled.");
    } catch (e) {
      setLoginError((e as Error).message);
    } finally {
      setLoginBusy(false);
    }
  }
  function navigate(next: "overview" | "shipments") {
    setView(next);
    setMenu(false);
  }
  return (
    <div className={`app ${dark ? "dark" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <a href="#main" className="brand" onClick={() => navigate("overview")}>
          <span className="brand-mark">
            <Package size={23} />
          </span>
          getpack<span className="lite">LITE</span>
        </a>
        <div className="workspace">
          <span className="workspace-avatar">G</span>
          <div>
            <strong>Getpack workspace</strong>
            <small>Logistics operations</small>
          </div>
          <span className="workspace-dot" />
        </div>
        <span className="nav-label">WORKSPACE</span>
        <nav aria-label="Main navigation">
          <button
            className={view === "overview" ? "active" : ""}
            onClick={() => navigate("overview")}
          >
            <LayoutDashboard size={18} />
            Overview
          </button>
          <button
            className={view === "shipments" ? "active" : ""}
            onClick={() => navigate("shipments")}
          >
            <Truck size={18} />
            Shipments<span className="nav-count">{summary.data?.total ?? "—"}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="backend-note">
            <span className="tiny-square" /> Powered by Anythink
            <p>
              Your shipments.
              <br />
              One connected workspace.
            </p>
            <a href="https://docs.anythink.cloud/" target="_blank" rel="noreferrer">
              Explore the platform <ArrowUpRight size={14} />
            </a>
          </div>
          <div className="profile">
            <span className="avatar">AG</span>
            <div>
              <strong>Abraham Gonzalez</strong>
              <small>{operator ? "Workspace operator" : "Portfolio workspace"}</small>
            </div>
            <ShieldCheck size={17} />
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMenu(!menu)}
              aria-label="Toggle navigation"
              aria-expanded={menu}
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <span className="slash">/</span>
            <strong>{view === "overview" ? "Overview" : "Shipments"}</strong>
          </div>
          <div className="top-actions">
            <span className="access-pill">
              {operator ? "Operator access" : "Read-only workspace"}
            </span>
            <button
              className="icon-button"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {operator ? (
              <button
                className="icon-button"
                aria-label="Sign out"
                onClick={async () => {
                  try {
                    await request("/api/session", { method: "DELETE" });
                    refresh();
                  } catch (e) {
                    setNotice((e as Error).message);
                  }
                }}
              >
                <LogOut size={18} />
              </button>
            ) : (
              session.data &&
              !session.data.readOnly && (
                <button className="button small" onClick={() => setLogin(true)}>
                  Operator sign in
                </button>
              )
            )}
          </div>
        </header>
        <main id="main">
          <div className="page-heading">
            <div>
              <div className="eyebrow">YOUR LOGISTICS, AT A GLANCE</div>
              <h1>{view === "overview" ? "Every shipment. In sight." : "Shipment workspace"}</h1>
              <p className="muted">
                {view === "overview"
                  ? "A clear view of what’s moving, what’s arriving, and what’s next."
                  : "Track, manage and keep every delivery moving forward."}
              </p>
            </div>
            <button
              className="button primary"
              disabled={!operator}
              title={!operator ? "Operator sign-in required" : undefined}
              onClick={() => setForm("new")}
            >
              <Plus size={17} />
              New shipment
            </button>
          </div>
          <div className="connection-line">
            <span className={`connection-dot ${summary.data ? "connected" : ""}`} />
            <span>{summary.data ? "Connected to Anythink" : "Anythink connection"}</span>
            <span className="divider-dot">·</span>
            <span>Fictional portfolio shipments</span>
            <button aria-label="Refresh shipments" onClick={refresh}>
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>
          {view === "overview" && (
            <>
              <section className="metrics" aria-label="Shipment indicators">
                {[
                  {
                    label: "Total shipments",
                    value: summary.data?.total,
                    icon: Package,
                    note: "Across your workspace",
                  },
                  {
                    label: "Active shipments",
                    value: summary.data?.active,
                    icon: Truck,
                    note: "Pending and in transit",
                  },
                  {
                    label: "Delivered",
                    value: summary.data?.delivered,
                    icon: CircleCheck,
                    note: "Successfully completed",
                  },
                  {
                    label: "Shipping value",
                    value: summary.data ? money(summary.data.cost) : undefined,
                    icon: Euro,
                    note: "Excluding cancelled shipments",
                  },
                ].map((m) => (
                  <article className="metric" key={m.label}>
                    <div>
                      <span>{m.label}</span>
                      <m.icon size={18} />
                    </div>
                    <strong>{m.value ?? "—"}</strong>
                    <small>{m.note}</small>
                  </article>
                ))}
              </section>
              <section className="chart-grid">
                <article className="panel distribution">
                  <div className="panel-heading">
                    <div>
                      <h2>Shipment distribution</h2>
                      <p className="muted">The current state of every delivery</p>
                    </div>
                    <span className="subtle-label">ALL SHIPMENTS</span>
                  </div>
                  {summary.error ? (
                    <div className="chart-message" role="alert">
                      {summary.error}
                      <button className="button" onClick={refresh}>
                        Try again
                      </button>
                    </div>
                  ) : !summary.data ? (
                    <div className="chart-message" role="status">
                      Loading shipment metrics…
                    </div>
                  ) : summary.data.total === 0 ? (
                    <div className="chart-message">Your shipment activity will appear here.</div>
                  ) : (
                    <>
                      <div
                        className="chart"
                        role="img"
                        aria-label={summary.data.distribution
                          .map((s) => `${s.name}: ${s.count}`)
                          .join(", ")}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={summary.data.distribution}
                            margin={{ top: 15, right: 10, bottom: 0, left: -25 }}
                          >
                            <XAxis
                              dataKey="name"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 12, fill: "#8a8795" }}
                            />
                            <YAxis
                              allowDecimals={false}
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 11, fill: "#8a8795" }}
                            />
                            <Tooltip
                              cursor={{ fill: "rgba(128,128,128,.07)" }}
                              contentStyle={{
                                background: "var(--panel)",
                                border: "1px solid var(--border)",
                                borderRadius: 10,
                                color: "var(--text)",
                              }}
                            />
                            <Bar
                              dataKey="count"
                              name="Shipments"
                              radius={[6, 6, 0, 0]}
                              maxBarSize={54}
                            >
                              {colors.map((c) => (
                                <Cell fill={c} key={c} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="chart-legend">
                        {summary.data.distribution.map((s, i) => (
                          <span key={s.status}>
                            <i style={{ background: colors[i] }} />
                            {s.name}
                            <b>{s.count}</b>
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </article>
                <article className="flow-card">
                  <div className="flow-top">
                    <span className="flow-icon">
                      <Box size={21} />
                    </span>
                    <span>OPERATIONS PULSE</span>
                  </div>
                  <h2>
                    A little clarity.
                    <br />A lot of momentum.
                  </h2>
                  <p>
                    {summary.data
                      ? `${summary.data.active} active shipments are on the board. Keep their details current for a smoother delivery.`
                      : "Connect your backend to bring your logistics into focus."}
                  </p>
                  <div className="route-visual" aria-hidden="true">
                    <span />
                    <i />
                    <Package size={26} />
                    <i />
                    <span className="end" />
                  </div>
                  <button onClick={() => navigate("shipments")}>
                    Open shipment workspace <ArrowRight size={17} />
                  </button>
                  <small>Built with Anythink infrastructure</small>
                </article>
              </section>
            </>
          )}
          <section className="panel shipments-panel" aria-labelledby="shipments-heading">
            <div className="panel-heading">
              <div>
                <h2 id="shipments-heading">
                  {view === "overview" ? "Recent shipments" : "All shipments"}
                  <span className="count-pill">{shipments.data?.total_items ?? "—"}</span>
                </h2>
                <p className="muted">From first mile to final destination.</p>
              </div>
              <span className="subtle-label">
                <Clock3 size={13} /> Latest first
              </span>
            </div>
            <div className="table-tools">
              <label className="search">
                <Search size={17} />
                <input
                  aria-label="Search by tracking number"
                  placeholder="Search tracking number…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button aria-label="Clear search" onClick={() => setSearch("")}>
                    <X size={15} />
                  </button>
                )}
              </label>
              <label className="filter-label">
                <span className="sr-only">Filter by status</span>
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All statuses</option>
                  {statuses.map((s) => (
                    <option value={s} key={s}>
                      {labels[s]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {shipments.error ? (
              <div className="empty-state" role="alert">
                <Package size={28} />
                <h3>We couldn’t load your shipments</h3>
                <p>{shipments.error}</p>
                <button className="button" onClick={refresh}>
                  <RefreshCw size={15} />
                  Try again
                </button>
              </div>
            ) : !shipments.data ? (
              <div className="empty-state" role="status">
                Loading your shipments…
              </div>
            ) : shipments.data.items.length === 0 ? (
              <div className="empty-state">
                <Search size={28} />
                <h3>
                  {search || status ? "No matching shipments" : "Your next delivery starts here"}
                </h3>
                <p>
                  {search || status
                    ? "Try a different tracking number or status."
                    : "Create your first shipment to start tracking deliveries."}
                </p>
                {(search || status) && (
                  <button
                    className="button"
                    onClick={() => {
                      setSearch("");
                      setStatus("");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Tracking number</th>
                      <th>Customer</th>
                      <th>Route</th>
                      <th>Status</th>
                      <th>Est. delivery</th>
                      <th className="align-right">Cost</th>
                      <th>
                        <span className="sr-only">Details</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shipments.data.items.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <button className="tracking" onClick={() => setDetail(s.id)}>
                            <span className="package-mini">
                              <Package size={16} />
                            </span>
                            {s.tracking_number}
                          </button>
                        </td>
                        <td>{s.customer_name}</td>
                        <td>
                          <div className="route-cell">
                            {s.origin}
                            <ArrowRight size={12} />
                            {s.destination}
                          </div>
                        </td>
                        <td>
                          <Badge status={s.status} />
                        </td>
                        <td className="date-cell">
                          {new Date(`${s.estimated_delivery}T12:00:00`).toLocaleDateString(
                            "en-GB",
                            { day: "2-digit", month: "short", year: "numeric" },
                          )}
                        </td>
                        <td className="align-right cost">{money(s.shipping_cost)}</td>
                        <td>
                          <button
                            className="icon-button"
                            aria-label={`View ${s.tracking_number}`}
                            onClick={() => setDetail(s.id)}
                          >
                            <ArrowUpRight size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="pagination">
              <span>
                {shipments.data
                  ? `${shipments.data.total_items === 0 ? 0 : (page - 1) * 8 + 1}–${Math.min(page * 8, shipments.data.total_items)} of ${shipments.data.total_items} shipments`
                  : "Waiting for shipment data"}
              </span>
              <div>
                <button
                  aria-label="Previous page"
                  className="icon-button"
                  disabled={!shipments.data?.has_previous_page}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <span>
                  Page {page} of {Math.max(1, shipments.data?.total_pages ?? 1)}
                </span>
                <button
                  aria-label="Next page"
                  className="icon-button"
                  disabled={!shipments.data?.has_next_page}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </section>
          <footer className="page-footer">
            <span>
              Getpack Lite <span> / </span> A focused logistics workspace
            </span>
            <span>
              Designed to keep things moving <ArrowUpRight size={12} />
            </span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          {notice}
        </div>
      )}
      {form && (
        <ShipmentForm
          shipment={form === "new" ? undefined : form}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            refresh();
            setNotice("Shipment saved to Anythink.");
          }}
        />
      )}
      {detail !== null && (
        <ShipmentDetail
          id={detail}
          operator={operator}
          onClose={() => setDetail(null)}
          onEdit={(s) => {
            setDetail(null);
            setForm(s);
          }}
        />
      )}
      {login && (
        <Modal title="Operator sign in" onClose={() => setLogin(false)}>
          <form onSubmit={signIn}>
            <p className="muted">
              Use your local operator password to create and update shipments.
            </p>
            <label>
              Operator password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={512}
              />
            </label>
            {loginError && (
              <p role="alert" className="error-box">
                {loginError}
              </p>
            )}
            <footer>
              <button className="button primary" disabled={loginBusy}>
                {loginBusy ? "Signing in…" : "Sign in"}
              </button>
            </footer>
          </form>
        </Modal>
      )}
    </div>
  );
}
