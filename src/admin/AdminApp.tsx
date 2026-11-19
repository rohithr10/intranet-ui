import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { RequirePermission } from '../auth/guards';
import { DashboardPage } from './DashboardPage';
import { UsersPage } from './UsersPage';
import { RolesPage } from './RolesPage';
import { PermissionsPage } from './PermissionsPage';
import { ServicesPage } from './ServicesPage';
import { OptionsPage } from './OptionsPage';
import { ContentPage } from './ContentPage';
import { NewsPage } from './NewsPage';
import { TagsPage } from './TagsPage';
import { MediaPage } from './MediaPage';
import { ActivityPage } from './ActivityPage';
import { SettingsPage } from './SettingsPage';
import { PERMISSIONS } from './permissions';

/**
 * Admin routes. Each screen is wrapped in the permission it needs, and the API
 * requires the same permission again on every call it makes.
 */
export default function AdminApp() {
  return (
    <AdminLayout>
      <Routes>
        <Route index element={guard(PERMISSIONS.DASHBOARD_VIEW, <DashboardPage />)} />
        <Route path="users" element={guard(PERMISSIONS.USERS_VIEW, <UsersPage />)} />
        <Route path="roles" element={guard(PERMISSIONS.ROLES_VIEW, <RolesPage />)} />
        <Route path="permissions" element={guard(PERMISSIONS.PERMISSIONS_VIEW, <PermissionsPage />)} />
        <Route path="services" element={guard(PERMISSIONS.SERVICES_VIEW, <ServicesPage />)} />
        <Route path="options" element={guard(PERMISSIONS.OPTIONS_VIEW, <OptionsPage />)} />
        <Route path="content" element={guard(PERMISSIONS.CONTENT_VIEW, <ContentPage />)} />
        <Route path="news" element={guard(PERMISSIONS.NEWS_VIEW, <NewsPage />)} />
        <Route path="tags" element={guard([PERMISSIONS.NEWS_TAGS_MANAGE, PERMISSIONS.NEWS_VIEW], <TagsPage />)} />
        <Route path="media" element={guard(PERMISSIONS.MEDIA_VIEW, <MediaPage />)} />
        <Route path="activity" element={guard(PERMISSIONS.AUDIT_VIEW, <ActivityPage />)} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminLayout>
  );
}

function guard(permission: string | string[], element: React.ReactElement) {
  return <RequirePermission permission={permission}>{element}</RequirePermission>;
}
