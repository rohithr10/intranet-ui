import { useMemo, useState } from 'react';
import { useResource } from './components/useResource';
import { ErrorState, PageHeader, SearchInput, Spinner } from './components/ui';
import { useAuth } from '../lib/auth';
import type { PermissionGroup, Role } from '../types/api';

/**
 * Permission catalog: every permission the server recognises, which roles hold
 * it, and whether the signed-in user does. This is the reference screen behind
 * Role Management.
 */
export function PermissionsPage() {
  const { user } = useAuth();
  const permissions = useResource<{ groups: PermissionGroup[] }>('/permissions');
  const roles = useResource<{ roles: Role[] }>('/roles');
  const [search, setSearch] = useState('');

  const held = useMemo(() => new Set(user?.permissions ?? []), [user]);

  const holdersByPermission = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const role of roles.data?.roles ?? []) {
      for (const key of role.permissions) {
        map.set(key, [...(map.get(key) ?? []), role.name]);
      }
    }
    return map;
  }, [roles.data]);

  if (permissions.loading && !permissions.data) return <Spinner label="Loading permissions…" />;
  if (permissions.error) return <ErrorState message={permissions.error} onRetry={permissions.reload} />;

  const needle = search.trim().toLowerCase();
  const groups = (permissions.data?.groups ?? [])
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !needle || item.key.includes(needle) || item.description.toLowerCase().includes(needle),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <PageHeader
        eyebrow="ACCESS"
        title="Permission Management"
        description="Every permission the API enforces. Assign them to roles under Role Management."
      />

      <div className="admin-filters">
        <SearchInput value={search} onChange={setSearch} placeholder="Search permissions…" label="Search permissions" />
      </div>

      {groups.map((group) => (
        <section className="admin-panel" key={group.group}>
          <header>
            <h2>{group.group}</h2>
            <span className="admin-muted">{group.items.length}</span>
          </header>
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Permission</th>
                  <th>What it allows</th>
                  <th>Held by roles</th>
                  <th>You</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((item) => {
                  const holders = holdersByPermission.get(item.key) ?? [];
                  return (
                    <tr key={item.key}>
                      <td>
                        <code>{item.key}</code>
                      </td>
                      <td>{item.description}</td>
                      <td>
                        {user?.role.isSuperAdmin ? 'Super Admin' : ''}
                        {holders.length > 0 ? (user?.role.isSuperAdmin ? ', ' : '') + holders.join(', ') : holders.length === 0 && !user?.role.isSuperAdmin ? '—' : ''}
                      </td>
                      <td>
                        {held.has(item.key) || user?.role.isSuperAdmin ? (
                          <span className="pill pill-good">yes</span>
                        ) : (
                          <span className="pill pill-neutral">no</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {groups.length === 0 && <p className="admin-muted">No permissions match that search.</p>}
    </>
  );
}
