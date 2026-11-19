import React, { useState } from 'react';
import { ExternalLink, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { resolveIcon, ICON_NAMES } from '../lib/icons';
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
import type { Role, Service, ServiceStatus, ServiceVisibility } from '../types/api';

interface FormState {
  name: string;
  key: string;
  description: string;
  icon: string;
  category: string;
  tab: string;
  url: string;
  status: ServiceStatus;
  visibility: ServiceVisibility;
  roles: string[];
  configText: string;
  order: number;
}

const EMPTY: FormState = {
  name: '',
  key: '',
  description: '',
  icon: 'LayoutGrid',
  category: 'GENERAL',
  tab: 'GENERAL',
  url: '',
  status: 'enabled',
  visibility: 'public',
  roles: [],
  configText: '{}',
  order: 0,
};

/**
 * Service Management. The status toggle is not cosmetic: a disabled service is
 * filtered out of the public API, so the portal tile disappears for everyone.
 */
export function ServicesPage() {
  const { can } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const list = usePaginatedList<Service>('/services', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });
  const roles = useResource<{ roles: Role[] }>('/roles', can(PERMISSIONS.ROLES_VIEW));

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [busy, setBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  function openCreate() {
    setForm(EMPTY);
    setFormError(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(service: Service) {
    setForm({
      name: service.name,
      key: service.key,
      description: service.description ?? '',
      icon: service.icon ?? 'LayoutGrid',
      category: service.category ?? '',
      tab: service.tab ?? 'GENERAL',
      url: service.url ?? '',
      status: service.status,
      visibility: service.visibility,
      roles: (service.roles ?? []).map((role) => role._id),
      configText: JSON.stringify(service.config ?? {}, null, 2),
      order: service.order ?? 0,
    });
    setFormError(null);
    setFieldError(null);
    setEditing(service);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();

    let config: Record<string, unknown>;
    try {
      config = form.configText.trim() ? (JSON.parse(form.configText) as Record<string, unknown>) : {};
    } catch {
      setFieldError('config');
      setFormError('Configuration must be valid JSON');
      return;
    }

    setSaving(true);
    setFormError(null);
    setFieldError(null);
    try {
      const payload = {
        name: form.name,
        key: form.key || undefined,
        description: form.description,
        icon: form.icon,
        category: form.category,
        tab: form.tab.toUpperCase(),
        url: form.url,
        status: form.status,
        visibility: form.visibility,
        roles: form.roles,
        config,
        order: Number(form.order) || 0,
      };
      if (creating) {
        await api.post('/services', payload);
        toast.success(`${form.name} was created`);
      } else if (editing) {
        await api.put(`/services/${editing._id}`, payload);
        toast.success(`${form.name} was updated`);
      }
      setCreating(false);
      setEditing(null);
      list.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The service could not be saved'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(service: Service) {
    const next: ServiceStatus = service.status === 'enabled' ? 'disabled' : 'enabled';
    setTogglingId(service._id);
    try {
      await api.patch(`/services/${service._id}/status`, { status: next });
      toast.success(`${service.name} is now ${next}${next === 'disabled' ? ' and hidden from the portal' : ''}`);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The service status could not be changed'));
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/services/${deleting._id}`);
      toast.success(`${deleting.name} was deleted`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The service could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = creating || Boolean(editing);
  const roleOptions = roles.data?.roles ?? [];

  return (
    <>
      <PageHeader
        eyebrow="APPLICATIONS"
        title="Service Management"
        description="The application tiles in the portal. Disabling a service removes it from the portal immediately."
        actions={
          can(PERMISSIONS.SERVICES_CREATE) ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> New service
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
          placeholder="Search services…"
          label="Search services"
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
          <option value="enabled">Enabled</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading services…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="No services yet" description="Create one and it appears in the portal's Applications section." />
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Tab</th>
                <th>Visibility</th>
                <th>Status</th>
                <th>Enabled</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((service) => {
                const Icon = resolveIcon(service.icon);
                return (
                  <tr key={service._id}>
                    <td>
                      <span className="table-icon">
                        <Icon size={16} />
                      </span>
                      <strong>{service.name}</strong>
                      <small>
                        <code>{service.key}</code>
                        {service.category ? ` · ${service.category}` : ''}
                      </small>
                    </td>
                    <td>{service.tab}</td>
                    <td>{service.visibility}</td>
                    <td>
                      <StatusPill status={service.status} />
                    </td>
                    <td>
                      {can(PERMISSIONS.SERVICES_TOGGLE) ? (
                        <Toggle
                          checked={service.status === 'enabled'}
                          disabled={togglingId === service._id}
                          onChange={() => void toggleStatus(service)}
                          label={`${service.status === 'enabled' ? 'Disable' : 'Enable'} ${service.name}`}
                        />
                      ) : (
                        <span className="admin-muted">—</span>
                      )}
                    </td>
                    <td className="row-actions">
                      {service.url && (
                        <a
                          className="icon-button"
                          href={service.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${service.name}`}
                        >
                          <ExternalLink size={15} />
                        </a>
                      )}
                      {can(PERMISSIONS.SERVICES_EDIT) && (
                        <button className="icon-button" aria-label={`Edit ${service.name}`} onClick={() => openEdit(service)}>
                          <Pencil size={15} />
                        </button>
                      )}
                      {can(PERMISSIONS.SERVICES_DELETE) && (
                        <button
                          className="icon-button danger-ghost"
                          aria-label={`Delete ${service.name}`}
                          onClick={() => setDeleting(service)}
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
          wide
          title={creating ? 'New service' : `Edit ${editing?.name}`}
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
              <button className="primary" type="submit" form="service-form" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : null} {creating ? 'Create service' : 'Save service'}
              </button>
            </>
          }
        >
          <form id="service-form" onSubmit={save} className="form-grid">
            <Field label="Service name" required>
              <input required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field
              label="Key"
              hint="Stable identifier. Generated from the name if left blank."
              error={fieldError === 'key' ? formError ?? undefined : undefined}
            >
              <input value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value })} pattern="[a-z0-9-]+" />
            </Field>

            <Field label="Description" hint="Shown in the tile dialog when the service has no URL.">
              <textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>

            <Field label="Icon">
              <select value={form.icon} onChange={(event) => setForm({ ...form, icon: event.target.value })}>
                {ICON_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Category" hint="Small label above the tile title.">
              <input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            </Field>

            <Field label="Portal tab" hint="Tabs in the Applications section are built from this field.">
              <input value={form.tab} onChange={(event) => setForm({ ...form, tab: event.target.value })} />
            </Field>

            <Field label="Target URL" hint="Leave blank to open an information dialog instead.">
              <input type="url" value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://" />
            </Field>

            <Field label="Status">
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ServiceStatus })}>
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </select>
            </Field>

            <Field
              label="Visibility"
              hint="Public: everyone. Authenticated: signed-in staff. Restricted: only the roles selected below."
            >
              <select
                value={form.visibility}
                onChange={(event) => setForm({ ...form, visibility: event.target.value as ServiceVisibility })}
              >
                <option value="public">Public</option>
                <option value="authenticated">Authenticated</option>
                <option value="restricted">Restricted to roles</option>
              </select>
            </Field>

            <Field label="Display order">
              <input
                type="number"
                min={0}
                value={form.order}
                onChange={(event) => setForm({ ...form, order: Number(event.target.value) })}
              />
            </Field>

            {form.visibility === 'restricted' && (
              <Field label="Roles with access" hint="Only these roles will see the tile.">
                <div className="checkbox-list">
                  {roleOptions.map((role) => (
                    <label key={role._id}>
                      <input
                        type="checkbox"
                        checked={form.roles.includes(role._id)}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            roles: event.target.checked
                              ? [...form.roles, role._id]
                              : form.roles.filter((id) => id !== role._id),
                          })
                        }
                      />
                      <span>{role.name}</span>
                    </label>
                  ))}
                </div>
              </Field>
            )}

            <Field
              label="Configuration (JSON)"
              hint="Service-specific settings. Must be a JSON object."
              error={fieldError === 'config' ? formError ?? undefined : undefined}
            >
              <textarea
                rows={4}
                className="mono"
                value={form.configText}
                onChange={(event) => setForm({ ...form, configText: event.target.value })}
              />
            </Field>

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
          title="Delete service"
          message={
            <>
              <strong>{deleting.name}</strong> will be removed from the portal and the database. Application
              options attached to it must be removed first.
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
