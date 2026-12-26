import type { AdminPermissionCode } from '@arcadex/types';

export interface Env {
  ENVIRONMENT: string;
  ALLOWED_ORIGINS?: string;
  PUBLIC_SITE_URL?: string;
  PUBLIC_R2_ASSETS_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GAME_ASSETS?: R2Bucket;
}

export interface AdminContext {
  adminId: string;
  email: string;
  displayName: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: Set<AdminPermissionCode>;
  tokenIat: number;
  ipHash: string;
  userAgent: string;
}

export interface RequestMeta {
  requestId: string;
  ipHash: string;
  userAgent: string;
  country: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  browser: string;
}
