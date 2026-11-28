import React, { useState } from 'react';
import { ExternalLink, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { resolveIcon } from '../lib/icons';
import { usePaginatedList } from './components/useResource';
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
import type { MediaItem, Service, ServiceStatus, ServiceVisibility } from '../types/api';

interface FormState {
  name: string;
  key: string;
  tab: string;
  category: string;
  description: string;
  details: string;
  featuresText: string;
  departmentOwner: string;
  contactEmail: string;
  url: string;
  order: number;
  thumbnailUrl: string;
  icon: string;
  status: ServiceStatus;
  visibility: ServiceVisibility;
  roles: string[];
  config: Record<string, unknown>;
}

const CATEGORY_OPTIONS = ['EMPLOYEE PORTAL', 'GENERAL', 'CYBERSECURITY', 'OPERATIONS', 'CORPORATE'];

const EMPTY: FormState = {
  name: '',
  key: '',
  tab: 'EMPLOYEE PORTAL',
  category: '',
  description: '',
  details: '',
  featuresText: '',
  departmentOwner: '',
  contactEmail: '',
  url: '',
  order: 10,
  thumbnailUrl: '',
  icon: 'LayoutGrid',
  status: 'enabled',
  visibility: 'public',
  roles: [],
  config: {},
};

/**
 * Manage Applications. The status toggle is not cosmetic: a disabled service is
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

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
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
      tab: service.tab || 'EMPLOYEE PORTAL',
      category: service.category ?? '',
      description: service.description ?? '',
      details: service.details ?? '',
      featuresText: (service.features ?? []).join('\n'),
      departmentOwner: service.departmentOwner ?? '',
      contactEmail: service.contactEmail ?? '',
      url: service.url ?? '',
      order: service.order ?? 10,
      thumbnailUrl: service.thumbnailUrl ?? '',
      icon: service.icon ?? 'LayoutGrid',
      status: service.status,
      visibility: service.visibility,
      roles: (service.roles ?? []).filter(Boolean).map((role) => role._id),
      config: service.config ?? {},
    });
    setFormError(null);
    setFieldError(null);
    setEditing(service);
  }

  async function handleThumbnailChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    setFormError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'applications');
      const uploaded = await api.upload<{ media: MediaItem }>('/media', formData);
      setForm((prev) => ({ ...prev, thumbnailUrl: uploaded.media.url }));
      toast.success('Thumbnail uploaded');
    } catch (err) {
      setFormError(errorMessage(err, 'Could not upload thumbnail'));
    } finally {
      setUploadingThumb(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();

    setSaving(true);
    setFormError(null);
    setFieldError(null);
    try {
      const features = form.featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const payload = {
        name: form.name,
        key: form.key || undefined,
        tab: form.tab.toUpperCase(),
        category: form.category,
        description: form.description,
        details: form.details,
        features,
        departmentOwner: form.departmentOwner,
        contactEmail: form.contactEmail,
        thumbnailUrl: form.thumbnailUrl,
        icon: form.icon,
        url: form.url,
        status: form.status,
        visibility: form.visibility,
        roles: form.roles,
        config: form.config,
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
      setFormError(errorMessage(err, 'The application could not be saved'));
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

  return (
    <>
      <PageHeader
        eyebrow="APPLICATIONS"
        title="Manage Applications"
        description="The application tiles in the portal. Disabling an application removes it from the portal immediately."
        actions={
          can(PERMISSIONS.SERVICES_CREATE) ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> Add Application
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
          title={creating ? 'Add Intranet Application' : `Edit ${editing?.name}`}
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
                disabled={saving || uploadingThumb}
              >
                Cancel
              </button>
              <button className="primary" type="submit" form="service-form" disabled={saving || uploadingThumb}>
                {saving ? <Loader2 size={15} className="spin" /> : null} {creating ? 'Add Application' : 'Save Application'}
              </button>
            </>
          }
        >
          <p className="admin-muted" style={{ marginTop: 0, marginBottom: 16 }}>
            Register new portal service or enterprise tool
          </p>
          <form id="service-form" onSubmit={save} className="form-grid">
            <Field label="Application Title" required>
              <input
                required
                minLength={2}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Travel & Expense Desk"
              />
            </Field>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <Field label="Category" required>
                <select value={form.tab} onChange={(event) => setForm({ ...form, tab: event.target.value })}>
                  {CATEGORY_OPTIONS.includes(form.tab)
                    ? null
                    : form.tab && (
                        <option key={form.tab} value={form.tab}>
                          {form.tab}
                        </option>
                      )}
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Badge / Sub-Label">
                <input
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  placeholder="e.g. Finance & Claims"
                />
              </Field>
            </div>

            <Field label="Short Description">
              <input
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Brief 1-line summary for card"
              />
            </Field>

            <Field label="Full Details (shown in (i) modal)">
              <textarea
                rows={3}
                value={form.details}
                onChange={(event) => setForm({ ...form, details: event.target.value })}
                placeholder="Detailed purpose and instructions..."
              />
            </Field>

            <Field label="Key Features (One per line)">
              <textarea
                rows={3}
                value={form.featuresText}
                onChange={(event) => setForm({ ...form, featuresText: event.target.value })}
                placeholder={'Instant receipt upload\nWorkflow approval\nCurrency conversion'}
              />
            </Field>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <Field label="Department Owner">
                <input
                  value={form.departmentOwner}
                  onChange={(event) => setForm({ ...form, departmentOwner: event.target.value })}
                  placeholder="e.g. Corporate Finance"
                />
              </Field>
              <Field label="Contact Email" error={fieldError === 'contactEmail' ? formError ?? undefined : undefined}>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
                  placeholder="finance@urbaser.com"
                />
              </Field>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.7fr', gap: 14 }}>
              <Field label="Target URL / Portal Link" error={fieldError === 'url' ? formError ?? undefined : undefined}>
                <input
                  value={form.url}
                  onChange={(event) => setForm({ ...form, url: event.target.value })}
                  placeholder="https://app.urbaser.com/ or #"
                />
              </Field>
              <Field label="Display Order">
                <input
                  type="number"
                  min={0}
                  value={form.order}
                  onChange={(event) => setForm({ ...form, order: Number(event.target.value) })}
                />
              </Field>
            </div>

            <Field label="Upload Custom Card Thumbnail (Optional)">
              <input type="file" accept="image/*" onChange={(event) => void handleThumbnailChange(event)} disabled={uploadingThumb} />
              {uploadingThumb && <small className="admin-muted">Uploading thumbnail…</small>}
              {form.thumbnailUrl && !uploadingThumb && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                  <img
                    src={form.thumbnailUrl}
                    alt="Thumbnail preview"
                    style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }}
                  />
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => setForm({ ...form, thumbnailUrl: '' })}
                    style={{ padding: '4px 10px', fontSize: 12 }}
                  >
                    Remove
                  </button>
                </div>
              )}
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
