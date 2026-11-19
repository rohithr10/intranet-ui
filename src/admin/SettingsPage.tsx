import React, { useState } from 'react';
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { formatDateTime } from '../lib/format';
import { Field, PageHeader } from './components/ui';
import { PERMISSIONS } from './permissions';

/**
 * Settings. Account self-service plus a read-only view of the effective
 * permissions, which is the quickest answer to "why can't I do X?".
 */
export function SettingsPage() {
  const { user, can, refresh } = useAuth();
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('The two new passwords do not match');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      toast.success('Your password was changed. Other sessions have been signed out.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refresh();
    } catch (err) {
      setError(errorMessage(err, 'The password could not be changed'));
      if (err instanceof ApiError && err.details) {
        const issues = err.details as { field: string; message: string }[];
        if (Array.isArray(issues) && issues[0]) setError(issues[0].message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="SYSTEM"
        title="Settings"
        description="Your account, and what your role allows."
      />

      <div className="admin-columns">
        <section className="admin-panel">
          <header>
            <h2>
              <ShieldCheck size={16} /> Your account
            </h2>
          </header>
          <dl className="detail-list">
            <div>
              <dt>Name</dt>
              <dd>{user?.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>
                {user?.role.name} <code>{user?.role.key}</code>
              </dd>
            </div>
            <div>
              <dt>Last sign-in</dt>
              <dd>{user?.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'This session'}</dd>
            </div>
            <div>
              <dt>Permissions</dt>
              <dd>{user?.role.isSuperAdmin ? 'All (super admin)' : `${user?.permissions.length ?? 0} granted`}</dd>
            </div>
          </dl>

          {can(PERMISSIONS.SETTINGS_MANAGE) && (
            <p className="admin-muted">
              System-wide configuration lives in Application Options; server secrets stay in environment
              variables and are never editable here.
            </p>
          )}
        </section>

        <section className="admin-panel">
          <header>
            <h2>
              <KeyRound size={16} /> Change your password
            </h2>
          </header>
          <form onSubmit={changePassword} className="form-grid">
            <Field label="Current password" required>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </Field>
            <Field
              label="New password"
              required
              hint="At least 10 characters with an uppercase letter, a lowercase letter and a number."
            >
              <input
                type="password"
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </Field>
            <Field label="Confirm new password" required>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary" type="submit" disabled={saving}>
              {saving ? <Loader2 size={15} className="spin" /> : null} Change password
            </button>
            <p className="admin-muted">Changing your password signs out every other session immediately.</p>
          </form>
        </section>
      </div>

      <section className="admin-panel">
        <header>
          <h2>Effective permissions</h2>
          <span className="admin-muted">{user?.permissions.length ?? 0}</span>
        </header>
        <div className="permission-chips">
          {(user?.permissions ?? []).sort().map((permission) => (
            <code key={permission}>{permission}</code>
          ))}
          {(user?.permissions ?? []).length === 0 && <p className="admin-muted">No permissions granted.</p>}
        </div>
      </section>
    </>
  );
}
