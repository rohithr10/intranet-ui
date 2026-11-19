import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownAZ, ChevronRight, Download, FileText, FolderOpen, List, Search } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatBytes, formatDate } from '../lib/format';
import { Modal } from './Modal';
import type { PublicFolder } from '../types/api';

interface DocumentsResponse {
  folders: PublicFolder[];
  countries: string[];
}

const FLAGS: Record<string, string> = {
  'URBASER GROUP': '◉',
  INDIA: '🇮🇳',
  NORWAY: '🇳🇴',
  SPAIN: '🇪🇸',
};

/**
 * The Documents section. Folders are the distinct categories of published
 * Content for the selected country, so creating a document in the admin makes
 * its folder appear here with no code change.
 */
export function DocumentsSection() {
  const [country, setCountry] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [alphabetical, setAlphabetical] = useState(false);
  const [listView, setListView] = useState(false);
  const [data, setData] = useState<DocumentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openFolder, setOpenFolder] = useState<PublicFolder | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      try {
        const payload = await api.get<DocumentsResponse>(
          '/public/documents',
          { country: country ?? undefined },
          signal,
        );
        setData(payload);
        setError(null);
        if (!country && payload.countries[0]) setCountry(payload.countries[0]);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setError(errorMessage(err, 'Documents could not be loaded'));
      } finally {
        setLoading(false);
      }
    },
    [country],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const countries = data?.countries ?? [];
  const currentCountry = country ?? countries[0] ?? 'URBASER GROUP';

  const folders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = (data?.folders ?? []).filter(
      (folder) => !needle || folder.name.toLowerCase().includes(needle),
    );
    return alphabetical ? [...filtered].sort((a, b) => a.name.localeCompare(b.name)) : filtered;
  }, [data, query, alphabetical]);

  return (
    <section id="documents">
      <div className="section-title">
        <div>
          <span className="eyebrow">03 / EXPLORE &amp; LEARN</span>
          <h2>
            Documents<span className="heading-dot">.</span>
          </h2>
        </div>
        <span className="section-count">Everything worth knowing, in one place</span>
      </div>

      <div className="toolbar document-toolbar">
        <div className="tabs countries">
          {countries.map((name) => (
            <button
              key={name}
              aria-pressed={currentCountry === name}
              className={currentCountry === name ? 'selected' : ''}
              onClick={() => setCountry(name)}
            >
              {FLAGS[name] ?? '◉'} {name}
            </button>
          ))}
        </div>
        <div className="tools">
          <button
            className={alphabetical ? 'icon-button selected' : 'icon-button'}
            onClick={() => setAlphabetical(!alphabetical)}
            title="Sort documents alphabetically"
            aria-label="Sort documents alphabetically"
            aria-pressed={alphabetical}
          >
            <ArrowDownAZ size={18} />
            <span>A–Z</span>
          </button>
          <button
            className={listView ? 'icon-button selected' : 'icon-button'}
            onClick={() => setListView(!listView)}
            title="Toggle list view"
            aria-label="List view"
            aria-pressed={listView}
          >
            <List size={18} />
            <span>List</span>
          </button>
          <label className="searchbox">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search in documents…"
              aria-label="Search documents"
            />
          </label>
        </div>
      </div>

      <div className={listView ? 'documents-grid list-view' : 'documents-grid'}>
        {folders.map((folder) => (
          <button className="folder-card" key={folder.name} onClick={() => setOpenFolder(folder)}>
            <span className="folder-icon">{folder.name.includes('Organisational') ? <FileText /> : <FolderOpen />}</span>
            <span>
              <strong>{folder.name}</strong>
              <small>
                {folder.country} · {formatDate(folder.updatedAt)} · {folder.documents.length} document
                {folder.documents.length === 1 ? '' : 's'}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>

      {loading && <p className="empty">Loading documents…</p>}
      {error && <p className="empty">{error}</p>}
      {!loading && !error && folders.length === 0 && <p className="empty">No documents match your search.</p>}

      {openFolder && (
        <Modal title={openFolder.name} onClose={() => setOpenFolder(null)}>
          <p className="demo-note">
            {openFolder.country} / {openFolder.name}
          </p>
          {openFolder.documents.map((document) => (
            <div className="document-row" key={document.id}>
              <FileText size={22} />
              <span>
                {document.title}
                <small>
                  {document.attachment
                    ? `${document.attachment.name} · ${formatBytes(document.attachment.size)}`
                    : `Published ${formatDate(document.publishedAt)}`}
                </small>
              </span>
              {document.attachment ? (
                <a
                  aria-label={`Download ${document.title}`}
                  href={document.attachment.url}
                  download={document.attachment.name}
                >
                  <Download size={19} />
                </a>
              ) : (
                /* No uploaded file: offer the managed text so the row still
                   does something useful, as it did before. */
                <a
                  aria-label={`Download ${document.title}`}
                  download={`${document.slug}.txt`}
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(
                    `${document.title}\n\n${document.summary}\n\n${document.body.replace(/<[^>]+>/g, '')}`,
                  )}`}
                >
                  <Download size={19} />
                </a>
              )}
            </div>
          ))}
          {openFolder.documents.length === 0 && <p className="empty">This folder is empty.</p>}
        </Modal>
      )}
    </section>
  );
}
