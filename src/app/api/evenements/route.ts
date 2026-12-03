import getDb from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const severity = searchParams.get('severity');
    const limit = Math.min(parseInt(searchParams.get('limit') || '200', 10) || 200, 500);
    const db = await getDb();

    let sql = 'SELECT id, userId, username, type, severity, message, ipAddress, createdAt FROM security_events';
    const params: any[] = [];
    if (severity && ['info', 'success', 'warning', 'critical'].includes(severity)) {
      sql += ' WHERE severity = ?';
      params.push(severity);
    }
    sql += ' ORDER BY createdAt DESC LIMIT ?';
    params.push(limit);

    const events = await db.prepare(sql).all(...params);
    return NextResponse.json({ events });
  } catch (error) {
    console.error('List events error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}