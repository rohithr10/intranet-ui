import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, FileText, LayoutGrid, Newspaper, Users } from 'lucide-react';
import { useResource } from './components/useResource';
import { ErrorState, PageHeader, Spinner, StatusPill } from './components/ui';
import { formatRelative, humaniseAction } from '../lib/format';
import type { DashboardPayload } from '../types/api';

/** Every number here is read from /api/dashboard/stats — nothing is hardcoded. */
export function DashboardPage() {
  const { data, loading, error, reload } = useResource<DashboardPayload>('/dashboard/stats');

  if (loading && !data) return <Spinner label="Loading dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const { stats, recentContent, recentActivity } = data;

  return (
    <>
      <PageHeader
        eyebrow="OVERVIEW"
        title="Dashboard"
        description="Live figures from the database, refreshed every time you open this page."
      />

      <div className="stat-grid">
        <StatCard
          icon={<Users size={18} />}
          label="Users"
          value={stats.users.total}
          detail={`${stats.users.active} active · ${stats.users.inactive} inactive`}
          footer={`${stats.users.newThisWeek} added this week`}
          to="/admin/users"
        />
        <StatCard
          icon={<LayoutGrid size={18} />}
          label="Services"
          value={stats.services.total}
          detail={`${stats.services.enabled} enabled · ${stats.services.disabled} disabled`}
          footer="Applications shown in the portal"
          to="/admin/services"
        />
        <StatCard
          icon={<Newspaper size={18} />}
          label="News published"
          value={stats.news.published}
          detail={`${stats.news.draft} draft · ${stats.news.scheduled} scheduled`}
          footer="Only published articles reach visitors"
          to="/admin/news"
        />
        <StatCard
          icon={<FileText size={18} />}
          label="Content published"
          value={stats.content.published}
          detail={`${stats.content.draft} draft`}
          footer={`${stats.library.tags} tags · ${stats.library.media} media files`}
          to="/admin/content"
        />
      </div>

      <div className="admin-columns">
        <section className="admin-panel">
          <header>
            <h2>Recently created content</h2>
            <Link to="/admin/content">View all</Link>
          </header>
          {recentContent.length === 0 ? (
            <p className="admin-muted">Nothing has been created yet.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {recentContent.map((item) => (
                  <tr key={`${item.type}-${item.id}`}>
                    <td>
                      <strong>{item.title}</strong>
                      {item.category && <small>{item.category}</small>}
                    </td>
                    <td>{item.type === 'news' ? 'News' : 'Content'}</td>
                    <td>
                      <StatusPill status={item.status} />
                    </td>
                    <td>{formatRelative(item.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="admin-panel">
          <header>
            <h2>
              <Activity size={16} /> Recent activity
            </h2>
            <Link to="/admin/activity">View log</Link>
          </header>
          {recentActivity.length === 0 ? (
            <p className="admin-muted">No activity recorded yet.</p>
          ) : (
            <ul className="activity-feed">
              {recentActivity.map((entry) => (
                <li key={entry.id}>
                  <span className={`activity-dot ${entry.status === 'failure' ? 'bad' : 'good'}`} />
                  <div>
                    <strong>{entry.description || humaniseAction(entry.action)}</strong>
                    <small>
                      {entry.actor} · {formatRelative(entry.createdAt)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
  footer,
  to,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  detail: string;
  footer: string;
  to: string;
}) {
  return (
    <Link className="stat-card" to={to}>
      <span className="stat-icon">{icon}</span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
      <span className="stat-footer">{footer}</span>
    </Link>
  );
}
