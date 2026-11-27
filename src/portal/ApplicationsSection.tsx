import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { resolveIcon } from '../lib/icons';
import { Modal } from './Modal';
import type { PublicService } from '../types/api';

interface ServicesResponse {
  services: PublicService[];
  tabs: string[];
}

interface Props {
  /** Set by the quick-access shortcut so it can jump straight to a tab. */
  activeTab: string | null;
  onTabChange: (tab: string) => void;
}

/**
 * The Applications section. Tiles, tabs and visibility all come from the
 * Service collection: disabling a service in the admin removes its tile here,
 * because the API never sends it.
 */
export function ApplicationsSection({ activeTab, onTabChange }: Props) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<ServicesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PublicService | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api
      .get<ServicesResponse>('/public/services', undefined, controller.signal)
      .then((payload) => {
        setData(payload);
        setError(null);
        if (!activeTab && payload.tabs[0]) onTabChange(payload.tabs[0]);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setError(errorMessage(err, 'Applications could not be loaded'));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
    // Loaded once: the tab and the search filter are applied client-side over
    // a list that is a handful of items long.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tabs = data?.tabs ?? [];
  const currentTab = activeTab ?? tabs[0] ?? 'GENERAL';

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data?.services ?? [])
      .filter((service) => service.tab === currentTab)
      .filter((service) => !needle || service.name.toLowerCase().includes(needle) || service.description.toLowerCase().includes(needle));
  }, [data, currentTab, query]);

  return (
    <section id="applications">
      <div className="section-title">
        <div>
          <span className="eyebrow">02 / GET THINGS DONE</span>
          <h2>
            Applications<span className="heading-dot">.</span>
          </h2>
        </div>
        <span className="section-count">The right tools. Zero friction.</span>
      </div>

      <div className="toolbar">
        <div className="tabs">
          {tabs.map((tab) => (
            <button
              key={tab}
              aria-pressed={currentTab === tab}
              className={currentTab === tab ? 'selected' : ''}
              onClick={() => onTabChange(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <label className="searchbox">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search in applications…"
            aria-label="Search applications"
          />
        </label>
      </div>

      <div className="apps-grid">
        {visible.map((service, index) => {
          const Icon = resolveIcon(service.icon);
          return (
            <button
              className="app-card"
              key={service.id}
              onClick={() => {
                // A configured service opens its real system; one without a URL
                // (or '#') explains itself instead of doing nothing.
                if (service.url && service.url !== '#') {
                  window.open(service.url, '_blank', 'noopener,noreferrer');
                  return;
                }
                setSelected(service);
              }}
            >
              <span className={`app-icon app-color-${index % 6}`}>
                {service.thumbnailUrl ? (
                  <img
                    src={service.thumbnailUrl}
                    alt={service.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
                  />
                ) : (
                  <Icon size={25} strokeWidth={1.5} />
                )}
              </span>
              <span className="app-kind">{service.category || currentTab}</span>
              <div>
                {service.name}
                <ArrowUpRight size={15} />
              </div>
              <span className="app-open">
                Open application <ArrowRight size={12} />
              </span>
            </button>
          );
        })}
      </div>

      {loading && <p className="empty">Loading applications…</p>}

      {error && (
        <div className="empty" role="status">
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <div className="empty" role="status">
          <p>No applications found.</p>
          <button className="primary" onClick={() => setQuery('')}>
            Clear search
          </button>
        </div>
      )}

      {selected && (
        <Modal title={selected.name} onClose={() => setSelected(null)}>
          <p className="demo-note">
            {selected.category} · {selected.tab}
            {selected.departmentOwner ? ` · ${selected.departmentOwner}` : ''}
          </p>
          <p className="article-body">
            {selected.details ||
              selected.description ||
              'This service has no description yet. An administrator can add one, and a link to the real system, in Manage Applications.'}
          </p>
          {selected.features && selected.features.length > 0 && (
            <ul className="article-body" style={{ paddingLeft: 20, marginTop: 12 }}>
              {selected.features.map((feature, idx) => (
                <li key={idx}>{feature}</li>
              ))}
            </ul>
          )}
          {selected.contactEmail && (
            <p className="demo-note" style={{ marginTop: 12 }}>
              Contact: <a href={`mailto:${selected.contactEmail}`}>{selected.contactEmail}</a>
            </p>
          )}
        </Modal>
      )}
    </section>
  );
}
