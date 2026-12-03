import getDb from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const importId = searchParams.get('importId') || '';
    const deliveryPerson = searchParams.get('deliveryPerson') || '';
    const db = await getDb();
    const rows = await db.prepare(
      'SELECT id, importId, deliveryPerson, orderNumber, clientName, amount, createdAt FROM cash_validations WHERE importId = ? AND deliveryPerson = ? ORDER BY createdAt ASC'
    ).all(importId, deliveryPerson);
    return NextResponse.json({ validations: rows });
  } catch (error) {
    console.error('List validations error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { importId, deliveryPerson, orderNumber, clientName, amount } = await request.json();
    if (!orderNumber) {
      return NextResponse.json({ error: 'Numéro de commande requis' }, { status: 400 });
    }
    const db = await getDb();
    const existing = await db.prepare(
      'SELECT id FROM cash_validations WHERE importId = ? AND deliveryPerson = ? AND orderNumber = ?'
    ).get(importId || '', deliveryPerson || '', orderNumber);
    if (existing) {
      return NextResponse.json({ success: true, already: true });
    }
    const id = `cv_${uuidv4().replace(/-/g, '')}`;
    await db.prepare(
      'INSERT INTO cash_validations (id, importId, deliveryPerson, orderNumber, clientName, amount) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, importId || '', deliveryPerson || '', orderNumber, clientName || '', Number(amount) || 0);
    return NextResponse.json({ id, success: true });
  } catch (error) {
    console.error('Create validation error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { importId, deliveryPerson, orderNumber } = await request.json();
    if (!orderNumber) {
      return NextResponse.json({ error: 'Numéro de commande requis' }, { status: 400 });
    }
    const db = await getDb();
    await db.prepare(
      'DELETE FROM cash_validations WHERE importId = ? AND deliveryPerson = ? AND orderNumber = ?'
    ).run(importId || '', deliveryPerson || '', orderNumber);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete validation error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}