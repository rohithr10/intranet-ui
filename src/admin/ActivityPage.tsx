import { useState } from 'react';
import { usePaginatedList } from './components/useResource';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Spinner,
  StatusPill,
  useDebounced,
} from './components/ui';
import { formatDateTime, humaniseAction } from '../lib/format';
import type { ActivityEntry } from '../types/api';

/** Audit trail. Written by the API after every administrative action. */
export function ActivityPage() {
  const [action, setAction] = useState('');
  const [status, setStatus] = useState('');
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);
  const debouncedAction = useDebounced(action);

  const list = usePaginatedList<ActivityEntry>('/dashboard/activity', {
    page,
    limit: 30,
    action: debouncedAction || undefined,
    status: status || undefined,
    entity: entity || undefined,
  });

  return (
    <>
      <PageHeader
        eyebrow="SYSTEM"
        title="Activity Logs"
        description="Who changed what, and when. Failed sign-in attempts are recorded here too."
      />

      <div className="admin-filters">
        <SearchInput
          value={action}
          onChange={(value) => {
            setAction(value);
            setPage(1);
          }}
          placeholder="Filter by action, e.g. news.publish"
          label="Filter by action"
        />
        <select
          aria-label="Filter by entity"
          value={entity}
          onChange={(event) => {
            setEntity(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All entities</option>
          {['User', 'Role', 'Service', 'ApplicationOption', 'Content', 'News', 'Tag', 'Media'].map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by result"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All results</option>
          <option value="success">Success</option>
          <option value="failure">Failure</option>
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading activity…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="Nothing logged yet" description="Administrative actions appear here as they happen." />
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>What happened</th>
                <th>Who</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((entry) => (
                <tr key={entry._id}>
                  <td>{formatDateTime(entry.createdAt)}</td>
                  <td>
                    <code>{entry.action}</code>
                    {entry.entity && <small>{entry.entity}</small>}
                  </td>
                  <td>{entry.description || humaniseAction(entry.action)}</td>
                  <td>
                    {entry.actor?.name ?? (entry.actorEmail || 'System')}
                    {entry.ip && <small>{entry.ip}</small>}
                  </td>
                  <td>
                    <StatusPill status={entry.status} />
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
    </>
  );
}
