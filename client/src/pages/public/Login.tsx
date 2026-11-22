import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "../../api/client";
import { Alert, Field, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { homePath } from "../../utils/roles";
import "./login.css";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!email.trim()) next.email = "Enter your email address";
    if (!password) next.password = "Enter your password";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      navigate(from ?? homePath(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setErrors(err.fieldErrors);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page login-page">
      <div className="login-layout">
        <aside className="login-brand-panel">
          <Link to="/" className="login-college-brand" aria-label="Meridian College of Technology home">
<svg
              width={44}
              height={44}
              viewBox="0 0 48 48"
              role="img"
              aria-label="Meridian College of Technology emblem"
              className="crest"
            >
              <path d="M24 3 42 9v14c0 11-7.6 18.4-18 22C13.6 41.4 6 34 6 23V9z" fill="var(--lp-navy)" />
              <path d="M24 3 42 9v14c0 11-7.6 18.4-18 22C13.6 41.4 6 34 6 23V9z" fill="none" stroke="var(--lp-gold)" strokeWidth="2" />
              <path d="M14 32V16l10 11 10-11v16" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="24" cy="12" r="2" fill="var(--lp-gold)" />
            </svg>
            <span className="login-college-name">
              <strong>Meridian College of Technology</strong>
              <span>Mumbai · Queue Portal</span>
            </span>
          </Link>
          <div className="login-brand-copy">
            <span className="login-brand-eyebrow">WELCOME TO MERIDIAN</span>
            <h2>Your college services, all in one place.</h2>
            <p>Book your token, track queue updates and access college services through the MyTurn student and staff portal.</p>
          </div>
          <div className="login-brand-footer">
            <span className="login-brand-dot" />
            <span>MERIDIAN COLLEGE OF TECHNOLOGY</span>
          </div>
        </aside>

        <main className="login-card">
          <div className="login-heading">
            <span className="login-heading-label">MERIDIAN COLLEGE OF TECHNOLOGY</span>
            <h1>Student &amp; Staff Portal</h1>
            <p className="auth-sub">Sign in to access your college services.</p>
          </div>

          <form className="form login-form" onSubmit={onSubmit} noValidate>
            {formError && <Alert>{formError}</Alert>}
            <Field label="Email address" htmlFor="email" error={errors.email}>
              <input id="email" className="input" type="email" autoComplete="email"
                placeholder="Enter your college email" value={email}
                onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
            </Field>
            <Field label="Password" htmlFor="password" error={errors.password}>
              <div className="login-password-wrap">
                <input id="password" className="input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password" placeholder="Enter your password"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!errors.password} />
                <button type="button" className="login-password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>
            <button className="btn btn-primary btn-lg login-submit" type="submit" disabled={busy}>
              {busy ? <Spinner label="Signing in" /> : "Sign in"}
            </button>
          </form>

          <p className="auth-foot login-foot">
            New student? <Link to="/register">Create an account</Link>
          </p>
          <p className="login-access-note">
            Secure portal access for authorised students, staff and administrators.
          </p>
        </main>
      </div>
    </div>
  );
}


