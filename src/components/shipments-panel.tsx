import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Package,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useResource } from "@/lib/client/api";
import { formatDay, isOverdue, money, type Shipment, type ShipmentPage } from "@/lib/shipments";
import { StatusBadge, StatusOptions } from "./status-badge";

type TableProps = { items: Shipment[]; onOpen: (id: number) => void };

function ShipmentsTable({ items, onOpen }: TableProps) {
  return (
    // Focusable, so the keyboard can scroll it sideways on narrow screens.
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Shipments table">
      <table>
        <thead>
          <tr>
            <th scope="col">Tracking number</th>
            <th scope="col" className="wide-only">
              Customer
            </th>
            <th scope="col" className="wide-only">
              Route
            </th>
            <th scope="col">Status</th>
            <th scope="col">Est. delivery</th>
            <th scope="col" className="align-right wide-only">
              Cost
            </th>
            <th scope="col">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((shipment) => (
            <tr key={shipment.id}>
              <td className="tracking">{shipment.tracking_number}</td>
              <td className="wide-only">{shipment.customer_name}</td>
              <td className="wide-only">
                <div className="route-cell">
                  {shipment.origin}
                  <ArrowRight size={14} role="img" aria-label="to" />
                  {shipment.destination}
                </div>
              </td>
              <td>
                <StatusBadge status={shipment.status} />
              </td>
              <td className={isOverdue(shipment) ? "overdue" : "muted"}>
                {formatDay(shipment.estimated_delivery)}
                {isOverdue(shipment) && <span className="sr-only"> (overdue)</span>}
              </td>
              <td className="align-right cost wide-only">{money(shipment.shipping_cost)}</td>
              <td>
                <button
                  className="icon-button"
                  aria-label={`View ${shipment.tracking_number}`}
                  onClick={() => onOpen(shipment.id)}
                >
                  <ArrowUpRight size={18} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function describeRange({ page, page_size, total_items, items }: ShipmentPage) {
  if (items.length === 0) return "0 shipments";
  const first = (page - 1) * page_size + 1;
  return `${first}–${first + items.length - 1} of ${total_items} shipments`;
}

const noFilters = { page: 1, search: "", status: "" };

type Props = {
  title: string;
  revision: number;
  onRefresh: () => void;
  onOpen: (id: number) => void;
};

export function ShipmentsPanel({ title, revision, onRefresh, onOpen }: Props) {
  const [search, setSearch] = useState("");
  // What is actually requested: typing updates it after a pause, everything else at once.
  const [query, setQuery] = useState(noFilters);

  useEffect(() => {
    const id = setTimeout(
      () => setQuery((q) => (q.search === search ? q : { ...q, search, page: 1 })),
      250,
    );
    return () => clearTimeout(id);
  }, [search]);

  const params = new URLSearchParams({ page: String(query.page) });
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  const { data, error, loading } = useResource<ShipmentPage>(`/api/shipments?${params}`, revision);

  const goTo = (page: number) => setQuery((q) => ({ ...q, page }));
  const clearFilters = () => {
    setSearch("");
    setQuery(noFilters);
  };
  const filtered = !!(query.search || query.status);

  return (
    <section className="panel" aria-labelledby="shipments-heading" aria-busy={loading}>
      <div className="panel-heading">
        <div>
          <h2 id="shipments-heading">{title}</h2>
          <p className="muted">Newest first</p>
        </div>
      </div>
      <div className="table-tools">
        <div className="search">
          <Search size={17} aria-hidden="true" />
          <input
            aria-label="Search by tracking number"
            placeholder="Search tracking number"
            maxLength={40}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <button aria-label="Clear search" onClick={() => setSearch("")}>
              <X size={16} />
            </button>
          )}
        </div>
        <select
          aria-label="Filter by status"
          value={query.status}
          onChange={(event) => setQuery((q) => ({ ...q, status: event.target.value, page: 1 }))}
        >
          <option value="">All statuses</option>
          <StatusOptions />
        </select>
      </div>

      {error ? (
        <div className="empty-state" role="alert">
          <Package size={28} aria-hidden="true" />
          <h3>We couldn’t load your shipments</h3>
          <p>{error}</p>
          <button className="button" onClick={onRefresh}>
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      ) : !data ? (
        <div className="empty-state" role="status">
          Loading your shipments…
        </div>
      ) : data.items.length === 0 ? (
        <div className="empty-state">
          <Search size={28} aria-hidden="true" />
          <h3>{filtered ? "No matching shipments" : "No shipments yet"}</h3>
          <p>
            {filtered
              ? "Try a different tracking number or status."
              : "Sign in as operator to create the first one."}
          </p>
          {filtered && (
            <button className="button" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <ShipmentsTable items={data.items} onOpen={onOpen} />
      )}

      {data && (
        <div className="pagination">
          <span role="status">{describeRange(data)}</span>
          <div>
            <button
              aria-label="Previous page"
              className="icon-button"
              disabled={loading || !data.has_previous_page}
              onClick={() => goTo(data.page - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              Page {data.page} of {Math.max(1, data.total_pages)}
            </span>
            <button
              aria-label="Next page"
              className="icon-button"
              disabled={loading || !data.has_next_page}
              onClick={() => goTo(data.page + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
