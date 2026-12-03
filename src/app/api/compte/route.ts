import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
  try {
    const db = await getDb();
    const rows = await db.prepare(
      'SELECT id, importId, deliveryPerson, companyName, expectedCash, declaredCash, difference, explanation, status, adjustments, createdAt FROM cash_reports ORDER BY createdAt DESC'
    ).all();
    return NextResponse.json({ reports: rows });
  } catch (error) {
    console.error('List cash reports error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { importId, deliveryPerson, declaredCash, explanation, adjustments, companyName } = await request.json();
    const ip = clientIp(request);

    if (!deliveryPerson || declaredCash === undefined || declaredCash === null) {
      return NextResponse.json({ error: 'Livreur et montant déclaré requis' }, { status: 400 });
    }

    const adjList: { orderNumber: string; amount: number; explanation: string; cancelled?: boolean }[] = Array.isArray(adjustments)
      ? adjustments
          .filter((a: any) => a && a.orderNumber)
          .map((a: any) => ({
            orderNumber: String(a.orderNumber),
            amount: Number(a.amount) || 0,
            explanation: String(a.explanation || '').trim(),
            cancelled: Boolean(a.cancelled),
          }))
      : [];

    for (const a of adjList) {
      if (!a.explanation) {
        return NextResponse.json({ error: `Une explication est requise pour la modification de ${a.orderNumber}` }, { status: 400 });
      }
    }
    const adjMap = new Map(adjList.map((a) => [a.orderNumber, a.amount]));

    const db = await getDb();
    let expectedCash = 0;
    let totalModified = 0;
    let resolvedCompany = typeof companyName === 'string' ? companyName.trim() : '';
    if (importId) {
      const row = await db.prepare('SELECT payload FROM report_imports WHERE id = ?').get(importId) as
        | { payload: string }
        | undefined;
      if (row) {
        try {
          const report = JSON.parse(row.payload);
          if (!resolvedCompany && report.companyName) resolvedCompany = String(report.companyName);
          const orders: any[] = Array.isArray(report.orders) ? report.orders : [];
          const cashOrders = orders
            .filter((o) => (o.deliveryPerson || report.deliveryPerson || '') === deliveryPerson)
            .filter((o) => (o.paymentMethod || '') === 'espece');
          expectedCash = cashOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
          totalModified = cashOrders.reduce(
            (s, o) => s + (adjMap.has(o.orderNumber) ? adjMap.get(o.orderNumber)! : Number(o.totalAmount) || 0),
            0,
          );
        } catch {
          expectedCash = 0;
          totalModified = 0;
        }
      }
    }

    const declared = Number(declaredCash) || 0;
    const difference = declared - totalModified;
    const balanced = Math.abs(difference) < 1;
    const status = balanced ? 'balanced' : 'discrepancy';

    if (!balanced && (!explanation || !String(explanation).trim())) {
      return NextResponse.json({ error: 'Une explication est requise en cas d\'écart' }, { status: 400 });
    }

    const id = `cash_${uuidv4().replace(/-/g, '')}`;
    await db.prepare(
      `INSERT INTO cash_reports (id, importId, deliveryPerson, expectedCash, declaredCash, difference, explanation, status, adjustments, companyName)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, importId || '', deliveryPerson, expectedCash, declared, difference, explanation || '', status, JSON.stringify(adjList), resolvedCompany);

    await logEvent({
      username: deliveryPerson,
      type: 'cash_report',
      severity: balanced ? 'success' : 'warning',
      message: balanced
        ? `Compte à rendre équilibré (${declared})`
        : `Écart de caisse : attendu ${expectedCash}, déclaré ${declared}`,
      ipAddress: ip,
    });

    return NextResponse.json({ id, expectedCash, declaredCash: declared, difference, status });
  } catch (error) {
    console.error('Create cash report error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}