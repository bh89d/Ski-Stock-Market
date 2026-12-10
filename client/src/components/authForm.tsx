import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginUser, registerUser } from "../api/api";

export function AuthForm({ signup = false }: { signup?: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const location = useLocation();
  const registered = !signup && location.state?.registered === true;
  const navigate = useNavigate();
  return <main className="auth-page">
    <p className="eyebrow">{signup ? "YOUR FIRST MOVE" : "BACK IN THE GAME"}</p>
    <h1>{signup ? "Take your place." : "Welcome back."}</h1>
    <p className="standfirst">{signup ? "Start with 1,000 game credits. A few good decisions could change everything." : "Your next move is waiting."}</p>
    {registered && <p role="status" className="auth-success">Account created. Sign in below to start playing.</p>}
    <form onSubmit={async event => {
      event.preventDefault();
      if (submitting.current) return;
      const values = new FormData(event.currentTarget);
      const username = String(values.get("username")).trim();
      const password = String(values.get("password"));
      setError("");
      if (signup && password !== values.get("confirm")) { setError("Your passwords don't match."); return; }
      if (!username) { setError("Enter a username, not just spaces."); return; }
      if (signup && new TextEncoder().encode(password).length > 72) { setError("Please use a shorter password (up to 72 UTF-8 bytes)."); return; }
      submitting.current = true;
      setBusy(true);
      try {
        if (signup) {
          await registerUser({ username, password, email: String(values.get("email")).trim().toLowerCase() });
          navigate("/home/signin", {replace:true,state:{registered:true,username}});
        } else {
          const result = await loginUser({ username, password });
          localStorage.setItem("token", result.token);
          navigate("/home");
        }
      } catch (err) {
        const failure=err as {response?:{data?:{error?:unknown};status?:number}};
        const detail=failure.response?.data?.error;
        setError(typeof detail==='string'?detail:!failure.response
          ? signup?"Couldn't confirm signup. The server may be waking up. If you already submitted, try signing in before retrying.":"Couldn't reach the server. Please try again in a moment."
          :"We couldn't complete this request. Please try again shortly.");
      }
      finally { submitting.current=false;setBusy(false); }
    }}>
      <label>Username<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={registered?location.state?.username:''} required /></label>
      {signup && <label>Email<input name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required /></label>}
      <label>Password<input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required /></label>
      {signup && <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required /></label>}
      {error && <p role="alert" className="auth-error">{error}{signup&&<Link to="/home/signin">Already registered? Sign in</Link>}</p>}
      <button disabled={busy} type="submit">{busy ? "One moment..." : signup ? "Join the game" : "Let's play"}</button>
    </form>
    <footer>{signup ? "Already playing? " : "New here? "}<Link to={signup ? "/home/signin" : "/home/register"}>{signup ? "Sign in" : "Join the game"}</Link></footer>
  </main>;
}
