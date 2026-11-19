import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../lib/auth';

/**
 * Route guard. Note that this only decides what to *render* — the API enforces
 * the same rules again on every request, so a visitor who edits their way past
 * this still cannot read or change anything.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** Hides a whole screen the user has no permission for. */
export function RequirePermission({
  permission,
  children,
}: {
  permission: string | string[];
  children: React.ReactNode;
}) {
  const { can, canAny, loading } = useAuth();
  const required = Array.isArray(permission) ? permission : [permission];

  if (loading) return <FullPageSpinner />;
  if (!(required.length > 1 ? canAny(...required) : can(...required))) {
    return (
      <div className="admin-empty" role="status">
        <ShieldAlert size={28} />
        <h2>No access to this module</h2>
        <p>
          Your role does not include the <code>{required.join('</code> or <code>')}</code> permission. Ask a
          super admin if you need it.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export function FullPageSpinner() {
  return (
    <div className="full-page-spinner" role="status" aria-live="polite">
      <Loader2 size={26} className="spin" />
      <span>Loading…</span>
    </div>
  );
}
