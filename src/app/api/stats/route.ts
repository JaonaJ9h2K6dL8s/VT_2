import getDb from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const db = await getDb();

    const totalUsers = (await db.prepare('SELECT COUNT(*) as c FROM users').get()) as { c: number };
    const activeUsers = (await db.prepare('SELECT COUNT(*) as c FROM users WHERE isActive = 1').get()) as { c: number };
    const adminCount = (await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get()) as { c: number };
    const lockedCount = (await db.prepare('SELECT COUNT(*) as c FROM account_lockouts WHERE lockedUntil IS NOT NULL').get()) as { c: number };

    const criticalCount = (await db.prepare("SELECT COUNT(*) as c FROM security_events WHERE severity = 'critical'").get()) as { c: number };
    const warningCount = (await db.prepare("SELECT COUNT(*) as c FROM security_events WHERE severity = 'warning'").get()) as { c: number };
    const totalEvents = (await db.prepare('SELECT COUNT(*) as c FROM security_events').get()) as { c: number };

    const recent = await db.prepare(
      'SELECT id, username, type, severity, message, createdAt FROM security_events ORDER BY createdAt DESC LIMIT 8'
    ).all();

    const bySeverity = await db.prepare(
      'SELECT severity, COUNT(*) as c FROM security_events GROUP BY severity'
    ).all();

    return NextResponse.json({
      totalUsers: totalUsers.c,
      activeUsers: activeUsers.c,
      adminCount: adminCount.c,
      lockedCount: lockedCount.c,
      criticalCount: criticalCount.c,
      warningCount: warningCount.c,
      totalEvents: totalEvents.c,
      recent,
      bySeverity,
    });
  } catch (error) {
    console.error('Stats error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}