import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';

/** Completes a forgot-password or admin-issued one-time reset link. */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token.trim()) {
      setError('A reset token is required. Open the link from your email or administrator.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two new passwords do not match');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.post(
        '/auth/reset-password',
        { token: token.trim(), newPassword },
        { skipRefresh: true },
      );
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, 'Could not reset password'));
      if (err instanceof ApiError && err.details) {
        const issues = err.details as { field: string; message: string }[];
        if (Array.isArray(issues) && issues[0]) setError(issues[0].message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img className="brand-logo" src="/logo.webp" alt="Urbaser Sumeet" />
        </div>

        <h1>Reset password</h1>

        {done ? (
          <>
            <p className="auth-intro">Your password has been updated and older sessions were signed out.</p>
            <div className="auth-success" role="status">
              <p>You can now sign in with your new password.</p>
            </div>
            <Link className="primary auth-submit" to="/login" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 42, borderRadius: 7, background: 'var(--accent)', color: '#10200f', fontWeight: 500, fontSize: 14 }}>
              Go to sign in <ArrowRight size={15} />
            </Link>
          </>
        ) : (
          <>
            <p className="auth-intro">Choose a new password for your account.</p>
            <form onSubmit={onSubmit}>
              {!initialToken && (
                <label className="field">
                  <span>Reset token</span>
                  <input
                    required
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    placeholder="Paste the token from your reset link"
                  />
                </label>
              )}

              <div className="field">
                <label htmlFor="reset-new-password">New password</label>
                <div className="field-with-button">
                  <input
                    id="reset-new-password"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={10}
                    autoFocus={Boolean(initialToken)}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="••••••••••"
                  />
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => setShowNew(!showNew)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  >
                    {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <small>At least 10 characters with an uppercase letter, a lowercase letter and a number.</small>
              </div>

              <div className="field">
                <label htmlFor="reset-confirm-password">Confirm new password</label>
                <div className="field-with-button">
                  <input
                    id="reset-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="••••••••••"
                  />
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    aria-label={showConfirm ? 'Hide confirmed password' : 'Show confirmed password'}
                  >
                    {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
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
                    <Loader2 size={16} className="spin" /> Updating…
                  </>
                ) : (
                  <>
                    <KeyRound size={16} /> Reset password
                  </>
                )}
              </button>
            </form>

            <div className="auth-sublinks">
              <Link className="link-button" to="/login">
                <ArrowLeft size={13} /> Back to sign in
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
