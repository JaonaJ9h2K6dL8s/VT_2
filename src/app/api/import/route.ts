import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
  try {
    const db = await getDb();
    const imports = await db.prepare(
      'SELECT id, filename, companyName, periodFrom, periodTo, deliveryPerson, orderCount, totalAmount, totalItems, createdAt FROM report_imports ORDER BY createdAt DESC'
    ).all();
    return NextResponse.json({ imports });
  } catch (error) {
    console.error('List imports error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { filename, report } = await request.json();
    const ip = clientIp(request);

    if (!report || !Array.isArray(report.orders)) {
      return NextResponse.json({ error: 'Format de rapport invalide (orders manquant)' }, { status: 400 });
    }

    const db = await getDb();
    const id = `imp_${uuidv4().replace(/-/g, '')}`;
    const summary = report.summary || {};
    const orderCount = Number(summary.orderCount ?? report.orders.length) || 0;
    const totalAmount = Number(summary.totalAmount ?? 0) || 0;
    const totalItems = Number(summary.totalItems ?? 0) || 0;

    await db.prepare(
      `INSERT INTO report_imports (id, filename, companyName, periodFrom, periodTo, deliveryPerson, orderCount, totalAmount, totalItems, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      filename || 'rapport.zip',
      report.companyName || '',
      report.period?.from || '',
      report.period?.to || '',
      report.deliveryPerson || '',
      orderCount,
      totalAmount,
      totalItems,
      JSON.stringify(report)
    );

    await logEvent({
      username: 'import',
      type: 'report_imported',
      severity: 'success',
      message: `Rapport importé : ${orderCount} commande(s)`,
      ipAddress: ip,
    });

    return NextResponse.json({ id, orderCount, totalAmount, totalItems });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}