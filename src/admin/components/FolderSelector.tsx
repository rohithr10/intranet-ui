import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, FolderOpen, FolderPlus } from 'lucide-react';

const CREATE_NEW_OPTION = '__create_new__';

interface Props {
  id: string;
  folders: string[];
  loading?: boolean;
  value: string;
  onChange: (value: string) => void;
  hasError?: boolean;
}

/**
 * Folder / category picker for Content Management.
 *
 * Lets editors pick an existing portal folder or switch to create a new one,
 * while checking typed names against existing folders to prevent duplicates.
 */
export function FolderSelector({ id, folders, loading, value, onChange, hasError }: Props) {
  const [mode, setMode] = useState<'select' | 'create'>(() =>
    !loading && folders.length === 0 ? 'create' : 'select',
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const previousSelectionRef = useRef(value);
  const shouldFocusInputRef = useRef(false);

  useEffect(() => {
    if (!loading && folders.length === 0) {
      setMode('create');
    }
  }, [loading, folders.length]);

  useEffect(() => {
    if (mode === 'create' && shouldFocusInputRef.current) {
      shouldFocusInputRef.current = false;
      inputRef.current?.focus();
    }
  }, [mode]);

  const selectOptions = useMemo(() => {
    if (mode === 'select' && value && !folders.includes(value)) {
      return [...folders, value].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }
    return folders;
  }, [folders, mode, value]);

  const trimmed = value.trim();
  const exactMatch = useMemo(
    () => (trimmed ? folders.find((folder) => folder.toLowerCase() === trimmed.toLowerCase()) : undefined),
    [folders, trimmed],
  );
  const similarMatches = useMemo(() => {
    if (exactMatch || trimmed.length < 2) return [];
    const needle = trimmed.toLowerCase();
    return folders.filter((folder) => folder.toLowerCase().includes(needle)).slice(0, 6);
  }, [folders, trimmed, exactMatch]);

  function enterCreateMode() {
    previousSelectionRef.current = value;
    shouldFocusInputRef.current = true;
    setMode('create');
    if (folders.length > 0) {
      onChange('');
    }
  }

  function exitCreateMode() {
    setMode('select');
    if (exactMatch) {
      onChange(exactMatch);
      return;
    }
    const previous = previousSelectionRef.current;
    onChange(previous && folders.includes(previous) ? previous : '');
  }

  function useExistingFolder(folder: string) {
    onChange(folder);
    setMode('select');
  }

  if (mode === 'select') {
    return (
      <div className="folder-selector">
        <div className="field-with-button">
          <select
            id={id}
            required
            value={value}
            aria-invalid={hasError || undefined}
            onChange={(event) => {
              const next = event.target.value;
              if (next === CREATE_NEW_OPTION) {
                enterCreateMode();
              } else {
                onChange(next);
              }
            }}
          >
            <option value="">{loading ? 'Loading existing folders…' : 'Select an existing folder…'}</option>
            {selectOptions.map((folder) => (
              <option key={folder} value={folder}>
                {folder}
              </option>
            ))}
            <option value={CREATE_NEW_OPTION}>+ Create new folder…</option>
          </select>
          <button type="button" className="ghost" onClick={enterCreateMode}>
            <FolderPlus size={15} /> New folder
          </button>
        </div>
        {!loading && folders.length > 0 && (
          <small>
            {folders.length} existing folder{folders.length === 1 ? '' : 's'} available.
          </small>
        )}
      </div>
    );
  }

  return (
    <div className="folder-selector">
      <div className="field-with-button">
        <input
          ref={inputRef}
          id={id}
          type="text"
          required
          maxLength={120}
          value={value}
          aria-invalid={hasError || undefined}
          placeholder="Enter new folder name, e.g. Code of Conduct"
          onChange={(event) => onChange(event.target.value)}
        />
        {folders.length > 0 && (
          <button type="button" className="ghost" onClick={exitCreateMode}>
            <FolderOpen size={15} /> Existing folders
          </button>
        )}
      </div>

      {exactMatch && (
        <div className="folder-check-notice" role="status">
          <AlertCircle size={14} />
          <span>
            {exactMatch === trimmed
              ? `Folder “${exactMatch}” already exists — saving will place this document inside it.`
              : `Existing folder “${exactMatch}” matches this name.`}
          </span>
          <button type="button" className="link-button" onClick={() => useExistingFolder(exactMatch)}>
            {exactMatch === trimmed ? 'Select from list' : `Use “${exactMatch}”`}
          </button>
        </div>
      )}

      {similarMatches.length > 0 && (
        <div className="folder-suggestions">
          <span>Existing similar folders:</span>
          {similarMatches.map((folder) => (
            <button type="button" className="tag-option" key={folder} onClick={() => useExistingFolder(folder)}>
              {folder}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
