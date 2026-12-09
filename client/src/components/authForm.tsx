import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser, registerUser } from "../api/api";

export function AuthForm({ signup = false }: { signup?: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  return <main className="auth-page">
    <p className="eyebrow">{signup ? "YOUR FIRST MOVE" : "BACK IN THE GAME"}</p>
    <h1>{signup ? "Take your place." : "Welcome back."}</h1>
    <p className="standfirst">{signup ? "Start with 1,000 game credits. A few good decisions could change everything." : "Your next move is waiting."}</p>
    <form onSubmit={async event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const username = String(values.get("username"));
      const password = String(values.get("password"));
      setError("");
      if (signup && password !== values.get("confirm")) { setError("Your passwords don't match."); return; }
      setBusy(true);
      try {
        if (signup) {
          await registerUser({ username, password, email: String(values.get("email")) });
          navigate("/home/signin");
        } else {
          const result = await loginUser({ username, password });
          localStorage.setItem("token", result.token);
          navigate("/home");
        }
      } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong. Please try again."); }
      finally { setBusy(false); }
    }}>
      <label>Username<input name="username" autoComplete="username" required /></label>
      {signup && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
      <label>Password<input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required /></label>
      {signup && <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required /></label>}
      {error && <p role="alert" className="text-red-500">{error}</p>}
      <button disabled={busy} type="submit">{busy ? "One moment..." : signup ? "Join the game" : "Let's play"}</button>
    </form>
    <footer>{signup ? "Already playing? " : "New here? "}<Link to={signup ? "/home/signin" : "/home/register"}>{signup ? "Sign in" : "Join the game"}</Link></footer>
  </main>;
}
