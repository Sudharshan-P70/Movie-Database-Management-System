import { useState } from "react";
import * as api from "../api";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (creating && password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      onLogin(await (creating ? api.register(username, email, password) : api.login(username, password)));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        <span className="brand">MovieDB</span>
        <h1>{creating ? "Create account" : "Sign in"}</h1>
        <label>{creating ? "Username" : "Username or email"}
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required autoFocus />
        </label>
        {creating && (
          <label>Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={50} required />
          </label>
        )}
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={creating ? "new-password" : "current-password"} minLength={creating ? 6 : undefined} required />
        </label>
        {creating && (
          <label>Confirm password
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </label>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{creating ? "Create account" : "Sign in"}</button>
        <button type="button" className="secondary" disabled={busy}
          onClick={() => { setCreating(!creating); setError(""); setPassword(""); setConfirm(""); }}>
          {creating ? "I already have an account" : "Create a new account"}
        </button>
      </form>
    </main>
  );
}
