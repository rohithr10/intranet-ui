import React, { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { formatDateTime } from '../lib/format';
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
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);

  const roleOptions = roles.data?.roles ?? [];

  function openCreate() {
    setForm({ ...EMPTY, role: roleOptions.find((r) => !r.isSuperAdmin)?._id ?? roleOptions[0]?._id ?? '' });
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
    setFormError(null);
    setFieldError(null);
    setEditing(entry);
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
        title="User Management"
        description="Accounts, roles and access. Users shown in the portal directory are managed here too."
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
              {list.data?.items.map((entry) => (
                <tr key={entry._id}>
                  <td>
                    <strong>{entry.name}</strong>
                    <small>{entry.email}</small>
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
              ))}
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
              hint="At least 10 characters with an uppercase letter, a lowercase letter and a number."
              error={fieldError === 'password' ? formError ?? undefined : undefined}
            >
              <input
                type="password"
                autoComplete="new-password"
                required={creating}
                placeholder={creating ? '' : 'Leave blank to keep the current password'}
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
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
