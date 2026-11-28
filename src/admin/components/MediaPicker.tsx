import { useState } from 'react';
import { Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { usePaginatedList } from './useResource';
import { Dialog, SearchInput, Spinner, useDebounced } from './ui';
import { formatBytes } from '../../lib/format';
import type { MediaItem } from '../../types/api';

/**
 * Picks an existing library item or uploads a new one. Used for featured images
 * and document attachments, so the same file can be reused rather than
 * re-uploaded for every article.
 */
export function MediaPicker({
  value,
  onChange,
  label,
  canUpload,
  accept = 'image/*',
  folder = 'general',
}: {
  value: MediaItem | null;
  onChange: (media: MediaItem | null) => void;
  label: string;
  canUpload: boolean;
  accept?: string;
  folder?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="media-picker">
      {value ? (
        <div className="media-preview">
          {(value.mimeType ? value.mimeType.startsWith('image/') : /\.(png|jpe?g|gif|webp|avif)$/i.test(value.url || value.originalName || '')) ? (
            <img src={value.url} alt={value.alt || value.originalName} />
          ) : (
            <span className="media-file">
              <ImageIcon size={18} /> {value.originalName}
            </span>
          )}
          <div>
            <strong>{value.originalName}</strong>
            {typeof value.size === 'number' && <small>{formatBytes(value.size)}</small>}
          </div>
          <button type="button" className="icon-button" aria-label={`Remove ${label}`} onClick={() => onChange(null)}>
            <X size={15} />
          </button>
        </div>
      ) : (
        <button type="button" className="ghost" onClick={() => setOpen(true)}>
          <ImageIcon size={15} /> Choose {label.toLowerCase()}
        </button>
      )}

      {value && (
        <button type="button" className="link-button" onClick={() => setOpen(true)}>
          Change
        </button>
      )}

      {open && (
        <MediaBrowser
          onClose={() => setOpen(false)}
          onPick={(media) => {
            onChange(media);
            setOpen(false);
          }}
          canUpload={canUpload}
          accept={accept}
          folder={folder}
        />
      )}
    </div>
  );
}

function MediaBrowser({
  onClose,
  onPick,
  canUpload,
  accept,
  folder,
}: {
  onClose: () => void;
  onPick: (media: MediaItem) => void;
  canUpload: boolean;
  accept: string;
  folder: string;
}) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const debounced = useDebounced(search);
  const list = usePaginatedList<MediaItem>('/media', { page: 1, limit: 48, search: debounced || undefined });

  async function upload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('folder', folder);
      const data = await api.upload<{ media: MediaItem }>('/media/upload', form);
      toast.success(`${file.name} uploaded`);
      onPick(data.media);
    } catch (err) {
      toast.error(errorMessage(err, 'The file could not be uploaded'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog title="Media library" onClose={onClose} wide>
      <div className="admin-filters">
        <SearchInput value={search} onChange={setSearch} placeholder="Search the library…" label="Search media" />
        {canUpload && (
          <label className="ghost file-button">
            {uploading ? <Loader2 size={15} className="spin" /> : <Upload size={15} />} Upload new
            <input
              type="file"
              accept={accept}
              hidden
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.target.value = '';
              }}
            />
          </label>
        )}
      </div>

      {list.loading && !list.data ? (
        <Spinner label="Loading library…" />
      ) : (
        <div className="media-grid">
          {list.data?.items.map((media) => (
            <button type="button" className="media-tile" key={media._id} onClick={() => onPick(media)}>
              {media.mimeType.startsWith('image/') ? (
                <img src={media.url} alt={media.alt || media.originalName} loading="lazy" />
              ) : (
                <span className="media-file">
                  <ImageIcon size={20} />
                </span>
              )}
              <small>{media.originalName}</small>
            </button>
          ))}
          {list.data?.items.length === 0 && <p className="admin-muted">Nothing in the library yet.</p>}
        </div>
      )}
    </Dialog>
  );
}
