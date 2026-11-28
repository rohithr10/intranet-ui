/** Shapes returned by the API. Kept in one place so screens share them. */

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type PublishStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type UserStatus = 'active' | 'inactive' | 'suspended';
export type ServiceStatus = 'enabled' | 'disabled';
export type ServiceVisibility = 'public' | 'authenticated' | 'restricted';
export type OptionType = 'boolean' | 'text' | 'number' | 'select' | 'multiselect' | 'json';
export type NewsScope = 'Global' | 'Local';
export type ActiveStatus = 'active' | 'inactive';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  department: string;
  country: string;
  jobTitle: string;
  status: UserStatus;
  lastLoginAt: string | null;
  mustChangePassword: boolean;
  role: { id: string; name: string; key: string; isSuperAdmin: boolean };
  permissions: string[];
}

export interface RoleRef {
  _id: string;
  name: string;
  key: string;
  isSuperAdmin?: boolean;
  permissions?: string[];
}

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: RoleRef | null;
  status: UserStatus;
  department: string;
  country: string;
  jobTitle: string;
  phone: string;
  showInDirectory: boolean;
  mustChangePassword: boolean;
  passwordResetRequestedAt?: string | null;
  initials?: string;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  _id: string;
  name: string;
  key: string;
  description: string;
  permissions: string[];
  isSuperAdmin: boolean;
  isSystem: boolean;
  userCount: number;
  createdAt: string;
}

export interface Permission {
  _id: string;
  key: string;
  group: string;
  description: string;
}

export interface PermissionGroup {
  group: string;
  items: Permission[];
}

export interface Service {
  _id: string;
  name: string;
  key: string;
  description: string;
  details?: string;
  features?: string[];
  departmentOwner?: string;
  contactEmail?: string;
  thumbnailUrl?: string;
  icon: string;
  category: string;
  tab: string;
  url: string;
  status: ServiceStatus;
  visibility: ServiceVisibility;
  roles: RoleRef[];
  config: Record<string, unknown>;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationOption {
  _id: string;
  name: string;
  key: string;
  description: string;
  type: OptionType;
  defaultValue: unknown;
  value: unknown;
  choices: { label: string; value: string }[];
  validation: { min: number | null; max: number | null; pattern: string | null; required: boolean };
  module: string;
  service: { _id: string; name: string } | null;
  editPermission: string | null;
  isPublic: boolean;
  status: ActiveStatus;
  updatedAt: string;
}

export interface Tag {
  _id: string;
  name: string;
  slug: string;
  description: string;
  color: string | null;
  status: ActiveStatus;
  newsCount: number;
  contentCount: number;
  createdAt: string;
}

export interface MediaItem {
  _id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  alt: string;
  folder: string;
  uploadedBy: { _id: string; name: string } | null;
  createdAt: string;
}

export interface AdminNews {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  featuredImage: MediaItem | null;
  images: MediaItem[];
  category: string;
  scope: NewsScope;
  tags: Tag[];
  author: { _id: string; name: string } | null;
  status: PublishStatus;
  publishedAt: string | null;
  scheduledFor: string | null;
  seoTitle: string;
  seoDescription: string;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminContent {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  featuredImage: MediaItem | null;
  attachment: MediaItem | null;
  media: MediaItem[];
  category: string;
  country: string;
  tags: Tag[];
  author: { _id: string; name: string } | null;
  status: PublishStatus;
  publishedAt: string | null;
  scheduledFor: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  _id: string;
  actor: { _id: string; name: string; email: string } | null;
  actorEmail: string;
  action: string;
  entity: string;
  entityId: string;
  description: string;
  status: 'success' | 'failure';
  ip: string;
  createdAt: string;
}

export interface DashboardStats {
  users: { total: number; active: number; inactive: number; newThisWeek: number };
  services: { total: number; enabled: number; disabled: number };
  news: { published: number; draft: number; scheduled: number };
  content: { published: number; draft: number; total: number };
  library: { tags: number; media: number };
  system: { roles: number; options: number };
}

export interface DashboardPayload {
  stats: DashboardStats;
  recentContent: {
    id: string;
    type: 'news' | 'content';
    title: string;
    slug: string;
    status: PublishStatus;
    category: string;
    author: string;
    createdAt: string;
  }[];
  recentActivity: {
    id: string;
    action: string;
    description: string;
    entity: string;
    status: 'success' | 'failure';
    actor: string;
    createdAt: string;
  }[];
}

/* ── Public portal shapes ──────────────────────────────────────────────── */

export interface PublicNews {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: string;
  scope: NewsScope;
  tags: { id: string; name: string; slug: string; color: string | null }[];
  author: string;
  image: string | null;
  imageAlt: string;
  publishedAt: string | null;
  isFeatured: boolean;
}

export interface PublicService {
  id: string;
  name: string;
  key: string;
  description: string;
  details?: string;
  features?: string[];
  departmentOwner?: string;
  contactEmail?: string;
  thumbnailUrl?: string;
  icon: string;
  category: string;
  tab: string;
  url: string;
}

export interface PublicDocument {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  publishedAt: string | null;
  attachment: { url: string; name: string; mimeType: string; size: number } | null;
}

export interface PublicFolder {
  name: string;
  country: string;
  updatedAt: string;
  documents: PublicDocument[];
}

export interface DirectoryPerson {
  id: string;
  name: string;
  department: string;
  country: string;
  jobTitle: string;
  initials: string;
}
