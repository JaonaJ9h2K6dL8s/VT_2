import getDb from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import type { EventSeverity } from '@/types';

export interface LogEventInput {
  userId?: string;
  username?: string;
  type: string;
  severity?: EventSeverity;
  message: string;
  ipAddress?: string;
}

export async function logEvent(input: LogEventInput): Promise<void> {
  try {
    const db = await getDb();
    await db.prepare(
      'INSERT INTO security_events (id, userId, username, type, severity, message, ipAddress) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      uuidv4(),
      input.userId ?? '',
      input.username ?? 'system',
      input.type,
      input.severity ?? 'info',
      input.message,
      input.ipAddress ?? ''
    );
  } catch (e) {
    console.error('logEvent error:', e);
  }
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || '127.0.0.1';
}