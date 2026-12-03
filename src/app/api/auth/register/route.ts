import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const { username, password, email } = await request.json();
    const ip = clientIp(request);
    const db = await getDb();

    if (!username || !password) {
      return NextResponse.json({ error: 'Tous les champs sont requis' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Le mot de passe doit contenir au moins 6 caractères' }, { status: 400 });
    }

    const existing = await db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return NextResponse.json({ error: "Ce nom d'utilisateur existe déjà" }, { status: 400 });
    }

    const id = `usr_${uuidv4().replace(/-/g, '')}`;
    const hashed = bcrypt.hashSync(password, 10);
    await db.prepare(
      'INSERT INTO users (id, username, password, role, email, isActive, mustChangePassword) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, username, hashed, 'user', email || '', 1, 0);

    await logEvent({ userId: id, username, type: 'account_created', severity: 'success', message: 'Nouveau compte créé', ipAddress: ip });

    return NextResponse.json({ user: { id, username, role: 'user' } });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}