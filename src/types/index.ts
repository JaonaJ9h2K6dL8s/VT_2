export type UserRole = 'admin' | 'manager' | 'user';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  email?: string;
  isActive?: boolean;
  mustChangePassword?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export type EventSeverity = 'info' | 'success' | 'warning' | 'critical';

export interface SecurityEvent {
  id: string;
  userId: string;
  username: string;
  type: string;
  severity: EventSeverity;
  message: string;
  ipAddress: string;
  createdAt: string;
}