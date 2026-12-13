import { useState, type FormEvent } from "react";
import { sendJson } from "@/lib/client/api";
import { shipmentInput, type Shipment, type ShipmentInput } from "@/lib/shipments";
import { Modal } from "./modal";
import { StatusOptions } from "./status-badge";

type FieldErrors = Partial<Record<keyof ShipmentInput, string>>;

const textFields = [
  { name: "tracking_number", label: "Tracking number", placeholder: "GPL-2026-017" },
  { name: "customer_name", label: "Customer name" },
  { name: "origin", label: "Origin" },
  { name: "destination", label: "Destination" },
] as const;

function parseForm(form: HTMLFormElement) {
  const raw = Object.fromEntries(new FormData(form));
  // Number("") is 0, which would silently accept an empty cost.
  const cost = raw.shipping_cost === "" ? NaN : Number(raw.shipping_cost);
  return shipmentInput.safeParse({ ...raw, shipping_cost: cost });
}

type Props = {
  shipment?: Shipment;
  onClose: () => void;
  onSaved: (shipment: Shipment) => void;
};

export function ShipmentForm({ shipment, onClose, onSaved }: Props) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = parseForm(form);

    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues)
        errors[issue.path[0] as keyof ShipmentInput] ??= issue.message;
      setFieldErrors(errors);
      setError("Please correct the highlighted fields.");
      const firstInvalid = Array.from(form.elements).find(
        (element) => (element as HTMLInputElement).name in errors,
      );
      (firstInvalid as HTMLElement | undefined)?.focus();
      return;
    }

    setFieldErrors({});
    setError("");
    setSaving(true);
    try {
      onSaved(
        shipment
          ? await sendJson<Shipment>("PUT", `/api/shipments/${shipment.id}`, result.data)
          : await sendJson<Shipment>("POST", "/api/shipments", result.data),
      );
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  const describe = (name: keyof ShipmentInput) => ({
    "aria-invalid": !!fieldErrors[name],
    "aria-describedby": fieldErrors[name] ? `${name}-error` : undefined,
  });
  const message = (name: keyof ShipmentInput) =>
    fieldErrors[name] && (
      <small className="field-error" id={`${name}-error`}>
        {fieldErrors[name]}
      </small>
    );

  return (
    <Modal title={shipment ? "Edit shipment" : "Create a shipment"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="muted">All fields are required except notes. Costs are in EUR.</p>
        <div className="form-grid">
          {textFields.map(({ name, label, ...field }) => (
            <label key={name}>
              {label}
              <input
                {...field}
                {...describe(name)}
                name={name}
                required
                autoComplete="off"
                maxLength={name === "tracking_number" ? 40 : 100}
                defaultValue={shipment?.[name]}
              />
              {message(name)}
            </label>
          ))}
          <label>
            Status
            <select name="status" defaultValue={shipment?.status ?? "pending"}>
              <StatusOptions />
            </select>
          </label>
          <label>
            Shipping cost (€)
            <input
              {...describe("shipping_cost")}
              name="shipping_cost"
              type="number"
              inputMode="decimal"
              required
              min={0}
              step="0.01"
              defaultValue={shipment?.shipping_cost}
            />
            {message("shipping_cost")}
          </label>
          <label>
            Estimated delivery
            <input
              {...describe("estimated_delivery")}
              name="estimated_delivery"
              type="date"
              required
              defaultValue={shipment?.estimated_delivery}
            />
            {message("estimated_delivery")}
          </label>
          <label className="full">
            Notes (optional)
            <textarea
              {...describe("notes")}
              name="notes"
              maxLength={2000}
              rows={3}
              defaultValue={shipment?.notes}
            />
            {message("notes")}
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
