import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, Mail, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { formatDateTime, formatRelative } from '../lib/format';
import { usePaginatedList, useResource } from './components/useResource';
import {
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Spinner,
  StatusPill,
  Toggle,
  useDebounced,
} from './components/ui';
import { PERMISSIONS } from './permissions';
import type { AdminUser, Role, UserStatus } from '../types/api';

interface FormState {
  name: string;
  email: string;
  password: string;
  role: string;
  status: UserStatus;
  department: string;
  country: string;
  jobTitle: string;
  phone: string;
  showInDirectory: boolean;
  mustChangePassword: boolean;
}

const EMPTY: FormState = {
  name: '',
  email: '',
  password: '',
  role: '',
  status: 'active',
  department: '',
  country: '',
  jobTitle: '',
  phone: '',
  showInDirectory: true,
  mustChangePassword: false,
};

function generateStrongPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%';
  const all = upper + lower + digits + symbols;
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);

  const chars = [
    upper[(bytes[0] ?? 0) % upper.length]!,
    lower[(bytes[1] ?? 0) % lower.length]!,
    digits[(bytes[2] ?? 0) % digits.length]!,
    symbols[(bytes[3] ?? 0) % symbols.length]!,
  ];
  for (let i = 4; i < length; i += 1) {
    chars.push(all[(bytes[i] ?? 0) % all.length]!);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = (bytes[i] ?? 0) % (i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

export function UsersPage() {
  const { can, user: currentUser } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounced(search);
  const list = usePaginatedList<AdminUser>('/users', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    status: status || undefined,
    role: roleFilter || undefined,
  });

  const roles = useResource<{ roles: Role[] }>('/roles', can(PERMISSIONS.ROLES_VIEW));

  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);

  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [resetMode, setResetMode] = useState<'link' | 'temp'>('link');
  const [resetResult, setResetResult] = useState<{
    resetUrl: string;
    expiresAt: string;
    emailed: boolean;
    mailConfigured: boolean;
  } | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [tempPassword, setTempPassword] = useState('');
  const [showTempPassword, setShowTempPassword] = useState(true);
  const [forceChangeOnLogin, setForceChangeOnLogin] = useState(true);

  const roleOptions = roles.data?.roles ?? [];

  function openCreate() {
    setForm({ ...EMPTY, role: roleOptions.find((r) => !r.isSuperAdmin)?._id ?? roleOptions[0]?._id ?? '' });
    setShowFormPassword(false);
    setFormError(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(entry: AdminUser) {
    setForm({
      name: entry.name,
      email: entry.email,
      password: '',
      role: entry.role?._id ?? '',
      status: entry.status,
      department: entry.department ?? '',
      country: entry.country ?? '',
      jobTitle: entry.jobTitle ?? '',
      phone: entry.phone ?? '',
      showInDirectory: entry.showInDirectory,
      mustChangePassword: entry.mustChangePassword,
    });
    setShowFormPassword(false);
    setFormError(null);
    setFieldError(null);
    setEditing(entry);
  }

  function openReset(entry: AdminUser) {
    setResetTarget(entry);
    setResetMode('link');
    setResetResult(null);
    setResetError(null);
    setCopiedLink(false);
    setTempPassword('');
    setShowTempPassword(true);
    setForceChangeOnLogin(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldError(null);
    try {
      if (creating) {
        await api.post('/users', form);
        toast.success(`${form.name} was created`);
      } else if (editing) {
        // Only send a password when one was typed, so an edit does not reset it.
        const { password, ...rest } = form;
        await api.put(`/users/${editing._id}`, password ? { ...rest, password } : rest);
        toast.success(`${form.name} was updated`);
      }
      setCreating(false);
      setEditing(null);
      list.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The user could not be saved'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSaving(false);
    }
  }

  async function generateResetLink(sendEmail: boolean) {
    if (!resetTarget) return;
    setResetBusy(true);
    setResetError(null);
    setCopiedLink(false);
    try {
      const data = await api.post<{
        resetUrl: string;
        expiresAt: string;
        emailed: boolean;
        mailConfigured: boolean;
      }>(`/users/${resetTarget._id}/reset-link`, { sendEmail });
      setResetResult(data);
      toast.success(data.emailed ? `Reset link emailed to ${resetTarget.email}` : 'One-time reset link generated');
    } catch (err) {
      setResetError(errorMessage(err, 'Could not generate a reset link'));
    } finally {
      setResetBusy(false);
    }
  }

  async function copyResetUrl() {
    if (!resetResult?.resetUrl) return;
    try {
      await navigator.clipboard.writeText(resetResult.resetUrl);
      setCopiedLink(true);
      toast.success('Reset link copied to clipboard');
    } catch {
      toast.error('Copy failed — select and copy the link manually');
    }
  }

  async function saveTempPassword(event: React.FormEvent) {
    event.preventDefault();
    if (!resetTarget) return;
    setResetBusy(true);
    setResetError(null);
    try {
      await api.put(`/users/${resetTarget._id}`, {
        password: tempPassword,
        mustChangePassword: forceChangeOnLogin,
      });
      toast.success(`Password updated for ${resetTarget.name}`);
      setResetTarget(null);
      list.reload();
    } catch (err) {
      setResetError(errorMessage(err, 'Could not update the password'));
    } finally {
      setResetBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/users/${deleting._id}`);
      toast.success(`${deleting.name} was deleted`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The user could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = creating || Boolean(editing);

  return (
    <>
      <PageHeader
        eyebrow="PEOPLE"
        title="User Master"
        description="Accounts, roles, directory profiles, and password resets."
        actions={
          can(PERMISSIONS.USERS_CREATE) ? (
            <button className="primary" onClick={openCreate} disabled={roleOptions.length === 0}>
              <Plus size={15} /> New user
            </button>
          ) : null
        }
      />

      <div className="admin-filters">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search name, email, department…"
          label="Search users"
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(event) => {
            setRoleFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          {roleOptions.map((role) => (
            <option key={role._id} value={role._id}>
              {role.name}
            </option>
          ))}
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading users…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="No users found" description="Adjust your filters, or create the first account." />
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Department</th>
                <th>Last sign-in</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((entry) => {
                const canResetEntry =
                  can(PERMISSIONS.USERS_EDIT) && (!entry.role?.isSuperAdmin || Boolean(currentUser?.role.isSuperAdmin));
                return (
                  <tr key={entry._id}>
                    <td>
                      <strong>{entry.name}</strong>
                      <small>{entry.email}</small>
                      {entry.passwordResetRequestedAt && (
                        <small className="reset-requested-note">
                          Password reset requested {formatRelative(entry.passwordResetRequestedAt)}
                        </small>
                      )}
                    </td>
                    <td>{entry.role?.name ?? '—'}</td>
                    <td>
                      <StatusPill status={entry.status} />
                    </td>
                    <td>
                      {entry.department || '—'}
                      {entry.country && <small>{entry.country}</small>}
                    </td>
                    <td>{entry.lastLoginAt ? formatDateTime(entry.lastLoginAt) : 'Never'}</td>
                    <td className="row-actions">
                      {canResetEntry && (
                        <button
                          className="icon-button"
                          aria-label={`Reset password for ${entry.name}`}
                          title="Reset password or generate reset link"
                          onClick={() => openReset(entry)}
                        >
                          <KeyRound size={15} />
                        </button>
                      )}
                      {can(PERMISSIONS.USERS_EDIT) && (
                        <button className="icon-button" aria-label={`Edit ${entry.name}`} onClick={() => openEdit(entry)}>
                          <Pencil size={15} />
                        </button>
                      )}
                      {can(PERMISSIONS.USERS_DELETE) && entry._id !== currentUser?.id && (
                        <button
                          className="icon-button danger-ghost"
                          aria-label={`Delete ${entry.name}`}
                          onClick={() => setDeleting(entry)}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {list.data && (
        <Pagination
          page={list.data.page}
          totalPages={list.data.totalPages}
          total={list.data.total}
          onChange={setPage}
          busy={list.loading}
        />
      )}

      {dialogOpen && (
        <Dialog
          title={creating ? 'New user' : `Edit ${editing?.name}`}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          footer={
            <>
              <button
                className="ghost"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                disabled={saving}
              >
                Cancel
              </button>
              <button className="primary" type="submit" form="user-form" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : null} {creating ? 'Create user' : 'Save changes'}
              </button>
            </>
          }
        >
          <form id="user-form" onSubmit={save} className="form-grid">
            <Field label="Full name" required error={fieldError === 'name' ? formError ?? undefined : undefined}>
              <input
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                minLength={2}
              />
            </Field>

            <Field label="Email address" required error={fieldError === 'email' ? formError ?? undefined : undefined}>
              <input
                type="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>

            <Field
              label={creating ? 'Password' : 'New password'}
              required={creating}
              htmlFor="user-form-password"
              hint="At least 10 characters with an uppercase letter, a lowercase letter and a number."
              error={fieldError === 'password' ? formError ?? undefined : undefined}
            >
              <div className="field-with-button">
                <input
                  id="user-form-password"
                  type={showFormPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required={creating}
                  placeholder={creating ? '' : 'Leave blank to keep the current password'}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                />
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setShowFormPassword(!showFormPassword)}
                  aria-label={showFormPassword ? 'Hide password' : 'Show password'}
                >
                  {showFormPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setForm({ ...form, password: generateStrongPassword() });
                    setShowFormPassword(true);
                  }}
                >
                  <RefreshCw size={14} /> Generate
                </button>
              </div>
            </Field>

            <Field label="Role" required hint="Determines every permission this account has.">
              <select required value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                <option value="">Select a role…</option>
                {roleOptions.map((role) => (
                  <option key={role._id} value={role._id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Status">
              <select
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value as UserStatus })}
                disabled={!creating && editing?._id === currentUser?.id}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </Field>

            <Field label="Job title">
              <input value={form.jobTitle} onChange={(event) => setForm({ ...form, jobTitle: event.target.value })} />
            </Field>

            <Field label="Department">
              <input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} />
            </Field>

            <Field label="Country">
              <input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} />
            </Field>

            <Field label="Phone">
              <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </Field>

            <div className="form-row-toggles">
              <span className="toggle-row">
                <Toggle
                  checked={form.showInDirectory}
                  onChange={(value) => setForm({ ...form, showInDirectory: value })}
                  label="Show in the portal people directory"
                />
                <span>Show in the portal people directory</span>
              </span>
              <span className="toggle-row">
                <Toggle
                  checked={form.mustChangePassword}
                  onChange={(value) => setForm({ ...form, mustChangePassword: value })}
                  label="Require a password change at next sign-in"
                />
                <span>Require a password change at next sign-in</span>
              </span>
            </div>

            {formError && !fieldError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
          </form>
        </Dialog>
      )}

      {resetTarget && (
        <Dialog
          title={`Reset password — ${resetTarget.name}`}
          onClose={() => setResetTarget(null)}
          footer={
            <>
              <button className="ghost" onClick={() => setResetTarget(null)} disabled={resetBusy}>
                Close
              </button>
              {resetMode === 'link' ? (
                <button
                  type="button"
                  className="primary"
                  disabled={resetBusy || resetTarget.status !== 'active'}
                  onClick={() => void generateResetLink(true)}
                >
                  {resetBusy ? <Loader2 size={15} className="spin" /> : <Mail size={15} />} Generate reset link
                </button>
              ) : (
                <button className="primary" type="submit" form="user-reset-form" disabled={resetBusy}>
                  {resetBusy ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />} Set temporary password
                </button>
              )}
            </>
          }
        >
          <p className="admin-muted" style={{ marginTop: 0 }}>
            {resetTarget.email}
            {resetTarget.passwordResetRequestedAt
              ? ` · requested reset ${formatRelative(resetTarget.passwordResetRequestedAt)}`
              : ''}
          </p>

          <div className="tab-row" role="tablist" aria-label="Password reset method">
            <button
              type="button"
              role="tab"
              aria-selected={resetMode === 'link'}
              className={resetMode === 'link' ? 'tag-option selected' : 'tag-option'}
              onClick={() => {
                setResetMode('link');
                setResetError(null);
              }}
            >
              One-time reset link
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={resetMode === 'temp'}
              className={resetMode === 'temp' ? 'tag-option selected' : 'tag-option'}
              onClick={() => {
                setResetMode('temp');
                setResetError(null);
              }}
            >
              Temporary password
            </button>
          </div>

          {resetMode === 'link' ? (
            <div className="reset-link-panel">
              {resetTarget.status !== 'active' ? (
                <p className="form-error" role="alert">
                  Activate this account before issuing a password reset link.
                </p>
              ) : (
                <p className="admin-muted">
                  Generates a one-time reset link (and emails it automatically if SMTP is configured).
                </p>
              )}
              {resetResult && (
                <div className="reset-link-box">
                  <div className="field-with-button">
                    <input
                      readOnly
                      value={resetResult.resetUrl}
                      aria-label="Generated password reset link"
                      onFocus={(event) => event.target.select()}
                    />
                    <button type="button" className="ghost" onClick={() => void copyResetUrl()}>
                      {copiedLink ? <Check size={15} /> : <Copy size={15} />} {copiedLink ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <small className="admin-muted">
                    {resetResult.emailed
                      ? `Email sent to ${resetTarget.email}. `
                      : resetResult.mailConfigured
                        ? 'Email delivery failed; share this link manually. '
                        : 'SMTP is not configured; share this link with the user. '}
                    Expires {formatDateTime(resetResult.expiresAt)}.
                  </small>
                </div>
              )}
            </div>
          ) : (
            <form id="user-reset-form" onSubmit={saveTempPassword} className="form-grid">
              <Field
                label="Temporary password"
                required
                htmlFor="user-temp-password"
                hint="At least 10 characters with an uppercase letter, a lowercase letter and a number."
              >
                <div className="field-with-button">
                  <input
                    id="user-temp-password"
                    type={showTempPassword ? 'text' : 'password'}
                    required
                    minLength={10}
                    autoComplete="new-password"
                    value={tempPassword}
                    onChange={(event) => setTempPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => setShowTempPassword(!showTempPassword)}
                    aria-label={showTempPassword ? 'Hide password' : 'Show password'}
                  >
                    {showTempPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => {
                      setTempPassword(generateStrongPassword());
                      setShowTempPassword(true);
                    }}
                  >
                    <RefreshCw size={14} /> Generate
                  </button>
                </div>
              </Field>
              <div className="form-row-toggles">
                <span className="toggle-row">
                  <Toggle
                    checked={forceChangeOnLogin}
                    onChange={setForceChangeOnLogin}
                    label="Require a password change at next sign-in"
                  />
                  <span>Require a password change at next sign-in</span>
                </span>
              </div>
            </form>
          )}

          {resetError && (
            <p className="form-error" role="alert">
              {resetError}
            </p>
          )}
        </Dialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete user"
          message={
            <>
              <strong>{deleting.name}</strong> ({deleting.email}) will be removed permanently. Content they
              authored stays, but is no longer attributed to an active account.
            </>
          }
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleting(null)}
          busy={busy}
        />
      )}
    </>
  );
}
