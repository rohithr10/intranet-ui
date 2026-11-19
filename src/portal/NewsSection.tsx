import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate } from '../lib/format';
import { Modal } from './Modal';
import type { Paginated, PublicNews } from '../types/api';

type Scope = 'All' | 'Global' | 'Local';

interface NewsResponse extends Paginated<PublicNews> {
  categories: string[];
}

interface ArticleResponse {
  news: PublicNews;
  related: PublicNews[];
}

interface Props {
  pageSize: number;
  /** Lets the sidebar badge show the real number of published articles. */
  onTotalChange?: (total: number) => void;
}

/**
 * The portal's News section. Filtering, searching and pagination all happen on
 * the server, so the page never holds more than one page of articles and a
 * visitor can never receive a draft.
 */
export function NewsSection({ pageSize, onTotalChange }: Props) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [scope, setScope] = useState<Scope>('All');
  const [tagSlug, setTagSlug] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [response, setResponse] = useState<NewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [article, setArticle] = useState<ArticleResponse | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);

  // Typing should not fire a request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, scope, tagSlug, pageSize]);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.get<NewsResponse>(
          '/public/news',
          {
            page,
            limit: pageSize,
            search: debouncedQuery || undefined,
            scope: scope === 'All' ? undefined : scope,
            tag: tagSlug ?? undefined,
          },
          signal,
        );
        setResponse(data);
        onTotalChange?.(data.total);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setError(errorMessage(err, 'News could not be loaded'));
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, debouncedQuery, scope, tagSlug, onTotalChange],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const openArticle = useCallback(async (slug: string) => {
    setArticleLoading(true);
    try {
      setArticle(await api.get<ArticleResponse>(`/public/news/${slug}`));
    } catch (err) {
      setError(errorMessage(err, 'That article could not be opened'));
    } finally {
      setArticleLoading(false);
    }
  }, []);

  const items = response?.items ?? [];
  const totalPages = response?.totalPages ?? 1;

  // Tag chips are built from the articles currently on screen, plus the active
  // filter so it stays visible even when its own results exclude it.
  const chips = useMemo(() => {
    const unique = new Map<string, { slug: string; name: string; color: string | null }>();
    for (const entry of items) {
      for (const tag of entry.tags) unique.set(tag.slug, tag);
    }
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  const clearFilters = () => {
    setQuery('');
    setScope('All');
    setTagSlug(null);
    setPage(1);
  };

  return (
    <section id="news" tabIndex={-1}>
      <div className="section-title">
        <div>
          <span className="eyebrow">01 / DISCOVER</span>
          <h2>
            News<span className="heading-dot">.</span>
          </h2>
        </div>
        <span className="section-count">The latest across our world</span>
      </div>

      <div className="toolbar">
        <div className="pagination">
          <button aria-label="Previous page" disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>
            <ChevronLeft size={18} />
          </button>
          <span>
            Page {page} / {Math.max(1, totalPages)}
          </span>
          <button aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="tools">
          <div className="tabs">
            {(['All', 'Global', 'Local'] as Scope[]).map((option) => (
              <button
                key={option}
                aria-pressed={scope === option}
                className={scope === option ? 'selected' : ''}
                onClick={() => setScope(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <label className="searchbox">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search in news…"
              aria-label="Search news"
            />
          </label>
        </div>
      </div>

      {(chips.length > 0 || tagSlug) && (
        <div className="tag-filter" role="group" aria-label="Filter news by tag">
          <span className="tag-filter-label">TAGS</span>
          {tagSlug && (
            <button type="button" className="tag-chip selected" onClick={() => setTagSlug(null)}>
              Clear tag filter
            </button>
          )}
          {chips.map((tag) => (
            <button
              key={tag.slug}
              type="button"
              className={tagSlug === tag.slug ? 'tag-chip selected' : 'tag-chip'}
              aria-pressed={tagSlug === tag.slug}
              style={tag.color ? { borderColor: `${tag.color}66` } : undefined}
              onClick={() => setTagSlug(tagSlug === tag.slug ? null : tag.slug)}
            >
              {tag.name}
            </button>
          ))}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="news-grid" aria-hidden="true">
          {Array.from({ length: Math.min(pageSize, 4) }).map((_, index) => (
            <div className="news-card skeleton-card" key={index} />
          ))}
        </div>
      ) : (
        <div className="news-grid">
          {items.map((entry) => (
            <button className="news-card" key={entry.id} onClick={() => void openArticle(entry.slug)}>
              <div className="news-image">
                {entry.image ? <img src={entry.image} alt={entry.imageAlt} /> : <span className="image-fallback" aria-hidden="true" />}
                <span className="image-tag">{entry.scope}</span>
              </div>
              <div className="news-meta">
                <span className="editorial-label">{entry.category}</span>
                <time dateTime={entry.publishedAt ?? undefined}>{formatDate(entry.publishedAt)}</time>
              </div>
              <div className="card-title">
                {entry.title}
                <ArrowUpRight size={17} />
              </div>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="empty" role="status">
          <p>{error}</p>
          <button className="primary" onClick={() => setPage(1)}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="empty" role="status">
          <p>No news matches your search.</p>
          <button className="primary" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      )}

      {(article || articleLoading) && (
        <Modal title={article?.news.title ?? 'Loading…'} onClose={() => setArticle(null)}>
          {articleLoading && !article ? (
            <p className="demo-note">Loading article…</p>
          ) : article ? (
            <>
              {article.news.image && <img className="article-image" src={article.news.image} alt={article.news.imageAlt} />}
              <p className="demo-note">
                {formatDate(article.news.publishedAt)} · {article.news.scope} · {article.news.category}
                {article.news.author ? ` · ${article.news.author}` : ''}
              </p>
              <div className="article-body" dangerouslySetInnerHTML={{ __html: article.news.body }} />
              {article.news.tags.length > 0 && (
                <div className="tag-filter" role="group" aria-label="Article tags">
                  <span className="tag-filter-label">TAGS</span>
                  {article.news.tags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      className="tag-chip"
                      onClick={() => {
                        setTagSlug(tag.slug);
                        setArticle(null);
                      }}
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              )}
              {article.related.length > 0 && (
                <>
                  <p className="demo-note">Related news</p>
                  {article.related.map((entry) => (
                    <div className="document-row" key={entry.id}>
                      <span>
                        {entry.title}
                        <small>
                          {formatDate(entry.publishedAt)} · {entry.category}
                        </small>
                      </span>
                      <button
                        type="button"
                        className="row-action"
                        onClick={() => void openArticle(entry.slug)}
                        aria-label={`Open ${entry.title}`}
                      >
                        Open <ArrowUpRight size={14} />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </>
          ) : null}
        </Modal>
      )}
    </section>
  );
}
