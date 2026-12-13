import { useState, type FormEvent } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import { sendJson, useResource } from "@/lib/client/api";
import { formatDay, isOverdue, money, type Shipment } from "@/lib/shipments";
import { Modal } from "./modal";
import { StatusBadge, StatusOptions } from "./status-badge";

const formatTimestamp = (value: string) => new Date(value).toLocaleString("en-GB");

type StatusFormProps = { shipment: Shipment; onChanged: (shipment: Shipment) => void };

/** An explicit button, because a select fires on every arrow key press. */
function StatusForm({ shipment, onChanged }: StatusFormProps) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const status = new FormData(event.currentTarget).get("status");
    setState("saving");
    setError("");
    try {
      onChanged(await sendJson<Shipment>("PATCH", `/api/shipments/${shipment.id}`, { status }));
      setState("saved");
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }

  return (
    <form className="status-form" onSubmit={submit}>
      <label>
        Change status
        <select name="status" defaultValue={shipment.status} onChange={() => setState("idle")}>
          <StatusOptions />
        </select>
      </label>
      <button className="button" disabled={state === "saving"}>
        {state === "saving" ? "Updating…" : "Update status"}
      </button>
      <span role="status" className="muted">
        {state === "saved" && "Status saved to Anythink."}
      </span>
      {error && (
        <p role="alert" className="error-box">
          {error}
        </p>
      )}
    </form>
  );
}

type Props = {
  id: number;
  operator: boolean;
  onClose: () => void;
  onEdit: (shipment: Shipment) => void;
  onChanged: () => void;
};

export function ShipmentDetail({ id, operator, onClose, onEdit, onChanged }: Props) {
  const { data, error } = useResource<Shipment>(`/api/shipments/${id}`);
  const [updated, setUpdated] = useState<Shipment>();
  const shipment = updated ?? data;

  return (
    <Modal
      title={shipment?.tracking_number ?? "Shipment details"}
      onClose={onClose}
      closeOnBackdrop
    >
      {error ? (
        <p role="alert" className="error-box">
          {error}
        </p>
      ) : !shipment ? (
        <p role="status">Loading shipment…</p>
      ) : (
        <>
          <div className="detail-top">
            <StatusBadge status={shipment.status} />
            {isOverdue(shipment) && <span className="overdue">Overdue</span>}
          </div>
          <div className="route-card">
            <MapPin aria-hidden="true" />
            <div>
              <small>Origin</small>
              <strong>{shipment.origin}</strong>
            </div>
            <ArrowRight aria-hidden="true" />
            <div>
              <small>Destination</small>
              <strong>{shipment.destination}</strong>
            </div>
          </div>
          <dl className="detail-grid">
            <div>
              <dt>Customer</dt>
              <dd>{shipment.customer_name}</dd>
            </div>
            <div>
              <dt>Shipping cost</dt>
              <dd>{money(shipment.shipping_cost)}</dd>
            </div>
            <div>
              <dt>Estimated delivery</dt>
              <dd>{formatDay(shipment.estimated_delivery)}</dd>
            </div>
            <div>
              <dt>Anythink record</dt>
              <dd>#{shipment.id}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatTimestamp(shipment.created_at)}</dd>
            </div>
            <div>
              <dt>Last updated</dt>
              <dd>{formatTimestamp(shipment.updated_at)}</dd>
            </div>
            <div className="full">
              <dt>Notes</dt>
              <dd>{shipment.notes || "No notes added."}</dd>
            </div>
          </dl>
          {operator && (
            <>
              <StatusForm
                shipment={shipment}
                onChanged={(next) => {
                  setUpdated(next);
                  onChanged();
                }}
              />
              <footer>
                <button className="button primary" onClick={() => onEdit(shipment)}>
                  Edit shipment
                </button>
              </footer>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
