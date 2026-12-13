import { CircleCheck, Euro, Package, Truck } from "lucide-react";
import { formatDay, isOverdue, money, type Summary } from "@/lib/shipments";
import { DistributionChart } from "./distribution-chart";

type Props = {
  summary?: Summary;
  error?: string;
  onRetry: () => void;
  onOpen: (id: number) => void;
};

function Metrics({ summary }: Pick<Props, "summary">) {
  const metrics = [
    { label: "Total shipments", value: summary?.total, icon: Package, note: "All statuses" },
    {
      label: "Active shipments",
      value: summary?.active,
      icon: Truck,
      note: summary?.overdue ? `${summary.overdue} overdue` : "Pending and in transit",
      alert: !!summary?.overdue,
    },
    { label: "Delivered", value: summary?.delivered, icon: CircleCheck, note: "Completed" },
    {
      label: "Shipping value",
      value: summary && money(summary.cost),
      icon: Euro,
      note: "Excludes cancelled shipments",
    },
  ];
  return (
    <section className="metrics" aria-label="Shipment indicators">
      {metrics.map((metric) => (
        <article className="metric" key={metric.label}>
          <div>
            <span>{metric.label}</span>
            <metric.icon size={18} aria-hidden="true" />
          </div>
          <strong>{metric.value ?? "—"}</strong>
          <small className={metric.alert ? "overdue" : undefined}>{metric.note}</small>
        </article>
      ))}
    </section>
  );
}

function UpcomingList({ upcoming, onOpen }: Pick<Summary, "upcoming"> & Pick<Props, "onOpen">) {
  return (
    <ul className="upcoming">
      {upcoming.map((shipment) => (
        <li key={shipment.id}>
          <button onClick={() => onOpen(shipment.id)}>
            <span>
              <strong>{shipment.tracking_number}</strong>
              <small className="muted">
                {shipment.origin} to {shipment.destination}
              </small>
            </span>
            <span className={isOverdue(shipment) ? "overdue" : "muted"}>
              {isOverdue(shipment) && "Overdue · "}
              {formatDay(shipment.estimated_delivery)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Overview({ summary, error, onRetry, onOpen }: Props) {
  return (
    <>
      <Metrics summary={summary} />
      <section className="chart-grid" aria-label="Shipment activity">
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h2>Shipments by status</h2>
              <p className="muted">Every shipment in the workspace</p>
            </div>
          </div>
          {error ? (
            <div className="chart-message" role="alert">
              {error}
              <button className="button" onClick={onRetry}>
                Try again
              </button>
            </div>
          ) : !summary ? (
            <div className="chart-message" role="status">
              Loading shipment metrics…
            </div>
          ) : summary.total === 0 ? (
            <div className="chart-message">Your shipment activity will appear here.</div>
          ) : (
            <DistributionChart distribution={summary.distribution} />
          )}
        </article>
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h2>Next deliveries</h2>
              <p className="muted">Active shipments, earliest due date first</p>
            </div>
          </div>
          {summary?.upcoming.length ? (
            <UpcomingList upcoming={summary.upcoming} onOpen={onOpen} />
          ) : (
            <div className="chart-message">
              {summary
                ? "Nothing is waiting to be delivered."
                : error
                  ? "Deliveries are unavailable right now."
                  : "Loading deliveries…"}
            </div>
          )}
        </article>
      </section>
    </>
  );
}
