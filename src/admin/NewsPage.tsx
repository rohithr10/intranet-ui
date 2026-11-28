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
  Toggle,
  useDebounced,
} from './components/ui';
import { PERMISSIONS } from './permissions';
import type { AdminNews, MediaItem, NewsScope, PublishStatus, Tag } from '../types/api';

interface FormState {
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: string;
  scope: NewsScope;
  seoTitle: string;
  seoDescription: string;
  isFeatured: boolean;
  featuredImage: MediaItem | null;
  tags: TagSelection;
}

const EMPTY: FormState = {
  title: '',
  slug: '',
  summary: '',
  body: '',
  category: 'GENERAL',
  scope: 'Global',
  seoTitle: '',
  seoDescription: '',
  isFeatured: false,
  featuredImage: null,
  tags: { ids: [], newNames: [] },
};

/**
 * News Management. Saving a draft needs news.create/news.edit; making something
 * live needs news.publish, which the API enforces separately — an Editor can
 * work on an article all day and still not publish it.
 */
export function NewsPage() {
  const { can } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [scope, setScope] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const list = usePaginatedList<AdminNews>('/news', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    status: status || undefined,
    scope: scope || undefined,
  });
  const tags = usePaginatedList<Tag>('/tags', { page: 1, limit: 200, withCounts: true });

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminNews | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminNews | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<AdminNews | null>(null);
  const [scheduling, setScheduling] = useState<AdminNews | null>(null);
  const [scheduleAt, setScheduleAt] = useState('');

  const canPublish = can(PERMISSIONS.NEWS_PUBLISH);

  function openCreate() {
    setForm(EMPTY);
    setFormError(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(article: AdminNews) {
    setForm({
      title: article.title,
      slug: article.slug,
      summary: article.summary ?? '',
      body: article.body ?? '',
      category: article.category ?? 'GENERAL',
      scope: article.scope,
      seoTitle: article.seoTitle ?? '',
      seoDescription: article.seoDescription ?? '',
      isFeatured: article.isFeatured,
      featuredImage: article.featuredImage,
      tags: { ids: (article.tags ?? []).filter(Boolean).map((tag) => tag._id), newNames: [] },
    });
    setFormError(null);
    setFieldError(null);
    setEditing(article);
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
        scope: form.scope,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        isFeatured: form.isFeatured,
        featuredImage: form.featuredImage?._id ?? null,
        tags: form.tags,
        ...(publishNow ? { status: 'published' as PublishStatus } : {}),
      };

      if (creating) {
        await api.post('/news', payload);
        toast.success(publishNow ? `"${form.title}" is published` : `"${form.title}" saved as a draft`);
      } else if (editing) {
        await api.put(`/news/${editing._id}`, payload);
        toast.success(publishNow ? `"${form.title}" is published` : `"${form.title}" updated`);
      }
      setCreating(false);
      setEditing(null);
      list.reload();
      tags.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The article could not be saved'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSaving(false);
    }
  }

  async function publishAction(
    article: AdminNews,
    action: 'publish' | 'unpublish' | 'archive' | 'schedule',
    when?: string,
  ) {
    setBusy(true);
    try {
      await api.patch(`/news/${article._id}/publish`, {
        action,
        ...(action === 'schedule' && when ? { scheduledFor: new Date(when).toISOString() } : {}),
      });
      toast.success(
        action === 'publish'
          ? `"${article.title}" is live in the portal`
          : action === 'unpublish'
            ? `"${article.title}" is back to draft and no longer public`
            : action === 'archive'
              ? `"${article.title}" was archived`
              : `"${article.title}" will publish automatically`,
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
      await api.delete(`/news/${deleting._id}`);
      toast.success(`"${deleting.title}" was deleted`);
      setDeleting(null);
      list.reload();
      tags.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The article could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = creating || Boolean(editing);
  const tagList = tags.data?.items ?? [];

  return (
    <>
      <PageHeader
        eyebrow="EDITORIAL"
        title="News Management"
        description="Articles shown in the portal's News section. Only published articles are visible to visitors."
        actions={
          can(PERMISSIONS.NEWS_CREATE) ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> New article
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
          placeholder="Search titles and summaries…"
          label="Search news"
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
          aria-label="Filter by scope"
          value={scope}
          onChange={(event) => {
            setScope(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Global and local</option>
          <option value="Global">Global</option>
          <option value="Local">Local</option>
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading news…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="No articles found" description="Write the first one — it appears in the portal once published." />
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Tags</th>
                <th>Status</th>
                <th>Published</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((article) => (
                <tr key={article._id}>
                  <td>
                    <strong>{article.title}</strong>
                    <small>
                      {article.category} · {article.scope}
                      {article.isFeatured ? ' · featured' : ''}
                    </small>
                  </td>
                  <td>
                    <span className="tag-cell">
                      {article.tags.length === 0 && <span className="admin-muted">—</span>}
                      {article.tags.map((tag) => (
                        <span
                          className="tag-chip small"
                          key={tag._id}
                          style={tag.color ? { borderColor: `${tag.color}66` } : undefined}
                        >
                          {tag.name}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td>
                    <StatusPill status={article.status} />
                  </td>
                  <td>
                    {article.status === 'scheduled'
                      ? `for ${formatDateTime(article.scheduledFor)}`
                      : formatDateTime(article.publishedAt)}
                  </td>
                  <td className="row-actions">
                    <button className="icon-button" aria-label={`Preview ${article.title}`} onClick={() => setPreview(article)}>
                      <Eye size={15} />
                    </button>
                    {can(PERMISSIONS.NEWS_EDIT) && (
                      <button className="icon-button" aria-label={`Edit ${article.title}`} onClick={() => openEdit(article)}>
                        <Pencil size={15} />
                      </button>
                    )}
                    {canPublish && article.status !== 'published' && (
                      <button
                        className="icon-button"
                        aria-label={`Publish ${article.title}`}
                        title="Publish now"
                        disabled={busy}
                        onClick={() => void publishAction(article, 'publish')}
                      >
                        <Send size={15} />
                      </button>
                    )}
                    {canPublish && article.status !== 'published' && (
                      <button
                        className="icon-button"
                        aria-label={`Schedule ${article.title}`}
                        title="Schedule publication"
                        onClick={() => {
                          setScheduleAt('');
                          setScheduling(article);
                        }}
                      >
                        <CalendarClock size={15} />
                      </button>
                    )}
                    {canPublish && article.status === 'published' && (
                      <button
                        className="icon-button"
                        aria-label={`Unpublish ${article.title}`}
                        title="Unpublish"
                        disabled={busy}
                        onClick={() => void publishAction(article, 'unpublish')}
                      >
                        <Undo2 size={15} />
                      </button>
                    )}
                    {canPublish && article.status !== 'archived' && (
                      <button
                        className="icon-button"
                        aria-label={`Archive ${article.title}`}
                        title="Archive"
                        disabled={busy}
                        onClick={() => void publishAction(article, 'archive')}
                      >
                        <Archive size={15} />
                      </button>
                    )}
                    {can(PERMISSIONS.NEWS_DELETE) && (
                      <button
                        className="icon-button danger-ghost"
                        aria-label={`Delete ${article.title}`}
                        onClick={() => setDeleting(article)}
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
          title={creating ? 'New article' : `Edit “${editing?.title}”`}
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
              <button className="ghost" type="submit" form="news-form" disabled={saving}>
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
          <form id="news-form" onSubmit={(event) => void save(event, false)} className="form-grid">
            <Field label="Title" required error={fieldError === 'title' ? formError ?? undefined : undefined}>
              <input required minLength={2} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </Field>

            <Field label="URL slug" hint="Generated from the title if left blank." error={fieldError === 'slug' ? formError ?? undefined : undefined}>
              <input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} pattern="[a-z0-9-]+" />
            </Field>

            <Field label="Short summary" hint="Shown under the title in listings.">
              <textarea rows={2} maxLength={600} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
            </Field>

            <Field label="Article body" hint="Basic HTML is allowed; anything unsafe is stripped on the server.">
              <textarea rows={10} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} />
            </Field>

            <Field label="Category" hint="The editorial label on the portal card.">
              <input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            </Field>

            <Field label="Scope" hint="Matches the portal's Global / Local filter.">
              <select value={form.scope} onChange={(event) => setForm({ ...form, scope: event.target.value as NewsScope })}>
                <option value="Global">Global</option>
                <option value="Local">Local</option>
              </select>
            </Field>

            <Field label="Featured image">
              <MediaPicker
                value={form.featuredImage}
                onChange={(media) => setForm({ ...form, featuredImage: media })}
                label="Featured image"
                canUpload={can(PERMISSIONS.MEDIA_UPLOAD)}
                folder="news"
              />
            </Field>

            <Field
              label="Tags"
              hint={
                can(PERMISSIONS.NEWS_TAGS_MANAGE) || can(PERMISSIONS.NEWS_CREATE)
                  ? 'Search existing tags, or type a new name and create it here.'
                  : 'Select from the existing tags.'
              }
            >
              <TagSelector
                tags={tagList}
                value={form.tags}
                canCreate={can(PERMISSIONS.NEWS_TAGS_MANAGE) || can(PERMISSIONS.NEWS_CREATE) || can(PERMISSIONS.NEWS_EDIT)}
                onChange={(value) => setForm({ ...form, tags: value })}
                onTagCreated={() => tags.reload()}
              />
            </Field>

            <Field label="SEO title" hint="Falls back to the article title.">
              <input maxLength={160} value={form.seoTitle} onChange={(event) => setForm({ ...form, seoTitle: event.target.value })} />
            </Field>

            <Field label="SEO description">
              <textarea rows={2} maxLength={320} value={form.seoDescription} onChange={(event) => setForm({ ...form, seoDescription: event.target.value })} />
            </Field>

            <div className="form-row-toggles">
              <span className="toggle-row">
                <Toggle
                  checked={form.isFeatured}
                  onChange={(value) => setForm({ ...form, isFeatured: value })}
                  label="Feature this article"
                />
                <span>Feature this article at the top of the portal listing</span>
              </span>
            </div>

            {formError && !fieldError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            {!canPublish && (
              <p className="admin-muted">
                Your role can save drafts but not publish. Someone with the <code>news.publish</code> permission
                needs to make this live.
              </p>
            )}
          </form>
        </Dialog>
      )}

      {preview && (
        <Dialog title={preview.title} onClose={() => setPreview(null)} wide>
          <p className="demo-note">
            {preview.status} · {preview.category} · {preview.scope} · {preview.author?.name ?? 'Unknown author'}
          </p>
          {preview.featuredImage && (
            <img className="article-image" src={preview.featuredImage.url} alt={preview.featuredImage.alt} />
          )}
          <p className="article-body">{preview.summary}</p>
          <div className="article-body" dangerouslySetInnerHTML={{ __html: preview.body }} />
          <div className="tag-cell">
            {preview.tags.map((tag) => (
              <span className="tag-chip small" key={tag._id}>
                {tag.name}
              </span>
            ))}
          </div>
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
          <Field label="Publish at" hint="The article becomes public automatically once this time passes.">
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
          title="Delete article"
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
