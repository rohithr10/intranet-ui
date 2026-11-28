import React, { useState } from 'react';
import { Archive, CalendarClock, Eye, Loader2, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { formatDateTime } from '../lib/format';
import { usePaginatedList } from './components/useResource';
import { MediaPicker } from './components/MediaPicker';
import { TagSelector, type TagSelection } from './components/TagSelector';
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
  useDebounced,
} from './components/ui';
import { PERMISSIONS } from './permissions';
import type { AdminContent, MediaItem, PublishStatus, Tag } from '../types/api';

interface FormState {
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: string;
  country: string;
  order: number;
  attachment: MediaItem | null;
  tags: TagSelection;
}

const EMPTY: FormState = {
  title: '',
  slug: '',
  summary: '',
  body: '',
  category: '',
  country: 'URBASER GROUP',
  order: 0,
  attachment: null,
  tags: { ids: [], newNames: [] },
};

/**
 * Content Management — the portal's Documents section. `category` is the folder
 * the item appears in and `country` is the country tab, so creating content
 * here is what creates folders there.
 */
export function ContentPage() {
  const { can } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [country, setCountry] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const list = usePaginatedList<AdminContent>('/content', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    status: status || undefined,
    country: country || undefined,
  });
  const tags = usePaginatedList<Tag>('/tags', { page: 1, limit: 200, withCounts: true });

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminContent | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminContent | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<AdminContent | null>(null);
  const [scheduling, setScheduling] = useState<AdminContent | null>(null);
  const [scheduleAt, setScheduleAt] = useState('');

  const canPublish = can(PERMISSIONS.CONTENT_PUBLISH);

  function openCreate() {
    setForm(EMPTY);
    setFormError(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(item: AdminContent) {
    setForm({
      title: item.title,
      slug: item.slug,
      summary: item.summary ?? '',
      body: item.body ?? '',
      category: item.category,
      country: item.country,
      order: item.order ?? 0,
      attachment: item.attachment,
      tags: { ids: (item.tags ?? []).filter(Boolean).map((tag) => tag._id), newNames: [] },
    });
    setFormError(null);
    setFieldError(null);
    setEditing(item);
  }

  async function save(event: React.FormEvent, publishNow: boolean) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldError(null);
    try {
      const payload = {
        title: form.title,
        ...(form.slug ? { slug: form.slug } : {}),
        summary: form.summary,
        body: form.body,
        category: form.category,
        country: form.country,
        order: Number(form.order) || 0,
        attachment: form.attachment?._id ?? null,
        tags: form.tags,
        ...(publishNow ? { status: 'published' as PublishStatus } : {}),
      };

      if (creating) {
        await api.post('/content', payload);
        toast.success(publishNow ? `"${form.title}" is published` : `"${form.title}" saved as a draft`);
      } else if (editing) {
        await api.put(`/content/${editing._id}`, payload);
        toast.success(publishNow ? `"${form.title}" is published` : `"${form.title}" updated`);
      }
      setCreating(false);
      setEditing(null);
      list.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The content could not be saved'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSaving(false);
    }
  }

  async function publishAction(
    item: AdminContent,
    action: 'publish' | 'unpublish' | 'archive' | 'schedule',
    when?: string,
  ) {
    setBusy(true);
    try {
      await api.patch(`/content/${item._id}/publish`, {
        action,
        ...(action === 'schedule' && when ? { scheduledFor: new Date(when).toISOString() } : {}),
      });
      toast.success(
        action === 'publish'
          ? `"${item.title}" is live in the portal`
          : action === 'unpublish'
            ? `"${item.title}" is back to draft and no longer public`
            : action === 'archive'
              ? `"${item.title}" was archived`
              : `"${item.title}" will publish automatically`,
      );
      setScheduling(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The publication status could not be changed'));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/content/${deleting._id}`);
      toast.success(`"${deleting.title}" was deleted`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The content could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = creating || Boolean(editing);
  const countries = [...new Set((list.data?.items ?? []).map((item) => item.country))].sort();

  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE"
        title="Content Management"
        description="Documents in the portal's Documents section. The folder is the category; the country is the tab."
        actions={
          can(PERMISSIONS.CONTENT_CREATE) ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> New content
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
          placeholder="Search titles, folders…"
          label="Search content"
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
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        <select
          aria-label="Filter by country"
          value={country}
          onChange={(event) => {
            setCountry(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All countries</option>
          {countries.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading content…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="No content found" description="Create a document and it appears in the portal's Documents section." />
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Folder</th>
                <th>Country</th>
                <th>Status</th>
                <th>Published</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((item) => (
                <tr key={item._id}>
                  <td>
                    <strong>{item.title}</strong>
                    <small>
                      <code>{item.slug}</code>
                      {item.attachment ? ` · ${item.attachment.originalName}` : ''}
                    </small>
                  </td>
                  <td>{item.category}</td>
                  <td>{item.country}</td>
                  <td>
                    <StatusPill status={item.status} />
                  </td>
                  <td>
                    {item.status === 'scheduled'
                      ? `for ${formatDateTime(item.scheduledFor)}`
                      : formatDateTime(item.publishedAt)}
                  </td>
                  <td className="row-actions">
                    <button className="icon-button" aria-label={`Preview ${item.title}`} onClick={() => setPreview(item)}>
                      <Eye size={15} />
                    </button>
                    {can(PERMISSIONS.CONTENT_EDIT) && (
                      <button className="icon-button" aria-label={`Edit ${item.title}`} onClick={() => openEdit(item)}>
                        <Pencil size={15} />
                      </button>
                    )}
                    {canPublish && item.status !== 'published' && (
                      <button
                        className="icon-button"
                        aria-label={`Publish ${item.title}`}
                        title="Publish now"
                        disabled={busy}
                        onClick={() => void publishAction(item, 'publish')}
                      >
                        <Send size={15} />
                      </button>
                    )}
                    {canPublish && item.status !== 'published' && (
                      <button
                        className="icon-button"
                        aria-label={`Schedule ${item.title}`}
                        title="Schedule publication"
                        onClick={() => {
                          setScheduleAt('');
                          setScheduling(item);
                        }}
                      >
                        <CalendarClock size={15} />
                      </button>
                    )}
                    {canPublish && item.status === 'published' && (
                      <button
                        className="icon-button"
                        aria-label={`Unpublish ${item.title}`}
                        title="Unpublish"
                        disabled={busy}
                        onClick={() => void publishAction(item, 'unpublish')}
                      >
                        <Undo2 size={15} />
                      </button>
                    )}
                    {canPublish && item.status !== 'archived' && (
                      <button
                        className="icon-button"
                        aria-label={`Archive ${item.title}`}
                        title="Archive"
                        disabled={busy}
                        onClick={() => void publishAction(item, 'archive')}
                      >
                        <Archive size={15} />
                      </button>
                    )}
                    {can(PERMISSIONS.CONTENT_DELETE) && (
                      <button
                        className="icon-button danger-ghost"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => setDeleting(item)}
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
          wide
          title={creating ? 'New content' : `Edit “${editing?.title}”`}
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
              <button className="ghost" type="submit" form="content-form" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : null} Save draft
              </button>
              {canPublish && (
                <button
                  className="primary"
                  disabled={saving}
                  onClick={(event) => void save(event as unknown as React.FormEvent, true)}
                >
                  <Send size={15} /> Save &amp; publish
                </button>
              )}
            </>
          }
        >
          <form id="content-form" onSubmit={(event) => void save(event, false)} className="form-grid">
            <Field label="Title" required error={fieldError === 'title' ? formError ?? undefined : undefined}>
              <input required minLength={2} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </Field>

            <Field label="URL slug" hint="Generated from the title if left blank.">
              <input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} pattern="[a-z0-9-]+" />
            </Field>

            <Field label="Folder / category" required hint="The folder this document appears in, e.g. “Code of Conduct”.">
              <input required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            </Field>

            <Field label="Country" hint="The country tab in the Documents section.">
              <input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} />
            </Field>

            <Field label="Short description">
              <textarea rows={2} maxLength={600} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
            </Field>

            <Field label="Full content" hint="Basic HTML is allowed; anything unsafe is stripped on the server.">
              <textarea rows={10} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} />
            </Field>

            <Field label="Attachment" hint="Offered as a download in the folder dialog.">
              <MediaPicker
                value={form.attachment}
                onChange={(media) => setForm({ ...form, attachment: media })}
                label="Attachment"
                canUpload={can(PERMISSIONS.MEDIA_UPLOAD)}
                accept="image/*,application/pdf,text/plain,.docx,.xlsx,.pptx"
                folder="documents"
              />
            </Field>

            <Field label="Tags">
              <TagSelector
                tags={tags.data?.items ?? []}
                value={form.tags}
                canCreate={can(PERMISSIONS.NEWS_TAGS_MANAGE)}
                onChange={(value) => setForm({ ...form, tags: value })}
                onTagCreated={() => tags.reload()}
              />
            </Field>

            <Field label="Display order">
              <input
                type="number"
                min={0}
                value={form.order}
                onChange={(event) => setForm({ ...form, order: Number(event.target.value) })}
              />
            </Field>

            {formError && !fieldError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            {!canPublish && (
              <p className="admin-muted">
                Your role can save drafts but not publish. Someone with the <code>content.publish</code>{' '}
                permission needs to make this live.
              </p>
            )}
          </form>
        </Dialog>
      )}

      {preview && (
        <Dialog title={preview.title} onClose={() => setPreview(null)} wide>
          <p className="demo-note">
            {preview.country} / {preview.category} · {preview.status}
          </p>
          <p className="article-body">{preview.summary}</p>
          <div className="article-body" dangerouslySetInnerHTML={{ __html: preview.body }} />
        </Dialog>
      )}

      {scheduling && (
        <Dialog
          title={`Schedule “${scheduling.title}”`}
          onClose={() => setScheduling(null)}
          footer={
            <>
              <button className="ghost" onClick={() => setScheduling(null)} disabled={busy}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={busy || !scheduleAt}
                onClick={() => void publishAction(scheduling, 'schedule', scheduleAt)}
              >
                {busy ? <Loader2 size={15} className="spin" /> : <CalendarClock size={15} />} Schedule
              </button>
            </>
          }
        >
          <Field label="Publish at">
            <input
              type="datetime-local"
              value={scheduleAt}
              min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
              onChange={(event) => setScheduleAt(event.target.value)}
            />
          </Field>
        </Dialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete content"
          message={
            <>
              <strong>{deleting.title}</strong> will be deleted permanently. Unpublishing instead keeps it as a
              draft and hides it from visitors.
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
