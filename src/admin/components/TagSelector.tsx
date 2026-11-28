import { useMemo, useRef, useState } from 'react';
import { Check, Loader2, Plus, Search, X } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { useToast } from '../../lib/toast';
import type { Tag } from '../../types/api';

export interface TagSelection {
  /** Existing tags, by id. */
  ids: string[];
  /** Names typed in this form that do not exist yet. */
  newNames: string[];
}

interface Props {
  inputId?: string;
  tags: Tag[];
  loading?: boolean;
  error?: string | null;
  value: TagSelection;
  onChange: (value: TagSelection) => void;
  /** Called after a tag is created so the caller can refresh its tag list. */
  onTagCreated?: (tag: Tag) => void;
  /** Whether this user may create tags; the API checks this again. */
  canCreate: boolean;
}

/**
 * Tag selector for the news and content editors.
 *
 * An author can search and pick existing tags, or type a name that does not
 * exist and create it without leaving the form. Creating it immediately (rather
 * than deferring to save) means the new tag is a real record straight away and
 * the chip shows its real colour — and if the article is then abandoned, an
 * unused tag is harmless and deletable.
 */
export function TagSelector({ inputId, tags, loading, error, value, onChange, onTagCreated, canCreate }: Props) {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [recentTags, setRecentTags] = useState<Tag[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => {
    const byId = new Map<string, Tag>();
    for (const tag of tags) byId.set(tag._id, tag);
    for (const tag of recentTags) {
      if (!byId.has(tag._id)) byId.set(tag._id, tag);
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [tags, recentTags]);

  const selectedIds = new Set(value.ids);
  const needle = query.trim().toLowerCase();

  const matches = useMemo(
    () => allTags.filter((tag) => !needle || tag.name.toLowerCase().includes(needle)),
    [allTags, needle],
  );

  const exactExists = allTags.some((tag) => tag.name.toLowerCase() === needle);
  const pendingExists = value.newNames.some((name) => name.toLowerCase() === needle);
  const canOfferCreate = canCreate && needle.length > 0 && !exactExists && !pendingExists;

  const selectedTags = allTags.filter((tag) => selectedIds.has(tag._id));

  function toggle(tag: Tag) {
    onChange(
      selectedIds.has(tag._id)
        ? { ...value, ids: value.ids.filter((id) => id !== tag._id) }
        : { ...value, ids: [...value.ids, tag._id] },
    );
  }

  async function createTag() {
    const name = query.trim();
    if (!name) return;
    setCreating(true);
    try {
      // The endpoint returns the existing tag if someone else just created the
      // same name, so two authors racing cannot produce a duplicate.
      const data = await api.post<{ tag: Tag }>('/tags', { name });
      const tag = data.tag;
      setRecentTags((prev) => (prev.some((t) => t._id === tag._id) ? prev : [...prev, tag]));
      onTagCreated?.(tag);
      onChange({
        ...value,
        ids: selectedIds.has(tag._id) ? value.ids : [...value.ids, tag._id],
      });
      setQuery('');
      inputRef.current?.focus();
      toast.success(`Tag "${tag.name}" is ready`);
    } catch (err) {
      toast.error(errorMessage(err, 'The tag could not be created'));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="tag-selector">
      <div className="tag-selected" aria-live="polite">
        {selectedTags.length === 0 && value.newNames.length === 0 && (
          <span className="admin-muted">No tags assigned yet.</span>
        )}
        {selectedTags.map((tag) => (
          <span className="tag-chip selected" key={tag._id} style={tag.color ? { borderColor: `${tag.color}66` } : undefined}>
            {tag.name}
            <button type="button" aria-label={`Remove tag ${tag.name}`} onClick={() => toggle(tag)}>
              <X size={12} />
            </button>
          </span>
        ))}
        {value.newNames.map((name) => (
          <span className="tag-chip pending" key={name}>
            {name} (new)
            <button
              type="button"
              aria-label={`Remove tag ${name}`}
              onClick={() => onChange({ ...value, newNames: value.newNames.filter((n) => n !== name) })}
            >
              <X size={12} />
            </button>
          </span>
        ))}
      </div>

      <div className="tag-search">
        <div className="searchbox">
          <Search size={15} />
          <input
            id={inputId}
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={canCreate ? 'Search tags, or type a new one…' : 'Search tags…'}
            aria-label="Search or create tags"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canOfferCreate) {
                event.preventDefault();
                void createTag();
              }
            }}
          />
        </div>
        {canOfferCreate && (
          <button type="button" className="ghost" onClick={() => void createTag()} disabled={creating}>
            {creating ? <Loader2 size={14} className="spin" /> : <Plus size={14} />} Create “{query.trim()}”
          </button>
        )}
      </div>

      <div className="tag-options">
        {loading && allTags.length === 0 ? (
          <span className="admin-muted">Loading existing tags…</span>
        ) : error && allTags.length === 0 ? (
          <span className="admin-muted">{error}</span>
        ) : matches.length > 0 ? (
          matches.map((tag) => (
            <button
              type="button"
              key={tag._id}
              className={selectedIds.has(tag._id) ? 'tag-option selected' : 'tag-option'}
              aria-pressed={selectedIds.has(tag._id)}
              onClick={() => toggle(tag)}
            >
              {selectedIds.has(tag._id) && <Check size={13} />}
              <span>{tag.name}</span>
              <small>{tag.newsCount}</small>
            </button>
          ))
        ) : allTags.length === 0 ? (
          <span className="admin-muted">
            {canCreate ? 'No existing tags yet. Type a name above to create one.' : 'No existing tags yet.'}
          </span>
        ) : (
          <span className="admin-muted">No tags match “{query}”.</span>
        )}
      </div>
    </div>
  );
}
