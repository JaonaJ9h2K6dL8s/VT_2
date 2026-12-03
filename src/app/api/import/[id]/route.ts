import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const db = await getDb();
    const row = await db.prepare('SELECT * FROM report_imports WHERE id = ?').get(id) as
      | { id: string; filename: string; payload: string; createdAt: string }
      | undefined;
    if (!row) return NextResponse.json({ error: 'Import non trouvé' }, { status: 404 });

    let report: any = {};
    try { report = JSON.parse(row.payload); } catch { report = {}; }

    return NextResponse.json({
      id: row.id,
      filename: row.filename,
      createdAt: row.createdAt,
      report,
    });
  } catch (error) {
    console.error('Get import error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ip = clientIp(request);
    const db = await getDb();
    await db.prepare('DELETE FROM report_imports WHERE id = ?').run(id);
    await logEvent({ username: 'import', type: 'report_deleted', severity: 'warning', message: 'Rapport importé supprimé', ipAddress: ip });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete import error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}