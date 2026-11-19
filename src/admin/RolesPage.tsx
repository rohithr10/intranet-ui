import React, { useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useResource } from './components/useResource';
import {
  ConfirmDialog,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  Spinner,
} from './components/ui';
import { PERMISSIONS } from './permissions';
import type { PermissionGroup, Role } from '../types/api';

/**
 * Role Management. A role is a named permission set; assigning permissions here
 * is what changes what its users can do, immediately — the API bumps their
 * token version so existing sessions pick up the new set on the next request.
 */
export function RolesPage() {
  const { can, user } = useAuth();
  const toast = useToast();

  const roles = useResource<{ roles: Role[] }>('/roles');
  const permissions = useResource<{ groups: PermissionGroup[] }>(
    '/permissions',
    can(PERMISSIONS.PERMISSIONS_VIEW),
  );

  const [editing, setEditing] = useState<Role | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [busy, setBusy] = useState(false);

  const groups = permissions.data?.groups ?? [];

  /** Permissions the signed-in user may grant — you cannot give away more than
   *  you hold unless you are a super admin. */
  const grantable = useMemo(() => {
    if (user?.role.isSuperAdmin) return null;
    return new Set(user?.permissions ?? []);
  }, [user]);

  function openCreate() {
    setName('');
    setKey('');
    setDescription('');
    setSelected(new Set());
    setFormError(null);
    setCreating(true);
  }

  function openEdit(role: Role) {
    setName(role.name);
    setKey(role.key);
    setDescription(role.description);
    setSelected(new Set(role.permissions));
    setFormError(null);
    setEditing(role);
  }

  function toggle(permission: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return next;
    });
  }

  function toggleGroup(group: PermissionGroup, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const item of group.items) {
        if (grantable && !grantable.has(item.key)) continue;
        if (on) next.add(item.key);
        else next.delete(item.key);
      }
      return next;
    });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = { name, description, permissions: [...selected], ...(key ? { key } : {}) };
      if (creating) {
        await api.post('/roles', payload);
        toast.success(`Role ${name} was created`);
      } else if (editing) {
        await api.put(`/roles/${editing._id}`, payload);
        toast.success(`Role ${name} was updated`);
      }
      setCreating(false);
      setEditing(null);
      roles.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The role could not be saved'));
      if (err instanceof ApiError && err.details) {
        const beyond = (err.details as { beyond?: string[] }).beyond;
        if (beyond?.length) setFormError(`${errorMessage(err)}: ${beyond.join(', ')}`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/roles/${deleting._id}`);
      toast.success(`Role ${deleting.name} was deleted`);
      setDeleting(null);
      roles.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The role could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  if (roles.loading && !roles.data) return <Spinner label="Loading roles…" />;
  if (roles.error) return <ErrorState message={roles.error} onRetry={roles.reload} />;

  const dialogOpen = creating || Boolean(editing);
  const editingSystemSuperAdmin = Boolean(editing?.isSuperAdmin);

  return (
    <>
      <PageHeader
        eyebrow="ACCESS"
        title="Role Management"
        description="Roles bundle permissions. Changing a role takes effect for its users on their next request."
        actions={
          can(PERMISSIONS.ROLES_CREATE) ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> New role
            </button>
          ) : null
        }
      />

      <div className="role-grid">
        {roles.data?.roles.map((role) => (
          <article className="role-card" key={role._id}>
            <header>
              <h2>
                {role.isSuperAdmin && <ShieldCheck size={16} />} {role.name}
              </h2>
              <code>{role.key}</code>
            </header>
            <p>{role.description || 'No description.'}</p>
            <dl>
              <div>
                <dt>Permissions</dt>
                <dd>{role.isSuperAdmin ? 'All' : role.permissions.length}</dd>
              </div>
              <div>
                <dt>Users</dt>
                <dd>{role.userCount}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{role.isSystem ? 'System' : 'Custom'}</dd>
              </div>
            </dl>
            <footer>
              {can(PERMISSIONS.ROLES_EDIT) && !role.isSuperAdmin && (
                <button className="ghost" onClick={() => openEdit(role)}>
                  <Pencil size={14} /> Edit permissions
                </button>
              )}
              {can(PERMISSIONS.ROLES_DELETE) && !role.isSystem && (
                <button className="ghost danger-ghost" onClick={() => setDeleting(role)}>
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </footer>
          </article>
        ))}
      </div>

      {dialogOpen && (
        <Dialog
          wide
          title={creating ? 'New role' : `Edit ${editing?.name}`}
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
              <button className="primary" type="submit" form="role-form" disabled={saving || editingSystemSuperAdmin}>
                {saving ? <Loader2 size={15} className="spin" /> : null} {creating ? 'Create role' : 'Save role'}
              </button>
            </>
          }
        >
          <form id="role-form" onSubmit={save}>
            <div className="form-grid">
              <Field label="Role name" required>
                <input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field label="Key" hint="Lowercase identifier used in the API. Generated from the name if left blank.">
                <input
                  value={key}
                  onChange={(event) => setKey(event.target.value)}
                  disabled={Boolean(editing?.isSystem)}
                  pattern="[a-z0-9-]+"
                />
              </Field>
            </div>
            <Field label="Description">
              <textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
            </Field>

            <p className="admin-muted">
              {selected.size} permission{selected.size === 1 ? '' : 's'} selected.
              {grantable && ' You can only grant permissions you hold yourself.'}
            </p>

            {permissions.loading && <Spinner label="Loading permissions…" />}

            <div className="permission-groups">
              {groups.map((group) => {
                const selectable = group.items.filter((item) => !grantable || grantable.has(item.key));
                const allOn = selectable.length > 0 && selectable.every((item) => selected.has(item.key));
                return (
                  <fieldset key={group.group}>
                    <legend>
                      {group.group}
                      {selectable.length > 0 && (
                        <button type="button" className="link-button" onClick={() => toggleGroup(group, !allOn)}>
                          {allOn ? 'Clear all' : 'Select all'}
                        </button>
                      )}
                    </legend>
                    {group.items.map((item) => {
                      const locked = Boolean(grantable && !grantable.has(item.key));
                      return (
                        <label key={item.key} className={locked ? 'permission locked' : 'permission'}>
                          <input
                            type="checkbox"
                            checked={selected.has(item.key)}
                            disabled={locked}
                            onChange={() => toggle(item.key)}
                          />
                          <span>
                            <code>{item.key}</code>
                            <small>{item.description}</small>
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                );
              })}
            </div>

            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
          </form>
        </Dialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete role"
          message={
            <>
              <strong>{deleting.name}</strong> will be deleted. Roles still assigned to a user cannot be
              removed — reassign those accounts first.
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
