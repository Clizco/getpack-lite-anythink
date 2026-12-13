import { useState, type FormEvent } from "react";
import { sendJson } from "@/lib/client/api";
import { Modal } from "./modal";

type Props = { onClose: () => void; onSignedIn: () => void };

export function SignInDialog({ onClose, onSignedIn }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      await sendJson("POST", "/api/session", { password });
      onSignedIn();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Operator sign in" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted">Sign in to create and update shipments. Viewing needs no account.</p>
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
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
        <footer>
          <button className="button primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
