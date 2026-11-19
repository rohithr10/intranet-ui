import { useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { formatBytes, formatDateTime } from '../lib/format';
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
  useDebounced,
} from './components/ui';
import { PERMISSIONS } from './permissions';
import type { MediaItem } from '../types/api';

/**
 * Media library. Uploads are validated on the server (type allow-list, size
 * limit, magic-number check) and a file still referenced by an article cannot
 * be deleted without explicitly detaching it.
 */
export function MediaPage() {
  const { can } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);
  const list = usePaginatedList<MediaItem>('/media', { page, limit: 36, search: debouncedSearch || undefined });

  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState('');
  const [savingAlt, setSavingAlt] = useState(false);
  const [deleting, setDeleting] = useState<MediaItem | null>(null);
  const [references, setReferences] = useState<{ news: number; content: number } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList) {
    setUploading(true);
    let uploaded = 0;
    for (const file of Array.from(files)) {
      try {
        const form = new FormData();
        form.append('file', file);
        await api.upload('/media/upload', form);
        uploaded += 1;
      } catch (err) {
        toast.error(`${file.name}: ${errorMessage(err, 'upload failed')}`);
      }
    }
    setUploading(false);
    if (uploaded > 0) {
      toast.success(`${uploaded} file${uploaded === 1 ? '' : 's'} uploaded`);
      list.reload();
    }
  }

  async function saveAlt() {
    if (!selected) return;
    setSavingAlt(true);
    try {
      await api.put(`/media/${selected._id}`, { alt });
      toast.success('Description saved');
      setSelected(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The description could not be saved'));
    } finally {
      setSavingAlt(false);
    }
  }

  async function openDelete(media: MediaItem) {
    setDeleting(media);
    setReferences(null);
    try {
      const data = await api.get<{ references: { news: number; content: number } }>(`/media/${media._id}/references`);
      setReferences(data.references);
    } catch {
      setReferences(null);
    }
  }

  async function confirmDelete(force: boolean) {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/media/${deleting._id}`, force ? { force: true } : undefined);
      toast.success(`${deleting.originalName} was deleted`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MEDIA_IN_USE') {
        setReferences((err.details as { news: number; content: number }) ?? null);
        toast.error(err.message);
      } else {
        toast.error(errorMessage(err, 'The file could not be deleted'));
      }
    } finally {
      setBusy(false);
    }
  }

  const inUse = (references?.news ?? 0) + (references?.content ?? 0) > 0;

  return (
    <>
      <PageHeader
        eyebrow="LIBRARY"
        title="Media Management"
        description="Images and documents used across news and content. Files are stored by the configured storage driver, not in MongoDB."
        actions={
          can(PERMISSIONS.MEDIA_UPLOAD) ? (
            <label className="primary file-button">
              {uploading ? <Loader2 size={15} className="spin" /> : <Upload size={15} />} Upload files
              <input
                type="file"
                multiple
                hidden
                disabled={uploading}
                accept="image/*,application/pdf,text/plain,.docx,.xlsx,.pptx"
                onChange={(event) => {
                  if (event.target.files?.length) void upload(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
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
          placeholder="Search file names…"
          label="Search media"
        />
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading library…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="The library is empty" description="Upload an image to use it as a featured image or attachment." />
      ) : (
        <div className="media-grid large">
          {list.data?.items.map((media) => (
            <article className="media-card" key={media._id}>
              <button
                type="button"
                className="media-thumb"
                onClick={() => {
                  setSelected(media);
                  setAlt(media.alt ?? '');
                }}
                aria-label={`Edit ${media.originalName}`}
              >
                {media.mimeType.startsWith('image/') ? (
                  <img src={media.url} alt={media.alt || media.originalName} loading="lazy" />
                ) : (
                  <span className="media-file">
                    <FileText size={22} />
                  </span>
                )}
              </button>
              <div className="media-info">
                <strong title={media.originalName}>{media.originalName}</strong>
                <small>
                  {formatBytes(media.size)} · {formatDateTime(media.createdAt)}
                </small>
                <small>{media.uploadedBy?.name ?? 'Unknown uploader'}</small>
              </div>
              {can(PERMISSIONS.MEDIA_DELETE) && (
                <button
                  className="icon-button danger-ghost"
                  aria-label={`Delete ${media.originalName}`}
                  onClick={() => void openDelete(media)}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </article>
          ))}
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

      {selected && (
        <Dialog
          title={selected.originalName}
          onClose={() => setSelected(null)}
          footer={
            <>
              <button className="ghost" onClick={() => setSelected(null)} disabled={savingAlt}>
                Close
              </button>
              {can(PERMISSIONS.MEDIA_UPLOAD) && (
                <button className="primary" onClick={() => void saveAlt()} disabled={savingAlt}>
                  {savingAlt ? <Loader2 size={15} className="spin" /> : null} Save description
                </button>
              )}
            </>
          }
        >
          {selected.mimeType.startsWith('image/') && (
            <img className="media-detail" src={selected.url} alt={selected.alt || selected.originalName} />
          )}
          <p className="demo-note">
            {selected.mimeType} · {formatBytes(selected.size)} ·{' '}
            <a href={selected.url} target="_blank" rel="noopener noreferrer">
              open original
            </a>
          </p>
          <Field label="Alternative text" hint="Describes the image for screen readers and when it fails to load.">
            <input value={alt} onChange={(event) => setAlt(event.target.value)} maxLength={240} />
          </Field>
        </Dialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete file"
          confirmLabel={inUse ? 'Detach and delete' : 'Delete'}
          message={
            <>
              <strong>{deleting.originalName}</strong> will be removed from storage.
              {references === null ? (
                <> Checking what uses it…</>
              ) : inUse ? (
                <>
                  {' '}
                  It is currently used by {references.news} news article(s) and {references.content} content
                  item(s). Deleting it now also detaches it from them.
                </>
              ) : (
                <> Nothing references it.</>
              )}
            </>
          }
          onConfirm={() => void confirmDelete(inUse)}
          onCancel={() => setDeleting(null)}
          busy={busy}
        />
      )}
    </>
  );
}
