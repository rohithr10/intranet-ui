/** Permission keys, mirroring server/src/utils/permissions.ts. */
export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard.view',

  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',
  USERS_DELETE: 'users.delete',

  ROLES_VIEW: 'roles.view',
  ROLES_CREATE: 'roles.create',
  ROLES_EDIT: 'roles.edit',
  ROLES_DELETE: 'roles.delete',
  ROLES_ASSIGN: 'roles.assign',

  PERMISSIONS_VIEW: 'permissions.view',

  SERVICES_VIEW: 'services.view',
  SERVICES_CREATE: 'services.create',
  SERVICES_EDIT: 'services.edit',
  SERVICES_DELETE: 'services.delete',
  SERVICES_TOGGLE: 'services.toggle',

  OPTIONS_VIEW: 'options.view',
  OPTIONS_CREATE: 'options.create',
  OPTIONS_EDIT: 'options.edit',
  OPTIONS_DELETE: 'options.delete',

  CONTENT_VIEW: 'content.view',
  CONTENT_CREATE: 'content.create',
  CONTENT_EDIT: 'content.edit',
  CONTENT_PUBLISH: 'content.publish',
  CONTENT_DELETE: 'content.delete',

  NEWS_VIEW: 'news.view',
  NEWS_CREATE: 'news.create',
  NEWS_EDIT: 'news.edit',
  NEWS_PUBLISH: 'news.publish',
  NEWS_DELETE: 'news.delete',
  NEWS_TAGS_MANAGE: 'news.tags.manage',

  MEDIA_VIEW: 'media.view',
  MEDIA_UPLOAD: 'media.upload',
  MEDIA_DELETE: 'media.delete',

  AUDIT_VIEW: 'audit.view',
  SETTINGS_MANAGE: 'settings.manage',
} as const;
