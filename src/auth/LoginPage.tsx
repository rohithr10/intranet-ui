import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { ApiError, errorMessage } from '../lib/api';

/** Sign-in screen, styled with the portal's own design tokens. */
export function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from ?? '/admin';

  // Already signed in (or just signed in): go where they were headed.
  useEffect(() => {
    if (!loading && user) navigate(from, { replace: true });
  }, [user, loading, from, navigate]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldError(null);
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not sign in'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="mark" aria-hidden="true">
            ≋
          </span>
          <span>
            urbaser<span className="brand-plus"> connect</span>
          </span>
        </div>

        <h1>Sign in</h1>
        <p className="auth-intro">Use your work account to reach the administration dashboard.</p>

        <form onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>Email address</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={fieldError === 'email' || undefined}
              placeholder="you@company.com"
            />
          </label>

          <label className="field">
            <span>Password</span>
            <span className="field-with-button">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={fieldError === 'password' || undefined}
                placeholder="••••••••••"
              />
              <button
                type="button"
                className="ghost-button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="primary auth-submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={16} className="spin" /> Signing in…
              </>
            ) : (
              <>
                <LogIn size={16} /> Sign in
              </>
            )}
          </button>
        </form>

        <div className="auth-footer">
          <Link to="/">
            Back to the portal <ArrowRight size={14} />
          </Link>
          <span className="auth-secure">
            <ShieldCheck size={14} /> Session cookies are httpOnly
          </span>
        </div>
      </div>
    </div>
  );
}
