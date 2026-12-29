import { useEffect, useRef, useState } from "react";
import * as api from "../api";

const empty = { title: "", release_date: "", duration: "", language: "", country: "", description: "", image: null };

export default function AddMovie({ onClose, onAdded }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialog = useRef();
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.addMovie(form);
      onAdded(form.title.trim());
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="add-title">
      <form onSubmit={submit}>
        <h2 id="add-title">Add movie</h2>
        <label className="wide">Title<input value={form.title} onChange={set("title")} required autoFocus /></label>
        <label>Release date<input type="date" value={form.release_date} onChange={set("release_date")} required /></label>
        <label>Length in minutes<input type="number" min="1" value={form.duration} onChange={set("duration")} required /></label>
        <label>Language<input value={form.language} onChange={set("language")} required /></label>
        <label>Country<input value={form.country} onChange={set("country")} required /></label>
        <label className="wide">Description (optional)<textarea rows="3" value={form.description} onChange={set("description")} /></label>
        <label className="wide">Image (optional, under 3 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setForm({ ...form, image: e.target.files[0] ?? null })} />
        </label>
        {error && <p className="form-error wide" role="alert">{error}</p>}
        <div className="actions wide">
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary" disabled={saving}>Add movie</button>
        </div>
      </form>
    </dialog>
  );
}
