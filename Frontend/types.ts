export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  MASTER = 'master'
}

export interface Role {
  id: number;
  name: string;
  description: string;
  can_manage_users: boolean;
  can_manage_roles: boolean;
  can_manage_system: boolean;
  can_download: boolean;
  max_concurrent_downloads: number;
}

export interface User {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  is_admin: boolean;
  is_superuser: boolean; // Computed: is_admin || role is master/admin
  role_id?: number;
  role?: Role;
  spotify_configured?: boolean;
  created_at?: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface DownloadTask {
  id: number;
  download_id: string;
  spotify_id: string;
  type: 'track' | 'playlist';
  status: 'na_fila' | 'processando' | 'concluido' | 'erro' | 'cancelado';
  progress: number;
  name?: string;
  artist?: string;
  file_path?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

export interface FileItem {
  name: string;
  path: string;
  size: number;
  type: 'file' | 'directory';
  modified: string;
}

export interface SpotifyConfigPayload {
  client_id: string;
  client_secret: string;
  redirect_uri: string;
  download_path: string;
}

export interface SpotifyConfig extends SpotifyConfigPayload {
  id: number;
  user_id: number;
  created_at: string;
  updated_at: string;
}

// --- API Response Types ---

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface DownloadResponse {
  status: string;
  message: string;
  download_id: string;
}

export interface QueueStatus {
  active_downloads: number;
  queue_size: number;
  max_concurrent: number;
  user_max_downloads?: number;
  user_max_label?: string;
}

export interface ThreadsStatus {
  active_downloads: number;
  queue_size: number;
  max_concurrent: number;
  can_change: boolean;
}

export interface SystemStats {
  users: {
    total: number;
    active: number;
    by_role: Record<string, number>;
  };
  downloads: {
    total: number;
    by_status: Record<string, number>;
    queue: any;
  };
  database: {
    type: string;
  };
}

export interface DatabaseInfo {
  type: string;
  host?: string;
  port?: number;
  database?: string;
  user?: string;
  path?: string;
  url_masked: string;
}

// --- Toast Types ---
export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

export interface ToastContextType {
  addToast: (message: string, type?: ToastType) => void;
  removeToast: (id: number) => void;
}