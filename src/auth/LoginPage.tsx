import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Loader2, LogIn, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { api, ApiError, errorMessage } from '../lib/api';

/** Sign-in and forgot-password screen, styled with the portal's design tokens. */
export function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<{ delivery: 'email' | 'admin'; message: string } | null>(null);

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

  async function onForgotSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldError(null);
    setForgotNotice(null);
    try {
      const data = await api.post<{ delivery: 'email' | 'admin' }>(
        '/auth/forgot-password',
        { email },
        { skipRefresh: true },
      );
      setForgotNotice({
        delivery: data.delivery,
        message:
          data.delivery === 'email'
            ? 'If an active account exists for that email, a password reset link has been sent to your inbox.'
            : 'Your reset request has been recorded. Email delivery is not configured here — contact an administrator to generate your one-time reset link in User Master.',
      });
    } catch (err) {
      setError(errorMessage(err, 'Could not submit reset request'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(next: 'login' | 'forgot') {
    setMode(next);
    setError(null);
    setFieldError(null);
    setForgotNotice(null);
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img className="brand-logo" src="/logo.webp" alt="Urbaser Sumeet" />
        </div>

        {mode === 'login' ? (
          <>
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

              <div className="field">
                <div className="field-header-row">
                  <label htmlFor="login-password">Password</label>
                  <button type="button" className="link-button" onClick={() => switchMode('forgot')}>
                    Forgot password?
                  </button>
                </div>
                <div className="field-with-button">
                  <input
                    id="login-password"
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
                </div>
              </div>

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
          </>
        ) : (
          <>
            <h1>Forgot password</h1>
            <p className="auth-intro">Enter your work email address to request a password reset.</p>

            <form onSubmit={onForgotSubmit}>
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

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              {forgotNotice && (
                <div className="auth-success" role="status">
                  <p>{forgotNotice.message}</p>
                </div>
              )}

              <button type="submit" className="primary auth-submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={16} className="spin" /> Submitting…
                  </>
                ) : (
                  <>
                    <Mail size={16} /> Request password reset
                  </>
                )}
              </button>
            </form>

            <div className="auth-sublinks">
              <button type="button" className="link-button" onClick={() => switchMode('login')}>
                <ArrowLeft size={13} /> Back to sign in
              </button>
              <Link className="link-button" to="/reset-password">
                <KeyRound size={13} /> Have a reset token?
              </Link>
            </div>
          </>
        )}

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
