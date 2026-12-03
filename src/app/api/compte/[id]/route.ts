import getDb from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const db = await getDb();
    await db.prepare('DELETE FROM cash_reports WHERE id = ?').run(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete cash report error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}