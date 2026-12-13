import { ArrowUpRight, LayoutDashboard, Package, Truck } from "lucide-react";

export type View = "overview" | "shipments";

type Props = {
  view: View;
  open: boolean;
  total?: number;
  operator: boolean;
  onNavigate: (view: View) => void;
};

export function Sidebar({ view, open, total, operator, onNavigate }: Props) {
  const current = (target: View) => (view === target ? "page" : undefined);
  return (
    <aside id="sidebar" className={`sidebar ${open ? "open" : ""}`}>
      <div className="brand">
        <span className="brand-mark">
          <Package size={23} />
        </span>
        getpack<span className="lite">LITE</span>
      </div>
      <nav aria-label="Main navigation">
        <button aria-current={current("overview")} onClick={() => onNavigate("overview")}>
          <LayoutDashboard size={18} />
          Overview
        </button>
        <button aria-current={current("shipments")} onClick={() => onNavigate("shipments")}>
          <Truck size={18} />
          Shipments
          <span className="nav-count">{total ?? "—"}</span>
        </button>
      </nav>
      <div className="sidebar-bottom">
        <div className="backend-note">
          <strong>Powered by Anythink</strong>
          <p>Records are read and written through the project’s generated REST API.</p>
          <a href="https://docs.anythink.cloud/" target="_blank" rel="noreferrer">
            Anythink docs <ArrowUpRight size={14} />
          </a>
        </div>
        <div className="profile">
          <span className="avatar">AG</span>
          <div>
            <strong>Abraham Gonzalez</strong>
            <small>{operator ? "Operator" : "Portfolio demo"}</small>
          </div>
        </div>
      </div>
    </aside>
  );
}
