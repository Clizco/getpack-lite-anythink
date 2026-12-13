"use client";
import { useEffect, useState } from "react";
import { CircleCheck, Plus, RefreshCw } from "lucide-react";
import { request, useResource } from "@/lib/client/api";
import type { Shipment, Summary } from "@/lib/shipments";
import { Overview } from "./overview";
import { ShipmentDetail } from "./shipment-detail";
import { ShipmentForm } from "./shipment-form";
import { ShipmentsPanel } from "./shipments-panel";
import { Sidebar, type View } from "./sidebar";
import { SignInDialog } from "./sign-in-dialog";
import { Topbar } from "./topbar";

type Session = { operator: boolean; readOnly: boolean };
type Dialog =
  | { type: "create" }
  | { type: "edit"; shipment: Shipment }
  | { type: "detail"; id: number }
  | { type: "sign-in" };

const pages: Record<View, { title: string; heading: string; intro: string }> = {
  overview: {
    title: "Overview",
    heading: "Logistics overview",
    intro: "What is moving, what is due and what has arrived.",
  },
  shipments: {
    title: "Shipments",
    heading: "Shipments",
    intro: "Find a shipment, check its details and keep its status current.",
  },
};

export default function Dashboard() {
  const [view, setView] = useState<View>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState("");
  /** Bumped after every write or manual refresh; each resource reloads when it changes. */
  const [revision, setRevision] = useState(0);

  const summary = useResource<Summary>("/api/summary", revision);
  const session = useResource<Session>("/api/session", revision);
  const operator = session.data?.operator ?? false;

  const refresh = () => setRevision((current) => current + 1);
  const closeDialog = () => setDialog(null);
  const openDetail = (id: number) => setDialog({ type: "detail", id });

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  async function signOut() {
    try {
      await request("/api/session", { method: "DELETE" });
      refresh();
      setNotice("Signed out.");
    } catch (error) {
      setNotice((error as Error).message);
    }
  }

  const page = pages[view];
  const connection = summary.error
    ? "Anythink is unavailable."
    : summary.data
      ? "Connected to Anythink."
      : "Connecting to Anythink…";

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Sidebar
        view={view}
        open={menuOpen}
        total={summary.data?.total}
        operator={operator}
        onNavigate={(next) => {
          setView(next);
          setMenuOpen(false);
        }}
      />
      <div className="main-shell">
        <Topbar
          title={page.title}
          menuOpen={menuOpen}
          session={session.data}
          onToggleMenu={() => setMenuOpen(!menuOpen)}
          onSignIn={() => setDialog({ type: "sign-in" })}
          onSignOut={signOut}
        />
        <main id="main" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <h1>{page.heading}</h1>
              <p className="muted">{page.intro}</p>
            </div>
            {operator && (
              <button className="button primary" onClick={() => setDialog({ type: "create" })}>
                <Plus size={17} />
                New shipment
              </button>
            )}
          </div>
          <div className="connection-line">
            <span className={`connection-dot ${summary.data ? "connected" : ""}`} />
            <span>{connection} All shipments are fictional.</span>
            <button onClick={refresh}>
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>

          {view === "overview" && (
            <Overview
              summary={summary.data}
              error={summary.error}
              onRetry={refresh}
              onOpen={openDetail}
            />
          )}
          <ShipmentsPanel
            title={view === "overview" ? "Recent shipments" : "All shipments"}
            revision={revision}
            onRefresh={refresh}
            onOpen={openDetail}
          />
        </main>
      </div>

      <div role="status">
        {notice && (
          <div className="toast">
            <CircleCheck size={18} aria-hidden="true" />
            {notice}
          </div>
        )}
      </div>

      {(dialog?.type === "create" || dialog?.type === "edit") && (
        <ShipmentForm
          shipment={dialog.type === "edit" ? dialog.shipment : undefined}
          onClose={closeDialog}
          onSaved={(saved) => {
            closeDialog();
            refresh();
            setNotice(`${saved.tracking_number} saved to Anythink.`);
          }}
        />
      )}
      {dialog?.type === "detail" && (
        <ShipmentDetail
          id={dialog.id}
          operator={operator}
          onClose={closeDialog}
          onEdit={(shipment) => setDialog({ type: "edit", shipment })}
          onChanged={refresh}
        />
      )}
      {dialog?.type === "sign-in" && (
        <SignInDialog
          onClose={closeDialog}
          onSignedIn={() => {
            closeDialog();
            refresh();
            setNotice("Signed in as operator.");
          }}
        />
      )}
    </div>
  );
}
