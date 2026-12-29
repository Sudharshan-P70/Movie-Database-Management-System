import { useEffect, useRef, useState } from "react";
import * as api from "../api";

export default function ChangePassword({ onClose, onDone }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialog = useRef();
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  async function submit(e) {
    e.preventDefault();
    if (form.next !== form.confirm) return setError("New passwords do not match.");
    setSaving(true);
    try {
      await api.changePassword(form.current, form.next);
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const field = (name, label, autoComplete, minLength) => (
    <label className="wide">{label}
      <input type="password" value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        autoComplete={autoComplete} minLength={minLength} required />
    </label>
  );

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="password-title">
      <form onSubmit={submit}>
        <h2 id="password-title">Change password</h2>
        {field("current", "Current password", "current-password")}
        {field("next", "New password (6 characters or more)", "new-password", 6)}
        {field("confirm", "Confirm new password", "new-password")}
        {error && <p className="form-error wide" role="alert">{error}</p>}
        <div className="actions wide">
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary" disabled={saving}>Save password</button>
        </div>
      </form>
    </dialog>
  );
}
