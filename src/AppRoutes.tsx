import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PortalPage } from './portal/PortalPage';
import { LoginPage } from './auth/LoginPage';
import { ResetPasswordPage } from './auth/ResetPasswordPage';
import { FullPageSpinner, RequireAuth } from './auth/guards';

// The admin bundle is only fetched when someone actually opens it, so an
// ordinary visitor downloads the portal and nothing else.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PortalPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route
        path="/admin/*"
        element={
          <RequireAuth>
            <Suspense fallback={<FullPageSpinner />}>
              <AdminApp />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route path="*" element={<PortalPage />} />
    </Routes>
  );
}
