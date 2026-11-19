import React, { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { formatDate } from '../lib/format';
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
import type { ActiveStatus, Tag } from '../types/api';

/** Tags Management: rename, recolour, retire, and delete tags nothing uses. */
export function TagsPage() {
  const { can } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);
  const list = usePaginatedList<Tag>('/tags', {
    page,
    limit: 25,
    search: debouncedSearch || undefined,
    withCounts: true,
  });

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Tag | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#a3e635');
  const [useColor, setUseColor] = useState(true);
  const [status, setStatus] = useState<ActiveStatus>('active');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Tag | null>(null);
  const [busy, setBusy] = useState(false);

  const canManage = can(PERMISSIONS.NEWS_TAGS_MANAGE);

  function openCreate() {
    setName('');
    setDescription('');
    setColor('#a3e635');
    setUseColor(true);
    setStatus('active');
    setFormError(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(tag: Tag) {
    setName(tag.name);
    setDescription(tag.description ?? '');
    setColor(tag.color ?? '#a3e635');
    setUseColor(Boolean(tag.color));
    setStatus(tag.status);
    setFormError(null);
    setFieldError(null);
    setEditing(tag);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldError(null);
    try {
      const payload = { name, description, color: useColor ? color : null, status };
      if (creating) {
        await api.post('/tags', payload);
        toast.success(`Tag "${name}" is ready`);
      } else if (editing) {
        await api.put(`/tags/${editing._id}`, payload);
        toast.success(`Tag "${name}" was updated`);
      }
      setCreating(false);
      setEditing(null);
      list.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The tag could not be saved'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/tags/${deleting._id}`);
      toast.success(`Tag "${deleting.name}" was deleted`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The tag could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = creating || Boolean(editing);

  return (
    <>
      <PageHeader
        eyebrow="TAXONOMY"
        title="Tags Management"
        description="Tags connect news and documents. A tag in use cannot be deleted until it is removed from those items."
        actions={
          canManage ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> New tag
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
          placeholder="Search tags…"
          label="Search tags"
        />
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading tags…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="No tags yet" description="Create one here, or straight from the news editor." />
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Tag</th>
                <th>Articles</th>
                <th>Documents</th>
                <th>Status</th>
                <th>Created</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((tag) => (
                <tr key={tag._id}>
                  <td>
                    <span className="tag-chip small" style={tag.color ? { borderColor: `${tag.color}66` } : undefined}>
                      {tag.color && <span className="tag-dot" style={{ background: tag.color }} />}
                      {tag.name}
                    </span>
                    <small>
                      <code>{tag.slug}</code>
                      {tag.description ? ` · ${tag.description}` : ''}
                    </small>
                  </td>
                  <td>{tag.newsCount}</td>
                  <td>{tag.contentCount}</td>
                  <td>
                    <StatusPill status={tag.status} />
                  </td>
                  <td>{formatDate(tag.createdAt)}</td>
                  <td className="row-actions">
                    {canManage && (
                      <button className="icon-button" aria-label={`Edit ${tag.name}`} onClick={() => openEdit(tag)}>
                        <Pencil size={15} />
                      </button>
                    )}
                    {canManage && (
                      <button
                        className="icon-button danger-ghost"
                        aria-label={`Delete ${tag.name}`}
                        disabled={tag.newsCount + tag.contentCount > 0}
                        title={
                          tag.newsCount + tag.contentCount > 0
                            ? 'In use — remove it from those items first'
                            : 'Delete tag'
                        }
                        onClick={() => setDeleting(tag)}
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
          title={creating ? 'New tag' : `Edit ${editing?.name}`}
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
              <button className="primary" type="submit" form="tag-form" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : null} {creating ? 'Create tag' : 'Save tag'}
              </button>
            </>
          }
        >
          <form id="tag-form" onSubmit={save} className="form-grid">
            <Field label="Tag name" required error={fieldError === 'name' ? formError ?? undefined : undefined}>
              <input required value={name} onChange={(event) => setName(event.target.value)} maxLength={60} />
            </Field>
            <Field label="Description">
              <textarea rows={2} maxLength={240} value={description} onChange={(event) => setDescription(event.target.value)} />
            </Field>
            <Field label="Colour" hint="Used for the chip outline in the portal.">
              <span className="color-row">
                <Toggle checked={useColor} onChange={setUseColor} label="Use a colour" />
                <input
                  type="color"
                  value={color}
                  disabled={!useColor}
                  onChange={(event) => setColor(event.target.value)}
                  aria-label="Tag colour"
                />
                <code>{useColor ? color : 'none'}</code>
              </span>
            </Field>
            <Field label="Status" hint="Inactive tags stay on their articles but are not offered for new ones.">
              <select value={status} onChange={(event) => setStatus(event.target.value as ActiveStatus)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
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
          title="Delete tag"
          message={
            <>
              <strong>{deleting.name}</strong> will be deleted. This is only possible because nothing currently
              uses it.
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
